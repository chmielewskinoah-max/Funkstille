"""Nahtlose Kacheln: kacheln.py <Zielordner> -> schnee.webp, fels.webp und eisfall.webp (oben RGB, unten A als Graustufen)
schnee: R,G = Neigung, B = Körnung/Glitzer, A = Höhe      fels: R,G = Neigung, B = Höhlung (dunkel = Riss), A = Höhe"""
import numpy as np, numba as nb, sys, os; from PIL import Image; from scipy import ndimage as nd
AUS = sys.argv[1]; N = 1024; os.makedirs(AUS, exist_ok=True)
@nb.njit(cache=True)
def w(x, y, s): h = (x*374761393+y*668265263+s*974634749) & 0xffffffff; h = ((h ^ (h >> 13))*1274126177) & 0xffffffff; h = ((h ^ (h >> 16))*2246822519) & 0xffffffff; return ((h ^ (h >> 15)) & 0xffffff)/16777216.
@nb.njit(parallel=True, cache=True)
def rau(U, V, tx, ty, s):
    R = np.empty(U.shape)
    for a in nb.prange(U.shape[0]):
        for b in range(U.shape[1]):
            x, y = U[a, b]*tx, V[a, b]*ty; i, j = int(np.floor(x)), int(np.floor(y)); f, g = x-i, y-j; f = f*f*f*(f*(f*6-15)+10); g = g*g*g*(g*(g*6-15)+10)
            R[a, b] = (w(i % tx, j % ty, s)*(1-f)+w((i+1) % tx, j % ty, s)*f)*(1-g)+(w(i % tx, (j+1) % ty, s)*(1-f)+w((i+1) % tx, (j+1) % ty, s)*f)*g
    return R*2-1
def fbm(U, V, tx, ty, s, n, ab=.5):
    r = 0; a = 1; g = 0
    for i in range(n): r = r+a*rau(U, V, tx*2**i, ty*2**i, s+i); g += a; a *= ab
    return r/g
@nb.njit(parallel=True, cache=True)
def stuecke(U, V, tx, ty, s, neig):
    H = np.empty(U.shape); K = np.empty(U.shape)
    for a in nb.prange(U.shape[0]):
        for b in range(U.shape[1]):
            x, y = U[a, b]*tx, V[a, b]*ty; i0, j0 = int(np.floor(x)), int(np.floor(y)); f1 = f2 = 9.; h = 0.
            for i in range(i0-1, i0+2):
                for j in range(j0-1, j0+2):
                    p, q = i % tx, j % ty; dx = x-i-w(p, q, s); dy = y-j-w(p, q, s+1); d = np.sqrt(dx*dx+dy*dy)
                    if d < f1: f2 = f1; f1 = d; h = w(p, q, s+2)*2-1+(dx*(w(p, q, s+3)-.5)+dy*(w(p, q, s+4)-.5))*neig
                    elif d < f2: f2 = d
            H[a, b] = h; K[a, b] = f2-f1
    return H, K
st = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
V, U = np.mgrid[0:N, 0:N]/N; rand = np.random.default_rng(4)
g = lambda f, s: nd.gaussian_filter(f, s, mode='wrap')
def raus(name, h, b, staerke, q):
    dx, dy = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*staerke, (np.roll(h, -1, 0)-np.roll(h, 1, 0))*staerke; n = 1/np.sqrt(1+dx*dx+dy*dy); a = (h-np.percentile(h, .5))/(np.percentile(h, 99.5)-np.percentile(h, .5))
    o = np.stack([.5-.5*dx*n, .5-.5*dy*n, b], -1); B = np.concatenate([o, np.repeat(a[..., None], 3, 2)]); Image.fromarray((np.clip(B, 0, 1)*255+.5).astype('u1')).save(f'{AUS}/{name}.webp', quality=q, method=6); print(name, os.path.getsize(f'{AUS}/{name}.webp')//1024, 'KB', np.abs(o[..., :2]-.5).mean().round(3)); Image.fromarray((np.clip(.5-dx*n*.6-dy*n*.5, 0, 1)*255).astype('u1')).save(f'k_{name}.png')
# Gefrorener Wasserfall: übereinander hängende Zapfen und Wulste. Kachel etwa 4 m breit, 8 m hoch
@nb.njit(parallel=True, cache=True)
def vorhang(U, V, nx, ny, s, breit, lang):
    """Zapfen, die oben breit ansetzen und nach unten spitz auslaufen; der vorderste gewinnt"""
    H = np.zeros(U.shape)
    for a in nb.prange(U.shape[0]):
        for b in range(U.shape[1]):
            x, y = U[a, b]*nx, V[a, b]*ny; i0, j0 = int(np.floor(x)), int(np.floor(y))
            for i in range(i0-1, i0+2):
                for j in range(j0-3, j0+1):
                    p, q = i % nx, j % ny; t = (y-j-w(p, q, s+1))/(lang*(.45+.75*w(p, q, s+2)))
                    if t < 0 or t > 1: continue
                    r = breit*(.55+.75*w(p, q, s+3))*(1-t**1.6)**.7*min(1., .35+t*6); d = abs(x-i-.15-.7*w(p, q, s))/max(r, 1e-4)
                    if d < 1: H[a, b] = max(H[a, b], np.sqrt(1-d*d)*r*(1.3-.35*t)+(.10+.25*w(p, q, s+4))*min(1., t*9))
    return H
x1 = fbm(U, V, 3, 5, 300, 3)*.045; e1 = vorhang(U+x1, V, 9, 5, 310, .62, 1.9); e2 = vorhang(U+x1*.8+.05, V+.3, 20, 9, 320, .60, 2.0); e3 = vorhang(U+x1*.8, V, 44, 16, 330, .62, 2.4)
wulst = fbm(U, V, 4, 7, 340, 4, .5); ring = fbm(U, V, 10, 90, 345, 2)*.02; he = np.maximum(e1*1.0, e2*.62+.10)+e3*.16+wulst*.22+fbm(U, V, 30, 26, 350, 4)*.035+ring; he = g(he, 1.1)
raus('eisfall', he*.62, np.clip(.78+(he-g(he, 16))*1.5, .12, 1), 7.5, 82)
# Schnee: vom Wind gepresst. Kachel etwa 2,4 m
x1, y1 = fbm(U, V, 3, 3, 50, 3)*.05, fbm(U, V, 3, 3, 60, 3)*.05; u, v = U+x1, V+y1
rippel = fbm(u, v, 5, 14, 70, 3, .45); bein = 1-np.abs(fbm(u, v, 4, 9, 80, 3)); kruste, k = stuecke(u+fbm(U, V, 12, 12, 90, 3)*.02, v+fbm(U, V, 12, 12, 95, 3)*.02, 7, 11, 100, .9)
korn = g(rand.normal(0, 1, (N, N)), .8); korn /= korn.std(); klump = fbm(U, V, 40, 48, 110, 3, .6)
hs = rippel*.62+bein**3*.42+klump*.22+fbm(U, V, 14, 17, 115, 3)*.22+korn*.012
glitz = g(rand.random((N, N)), .55); glitz = (glitz-glitz.min())/np.ptp(glitz); raus('schnee', hs, glitz, 7.5, 80)
# Fels. Kachel etwa 3 m
x1, y1 = fbm(U, V, 4, 4, 10, 5, .55)*.06, fbm(U, V, 4, 4, 20, 5, .55)*.04; u, v = U+x1, V+y1; h1, k1 = stuecke(u, v, 4, 6, 200, 5.5); h2, k2 = stuecke(u+.3, v, 9, 15, 210, 6.5); h3, k3 = stuecke(u, v+.2, 24, 36, 220, 7.); h4, k4 = stuecke(u+.1, v+.4, 60, 84, 225, 7.)
L = v*13+fbm(U, V, 3, 3, 230, 4)*1.6; l = np.floor(L).astype(int) % 13; lag = rand.random(14)[l]+.8*(L-np.floor(L)); wo = fbm(U, V, 4, 4, 240, 3)
r1, r2, r3 = ((1-st(0, b, k))*st(a, a+.5, fbm(U, V, 6, 6, 250+i, 3)) for i, (k, a, b) in enumerate(((k1, -.1, .035), (k2, .0, .05), (k3, .05, .08)))); fein = fbm(U, V, 14, 18, 260, 6, .62); grat = 1-np.abs(fbm(u, v, 7, 10, 280, 5, .55))
hf = h1*.24+h2*.13+h3*.050+h4*.020+lag*.16*st(-.2, .4, wo)+fein*.20+grat*.38-r1*.16-r2*.08-r3*.04; hf = g(hf, .8); hoehl = np.clip(1-r1*.7-r2*.5-r3*.3, 0, 1)*np.clip(.80+(hf-g(hf, 14))*2.2, .2, 1); raus('fels', hf, hoehl, 7.0, 82)
A = Image.new('L', (1536, 768)); [A.paste(Image.open(f'k_{n}.png').resize((768, 768)), (768*i, 0)) for i, n in enumerate(('eisfall', 'fels'))]; A.save('k.jpg')
