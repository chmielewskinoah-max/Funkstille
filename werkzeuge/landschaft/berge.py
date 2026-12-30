"""Baut die fernen Berge: berge.py <Zielordner> -> berge.bin (Gitter), berge.webp (Neigung, Schnee, Vertiefungen)"""
import numpy as np, sys, time, os, subprocess, tempfile; from PIL import Image; from scipy import ndimage as nd; from erosion import graben
t0 = time.time(); st = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def rau(shape, zelle, s):
    r = np.random.default_rng(s); f = np.zeros(shape); a = 1.; g = 0
    while zelle >= 2:
        q = r.random((int(shape[0]/zelle)+5, int(shape[1]/zelle)+5)); f += a*nd.map_coordinates(q, np.meshgrid(np.arange(shape[0])/zelle+1.3, np.arange(shape[1])/zelle+1.7, indexing='ij'), order=3, mode='nearest'); g += a; a *= .5; zelle /= 2.03
    return f/g*2-1
def berg(saat, N, hoehe=722., radius=800., seiten=5, spitz=1.15):
    """Quadrat von 2,3 Radien Kante; liefert Höhe in Metern"""
    r = np.random.default_rng(saat); dx = 2.3*radius/N; y, x = np.mgrid[0:N, 0:N]; x = (x+.5)/N*2.3-1.15; y = (y+.5)/N*2.3-1.15
    wx, wy = rau((N, N), N/4, saat+1)*.16, rau((N, N), N/4, saat+2)*.16; d = np.zeros((N, N)); w0 = r.uniform(0, 6.28)
    for i in range(seiten): w = w0+(i+r.uniform(-.35, .35))/seiten*6.2832; d = np.maximum(d, ((x+wx)*np.cos(w)+(y+wy)*np.sin(w))*r.uniform(.85, 1.2))
    h = np.clip(1.08-d, 0, 2)**spitz; h *= 1+.20*rau((N, N), N/6, saat+3)*st(0, .4, d); h = h/h.max()*hoehe; fest = np.hypot(x, y) > 1.12
    K = .018*np.exp(.9*rau((N, N), N/10, saat+4)); T = 1.0+1.0*st(-.3, .5, rau((N, N), N/9, saat+5))+.9*np.abs(rau((N, N), N/34, saat+15))+.5*rau((N, N), N/90, saat+16)
    h, A = graben(h, fest, dx, h/h.max()*.9, K, 4., .42, T, 70)
    # Gesteinsbänke: Stufen, die etwas schräg durch den Berg laufen
    B = 46.; t = h/B+x*5.2+y*2.6+rau((N, N), N/5, saat+6)*2.2; q = t-np.floor(t); h += (st(.35, 1, q)-q)*B*.40*st(.05, .3, h/h.max())*st(-.35, .35, rau((N, N), N/7, saat+7))
    h, A = graben(h, fest, dx, None, K, 1.2, .42, T*1.5, 8)
    return h, A, dx
def fein(h, dx, s, st_=1.):
    f = nd.zoom(h, 2, order=3); n = f.shape; g = 1-np.abs(rau(n, 26, s)); f += (g*3.4+rau(n, 9, s+1)*1.2)*st_*st(.5, 1.1, np.hypot(*np.gradient(nd.gaussian_filter(f, 2), dx/2))); return f, dx/2
def schnee(h, dx, s):
    """Wo Schnee liegt: auf flachen Stellen und in Rinnen, nicht auf Graten und steilen Wänden"""
    g0, g1 = np.gradient(h, dx); steil = np.hypot(g0, g1); weit = np.hypot(*np.gradient(nd.gaussian_filter(h, 9/dx), dx)); mulde = (nd.gaussian_filter(h, 11/dx)-h)/5.
    return st(-.16, .16, 1.34-(steil*.55+weit*.45)+np.clip(mulde, -1, 1)*.42+rau(h.shape, 40, s)*.24-g1/np.maximum(steil, .3)*.10)
def hang(s=5):
    """Der Berghang gegenüber: grobe Form aus hang.mjs (1 Punkt je Meter), dann Rinnen und Grate hineingraben"""
    o = tempfile.mkdtemp(); subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hang.mjs'), o], check=True); h = np.fromfile(o+'/hang_h.bin', 'f4').reshape(800, 512).astype(float); w = np.fromfile(o+'/hang_w.bin', 'f4').reshape(800, 512); h = nd.gaussian_filter(h, 3); alt = h.copy(); frei = st(1.1, 1.9, w); n = h.shape
    h += 26*rau(n, 60, s)*frei; fest = (w < 1.15) | (h < -105); fest[:, 0] = True
    K = .035*np.exp(1.*rau(n, 55, s+4)); T = 1.15+.9*st(-.3, .5, rau(n, 60, s+5))+.8*np.abs(rau(n, 18, s+15))+.4*rau(n, 7, s+16); U = .55*frei
    h, A = graben(h, fest, 1., U, K, 3., .42, T, 40); B = 19.; y, x = np.mgrid[0:800, 0:512]; t = h/B+x*.022-y*.012+rau(n, 100, s+6)*2.; q = t-np.floor(t); h += (st(.35, 1, q)-q)*B*.5*frei*st(-.35, .35, rau(n, 80, s+7))
    h, A = graben(h, fest, 1., None, K, 1.2, .42, T*1.6, 6); h = h*frei+alt*(1-frei)
    rand = st(.9, 1.15, w)*(1-st(1.7, 2.6, w)); return h*(1-rand)+nd.gaussian_filter(h, 7)*rand, A, 1.   # weicher Übergang zum Gletscher
def schatten(h, dx):
    """Vertiefungen sind dunkler (1 = frei, 0 = tief drin)"""
    a = np.ones_like(h)
    for r in (6, 22, 70): a *= 1-np.clip((nd.gaussian_filter(h, r/dx, mode='nearest')-h)/(r*.95)-.05, 0, .75)
    return a
def backe(auftrag):
    """Ein Berg: feines und grobes Gitter (Punkte in Metern) und sein Viertel des Bildes"""
    import fast_simplification as fs
    art, saat, viele = auftrag; h, A, dx = hang() if art == 'hang' else berg(saat, 512); n, m = h.shape; f, d2 = fein(h, dx, saat, .35 if art == 'hang' else 1.)
    g0, g1 = np.gradient(f, d2); l = 1/np.sqrt(1+g0**2+g1**2); B = np.stack([-g1*l*.5+.5, -g0*l*.5+.5, schnee(f, d2, saat), schatten(f, d2)], -1)
    B = np.stack([np.asarray(Image.fromarray(B[..., k].astype('f4')).resize((1024, 1024), Image.LANCZOS)) for k in range(4)], -1)
    y, x = np.mgrid[0:n, 0:m].astype(float); x = (x+.5)*dx; y = (y+.5)*dx; H = f.reshape(n, 2, m, 2).mean((1, 3))
    if art == 'hang':
        x += 140-.5; y += -490-.5; u = (x-165)/460; v = (290-y)/760; H = H-240*st(.86, 1, np.abs(v*2-1))-160*st(.88, 1, u); mitte = (x[0, 0]-.5, y[0, 0]-.5); hoch = 1.
    else: x -= m*dx/2; y -= n*dx/2; mitte = (-m*dx/2, -n*dx/2); hoch = float(H.max())
    P = np.stack([x, H, y], -1).reshape(-1, 3); k = np.arange(n*m).reshape(n, m); a, b, c, d = k[:-1, :-1].ravel(), k[:-1, 1:].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel(); T = np.concatenate([np.stack([a, c, b], 1), np.stack([b, c, d], 1)])
    T = T[(P[T][:, :, 1] > (-112 if art == 'hang' else 1)).any(1)]; netze = []
    for z in viele:
        v, t = fs.simplify((P/900).astype('f4'), T.astype('i4'), target_count=z, agg=6); v = np.asarray(v)*900; i, t = np.unique(t, return_inverse=True); v = np.asarray(v)[i]; t = t.reshape(-1, 3)
        q = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); t[q[:, 1] < 0] = t[q[:, 1] < 0][:, ::-1]; netze.append((v, t))
    return netze, B, [mitte[0], mitte[1], m*dx, n*dx, hoch]
# Art, Saat (Würfelzahl), Dreiecke fein und grob. Reihenfolge: Gipfel, Hang gegenüber, zwei Berge für die Ketten
AUFTRAEGE = [('berg', 24, (36000, 9000)), ('hang', 5, (46000, 12000)), ('berg', 37, (9000, 2600)), ('berg', 3, (9000, 2600))]
if __name__ == '__main__':
    from multiprocessing import get_context
    ziel = sys.argv[1]
    with get_context('spawn').Pool(4) as p: E = p.map(backe, AUFTRAEGE, 1)
    # Datei: Anzahl; je Berg [Punkte, Dreiecke] fein und grob, dazu 5 Kommazahlen (Ecke x, z, Breite, Tiefe, Höhe); dann Punkte (Kommazahlen) und Ecken
    kopf = b''; rest = b''; bild = np.zeros((4096, 2048, 3)); 
    for i, (netze, B, mass) in enumerate(E):
        a, b = (i//2)*1024, (i%2)*1024; bild[a:a+1024, b:b+1024] = B[..., :3]; bild[a+2048:a+3072, b:b+1024] = B[..., 3:]
        kopf += np.array([len(q) for n in netze for q in n], '<u4').tobytes()+np.array(mass, '<f4').tobytes()
        for v, t in netze:
            M = np.array([mass[0]-50, -400, mass[1]-50]); p = np.zeros((len(v), 4), '<u2'); p[:, :3] = np.round((v-M)/np.array([mass[2]+100, 1200, mass[3]+100])*65535); rest += p.tobytes()
            t = t.astype('<u2').tobytes(); rest += t+b'\0'*(-len(t) % 4); assert len(v) < 65536
    open(ziel+'/berge.bin', 'wb').write(np.array([len(E)], '<u4').tobytes()+kopf+rest)
    Image.fromarray((np.clip(bild, 0, 1)*255+.5).astype('u1')).save(ziel+'/berge.webp', quality=86, method=5)
    print({f: os.path.getsize(f'{ziel}/{f}')//1024 for f in ('berge.bin', 'berge.webp')}, [[len(n[1]) for n in e[0]] for e in E], round(time.time()-t0, 1))
