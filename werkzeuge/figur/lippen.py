"""Mund: leicht geöffnet, runde volle Unterlippe, zwei sichtbare Schneidezähne"""
import numpy as np; import scipy.sparse as sp
from malen import stufe
SPALT = dict(hoehe=.0031, oben=.42, breite=.0145)      # Mundöffnung: Höhe in der Mitte, Anteil nach oben, halbe Breite (Meter); daneben liegen die Lippen aufeinander
FUELLE = dict(seite=.0030, tiefer=.0009, mulde=.0012)     # Unterlippe: außen nach vorn, außen nach unten, Kante unter der Lippe weicher
def forme(q, F, haut, raum, dy, zeig=False):
    """q = Punkte des Kopfes, haut/raum = welche Flächen Gesicht/Mundraum sind, dy = Bewegung beim Mundöffnen (trennt Ober- und Unterlippe)"""
    rand = np.intersect1d(np.unique(F[haut]), np.unique(F[raum])); mu = rand[(q[rand, 2] > .13)]; mi = mu[np.abs(q[mu, 0]) < .004]; yl = q[mi, 1].mean(); unten = stufe(.25, .55, -dy/np.max(-dy[mu]))
    nah = (np.abs(q[:, 0]) < .034) & (np.abs(q[:, 1]-yl) < .030) & (q[:, 2] > .118); x, y = np.abs(q[:, 0]), q[:, 1]-yl; aus = q.copy()
    # Lippenkanten messen und auf die gewünschte Öffnung bringen
    gh = np.zeros(len(q), bool); gh[np.unique(F[haut])] = True; lip = gh & nah & (q[:, 2] > .138) & (np.abs(y) < .009); xs = np.linspace(0, .0225, 16); mitte = None; glatt = lambda k: np.convolve(np.pad(k, 2, mode='edge'), [.1, .22, .36, .22, .1], 'valid')
    auf = SPALT['hoehe']*np.clip(1-(xs/SPALT['breite'])**2, 0, 1)**.85-.0003*stufe(SPALT['breite']-.002, SPALT['breite']+.001, xs); aus_ = stufe(.0240, .0215, x)
    e1 = np.concatenate([F[:, [i, (i+1) % 4]] for i in range(4)]); G = sp.coo_matrix((np.ones(len(e1)), (e1[:, 0], e1[:, 1])), (len(q), len(q))); G = ((G+G.T) > 0).astype(float); G = sp.diags(1/np.maximum(np.asarray(G.sum(1)).ravel(), 1))@G
    for _ in range(5):
        y = aus[:, 1]-yl; K = []
        for wer, art in ((unten < .5, np.min), (unten >= .5, np.max)):
            i = np.where(lip & wer)[0]; K.append(glatt(np.array([art(y[i[np.argsort(np.abs(x[i]-a))[:10]]]) for a in xs])))
        mitte = (K[0]+K[1])/2 if mitte is None else mitte
        do = np.interp(x, xs, mitte+SPALT['oben']*auf-K[0]); du = np.interp(x, xs, mitte-(1-SPALT['oben'])*auf-K[1])
        aus[:, 1] += (do*np.exp(-(np.maximum(y-np.interp(x, xs, K[0]), 0)/.0060)**2)*(1-unten)+du*stufe(-.0150, -.0030, y)*unten)*nah*aus_
        wk = (nah*(q[:, 2] > .138)*aus_*stufe(.0045, .0020, np.abs(y-np.interp(x, xs, np.where(1, mitte, 0))))*stufe(.021, .017, x))[:, None]*[.25, .6, .25]
        for _k in range(3 if _ < 4 else 0): aus = aus+(G@aus-aus)*wk
    print('Mundöffnung mm', ((K[0]-K[1])*1000).round(2)); yl0 = yl; y = q[:, 1]-yl0; yl = yl0+np.interp(0, xs, mitte)+SPALT['oben']*auf[0]
    # Unterlippe: außen voller und runder
    nur = nah*unten*(q[:, 2] > .135); g = lambda a, m, b: np.exp(-((a-m)/b)**2); ym = np.interp(x, [0, .010, .016, .021, .025], [-.0085, -.0082, -.0070, -.0050, -.0030])
    a = (g(x, .0155, .0062)+.35*g(x, .0075, .0060))*g(y, ym, .0040); aus[:, 2] += FUELLE['seite']*a*nur; aus[:, 1] -= FUELLE['tiefer']*g(x, .0165, .0055)*g(y, ym, .0045)*nur
    aus[:, 2] += FUELLE['mulde']*g(y, ym-.0045, .0028)*stufe(.024, .012, x)*nur
    # Übergänge glätten, Lippenrand innen bleibt
    w = (nur*stufe(.028, .020, x)*stufe(-.0015, -.0040, y)*stufe(-.018, -.013, y))[:, None]
    for _ in range(5): aus = aus+(G@aus-aus)*w*.45
    return aus, yl
ZAEHNE = [(0.0043, .0084, 0.), (.0117, .0066, .0007), (.0186, .0074, .0002)]      # Mitte, Breite, wie viel kürzer
def zaehne(yl, z0, kante=-.0028, hoehe=.0092, bogen=.026, nu=11, nv=12):
    """obere Schneide- und Eckzähne -> Punkte, Normalen, Flächen, Helligkeit"""
    PP, FF, HH = [], [], []; o = 0
    for s in (1, -1):
        for m, b, kurz in ZAEHNE:
            u, v = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-.25, 1, nv), indexing='ij'); vv = np.maximum(v, 0); breit = b/2*.985*(1-.10*vv**1.5)*(1-.10*np.exp(-(vv/.05)**2))
            tief = -.0010*np.abs(u)**2.6-.0005*(vv-.35)**2*4; hinten = np.maximum(-v, 0)/.25; tief = tief-.0022*hinten**1.2; l = s*(m+u*breit); w = l/bogen; r = bogen+tief
            y = yl+kante+kurz+vv*hoehe+.00055*np.abs(u)**4*np.exp(-vv/.12)+.0003*hinten; p = np.stack([r*np.sin(w), y, z0-bogen+r*np.cos(w)], -1); i = np.arange(nu*nv).reshape(nu, nv)+o; f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); f = f if s > 0 else f[:, ::-1]
            PP.append(p.reshape(-1, 3)); FF.append(f); HH.append((np.interp(vv, [0, .12, .40, .8], [.92, 1., .70, .22])*(1-.55*np.abs(u)**5)*np.interp(m, [.004, .012, .019], [1, .62, .22])*(1-.7*hinten)).ravel()); o += nu*nv
    P_, F_, H_ = np.concatenate(PP), np.concatenate(FF), np.concatenate(HH); n = np.zeros_like(P_); t = np.concatenate([F_[:, [0, 1, 2]], F_[:, [0, 2, 3]]]); k = np.cross(P_[t[:, 1]]-P_[t[:, 0]], P_[t[:, 2]]-P_[t[:, 0]])
    if (k[:, 2]).sum() < 0: F_ = F_[:, ::-1]; k = -k
    for a in range(3): np.add.at(n, t[:, a], k)
    return P_, n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12), F_, H_
