"""Kleidung aus dem Körper heraus schneidern: Hülle, Simulation, Zuschnitt, Bilder backen."""
from teile import *; import scipy.sparse as sp
from malen import stufe, raster, fuelle, rauschen3, poren
import scipy.ndimage as nd
def glaette(p, F, runden=5, st=.5, gew=None):
    n = len(p); i = np.concatenate([F[:, a] for a in range(F.shape[1])]*2); j = np.concatenate([np.roll(F, -1, 1)[:, a] for a in range(F.shape[1])]+[np.roll(F, 1, 1)[:, a] for a in range(F.shape[1])])
    A = sp.csr_matrix((np.ones(len(i)), (i, j)), (n, n)); A.data[:] = 1; A = sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(), 1))@A; g = st if gew is None else (st*gew)[:, None]
    for _ in range(runden): p = p+(A@p-p)*g
    return p
_br = np.where((REG == 2) & (P[:, 1] > 1.2) & (P[:, 1] < 1.4) & (P[:, 0] > .04))[0]; _sp = P[_br[np.argmax(P[_br][:, 2])]]; _fk = FLAECHEN[KOERPER[FLAECHEN].all(1)]
_ab = lambda c, r: np.exp(-(((np.abs(P[:, 0])-c[0])**2+(P[:, 1]-c[1])**2+(P[:, 2]-c[2])**2)/r**2)**2)
PUPPE = glaette(P, _fk, 160, .6, _ab(_sp, .040)*(REG == 2)); PUPPE = glaette(PUPPE, _fk, 120, .6, _ab([0, ORT['schenkelL'][1]-.075, .02], .085))
class Huelle:
    """Körperflächen einer Auswahl, mehrfach verfeinert; Stufe 0 = grob"""
    def __init__(s, wahl, stufen=2, grund=None):
        s.F = [FLAECHEN[wahl]]; s.FU = [FUV[wahl]]; s.uv = [np.stack([UV[:, 0], 1-UV[:, 1]], 1)]; M = sp.identity(len(P), format='csr'); s.M = [M]
        for _ in range(stufen):
            m, f = verfeinere(s.M[-1].shape[0], s.F[-1]); u, fu = verfeinere_uv(s.uv[-1], s.FU[-1]); s.M.append((m@s.M[-1]).tocsr()); s.F.append(f); s.uv.append(u); s.FU.append(fu)
        s.benutzt = [np.unique(f) for f in s.F]
    def p(s, k, q=None): return s.M[k]@(PUPPE if q is None else q)
    def kompakt(s, k):
        """nur benutzte Punkte: (nummern, neue Flächen)"""
        nr = s.benutzt[k]; um = np.full(s.M[k].shape[0], -1); um[nr] = np.arange(len(nr)); return nr, um[s.F[k]]
def schneide(p, T, f, extra):
    """Dreiecke entlang f = 0 abschneiden (f > 0 bleibt). extra = weitere Werte je Punkt (n,k). -> p, T, extra, Randkanten"""
    X = np.concatenate([p, extra], 1); fa = f[T]; pos = fa > 0; z = pos.sum(1); neu = [X]; nT = [T[z == 3]]; start = len(X); kanten = {}; rand = []
    def punkt(a, b):
        nonlocal start
        k = (min(a, b), max(a, b))
        if k not in kanten:
            t = f[a]/(f[a]-f[b]); neu.append((X[a]*(1-t)+X[b]*t)[None]); kanten[k] = start; start += 1
        return kanten[k]
    for i in np.where((z == 1) | (z == 2))[0]:
        t = T[i]; q = pos[i]
        if z[i] == 1:
            k = int(np.argmax(q)); a, b, c = t[k], t[(k+1) % 3], t[(k+2) % 3]; u, v = punkt(a, b), punkt(a, c); nT.append(np.array([[a, u, v]])); rand.append((u, v))
        else:
            k = int(np.argmin(q)); a, b, c = t[k], t[(k+1) % 3], t[(k+2) % 3]; u, v = punkt(a, b), punkt(a, c); nT.append(np.array([[u, b, c], [u, c, v]])); rand.append((v, u))
    X = np.concatenate(neu); T2 = np.concatenate(nT); nu, inv = np.unique(T2, return_inverse=True); um = np.full(len(X), -1); um[nu] = np.arange(len(nu)); X = X[nu]
    return X[:, :3], inv.reshape(-1, 3), X[:, 3:], [(um[a], um[b]) for a, b in rand if um[a] >= 0 and um[b] >= 0]
def linien(rand, p, eps=1e-5):
    """Randkanten zu geschlossenen Zügen verbinden (gleiche Orte zusammenfassen, z. B. an Bildnähten)"""
    o = np.round(p/eps).astype(int); _, kl = np.unique(o, axis=0, return_inverse=True); kl = kl.reshape(-1); nach = {}; ort = {}
    for a, b in rand:
        if kl[a] != kl[b]: nach[kl[a]] = kl[b]; ort[kl[a]] = p[a]; ort[kl[b]] = p[b]
    zuege = []
    while nach:
        s = next(iter(nach)); z = [s]
        while z[-1] in nach:
            n = nach.pop(z[-1])
            if n == s: break
            z.append(n)
        zuege.append(np.array([ort[k] for k in z]))
    return zuege

def spanne(b, n, F, d, runden=120, st=.55, gew=None, halten=None):
    """Stoff straff über den Körper spannen: glätten, aber nie näher als d an die Haut (überbrückt Mulden, wie echter Stoff)"""
    N = len(b); i = np.concatenate([F[:, a] for a in range(4)]*2); j = np.concatenate([np.roll(F, -1, 1)[:, a] for a in range(4)]+[np.roll(F, 1, 1)[:, a] for a in range(4)])
    A = sp.csr_matrix((np.ones(len(i)), (i, j)), (N, N)); A.data[:] = 1; A = sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(), 1))@A; d = np.broadcast_to(d, N); p = b+n*d[:, None]; p0 = p.copy(); g = (np.full(N, st) if gew is None else st*gew)[:, None]
    for _ in range(runden):
        p = p+(A@p-p)*g; t = ((p-b)*n).sum(1); fehlt = np.maximum(d-t, 0); p = p+n*fehlt[:, None]
        if halten is not None: p = p*(1-halten[:, None])+p0*halten[:, None]
    return p
class Bild:
    """Alles, was auf ein Kleidungs-Bild gebacken wird. Spielnetz (p, n, T, uv) -> Karten für Ort, Richtung, Rahmen"""
    def __init__(s, uv, T, werte, N):
        s.N = N; w, s.da = raster(uv, T, werte, N); s.w = fuelle(w, s.da)
    @staticmethod
    def neigung(P, da=None): return (np.roll(P, -1, 1)-np.roll(P, 1, 1))/2, (np.roll(P, -1, 0)-np.roll(P, 1, 0))/2
def normalbild(Pvoll, Pspiel, nspiel, da):
    """Neigungsbild: so gerechnet, wie der Shader es wieder auspackt (bildAchsen in stoffe.js)"""
    e_ = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
    fu, fv = Bild.neigung(Pvoll); nz = np.cross(fu, fv); gu, gv = Bild.neigung(Pspiel); sg = np.sign((np.cross(gu, gv)*nspiel).sum(-1, keepdims=True)); sg[sg == 0] = 1
    nz = e_(nz)*np.sign((nz*nspiel).sum(-1, keepdims=True)); T = sg*np.cross(gv, nspiel); B = sg*np.cross(nspiel, gu); m = 1/np.sqrt(np.maximum(np.maximum((T*T).sum(-1), (B*B).sum(-1)), 1e-20))[..., None]; T = T*m; B = B*m
    # nz = x T + y B + z n lösen (T, B liegen senkrecht zu n)
    tt, tb, bb = (T*T).sum(-1), (T*B).sum(-1), (B*B).sum(-1); a, b = (nz*T).sum(-1), (nz*B).sum(-1); det = np.maximum(tt*bb-tb*tb, 1e-6); x = (a*bb-b*tb)/det; y = (b*tt-a*tb)/det; z = np.maximum((nz*nspiel).sum(-1), .15)
    q = e_(np.stack([x, y, z], -1)); m = nd.binary_erosion(da, iterations=2); q[~m] = [0, 0, 1]
    ix = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); return q[tuple(ix)]
def hell_dunkel(h, da, weiten=(3, 9, 24), kraft=1.):
    """Schatten in Falten: Punkte, die tiefer liegen als ihre Umgebung, werden dunkler"""
    aus = np.zeros_like(h); g = da.astype(np.float32)
    for r in weiten:
        m = nd.gaussian_filter(h*g, r)/np.maximum(nd.gaussian_filter(g, r), 1e-3); aus += np.clip((m-h)/(r*.00035), -.5, 1)
    return np.clip(1-aus/len(weiten)*.9*kraft, .15, 1)
def grat(n, scharf=1.6): return (1-np.clip(np.abs(n)*1.7, 0, 1))**scharf      # Falten: schmaler Grat, breites Tal
def falten(q, entlang, quer, laenge, saat, okt=2):
    """Stauchfalten quer zur Achse y von q (n,3): entlang = Faltenabstand, laenge = wie weit eine Falte herumläuft"""
    v = rauschen3(q/np.array([1, 2, 1]), .06, saat+50, 2); a = q*np.array([1/laenge, 1/entlang, 1/quer]); a = a+np.stack([0*v, v*1.1, 0*v], -1); return grat(rauschen3(a, 1., saat, okt))
def bein(q):
    """Mitte des Beins in Höhe y, Abstand davon, Richtung (0 = vorn)"""
    y = q[..., 1]; s = np.sign(q[..., 0]); s = np.where(s == 0, 1, s); ys = [ORT['fussL'][1], ORT['schienbeinL'][1], ORT['schenkelL'][1]]; cx = np.interp(y, ys, [ORT[k][0] for k in ('fussL', 'schienbeinL', 'schenkelL')]); cz = np.interp(y, ys, [ORT['fussL'][2]+.005, ORT['schienbeinL'][2]-.018, ORT['schenkelL'][2]]); dx = q[..., 0]*s-cx; dz = q[..., 2]-cz; return np.arctan2(dx, dz), np.hypot(dx, dz)
def arm(q, s):
    """Lage am Arm: Weg ab Schulter (m), örtliche Koordinaten"""
    a, b, c = (ORT[k+s] for k in ('oberarm', 'unterarm', 'hand')); l1, l2 = np.linalg.norm(b-a), np.linalg.norm(c-b); u1 = (q-a)@DREH['oberarm'+s]; u2 = (q-b)@DREH['unterarm'+s]; t = stufe(-.03, .03, -((q-b)@((b-a)/l1+(c-b)/l2))/2*-1)[..., None]; w1 = -u1[..., 1]; w2 = l1-u2[..., 1]
    return (w1*(1-t[..., 0])+w2*t[..., 0]), np.stack([u1[..., 0]*(1-t[..., 0])+u2[..., 0]*t[..., 0], -(w1*(1-t[..., 0])+w2*t[..., 0]), u1[..., 2]*(1-t[..., 0])+u2[..., 2]*t[..., 0]], -1), l1, l2
