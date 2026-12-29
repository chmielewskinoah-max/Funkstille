"""Texturen: Punkte je Bildpunkt bestimmen, Muster in 3D, Normalen aus Höhen."""
import numpy as np, scipy.ndimage as nd
from scipy.spatial import cKDTree
def raster(uv, T, werte, n):
    """uv je Punkt (0..1, v nach unten), T Dreiecke, werte (Punkte x k) -> Bild n x n x k + Maske"""
    k = werte.shape[1]; aus = np.zeros((n, n, k), np.float32); da = np.zeros((n, n), bool); q = uv*n - .5
    a, b, c = q[T[:, 0]], q[T[:, 1]], q[T[:, 2]]
    fl = (b[:, 0]-a[:, 0])*(c[:, 1]-a[:, 1])-(c[:, 0]-a[:, 0])*(b[:, 1]-a[:, 1])
    lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int).clip(0, n-1); hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int).clip(0, n-1)
    for i in np.where(np.abs(fl) > 1e-9)[0]:
        x0, y0 = lo[i]; x1, y1 = hi[i]
        X, Y = np.meshgrid(np.arange(x0, x1+1), np.arange(y0, y1+1))
        w1 = ((X-a[i, 0])*(c[i, 1]-a[i, 1])-(c[i, 0]-a[i, 0])*(Y-a[i, 1]))/fl[i]; w2 = ((b[i, 0]-a[i, 0])*(Y-a[i, 1])-(X-a[i, 0])*(b[i, 1]-a[i, 1]))/fl[i]
        w0 = 1-w1-w2; m = (w0 >= -.01) & (w1 >= -.01) & (w2 >= -.01)
        if not m.any(): continue
        t = T[i]; aus[Y[m], X[m]] = w0[m, None]*werte[t[0]]+w1[m, None]*werte[t[1]]+w2[m, None]*werte[t[2]]; da[Y[m], X[m]] = True
    return aus, da
def fuelle(bild, da, weit=None):
    """Ränder nach außen verlängern, damit an Nähten nichts durchscheint"""
    ix = nd.distance_transform_edt(~da, return_distances=False, return_indices=True); return bild[tuple(ix)]
def rauschen3(p, groesse, saat=0, oktaven=4):
    """weiches Zufallsmuster in 3D, -1..1"""
    r = np.random.default_rng(saat); g = r.uniform(-1, 1, (32, 32, 32)).astype(np.float32); g = np.asarray(g); s = np.zeros(p.shape[:-1], np.float32); st = 0
    for o in range(oktaven):
        q = (p/groesse*2**o + o*7.3) % 32; q0 = np.floor(q); q = q-q0; q = q0+q*q*(3-2*q); s += nd.map_coordinates(g, np.moveaxis(q, -1, 0), order=1, mode='grid-wrap')*.5**o; st += .5**o
    return s/st*1.6
def poren(p, abstand, saat=0):
    """Abstand zum nächsten Zufallspunkt (in Poren-Abständen); p = (n,3) Meter"""
    q = p/abstand; r = np.random.default_rng(saat)
    ganz = np.unique(np.floor(q).astype(int), axis=0); alle = np.unique((ganz[:, None]+np.array(np.meshgrid([-1, 0, 1], [-1, 0, 1], [-1, 0, 1])).reshape(3, -1).T[None]).reshape(-1, 3), axis=0)
    pk = alle + r.uniform(0, 1, alle.shape); d, i = cKDTree(pk).query(q, k=2, workers=-1); return d, r.uniform(0, 1, len(pk))[i[:, 0]]
def abtasten(bild, uv):
    """Bild weich abtasten; uv (…,2) mit v nach unten"""
    h, w = bild.shape[:2]; y = uv[..., 1]*h-.5; x = uv[..., 0]*w-.5
    return np.stack([nd.map_coordinates(bild[..., k], [y, x], order=3, mode='nearest') for k in range(bild.shape[2])], -1)
def normal_aus_hoehe(h, tx, ty, da=None):
    """h in Metern, tx/ty = Meter je Bildpunkt in x und y"""
    gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))/(2*tx); gy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))/(2*ty)
    n = np.stack([-gx, -gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    if da is not None:
        m = nd.binary_erosion(da, iterations=2); n[~m] = [0, 0, 1]
    return n
def stufe(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
