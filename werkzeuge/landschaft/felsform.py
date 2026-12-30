"""Felsen als Abstandsfunktion: gebrochene, geschichtete Blöcke. Daraus entstehen Netz und Texturen (siehe felsen.py)."""
import numpy as np, numba as nb
f8 = nb.float64
@nb.njit(fastmath=True, cache=True)
def wuerfel(x, y, z, s):
    h = (x*374761393 + y*668265263 + z*1274126177 + s*974634749) & 0xffffffff; h = ((h ^ (h >> 13))*1274126177) & 0xffffffff; h = ((h ^ (h >> 16))*2246822519) & 0xffffffff; return ((h ^ (h >> 15)) & 0xffffff)/16777216.0
@nb.njit(fastmath=True, cache=True)
def rau(x, y, z, s):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); a, b, c = x-i, y-j, z-k; a, b, c = a*a*a*(a*(a*6-15)+10), b*b*b*(b*(b*6-15)+10), c*c*c*(c*(c*6-15)+10); r = 0.
    for u in range(2):
        for v in range(2):
            for w in range(2): r += wuerfel(i+u, j+v, k+w, s)*(a if u else 1-a)*(b if v else 1-b)*(c if w else 1-c)
    return r*2-1
@nb.njit(fastmath=True, cache=True)
def fbm(x, y, z, s, n):
    r = 0.; a = .5
    for i in range(n): r += a*rau(x, y, z, s+i*7); x, y, z = x*2.03+5.1, y*2.03+1.7, z*2.03+9.2; a *= .5
    return r
@nb.njit(fastmath=True, cache=True)
def bruch(x, y, z, s):
    """Bruchstücke: jedes Stück hat eine eigene Höhe und Neigung; dazu der Abstand zum nächsten Riss"""
    i0, j0, k0 = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); f1 = f2 = 9.; h = 0.
    for i in range(i0-1, i0+2):
        for j in range(j0-1, j0+2):
            for k in range(k0-1, k0+2):
                dx, dy, dz = x-i-wuerfel(i, j, k, s), y-j-wuerfel(i, j, k, s+1), z-k-wuerfel(i, j, k, s+2); d = np.sqrt(dx*dx+dy*dy+dz*dz)
                if d < f1:
                    f2 = f1; f1 = d; h = wuerfel(i, j, k, s+3)*2-1+(dx*(wuerfel(i, j, k, s+4)-.5)+dy*(wuerfel(i, j, k, s+5)-.5)+dz*(wuerfel(i, j, k, s+6)-.5))*2.6
                elif d < f2: f2 = d
    return h, f2-f1
@nb.njit(fastmath=True, cache=True)
def weich(a, b, x):
    t = min(1., max(0., (x-a)/(b-a))); return t*t*(3-2*t)
@nb.njit(fastmath=True, cache=True)
def eine(px, py, pz, huelle, ebenen, zahl, achse, saat, fein):
    """fein 0 = nur die Form, 1 = mit Bruchkanten, 2 = mit Körnung. Liefert Abstand und Risstiefe."""
    # Raum leicht verbiegen, damit keine Kante wie mit dem Lineal gezogen ist
    wx, wy, wz = fbm(px*1.7, py*1.7, pz*1.7, saat+11, 3)*.10, fbm(px*1.7+7, py*1.7, pz*1.7, saat+12, 3)*.07, fbm(px*1.7, py*1.7+3, pz*1.7, saat+13, 3)*.10; x, y, z = px+wx, py+wy, pz+wz
    d = 9.; zweit = 9.
    for b in range(len(zahl)):
        m = -9.; zweite = -9.
        for e in range(zahl[b]):
            v = x*ebenen[b, e, 0]+y*ebenen[b, e, 1]+z*ebenen[b, e, 2]-ebenen[b, e, 3]
            if v > m: zweite = m; m = v
            elif v > zweite: zweite = v
        h = max(0., .035-(m-zweite))/.035; m += h*h*.0088      # Kanten minimal gebrochen
        if m < d: zweit = d; d = m
        elif m < zweit: zweit = m
    for k in range(len(huelle)): d = max(d, x*huelle[k, 0]+y*huelle[k, 1]+z*huelle[k, 2]-huelle[k, 3])
    fuge = 1-weich(.0, .05, zweit-d)      # dort, wo zwei Blöcke aufeinandertreffen
    d += fuge*.030
    # Schichtung: Lagen, die verschieden weit vorstehen
    t = (x*achse[0]+y*achse[1]+z*achse[2]); lage = t*5.2+fbm(x*1.1, y*1.1, z*1.1, saat+20, 2)*1.1; l = np.floor(lage); r = lage-l; v = wuerfel(int(l), 3, 5, saat+21); w = wuerfel(int(l)+1, 3, 5, saat+21); d += .060*((v+(w-v)*weich(.86, 1., r))-.5)*(.5+.8*wuerfel(int(np.floor(np.arctan2(z, x)*1.6)), int(l), 2, saat+22))
    riss = fuge*.6
    if fein >= 0:
        q = 1.35; h, k = bruch(x*3.0, y*3.0*q, z*3.0, saat+30); d -= h*.050; c = (1-weich(0., .07, k))*weich(-.1, .35, fbm(x*2, y*2, z*2, saat+31, 2)); d += c*.018; riss = max(riss, c*.8)
    if fein >= 1:
        h, k = bruch(x*7.5+wx*9, y*7.5*1.5+wy*9, z*7.5, saat+40); d -= h*.0165; c = (1-weich(0., .09, k))*weich(.05, .4, fbm(x*3, y*3, z*3, saat+41, 2)); d += c*.009; riss = max(riss, c*.8)
        # viele dünne Lagen
        u = lage*4.3+fbm(x*4, y*4, z*4, saat+45, 3)*1.4; m = np.floor(u); d += .010*(wuerfel(int(m), 7, 1, saat+46)-.5+.5*(u-m))*weich(-.25, .25, fbm(x*1.5, y*1.5, z*1.5, saat+47, 2))
    if fein >= 2:
        h, k = bruch(x*19+wx*20, y*19*1.4+wy*20, z*19, saat+50); d -= h*.0058; c = (1-weich(0., .10, k))*weich(0., .3, fbm(x*6, y*6, z*6, saat+51, 2)); d += c*.004; riss = max(riss, c*.6)
        d -= fbm(x*26, y*26, z*26, saat+60, 4)*.0075
    return d, riss
@nb.njit(parallel=True, fastmath=True, cache=True)
def feld(P, huelle, ebenen, zahl, achse, saat, fein):
    n = len(P); D = np.empty(n); R = np.empty(n)
    for i in nb.prange(n): D[i], R[i] = eine(P[i, 0], P[i, 1], P[i, 2], huelle, ebenen, zahl, achse, saat, fein)
    return D, R
class Fels:
    def __init__(s, saat, schlank=1., bloecke=9):
        r = np.random.default_rng(saat); s.saat = saat*100; kipp = np.radians(r.uniform(6, 18)); dreh = r.uniform(0, 6.28); s.achse = np.array([np.sin(kipp)*np.cos(dreh), np.cos(kipp), np.sin(kipp)*np.sin(dreh)])
        a = s.achse; b = np.cross(a, [np.cos(dreh+1.1), 0, np.sin(dreh+1.1)]); b /= np.linalg.norm(b); c = np.cross(a, b); M = np.stack([a, b, c]); E = np.zeros((bloecke, 14, 4)); Z = np.zeros(bloecke, int)
        for k in range(bloecke):
            # der erste Block ist der Kern, die anderen lehnen niedriger außen herum
            if k == 0: m = np.array([r.uniform(-.1, .1), .0, r.uniform(-.1, .1)]); g = np.array([.93, .56, .60])
            else: w = k*2.4+r.uniform(-.5, .5); R_ = r.uniform(.38, .66); h_ = r.uniform(.25, .80)*(1.25-R_); g = np.array([h_, r.uniform(.20, .40), r.uniform(.20, .40)]); m = np.array([np.cos(w)*R_, -.05+r.uniform(-.1, .15), np.sin(w)*R_])
            g[1:] *= schlank; L = []
            for ax, (dir_, gr) in enumerate(zip(M, g)):
                for v in (1, -1):
                    n = v*dir_+r.normal(0, .13 if ax else .20, 3); n[1] = max(n[1], .06+.22*r.random()) if ax else n[1]; n /= np.linalg.norm(n);   # Seiten laufen nach oben zusammen, nichts hängt über
                    L.append([*n, n@m+(1.5 if ax == 0 and v < 0 else gr*r.uniform(.85, 1.08))])
            for _ in range(7):      # schräge Abbrüche
                n = r.normal(0, 1, 3); n[1] = abs(n[1])*.9+.05; n /= np.linalg.norm(n); L.append([*n, n@m+(np.abs(M@n)*g).sum()*r.uniform(.60, .84)])
            Z[k] = len(L); E[k, :len(L)] = L
        # Grundform für alle Blöcke zusammen: ein Stumpf mit neun Seiten
        H = [];
        for k in range(9): w = k*.698+r.uniform(-.25, .25); q = r.uniform(.22, .62); H.append([np.cos(w)*np.cos(q), np.sin(q), np.sin(w)*np.cos(q), r.uniform(.78, .93)])
        s.H = np.array(H); s.E, s.Z = E, Z
    def __call__(s, P, fein=2): return feld(np.ascontiguousarray(P, float), s.H, s.E, s.Z, s.achse, s.saat, fein)
    def richtung(s, P, fein=2, h=.003):
        G = np.stack([s(P+v, fein)[0]-s(P-v, fein)[0] for v in np.eye(3)*h], 1); return G/np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-9)
