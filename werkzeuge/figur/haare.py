"""Maras Haare: Strähnen als schmale Bänder über den Kopf gelegt, dazu Pferdeschwanz und lose Strähnen."""
import numpy as np, scipy.ndimage as nd
from malen import stufe
e = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def bild(pfad, N=1024, saat=5):
    """8 Spalten Strähnen: 0-3 dicht, 4-5 locker, 6-7 einzelne Haare. Wurzel oben, Spitze unten"""
    from PIL import Image
    r = np.random.default_rng(saat); g = 2; W = N//8*g; H = N*g; hell = np.zeros((H, N*g), np.float32); al = np.zeros((H, N*g), np.float32); y = np.arange(H)/H
    for s in range(8):
        anz = [150, 150, 135, 135, 60, 48, 13, 8][s]; art = 0 if s < 4 else 1 if s < 6 else 2
        reihen = r.permutation(anz)
        for k in reihen:
            b = r.uniform(.05, .95) if art < 2 else r.uniform(.2, .8); klump = np.round(b*6)/6
            zieh = stufe(.25, 1., y)*r.uniform(0, .75)*(1 if art == 0 else .6); x = b+(klump-b)*zieh
            x = x+.030*np.sin(y*r.uniform(3, 9)+r.uniform(0, 6))*(.3+y)*(1+art*.8)+.008*np.sin(y*r.uniform(14, 30)+r.uniform(0, 6))
            ende = r.uniform(.70, 1.) if art == 0 else r.uniform(.5, .98); anf = r.uniform(0, .07)**1.0 if art < 2 else 0
            breite = r.uniform(1.1, 2.3)*g*(1-stufe(ende-.35, ende, y))*stufe(anf-.02, anf+.05, y)*(.6 if art == 2 else 1)+.15; da = (y < ende) & (y >= anf); h = r.beta(2.2, 2.6)*.9+.05
            xs = s*W+4*g+x*(W-8*g); x0 = np.floor(xs).astype(int); yi = np.where(da)[0]
            for o in range(-3, 4):
                xi = x0[yi]+o; d = np.abs(xi+.5-xs[yi]); c = np.clip(breite[yi]/2+.5-d, 0, 1); ok = (c > 0) & (xi >= s*W) & (xi < (s+1)*W)
                yy, xx, cc = yi[ok], xi[ok], c[ok]; form = 1-.45*(d[ok]/(breite[yy]/2+.5))**2
                hell[yy, xx] = hell[yy, xx]*(1-cc)+(h*form)*cc; al[yy, xx] = np.maximum(al[yy, xx], cc)
    al = al.reshape(N, g, N, g).mean((1, 3)); hell = hell.reshape(N, g, N, g).mean((1, 3)); hh = np.where(al > .02, hell/np.maximum(al, .02), 0)
    ix = nd.distance_transform_edt(al < .3, return_distances=False, return_indices=True); hh = hh[tuple(ix)]; v = (np.clip(hh, 0, 1)*255).astype(np.uint8)
    Image.fromarray(np.stack([v, v, v, (np.clip(al*1.25, 0, 1)*255).astype(np.uint8)], -1)).save(pfad, quality=80, exact=True, method=5)
class Kopfform:
    def __init__(s, baum, mitte):
        from mathutils import Vector
        s.c = mitte; s.baum = baum; nt, np_ = 48, 96; R = np.zeros((nt, np_))
        for i in range(nt):
            t = (i+.5)/nt*np.pi
            for j in range(np_):
                f = j/np_*2*np.pi; d = np.array([np.sin(t)*np.sin(f), np.cos(t), np.sin(t)*np.cos(f)]); o = mitte+d*.35; h = baum.ray_cast(Vector(o), Vector(-d), .35)
                R[i, j] = .35-h[3] if h[0] is not None else .09
        # Ohren und Nase glätten: Ausreißer nach außen weg
        R = np.minimum(R, nd.median_filter(R, (9, 13), mode='wrap')+.001); s.R = nd.gaussian_filter(R, 1.3, mode=('nearest', 'wrap'))
    def r(s, d):
        t = np.arccos(np.clip(d[..., 1], -1, 1))/np.pi*s.R.shape[0]-.5; f = (np.arctan2(d[..., 0], d[..., 2])/(2*np.pi) % 1)*s.R.shape[1]
        return nd.map_coordinates(np.concatenate([s.R, s.R[:, :3]], 1), [t.clip(0, s.R.shape[0]-1), f], order=1)
    def vorn(s, x, y, hoch):
        """Punkt auf dem Gesicht, von vorn gesehen bei (x, y)"""
        from mathutils import Vector
        for k in range(12):
            h = s.baum.ray_cast(Vector((x, y, .3)), Vector((0, 0, -1)), .4)
            if h[0] is not None and h[0][2] > -.005: break
            x *= .97
        p = np.array(h[0]); n = e((p-s.c)*[1, .4, 1]); return p+n*hoch
    def punkt(s, d, hoch): d = e(d); return s.c+d*(s.r(d)+hoch)[..., None]
class Band:
    def __init__(s): s.p = []; s.n = []; s.uv = []; s.f = []; s.h = []; s.farbe = []; s.t = []; s.o = 0
    def dazu(s, weg, quer, breite, spalte, hohl, ton, vl=(0, 1), rundung=None):
        """weg (k,3), quer (k,3) Breitenrichtung, breite (k)"""
        k = len(weg); quer = e(quer); q = quer*breite[:, None]/2; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(weg, axis=0), axis=1))]; l /= l[-1]
        tang = e(np.gradient(weg, axis=0)); nn = e(np.cross(quer, tang)); 
        if rundung is not None: nn = np.where((nn*rundung).sum(1, keepdims=True) < 0, -nn, nn); nn = e(nn*.45+rundung*.55)
        p = np.stack([weg-q, weg+q], 1).reshape(-1, 3); s.p.append(p); s.n.append(np.repeat(nn, 2, 0)); w = 1/8; v = vl[0]+(vl[1]-vl[0])*l
        s.uv.append(np.stack([np.stack([np.full(k, spalte*w+.004), v], 1), np.stack([np.full(k, (spalte+1)*w-.004), v], 1)], 1).reshape(-1, 2)); s.h.append(np.repeat(np.broadcast_to(hohl, k), 2)); s.farbe.append(np.repeat(np.broadcast_to(ton, k), 2)); s.t.append(np.repeat(l, 2))
        i = np.arange(k-1)*2+s.o; s.f.append(np.stack([i, i+1, i+3, i+2], 1)); s.o += 2*k
    def fertig(s): return [np.concatenate(x) for x in (s.p, s.n, s.uv, s.f, s.h, s.farbe, s.t)]
def haaransatz(p, auge):
    """> 0 = hier wachsen Haare (Meter bis zum Ansatz, grob)"""
    x, y, z = np.abs(p[..., 0]), p[..., 1]-auge[1], p[..., 2]
    # Stirn: oben in der Mitte 6,3 cm über den Augen, zur Schläfe hin tiefer; davor Gesicht
    vorn = np.interp(x, [0, .02, .042, .058, .066, .074], [.068, .066, .052, .026, .000, -.018]); a = np.where(z > .045, y-vorn, 1)
    seite = np.where((z <= .045) & (z > .012), y+.012-(.045-z)*.2, 1)                     # Schläfe bis zum Ohr
    hinten = np.where(z <= .012, y+np.interp(z, [-.09, -.05, -.01, .012], [.062, .058, .035, .012]), 1)
    return np.minimum(np.minimum(a, seite), hinten)
def baue(kopf, auge, knoten, saat=7, mini=False):
    from scipy.interpolate import CubicSpline
    r = np.random.default_rng(saat); B = Band(); ay = auge[1]; dk = e(knoten-kopf.c); j = lambda b: r.normal(0, b)
    welle = lambda t, amp: amp*(np.sin(t*r.uniform(3, 8)+r.uniform(0, 6))*.7+np.sin(t*r.uniform(9, 17)+r.uniform(0, 6))*.3)
    def lege(D, hoch, breite, sp, hohl, ton, k=12, v=(0, .8), zum_knoten=True, kipp=.25, wild=.0010):
        """Strähne über Richtungen D (vom Kopfmittelpunkt aus) mit Höhen über der Haut"""
        D = np.array(D, float); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(D, axis=0), axis=1))]; u /= u[-1]; t = np.linspace(0, 1, k)
        weg = e(CubicSpline(u, D)(t)); h = np.interp(t, u, hoch); h = np.maximum(h+welle(t, wild*2)*np.minimum(t*6, 1), .0008); P = kopf.punkt(weg, h)
        quer0 = e(np.cross(np.gradient(P, axis=0), P-kopf.c)); P = P+quer0*(welle(t, wild*2.2)*np.minimum(t*4, 1))[:, None]
        if zum_knoten:
            ende = knoten+e((P[-1]-knoten)*[1, 1, .3])*.007+[0, 0, .004]; mz = stufe(.70, 1, t)[:, None]; P = P*(1-mz)+(ende+(P-P[-1])*.35)*mz
        rn = e(P-kopf.c); quer = e(np.cross(np.gradient(P, axis=0), rn)); w = r.normal(0, kipp)+r.normal(0, kipp)*t; quer = quer*np.cos(w)[:, None]+rn*np.sin(w)[:, None]
        br = np.interp(t, [0, .12, .6, 1], [.7, 1, 1, .45])*breite
        B.dazu(P, quer, br, sp, np.clip(np.interp(t, [0, .85, 1], [1, .95, .5])*hohl, 0, 1), ton*(1+.10*t), v, rn)
    richt = lambda x, y, z: e(np.array([x, y+ay-kopf.c[1], z-kopf.c[2]]))
    # ---- 1. dichte Unterlage: vom Ansatz nach hinten zum Haargummi ----
    w = []; rand = []
    while len(w) < 560 or len(rand) < 230:
        d = e(r.normal(size=3)); p = kopf.punkt(d[None], np.zeros(1))[0]; a = haaransatz(p, auge)
        if a > .003 and np.linalg.norm(p-knoten) > .022 and len(w) < 560: w.append((d, p, 0))
        if 0 < a < .009 and p[2] > -.05 and len(rand) < 230: rand.append((d, p, 1))
    for d0, p0, am_rand in w+rand:
        s = np.sign(p0[0]) or 1.; oben = stufe(.03, .08, p0[1]-ay); om = np.arccos(np.clip(d0@dk, -1, 1)); lage = r.uniform()
        q = lambda t: e((np.sin((1-t)*om)*d0+np.sin(t*om)*dk)/max(np.sin(om), .05)+s*oben*np.array([.55, -.08, .05])*np.sin(np.pi*t**.8)*(1-t)**.5*np.interp(abs(p0[0]), [0, .03, .07], [1, .7, .2]))
        vol = np.interp(oben, [0, 1], [.004, .015]); D = [d0, q(.25), q(.5), q(.75), dk]
        lege(D, [.0008, .002+vol*(.3+.6*lage), .003+vol*(.4+.8*lage), .003+vol*.6*lage, .002], r.uniform(.008, .016)*(.65 if am_rand else 1), int(r.integers(2, 6)) if am_rand else int(r.integers(0, 4)), .40+.35*lage+.1*oben, r.uniform(.75, 1.0))
    # ---- 2. Vom Mittelscheitel locker über die Schläfen und Ohren nach hinten ----
    for i in range(290):
        s = 1 if i % 2 else -1; p = r.uniform()**1.25; lage = r.uniform(); tief = r.uniform()**1.3*(1-.75*p)          # p: 0 = Stirn, 1 = Wirbel
        st = richt(s*(-.0008+.0035*r.uniform()), .071+.030*np.sin(p*1.9)+j(.001), .078-.120*p)
        v_ = (1-p)**2                                                                                      # v_ = ganz vorn: folgt der Stirn nach unten
        a = richt(s*(.034-.010*v_), .056+.036*p-.006*tief-.004*v_, .074-.115*p); m_ = richt(s*(.056-.012*v_+.004*p), .040+.040*p-.020*tief*v_-.010*v_, .056-.105*p+.014*v_); b = richt(s*(.070-.002*p), .022+.040*p-.034*tief, .030-.090*p); c = richt(s*(.060-.010*p), .020+.026*p-.022*tief, -.040-.040*p)
        h = .006+.013*lage; lege([st, a, m_, b, c, dk], [.003+.003*lage, h, h, h+.003, h*.9, .003], r.uniform(.007, .013), int(r.integers(0, 6)), .70+.32*lage, r.uniform(.75, 1.25), k=15, wild=.0016, kipp=.35)
    # ---- 3. feine, abstehende Härchen ----
    for i in range(130):
        s = 1 if i % 2 else -1; p = r.uniform(-.1, 1.1); st = richt(s*(.002+.05*r.uniform()**2), .070+.030*np.sin(max(p, 0)*1.9)-.01*r.uniform(), .070-.125*p); b = richt(s*r.uniform(.045, .078), r.uniform(.0, .075), .05-.10*p-.02*r.uniform()); c = richt(s*r.uniform(.02, .07), r.uniform(.0, .06), -.06-.03*r.uniform())
        lege([st, e(st+b), b, e(b+c), c], np.array([.006, .016, .018, .020, .022])+np.r_[0, np.cumsum(r.uniform(-.002, .006, 4))], r.uniform(.007, .013), 7 if i % 3 else 6, 1., r.uniform(1.1, 1.5), v=(0, 1), zum_knoten=False, wild=.003, kipp=.6)
    ab_lose = B.o
    # ---- 4. lose Strähnen, die das Gesicht einrahmen ----
    def locke(punkte, breite, sp, ton, k=16, hohl=1.):
        pk = np.array(punkte); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pk, axis=0), axis=1))]; u /= u[-1]; tt = np.linspace(0, 1, k); P = CubicSpline(u, pk)(tt)
        P = P+np.stack([welle(tt, .0022), 0*tt, welle(tt, .0022)], 1)*tt[:, None]
        innen = e(P-kopf.c); quer = e(np.cross(np.gradient(P, axis=0), innen)); dreh = r.normal(0, .3)+r.normal(0, .7)*tt
        quer = quer*np.cos(dreh)[:, None]+innen*np.sin(dreh)[:, None]; B.dazu(P, quer, np.interp(tt, [0, .2, .7, 1], [.6, 1, .8, .5])*breite, sp, hohl, np.interp(tt, [0, 1], [1., 1.5])*ton, (0, 1), innen)
    auf = lambda s, x, y, z, h: kopf.punkt(richt(s*x, y, z)[None], np.array([h]))[0]
    def rahmen_(s, u, h, lang, aussen, br, sp, ton, wild=1.):
        """Strähne vom Scheitel über die Schläfe, an Braue und Wange vorbei bis zum Hals; u: 0 = weit im Gesicht, 1 = am Ohr"""
        w = wild; v = lambda x, y, h_: kopf.vorn(s*x, ay+y, h_)
        u0 = min(max(u, 0), 1); P = [auf(s, .001+.004*u0, .077+.006*u0, .070-.018*u0, .005), v(.021+.011*u+j(.0015*w), .0625+.002*u+j(.0015*w), h*.8+.005), v(.041+.011*u+j(.002*w), .038+j(.003*w), h+.002), v(.0535+.010*u+j(.002*w), .004+j(.003*w), h+.002), v(.0585+.008*u+j(.002*w), -.030+j(.004*w), h+.004+aussen*.4)]
        P += [P[-1]+[s*(.001+aussen+j(.003*w)), -.030-.010*lang, -.003+j(.004*w)]]; P += [P[-1]+[s*(-.004+j(.005*w)), -.024-.030*lang, .002+j(.006*w)]]
        locke(P if lang > .45 else P[:-1], br, sp, ton, k=18, hohl=.9+.1*u)
    for s in (1, -1):
        for i in range(13): u = i/12; rahmen_(s, .05+1.25*u, .005+.004*r.uniform(), r.uniform(.5, 1.1), r.uniform(-.002, .006), r.uniform(.009, .014), int(r.integers(2, 6)), r.uniform(.85, 1.15), .7)      # tragende Strähnen
        for i in range(26): rahmen_(s, r.uniform(.0, 1.3), .004+.008*r.uniform(), r.uniform(.2, 1.3), r.uniform(-.004, .012), r.uniform(.007, .012), int(r.integers(4, 7)), r.uniform(.9, 1.3), 1.5)
        for i in range(20): rahmen_(s, r.uniform(-.30, 1.), .004+.012*r.uniform(), r.uniform(.1, 1.4), r.uniform(-.006, .018), r.uniform(.009, .014), int(r.integers(6, 8)), r.uniform(1.0, 1.5), 2.4)   # einzelne Haare
    ohne_zopf = B.o
    # ---- 5. Pferdeschwanz: voll, leicht gewellt, unregelmäßige Spitzen ----
    achse = np.array([[0, 0, 0], [-.004, .006, -.026], [-.010, -.030, -.046], [-.018, -.105, -.045], [-.026, -.195, -.030], [-.032, -.290, -.012], [-.034, -.370, .002]])+knoten
    cs = CubicSpline(np.linspace(0, 1, 7), achse); kz = 18; tz = np.linspace(0, 1, kz); A = cs(tz); tan = e(cs(tz, 1)); q1 = e(np.cross(tan, np.array([1., 0, .0]))); q2 = np.cross(tan, q1)
    if not mini:
        for i in range(150):
            ph = r.uniform(0, 2*np.pi); rr = np.sqrt(r.uniform(.05, 1)); fein = i % 5 == 0; lang = r.uniform(.62, 1.); tt = tz*lang
            rad = np.interp(tt, [0, .04, .12, .45, .8, 1], [.008, .011, .023, .033, .026, .012])*rr*(1.45 if fein else 1); phi = ph+.9*tt*r.uniform(-.4, .8)+.30*np.sin(tt*7+r.uniform(0, 6))
            I = lambda M: np.stack([np.interp(tt, tz, M[:, c]) for c in range(3)], 1); a1, a2, ac = I(q1), I(q2), I(A); aussen = a1*np.cos(phi)[:, None]+a2*np.sin(phi)[:, None]; P = ac+aussen*rad[:, None]*np.array([1.15, 1, .85])
            P = P+np.stack([welle(tt, .006), 0*tt, welle(tt, .005)], 1)*np.minimum(tt*3, 1)[:, None]; quer = np.cross(I(tan), aussen); kp = r.normal(0, .5)+r.normal(0, .5)*tt; quer = e(quer)*np.cos(kp)[:, None]+aussen*np.sin(kp)[:, None]
            B.dazu(P, quer, np.interp(tz, [0, .1, .6, 1], [.008, .016, .018, .010])*r.uniform(.8, 1.3), int(r.integers(6, 8)) if fein else int(r.integers(0, 6)), np.clip(.30+.75*rr, 0, 1), r.uniform(.8, 1.15)*np.interp(tt, [0, .4, 1], [.95, 1.2, 1.7]), (0, 1), aussen)
    return B.fertig(), (ab_lose, ohne_zopf)

def offen(kopf, auge, koerper, saat=12, berg=False):
    """Offenes, leicht gewelltes Haar: vom Mittelscheitel und vom Haaransatz über die Schläfen auf die Schultern.
    koerper = Suchbaum von Haut (und Schal), dort geht kein Haar hindurch. berg=True: nur was unter der Mütze herausschaut"""
    from scipy.interpolate import CubicSpline; from mathutils import Vector
    r = np.random.default_rng(saat); B = Band(); ay = auge[1]; kc = kopf.c; richt = lambda x, y, z: e(np.array([x, y+ay-kc[1], z-kc[2]]))
    welle = lambda t, amp: amp*(np.sin(t*r.uniform(5, 9)+r.uniform(0, 6))*.7+np.sin(t*r.uniform(11, 20)+r.uniform(0, 6))*.3)
    def weg_vom_koerper(P, ab, k0):
        for i in range(k0, len(P)):
            h = koerper.find_nearest(Vector(P[i]), .09)
            if h[0] is None: continue
            o, n = np.array(h[0]), np.array(h[1]); d = (P[i]-o)@n
            if d < ab and np.linalg.norm(P[i]-o) < .085: P[i] = P[i]+n*(ab-d)
        return P
    def am_kopf(az, y, h):
        """Punkt am Kopf in Richtung az (0 vorn, 90 Seite, 180 hinten) auf Höhe y über den Augen"""
        f = np.radians(az); return richt(s_[0]*np.sin(f)*.078, y, .008+np.cos(f)*.080), h
    s_ = [1]
    def straehne(s, wurzel, az, hoch, lang, breite, sp, ton, wild=1., k=20, ab=.008, vorn=False, unten=None):
        """wurzel = Richtung der Haarwurzel; az = wo die Strähne an Schläfe, Ohr und Kiefer vorbeifällt (3 Winkel); hoch = Abstand vom Kopf"""
        s_[0] = s; D = [wurzel]; H = [.0025]; a0 = am_kopf(az[0], .052, 0)[0]; D.append(e(wurzel*.55+a0*.45+[0, .05, 0])); H.append(hoch[0]*.75+.002)
        for a_, y, h in zip(az, (.050, .016, -.026), hoch): D.append(am_kopf(a_, y, 0)[0]); H.append(h)
        P = [kopf.punkt(d[None], np.array([h]))[0] for d, h in zip(D, H)]; u = P[-1]
        if unten is None: unten = np.array([s*(.070+.026*r.uniform()), -.262, .078+.018*r.uniform()]) if vorn else np.array([u[0]*r.uniform(1.05, 1.35), -.285, u[2]*1.05-.030])
        ziel = unten+[0, ay, 0]
        for t_ in ((.32, .64, 1.) if lang > .7 else (.40, .85)): P.append(u+(ziel-u)*np.array([t_**1.3, t_*lang, t_**1.2])+r.normal(0, .0045*wild, 3)*[1, .5, 1])
        P = np.array(P); U = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; U /= U[-1]; tt = np.linspace(0, 1, k); Q = CubicSpline(U, P)(tt); st = np.minimum(tt*1.5, 1)**1.4; Q = Q+np.stack([welle(tt, .0075*wild), 0*tt, welle(tt, .0075*wild)], 1)*st[:, None]
        k0 = max(1, int(k*U[3])); Q = weg_vom_koerper(Q, ab, k0); Q[k0:] = np.stack([np.convolve(np.pad(Q[:, a], 1, mode='edge'), [.25, .5, .25], 'valid') for a in range(3)], 1)[k0:]
        rn = e(np.where((tt < U[4])[:, None], Q-kc, (Q-[0, 0, -.005])*[1, 0, 1])); quer = e(np.cross(np.gradient(Q, axis=0), rn)); kp = r.normal(0, .20)+r.normal(0, .35)*tt*wild; quer = quer*np.cos(kp)[:, None]+rn*np.sin(kp)[:, None]
        l_ = np.clip(hoch[1]/.022, 0, 1); B.dazu(Q, quer, np.interp(tt, [0, .1, .55, .85, 1], [.6, 1, 1.05, .8, .45])*breite, sp, np.interp(tt, [0, .4, 1], [.60+.40*l_, .40+.60*l_, .50+.50*l_]), ton*np.interp(tt, [0, .45, 1], [.88, 1.05, 1.45]), (0, 1), rn)
    U3 = lambda a, b: r.uniform(a, b); scheitel = lambda s, w: richt(s*r.uniform(-.006-.010*min(w, 1.), .006), .068+.034*np.sin(min(w, 1.)*1.9)-.035*max(w-1, 0), .080-.122*w)
    def ansatz(s, x):
        """Wurzel an der Haargrenze der Stirn, x = Abstand zur Mitte"""
        y = np.interp(x, [0, .02, .042, .058, .066], [.068, .066, .052, .026, .004])+r.uniform(.001, .012); return e(kopf.vorn(s*x, ay+y, 0)-kc)
    if not berg:
        n = 0      # Unterlage: dichtes Haar von überall
        while n < 320:
            d = e(r.normal(size=3)); p = kopf.punkt(d[None], np.zeros(1))[0]; a = haaransatz(p, auge)
            if a < .002 or p[1] < ay-.03: continue
            s = np.sign(p[0]) or 1.; ph = np.degrees(np.arctan2(abs(p[0]), p[2]-.004)); ph = np.clip(max(ph, 68)+r.normal(0, 7), 64, 178); h = U3(.002, .008); straehne(s, d, (ph, ph+4, ph+6), (h, h+.003, h+.004), U3(.74, 1.02), U3(.015, .022), int(r.integers(0, 4)), U3(.70, .92), .8, 17, .007+h*.5, ph < 92); n += 1
        for i in range(190):      # Haargrenze: vom Rand der Stirn nach hinten zur Seite gestrichen
            s = 1 if i % 2 else -1; x = .066*U3(0, 1)**.85; ph = np.interp(x, [0, .066], [38, 78])+r.normal(0, 7); h = U3(.004, .013); straehne(s, ansatz(s, x), (ph, ph+7, ph+8), (h, h+.004, h+.004), U3(.75, 1.05), U3(.008, .014), int(r.integers(0, 6)), U3(.82, 1.12), .9, 20, .007+h*.7, ph < 86)
        for i in range(330):      # Deckhaar vom Scheitel, mit Fülle am Oberkopf
            s = 1 if i % 2 else -1; w = U3(0, 1.9); lo, hi = (46, 100) if w < .5 else (78, 155) if w < 1.1 else (115, 179); ph = U3(lo, hi); h = U3(.007, .020); straehne(s, scheitel(s, w), (ph, ph+4, ph+5), (h, h+.003, h+.002), U3(.62, 1.12), U3(.009, .016), int(r.integers(0, 6)), U3(.85, 1.2), 1.1, 20, .007+h*.7, ph < 88)
    ab_lose = B.o
    if not berg:
        for i in range(130):      # Vorhang: vom Scheitel in weichem Bogen über die Ecken der Stirn zur Wange
            s = 1 if i % 2 else -1; f_ = U3(0, 1); h = U3(.004, .010)+.007*f_; straehne(s, scheitel(s, U3(-.04, .32)), (17+22*f_, 30+26*f_, 37+28*f_), (h, h+.003, h+.005), U3(.62, 1.05), U3(.009, .015), int(r.integers(0, 7)), U3(.92, 1.3), 1.2, 22, .006+h*.5, True)
    # lose Strähnen, die das Gesicht umrahmen: am äußeren Augenwinkel vorbei über die Wange
    for i in range(120 if berg else 80):
        s = 1 if i % 2 else -1; art = i % 3; a = U3(24, 44) if art else U3(34, 62); h = U3(.004, .009) if berg else U3(.005, .013); w_ = scheitel(s, U3(0, .3)) if r.uniform() < .6 else ansatz(s, U3(.012, .05)); vor = np.array([s*U3(.060, .084), -.215, U3(.090, .112)]) if berg else np.array([s*U3(.058, .092), -.250, U3(.080, .100)])
        straehne(s, w_, (a-3, a+2, a+U3(-2, 8)), (h, h+.003, h+.006), U3(.40, 1.) if art else U3(.65, 1.05), [U3(.010, .015), U3(.006, .010), U3(.007, .011)][art], [int(r.integers(2, 6)), int(r.integers(5, 8)), int(r.integers(6, 8))][art], U3(.9, 1.25)+.1*art, [1.1, 1.7, 2.3][art], 22, .004+.006*r.uniform(), True, vor)
    for i in range(90 if berg else 90):      # seitlich und hinten: einzelne Haare, vom Wind zerzaust
        s = 1 if i % 2 else -1; a = U3(48, 110) if berg else U3(55, 175); h = U3(.006, .011) if berg else U3(.014, .030); unten = np.array([s*U3(.080, .118), -.21, U3(.0, .085)]) if berg else None
        straehne(s, scheitel(s, U3(.1, 1.5)), (a, a+3, a+3), (h, h+.004, h+.006), U3(.5, 1.05), U3(.008, .014), int(r.integers(4, 8)), U3(.95, 1.35), 2.2, 20, .006+h*.8, a < 88, unten)
    return B.fertig(), ab_lose
