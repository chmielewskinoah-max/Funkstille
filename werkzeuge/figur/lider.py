"""Augen: Lage der Augäpfel, Lider dicht darauf, feuchter Lidrand mit Tränenwinkel, einzelne Wimpern."""
import numpy as np; from malen import stufe
IRIS = .42                                    # Größe der Iris (Winkel auf der Kugel)
AUGENWINKEL = .0006                           # äußerer Augenwinkel so viel höher (Meter)
WIMPERN = dict(oben=104, unten=26, lang_oben=(.0042, .0088), lang_unten=(.0018, .0032), dick=.00036)
e = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def beule(th): return .070*stufe(IRIS+.10, .0, th)
def kugel(pk):
    """pk = Punkte des alten Augapfels einer Seite -> Mitte, Radius"""
    r = .0150; m = (pk.min(0)+pk.max(0))/2; return np.array([m[0], m[1], pk[:, 2].max()-.0009-r*1.07]), r
def tiefe(xy, c, r, dazu=.0005):
    """Wie weit vorn liegt die Kugeloberfläche (mit Hornhaut) an dieser Stelle? Außerhalb der Kugel: sehr weit hinten"""
    d = np.linalg.norm(xy-c[:2], axis=1); z = np.sqrt(np.maximum((r+dazu)**2-d**2, 0))
    for _ in range(3): R = r*(1+beule(np.arctan2(d, np.maximum(z, 1e-6))))+dazu; z = np.sqrt(np.maximum(R*R-d*d, 0))
    return np.where(d < r*1.02, c[2]+z, -1.)
def lider_frei(q, wahl, c, r):
    """Haut rund ums Auge liegt überall knapp vor der Kugel"""
    v = q[wahl]; x = tiefe(v[:, :2], c, r)-v[:, 2]; hub = np.where((v[:, 2] > c[2]) & (x < .012), .5*(x+np.sqrt(x*x+.0005**2)), 0)*stufe(1.02, .86, np.linalg.norm(v[:, :2]-c[:2], axis=1)/r); aus = q.copy(); aus[wahl, 2] += hub; return aus
def ring(F, ok, q, c):
    """Randlinie der Lidöffnung, geordnet (Index), beginnend am inneren Augenwinkel, zuerst Oberlid"""
    k = np.stack([F[ok], np.roll(F[ok], -1, 1)], 2).reshape(-1, 2); s = np.sort(k, 1); u, inv, a = np.unique(s, axis=0, return_inverse=True, return_counts=True); r = u[a == 1]
    r = r[(np.linalg.norm(q[r[:, 0]]-c, axis=1) < .030) & (np.linalg.norm(q[r[:, 1]]-c, axis=1) < .030)]; nb = {}
    for a_, b_ in r: nb.setdefault(a_, []).append(b_); nb.setdefault(b_, []).append(a_)
    start = min(nb, key=lambda i: abs(q[i, 0])); weg = [start]; vor = None; akt = start
    while True:
        w = [x for x in nb[akt] if x != vor]
        n = max(w, key=lambda i: q[i, 1]) if vor is None else w[0]
        if n == start or len(weg) > 400: break
        weg.append(n); vor, akt = akt, n
    weg = np.array(weg); ia = np.argmax(np.abs(q[weg, 0])); return weg if q[weg[:ia], 1].mean() > q[weg[ia:], 1].mean() else np.r_[weg[0], weg[:0:-1]]
def randstreifen(q, weg, c, n_):
    """Lidkante: vom sichtbaren Rand nach innen zur Kugel; im inneren Winkel breiter (Tränenkarunkel)"""
    p = q[weg]; innen = np.exp(-np.arange(len(weg))/3.)+np.exp(-(len(weg)-np.arange(len(weg)))/3.); s = np.sign(c[0]); R = [p]
    for t, tief in ((.45, .0004), (1., .0032)): R.append(p+(e((c+[0, 0, .006])-p)*(.0011+.0016*innen[:, None])*t)+np.array([0, 0, -1])*tief)
    k = len(weg); P = np.concatenate(R); i = np.arange(k); j = (i+1) % k; F = np.concatenate([np.stack([i+a*k, j+a*k, j+(a+1)*k, i+(a+1)*k], 1) for a in (0, 1)]); return P, F, np.tile(weg, 3)
def wimpern(q, weg, c, saat=3):
    """je Wimper ein schmaler, gebogener Streifen -> Punkte, Normalen, uv, Dreiecke, Randpunkt je Punkt, Weg je Punkt"""
    r = np.random.default_rng(saat); s = np.sign(c[0]); p = q[weg]; ia = np.argmax(np.abs(p[:, 0])); teile = (('oben', weg[:ia+1], 1), ('unten', np.r_[weg[ia:], weg[0]][::-1], -1)); PP, NN, UV, TT, RA, ZU = [], [], [], [], [], []; o = 0; K = 5
    for name, w, hoch in teile:
        l = q[w]; u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(l, axis=0), axis=1))]; u /= u[-1]; m = WIMPERN[name]; la, lb = WIMPERN['lang_'+name]
        for i in range(m):
            t = (i+r.uniform(.1, .9))/m; t = .10+.90*t if hoch > 0 else .22+.76*t; k = r.integers(0, 3) if hoch > 0 else 0; g = np.array([np.interp(t, u, l[:, a]) for a in range(3)]); wi = w[np.argmin(np.abs(u-t))]
            buesch = (np.round(t*m/4)/(m/4)-t)*6                                       # Spitzen treffen sich in Büscheln
            lang = np.interp(t, [0, .25, .75, 1], [la*.75, la, lb, lb*.88])*r.uniform(.72, 1.08); fach = np.interp(t, [0, .5, 1], [-.35, .10, .95])+buesch*.8+r.normal(0, .07)
            v0 = e(np.array([s*fach*.55, .30 if hoch > 0 else -.55, 1.])); ende = e(np.array([s*fach, hoch*(1.05 if hoch > 0 else .95), .62 if hoch > 0 else .45])); x = np.linspace(0, 1, K)[:, None]
            weg_ = g+[0, hoch*(.0001+.00035*k), .0007]+lang*(v0*(x-.5*x*x)+ende*.5*x*x+ende*.12*x**3); quer = e(np.cross(ende-v0*.5, [0, 0, 1.])) if abs(ende[2]) < .99 else np.array([1., 0, 0])
            quer = e(np.array([1., 0, 0])*s-e(ende)*(s*e(ende)[0])); br = WIMPERN['dick']*(1. if hoch > 0 else .62)*np.array([1, 1, .85, .6, .15])[:, None]
            PP.append(np.stack([weg_-quer*br/2, weg_+quer*br/2], 1).reshape(-1, 3)); NN.append(np.tile([0, .3*hoch, .95], (2*K, 1))); UV.append(np.stack([np.tile([0., 1.], K), np.repeat(x[:, 0], 2)], 1)); a = np.arange(K-1)*2+o
            TT.append(np.concatenate([np.stack([a, a+1, a+2], 1), np.stack([a+1, a+3, a+2], 1)])); RA.append(np.full(2*K, wi)); ZU.append(np.tile(g, (2*K, 1))); o += 2*K
    return [np.concatenate(z) for z in (PP, NN, UV, TT, RA, ZU)]
def lidschatten(pts, l):
    """weicher Schatten der Lider auf dem Augapfel (0 dunkel, 1 frei)"""
    ia = np.argmax(np.abs(l[:, 0])); o = l[:ia+1]; u = np.r_[l[ia:], l[:1]]; o, u = o[np.argsort(o[:, 0])], u[np.argsort(u[:, 0])]; yo, yu = np.interp(pts[:, 0], o[:, 0], o[:, 1]), np.interp(pts[:, 0], u[:, 0], u[:, 1]); x0, x1 = l[:, 0].min(), l[:, 0].max(); rand = np.minimum(pts[:, 0]-x0, x1-pts[:, 0])
    return np.clip((.38+.62*stufe(-.0005, .0045, yo-pts[:, 1]))*(.72+.28*stufe(-.0005, .0020, pts[:, 1]-yu))*(.55+.45*stufe(-.001, .006, rand)), .1, 1)
def wimpernbild(pfad):
    from PIL import Image
    x = np.abs(np.linspace(-1, 1, 32)); y = np.linspace(0, 1, 64)[:, None]; a = stufe(1., .35, x)[None]*(1-stufe(.55, 1., y)*.75); Image.fromarray((np.repeat(a[..., None], 3, 2)*255).astype(np.uint8)).save(pfad, quality=90)

def forme(q, weg, c, ort, wahl, ziel):
    """Lidrand auf die Mandelform aus den Bildern legen, Umgebung weich mitnehmen"""
    s = np.sign(c[0]); p = q[weg]; ia = np.argmax(np.abs(p[:, 0])); k = len(weg); soll = np.zeros((k, 2)); U = {}
    for name, ix in (('oben', np.arange(0, ia+1)), ('unten', np.r_[np.arange(ia, k), 0][::-1])):
        z = ziel[name]; z = z[np.argsort(z[:, 0])]; l = p[ix]; u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(l[:, :2], axis=0), axis=1))]; u /= u[-1]
        zu = np.r_[0, np.cumsum(np.linalg.norm(np.diff(z[:, :2], axis=0), axis=1))]; zu /= zu[-1]; soll[ix] = np.stack([ort[0]+s*np.interp(u, zu, z[:, 0]), ort[1]+np.interp(u, zu, z[:, 1])], 1)
    soll[:, 1] += AUGENWINKEL*stufe(.004, .014, (soll[:, 0]-c[0])*s); d = np.pad(soll-p[:, :2], ((0, 0), (0, 1))); d -= 0
    v = q[wahl]; nah = np.where((np.abs(v-c) < [.035, .028, .035]).all(1) & (v[:, 2] > c[2]-.004))[0]; D = np.linalg.norm(v[nah][:, None]-p[None], axis=2); m = D.min(1); w = 1/(D**2+(.0006+.35*m[:, None])**2)**1.5; w /= w.sum(1, keepdims=True)
    aus = q.copy(); aus[wahl[nah]] += (w@d)*stufe(.0190, .0, m)[:, None]; aus[weg] = p+d; return aus
