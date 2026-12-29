"""Teile, die sich als aufgespanntes Tuch beschreiben lassen (Kapuze, Mütze, Rucksack …): Form als Funktion, Bild gleich mitgebacken."""
from kleid import *; from PIL import Image
class Atlas:
    def __init__(s, N): s.N = N; s.farbe = np.zeros((N, N, 3)); s.fein = np.zeros((N, N, 3)); s.fein[..., :2] = .5; s.fein[..., 2] = 1; s.farbe[:] = .03
    def dazu(s, form, rect, nu, nv, hoehe, farbe, rund=False, grob=None):
        """form(u, v) -> Orte; rect = (u0, v0, u1, v1) im Bild. Gibt Spielnetz p, n, T, uv, (u, v)"""
        def voll(u, v): return form(u, v)
        def norm(u, v, d=2e-3):
            a = form(u+d, v)-form(u-d, v); b = form(u, np.clip(v+d, 0, 1))-form(u, np.clip(v-d, 0, 1)); n = np.cross(a, b); l = np.linalg.norm(n, axis=-1, keepdims=True); return n/np.maximum(l, 1e-12)
        U, V = np.meshgrid(np.linspace(0, 1, nu+1), np.linspace(0, 1, nv+1), indexing='ij'); p = form(U, V); n = norm(U, np.clip(V, 4e-3, 1-4e-3)); i = np.arange((nu+1)*(nv+1)).reshape(nu+1, nv+1); F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); T = dreiecke(F)
        vz = np.einsum('ij,ij->i', np.cross(p.reshape(-1, 3)[T[:, 1]]-p.reshape(-1, 3)[T[:, 0]], p.reshape(-1, 3)[T[:, 2]]-p.reshape(-1, 3)[T[:, 0]]), n.reshape(-1, 3)[T].sum(1)).sum()
        if vz < 0: T = T[:, ::-1]
        r = np.array(rect); rand_ = 3/1024; uv = np.stack([r[0]+rand_+U*(r[2]-r[0]-2*rand_), r[1]+rand_+V*(r[3]-r[1]-2*rand_)], -1)
        if s.N:
            x0, y0, x1, y1 = np.round(r*s.N).astype(int); X, Y = np.meshgrid((np.arange(x0, x1)+.5)/s.N, (np.arange(y0, y1)+.5)/s.N); u = np.clip((X-r[0]-rand_)/(r[2]-r[0]-2*rand_), 0, 1); w = np.clip((Y-r[1]-rand_)/(r[3]-r[1]-2*rand_), 0, 1)
            Q = form(u, w); Nq = norm(u, np.clip(w, 4e-3, 1-4e-3)); h = hoehe(u, w, Q, Nq); da = np.ones(h.shape, bool); da[[0, 1, -1, -2]] = False; da[:, [0, 1, -1, -2]] = False; nb = normalbild(Q+Nq*h[..., None], Q, Nq, da); ao = hell_dunkel(h, np.ones(h.shape, bool), (3, 8, 20))
            s.fein[y0:y1, x0:x1] = np.stack([nb[..., 0]*.5+.5, nb[..., 1]*.5+.5, ao], -1); s.farbe[y0:y1, x0:x1] = farbe(u, w, Q, Nq, h)
        return p.reshape(-1, 3), n.reshape(-1, 3), T, uv.reshape(-1, 2), np.stack([U, V], -1).reshape(-1, 2)
    def speichere(s, stamm):
        if not s.N: return
        Image.fromarray((np.clip(s.fein, 0, 1)*255+.5).astype(np.uint8)).save(stamm+'-fein.webp', quality=86, method=5); Image.fromarray((np.clip(s.farbe, 0, 1)**(1/2.2)*255+.5).astype(np.uint8)).save(stamm+'-farbe.webp', quality=86, method=5)
