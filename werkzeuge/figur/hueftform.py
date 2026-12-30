"""Hose hinten etwas runder und voller (Wunsch des Nutzers, nach der eingezeichneten Linie). Wirkt auf Hose, Gurte und Karabiner gemeinsam."""
import numpy as np; from scipy.spatial import cKDTree
# Höhe der Mitte, Auslauf nach unten, Auslauf nach oben, Stärke nach hinten (alles in Metern)
WUELSTE = [(.880, .042, .050, .018), (.915, .035, .035, .0025)]
LANG = .012      # Kanten, die länger sind, werden geteilt
G = lambda x: np.exp(-x*x)
def feld(p):
    x, y, z = p.T; ax = np.abs(x); s = np.clip((.035-z)/.09, 0, 1); s = s*s*(3-2*s); f = sum(st*G((y-m)/np.where(y < m, u, o)) for m, u, o, st in WUELSTE)*s
    k = np.where(ax < .085, .62+.38*G((ax-.085)/.055), G((ax-.085)/.095)); return np.stack([np.sign(x)*f*.40*np.minimum(1, ax/.08), 0*f, -f*k], 1)
def anteil(W, NR): return W[:, [NR[n] for n in ('huefte', 'bauch', 'ruecken', 'schenkelL', 'schenkelR', 'schienbeinL', 'schienbeinR')]].sum(1)
def forme(p, n, W, NR):
    """Punkte verschieben und die Normalen passend mitdrehen"""
    p = np.asarray(p, float); g = anteil(W, NR)[:, None]; h = .002; q = p+feld(p)*g; J = np.stack([(p+e_+feld(p+e_)*g-q)/h for e_ in np.eye(3)*h], 2); m = np.einsum('nba,nb->na', np.linalg.inv(J), n); return q, m/np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
def glaette(p, n, W, NR, weit=.016, wie=.8):
    """Grobe Stofffalten an der Rundung ausbügeln (nur entlang der Normalen); die feinen bleiben in der Textur"""
    p, n = np.array(p, float), np.array(n, float); ax = np.abs(p[:, 0]); s = np.clip((-.03-p[:, 2])/.03, 0, 1)*G((p[:, 1]-.915)/.055)*(anteil(W, NR) > .6)*np.clip((.17-ax)/.05, 0, 1); i = np.where(s > .02)[0]; nah = np.where((anteil(W, NR) > .6) & (np.linalg.norm(n, axis=1) > .5))[0]; q, m = p.copy(), n.copy()
    # gleichmäßig verteilte Stützpunkte, sonst ziehen dicht vernetzte Falten zu stark
    zelle = np.unique(np.round(p[nah]/.004).astype(int), axis=0, return_index=True)[1]; nah = nah[zelle]; b = cKDTree(p[nah])
    for k, L in zip(i, b.query_ball_point(p[i], weit*2.2)):
        L = nah[L]; L = L[(n[L]@n[k]) > .3]
        if len(L) < 4: continue
        w = G(np.linalg.norm(p[L]-p[k], axis=1)/weit); r = (w@n[L]); r /= np.linalg.norm(r); q[k] += r*(((w@p[L])/w.sum()-p[k])@r)*wie*s[k]; m[k] = n[k]*(1-wie*s[k])+r*wie*s[k]; m[k] /= np.linalg.norm(m[k])
    return q, m
def verfeinere(p, n, t, NR, W, *mehr, runden=2):
    """Am Po mehr Dreiecke, und zwar auf einer runden Fläche statt auf geraden Kanten"""
    p, t = np.asarray(p, float), np.asarray(t); mehr = list(mehr)
    for _ in range(runden):
        drin = (p[:, 1] > .80) & (p[:, 1] < 1.03) & (p[:, 2] < .0) & (anteil(W, NR) > .6); K = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); K = K[drin[K].all(1)]; K = np.unique(K, axis=0); K = K[np.linalg.norm(p[K[:, 0]]-p[K[:, 1]], axis=1) > LANG]; a, b = K.T
        m = (p[a]+p[b])/2; ab = lambda i: m-((m-p[i])*n[i]).sum(1, keepdims=True)*n[i]; neu = m*.25+.75*(ab(a)+ab(b))/2; nn = n[a]+n[b]; nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
        nr = {(i, j): len(p)+k for k, (i, j) in enumerate(K.tolist())}; p = np.concatenate([p, neu]); n = np.concatenate([n, nn]); W = np.concatenate([W, (W[a]+W[b])/2]); mehr = [np.concatenate([v, (v[a]+v[b])/2]) for v in mehr]; T = []
        for d in t.tolist():
            for _d in range(3):      # so drehen, dass die Fälle unten passen
                k = [nr.get(tuple(sorted((d[i], d[(i+1) % 3])))) for i in range(3)]; z = sum(v is not None for v in k)
                if (z == 1 and k[0] is None) or (z == 2 and k[2] is not None): d = d[1:]+d[:1]
                else: break
            A, B, C = d; x, y, w = k; T += [[A, B, C]] if z == 0 else [[A, x, C], [x, B, C]] if z == 1 else [[x, B, y], [A, x, y], [A, y, C]] if z == 2 else [[A, x, w], [x, B, y], [w, y, C], [x, y, w]]
        t = np.array(T)
    return (p, n, t, W, *mehr)
