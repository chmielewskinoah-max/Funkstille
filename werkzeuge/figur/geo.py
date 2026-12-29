"""Bausteine für feste Teile: Rohre, Gurte, Kästen – und Formen aus Abstandsfunktionen (Marching Cubes)."""
import numpy as np
e = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def eckig(p, F, winkel=40):
    """Dreiecke/Vierecke mit scharfen Kanten: Punkte doppeln, wo die Fläche knickt -> p, n, T"""
    F = np.asarray(F); T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
    fn = np.cross(p[T[:, 1]]-p[T[:, 0]], p[T[:, 2]]-p[T[:, 0]]); fe = e(fn); ek = T.reshape(-1); fi = np.repeat(np.arange(len(T)), 3)
    o = np.argsort(ek, kind='stable'); ek_s, fi_s = ek[o], fi[o]; nn = np.zeros((len(ek), 3)); start = np.searchsorted(ek_s, np.arange(len(p)+1)); c = np.cos(np.radians(winkel))
    for v in range(len(p)):
        a, b = start[v], start[v+1]
        if a == b: continue
        f = fi_s[a:b]; m = (fe[f]@fe[f].T) > c; nn[o[a:b]] = m@fn[f]
    nn = e(nn); k = np.concatenate([p[ek], nn], 1).round(5); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); return p[ek][i], nn[i], inv.reshape(-1, 3)
class Sammler:
    """sammelt Teile mit Farbe (r, g, b linear, Glanz) und Knochengewichten"""
    def __init__(s): s.t = []
    def dazu(s, teil, farbe, W): p, n, T = teil; f = np.broadcast_to(np.asarray(farbe, float), (len(p), 4)); s.t.append((p, n, T, f, W(p) if callable(W) else np.broadcast_to(W, (len(p), np.shape(W)[-1])))); return s
    def fertig(s):
        o = 0; T = []
        for t in s.t: T.append(t[2]+o); o += len(t[0])
        return [np.concatenate([t[i] for t in s.t]) for i in (0, 1)]+[np.concatenate(T)]+[np.concatenate([t[i] for t in s.t]) for i in (3, 4)]
def rahmen(weg, zu=False, auf=None):
    """Laufrahmen entlang eines Wegs: Richtung t, Seite a, Höhe b (b folgt 'auf', wenn gegeben)"""
    w = np.asarray(weg, float); t = e(np.roll(w, -1, 0)-np.roll(w, 1, 0)) if zu else e(np.gradient(w, axis=0))
    if auf is not None: b = np.broadcast_to(np.asarray(auf, float), w.shape); b = e(b-t*(b*t).sum(-1, keepdims=True)); return t, np.cross(b, t), b
    a = np.zeros_like(w); x = np.cross(t[0], [0, 1, 0]); x = x if np.linalg.norm(x) > .1 else np.cross(t[0], [1, 0, 0]); a[0] = e(x)
    for i in range(1, len(w)): v = a[i-1]-t[i]*(a[i-1]@t[i]); a[i] = e(v)
    if zu:
        v = a[-1]-t[0]*(a[-1]@t[0]); v = e(v); w_ = np.arctan2(np.cross(a[0], v)@t[0], a[0]@v)      # Verdrehung verteilen
        for i in range(len(w)): c, s_ = np.cos(-w_*i/len(w)), np.sin(-w_*i/len(w)); a[i] = a[i]*c+np.cross(t[i], a[i])*s_
    return t, a, np.cross(t, a)
def ziehe(weg, umriss, zu=False, auf=None, deckel=True, winkel=40, mass=None):
    """Querschnitt (k,2) [Seite, Höhe] entlang des Wegs ziehen"""
    w = np.asarray(weg, float); t, a, b = rahmen(w, zu, auf); u = np.asarray(umriss, float); n, k = len(w), len(u); m = np.ones(n) if mass is None else mass
    p = (w[:, None]+a[:, None]*(u[None, :, 0:1]*m[:, None, None])+b[:, None]*(u[None, :, 1:2]*m[:, None, None])).reshape(-1, 3); i = np.arange(n if zu else n-1)[:, None]; j = np.arange(k)[None]
    A = i*k+j; B = i*k+(j+1) % k; C = ((i+1) % n)*k+(j+1) % k; D = ((i+1) % n)*k+j; F = np.stack([A, D, C, B], -1).reshape(-1, 4)
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); vz = np.sign(((u-u.mean(0))*np.stack([np.roll(u, -1, 0)[:, 1]-np.roll(u, 1, 0)[:, 1], -(np.roll(u, -1, 0)[:, 0]-np.roll(u, 1, 0)[:, 0])], 1)).sum())
    if not zu and deckel: q = np.arange(1, k-1); T = np.concatenate([T, np.stack([0*q, q, q+1], 1), np.stack([0*q, q+1, q], 1)+(n-1)*k])
    c = p-p.mean(0); vol = np.einsum('ij,ij->i', c[T[:, 0]], np.cross(c[T[:, 1]], c[T[:, 2]])).sum()      # Rauminhalt mit Vorzeichen: Flächen sollen nach außen zeigen
    if vol < 0: T = T[:, ::-1]
    return eckig(p, T, winkel)
def rohr(weg, r, zu=False, k=8, mass=None): w = np.arange(k)/k*2*np.pi; return ziehe(weg, np.stack([np.cos(w), np.sin(w)], 1)*r, zu, mass=mass, winkel=75)
def gurt(weg, auf, breite, dicke, zu=False, rund=.35): b, d, r = breite/2, dicke/2, min(dicke*rund, dicke*.49); return ziehe(weg, [[-b, -d], [b, -d], [b, d-r], [b-r, d], [-b+r, d], [-b, d-r]], zu, auf, winkel=30)
def kasten(m, a, r=.002, achsen=np.eye(3), unterteilt=2):
    """Quader mit runden Kanten; a = halbe Größe"""
    a = np.asarray(a, float); k = unterteilt; g = []
    s = np.concatenate([np.linspace(-1, 0, k+1)*0-1+np.linspace(0, 1, k+1)*0, []]); teile = [-a, a]; P = []; T = []; o = 0
    w = np.linspace(-1, 1, 2*(k+1)); w = np.r_[-np.cos(np.linspace(0, np.pi/2, k+1)), np.sin(np.linspace(0, np.pi/2, k+1))]     # je Seite: Rundung, ebenes Stück
    for ax in range(3):
        for sg in (1, -1):
            u, v = (ax+1) % 3, (ax+2) % 3; U, V = np.meshgrid(w, w, indexing='ij'); d = np.zeros(U.shape+(3,)); d[..., u] = U; d[..., v] = V; d[..., ax] = np.sqrt(np.maximum(1-U**2-V**2, 0))*sg
            l = np.linalg.norm(d, axis=-1, keepdims=True); d = d/np.maximum(l, 1e-9); kern = np.zeros_like(d); kern[..., u] = np.sign(U)*(a[u]-r); kern[..., v] = np.sign(V)*(a[v]-r); kern[..., ax] = sg*(a[ax]-r)
            q = kern+d*r; n = len(w); i = np.arange(n*n).reshape(n, n); F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); F = F if sg > 0 else F[:, ::-1]; P.append(np.concatenate([q.reshape(-1, 3), d.reshape(-1, 3)], 1)); T.append(np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])+o); o += n*n
    P = np.concatenate(P); A = np.asarray(achsen, float); return P[:, :3]@A.T+m, P[:, 3:]@A.T, np.concatenate(T)
def ring(m, achse, R, r, k=20, kr=8, streck=None):
    a = e(np.asarray(achse, float)); x = np.cross(a, [0, 1, 0]); x = e(x if np.linalg.norm(x) > .1 else np.cross(a, [1, 0, 0])); y = np.cross(a, x); w = np.arange(k)/k*2*np.pi; s = streck or (1, 1); return rohr(m+R*(np.cos(w)[:, None]*x*s[0]+np.sin(w)[:, None]*y*s[1]), r, True, kr)
# ---------- Abstandsfunktionen ----------
def weichmin(a, b, k): h = np.clip(.5+.5*(b-a)/k, 0, 1); return b*(1-h)+a*h-k*h*(1-h)
def s_kapsel(p, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float); d = b-a; t = np.clip(((p-a)@d)/(d@d), 0, 1); return np.linalg.norm(p-a-t[..., None]*d, axis=-1)-(ra+(rb-ra)*t)
def s_ellipsoid(p, m, r): r = np.asarray(r, float); q = (p-m)/r; k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q/r, axis=-1); return k0*(k0-1)/np.maximum(k1, 1e-9)
def s_kasten(p, m, h, r=0.): q = np.abs(p-m)-np.asarray(h, float)+r; return np.linalg.norm(np.maximum(q, 0), axis=-1)+np.minimum(q.max(-1), 0)-r
def aus_abstand(f, lo, hi, schritt, ziel=None, winkel=50, iso=0.):
    """Oberfläche f = 0 als Dreiecke; ziel = ungefähre Zahl der Dreiecke nach dem Vereinfachen"""
    from skimage.measure import marching_cubes; lo, hi = np.asarray(lo, float), np.asarray(hi, float); g = [np.arange(lo[i], hi[i]+schritt, schritt) for i in range(3)]; X = np.stack(np.meshgrid(*g, indexing='ij'), -1); d = f(X)
    v, T, _, _ = marching_cubes(d, iso, spacing=(schritt,)*3); v = v+lo
    if ziel and len(T) > ziel: v, T = vereinfache(v, T, ziel/len(T))
    h = schritt*.75; n = e(np.stack([f(v+[h, 0, 0])-f(v-[h, 0, 0]), f(v+[0, h, 0])-f(v-[0, h, 0]), f(v+[0, 0, h])-f(v-[0, 0, h])], -1)); fn = np.cross(v[T[:, 1]]-v[T[:, 0]], v[T[:, 2]]-v[T[:, 0]])
    if (fn*n[T].sum(1)).sum() < 0: T = T[:, ::-1]
    return v, n, T
def vereinfache(p, T, anteil):
    import bpy; from stoffsim import _netz; o = _netz('x', p, T); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = anteil; me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    q = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', q); me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('vertices', t); d = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(d); return q.reshape(-1, 3).astype(float), t.reshape(-1, 3)
