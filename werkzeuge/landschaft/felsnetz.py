import numpy as np, xatlas, fast_simplification as fs; from skimage.measure import marching_cubes, label; from felsform import Fels
def netz(F, dreiecke, fein=1, n=110):
    a = np.linspace(-1.35, 1.35, n); b = np.linspace(-.95, 1.35, int(n*.85)); P = np.stack(np.meshgrid(a, b, a, indexing='ij'), -1); D = F(P.reshape(-1, 3), fein)[0].reshape(P.shape[:3]); l = label(D < 0); g = np.bincount(l.ravel()); g[0] = 0; D = np.where((l == g.argmax()) | (D >= 0), D, .01)
    v, t, _, _ = marching_cubes(D, 0.); v = v*[a[1]-a[0], b[1]-b[0], a[1]-a[0]]+[a[0], b[0], a[0]]; t = t[:, ::-1]
    v, t = fs.simplify(v.astype('f4'), t.astype('i4'), target_count=dreiecke, agg=5); t = np.asarray(t); v = np.asarray(v, float)
    # Dreiecke tief im Schnee weglassen
    t = t[~(v[t][:, :, 1] < -.85).all(1)]; k, i = np.unique(t, return_inverse=True); v = v[k]; t = i.reshape(-1, 3)
    if np.einsum('ij,ij->', v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])) < 0: t = t[:, ::-1]
    return v, t
def abwickeln(v, t, G, luft=4):
    at = xatlas.Atlas(); at.add_mesh(v.astype('f4'), t.astype('u4')); c = xatlas.ChartOptions(); c.max_cost = 8.; c.normal_deviation_weight = 1.2; c.roundness_weight = .01; c.straightness_weight = 3.; c.max_iterations = 3; p = xatlas.PackOptions(); p.resolution = G; p.padding = luft; p.bilinear = True; at.generate(c, p); m, i, uv = at[0]; return v[m], i.reshape(-1, 3).astype(int), uv*[at.width/max(at.width, at.height), at.height/max(at.width, at.height)], m
def raster(uv, t, G):
    """Welches Dreieck deckt welchen Bildpunkt? -> (Nummer oder -1, Anteile)"""
    import numba as nb
    return _raster(uv*G-.5, t, G)
import numba as nb
@nb.njit
def _raster(q, t, G):
    N = np.full((G, G), -1, np.int64); B = np.zeros((G, G, 3)); best = np.full((G, G), -9.)
    for k in range(len(t)):
        a, b, c = q[t[k, 0]], q[t[k, 1]], q[t[k, 2]]; f = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(f) < 1e-12: continue
        for y in range(max(0, int(min(a[1], b[1], c[1]))-1), min(G, int(max(a[1], b[1], c[1]))+3)):
            for x in range(max(0, int(min(a[0], b[0], c[0]))-1), min(G, int(max(a[0], b[0], c[0]))+3)):
                w1 = ((x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/f; w2 = ((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/f; w0 = 1-w1-w2; m = min(w0, w1, w2)
                if m > -.0001 or (m > -.12 and m > best[y, x]):
                    if m > best[y, x]: best[y, x] = m; N[y, x] = k; B[y, x, 0] = w0; B[y, x, 1] = w1; B[y, x, 2] = w2
    return N, B
