"""Legt Haut, Brauen und Lippen aus den beiden Referenzbildern auf Maras Gesicht (ohne deren Licht und Haarsträhnen)."""
import os, json, numpy as np, scipy.ndimage as nd; from malen import raster, fuelle, abtasten, stufe; from PIL import Image
from scipy.spatial.transform import Rotation as Ro; from scipy.interpolate import RBFInterpolator, CubicSpline
S = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FL = 450/np.tan(np.radians(11)); Z = {}
OL, UL = [33, 246, 161, 160, 159, 158, 157, 173, 133], [33, 7, 163, 144, 145, 153, 154, 155, 133]; OR, UR = [263, 466, 388, 387, 386, 385, 384, 398, 362], [263, 249, 390, 373, 374, 380, 381, 382, 362]
LO, LU = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308], [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308]
def merke(q, n, F, v, T, FN, un, uo, dabei, her, M, P, ziel, lm, N, ringe):
    i, d = ziel('expression/units/caucasian/mouth-open'); dp = np.zeros_like(P); np.add.at(dp, i, d/10); dy = (M@dp)[:, 1]
    np.savez(S+'/ref/netz.npz', p=q[v], n=n[v], T=T, un=un, uo=uo, dy=dy[v], N=N, ringL=q[ringe[1]], ringR=q[ringe[-1]])
    np.save(S+'/ref/lm.npy', {k: x for k, x in lm.items() if k not in ('ohrmaske', 'haare')}, allow_pickle=True)
def proj(p, kam):
    q = (p-kam['o'])@np.array(kam['R']).T; return np.stack([450+FL*q[..., 0]/-q[..., 2], 450-FL*q[..., 1]/-q[..., 2]], -1), -q[..., 2]
def zpuffer(p, T, kam, n=900):
    """Welches Dreieck sieht man in welchem Bildpunkt?"""
    a, z = proj(p, kam); Zb = np.full((n, n), 9., np.float32); I = np.full((n, n), -1); t = a[T]; fl = (t[:, 1, 0]-t[:, 0, 0])*(t[:, 2, 1]-t[:, 0, 1])-(t[:, 2, 0]-t[:, 0, 0])*(t[:, 1, 1]-t[:, 0, 1])
    lo = np.ceil(t.min(1)-.5).astype(int).clip(0, n); hi = np.floor(t.max(1)-.5).astype(int).clip(-1, n-1)
    for i in np.where(np.abs(fl) > 1e-6)[0]:
        x0, y0 = lo[i]; x1, y1 = hi[i]
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1+1)+.5, np.arange(y0, y1+1)+.5); A, B, C = t[i]
        w1 = ((X-A[0])*(C[1]-A[1])-(C[0]-A[0])*(Y-A[1]))/fl[i]; w2 = ((B[0]-A[0])*(Y-A[1])-(X-A[0])*(B[1]-A[1]))/fl[i]; w0 = 1-w1-w2; m = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
        if not m.any(): continue
        z_ = w0*z[T[i, 0]]+w1*z[T[i, 1]]+w2*z[T[i, 2]]; sz = Zb[y0:y1+1, x0:x1+1]; si = I[y0:y1+1, x0:x1+1]; m &= z_ < sz; sz[m] = z_[m]; si[m] = i
    return Zb, I
def kurve(p, k=15):
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; return CubicSpline(u/u[-1], p)(np.linspace(0, 1, k))
def konturen(b, m, kam, E, zeig=False):
    """Lidränder und Mundspalt: Linien im Bild von Maras Form (A) und im Referenzbild (R)"""
    p, T, dy = m['p'], m['T'], m['dy']; a, z = proj(p, kam); t = a[T]; fl = (t[:, 1, 0]-t[:, 0, 0])*(t[:, 2, 1]-t[:, 0, 1])-(t[:, 2, 0]-t[:, 0, 0])*(t[:, 1, 1]-t[:, 0, 1])
    vorn = T[fl < 0]; Zb, I = zpuffer(p, vorn, kam); r = np.load(f'{S}/ref/{b}.npy')[:, :2]; A, R = [], []
    lz = z.min(); loch = (I < 0) | (Zb > lz+.075)
    for o_, u_ in ((OL, UL), (OR, UR)):
        # Augenöffnung: zusammenhängendes Loch rund um die Augenmitte
        c = E[o_+u_].mean(0); la, _ = nd.label(loch); w = la[int(c[1])-6:int(c[1])+7, int(c[0])-6:int(c[0])+7]; w = w[w > 0]; k = np.bincount(w).argmax(); ys, xs = np.where(la == k); q = np.stack([xs, ys], 1)+.5
        i0, i1 = E[o_[0]], E[o_[-1]]; ax = (i1-i0)/np.linalg.norm(i1-i0); no = np.array([-ax[1], ax[0]]); no *= np.sign(no[1]); s = (q-c)@ax; h = (q-c)@no; lo, hi = np.percentile(s, [.3, 99.7]); st = np.linspace(lo+.5, hi-.5, 15)
        ob = np.array([h[np.abs(s-x) < 1.5].min() for x in st]); un = np.array([h[np.abs(s-x) < 1.5].max() for x in st]); ob, un = [nd.gaussian_filter1d(v, .8, mode='nearest') for v in (ob, un)]
        for h_, ii in ((ob, o_), (un, u_)): A.append(c+st[:, None]*ax+h_[:, None]*no); R.append(kurve(r[ii]))
    # Mundspalt
    lab = np.where(I >= 0, dy[vorn[I]].mean(-1), 0)*1000; E_ = E[61], E[291]; x0, x1 = int(E_[0][0])-12, int(E_[1][0])+12; ym = (E[13]+E[14])[1]/2; sp = []
    for x in range(x0, x1):
        yy = np.arange(int(ym)-45, int(ym)+45); s = lab[yy, x]; d = s[:-1]-s[1:]; k = np.argmax(d)
        sp.append((x+.5, yy[k]+1, d[k]))
    sp = np.array(sp); gut = sp[:, 2] > .35*np.percentile(sp[:, 2], 90); sp = sp[gut]; sp = sp[(sp[:, 0] > sp[:, 0].min()+0)]; f = nd.gaussian_filter1d(nd.median_filter(sp[:, 1], 5), 2.); xs = np.linspace(sp[0, 0], sp[-1, 0], 15); MA = np.stack([xs, np.interp(xs, sp[:, 0], f)], 1)
    return A, R, MA, kurve(r[LO]), kurve(r[LU]), Zb, I, vorn, lab
def warpfeld(A, R, n=900, g=10):
    """glatte Abbildung: Bildpunkt auf Maras Form -> Bildpunkt im Referenzbild (als Verschiebung auf einem Raster)"""
    A, i = np.unique(np.round(A, 1), axis=0, return_index=True); R = R[i]; x = np.arange(0, n+1, g).astype(float); X, Y = np.meshgrid(x, x); f = RBFInterpolator(A, R-A, neighbors=40, smoothing=3., kernel='thin_plate_spline')(np.stack([X.ravel(), Y.ravel()], 1)); return f.reshape(len(x), len(x), 2)
def anwenden(W, a, g=10):
    return a+np.stack([nd.map_coordinates(W[..., k], [a[..., 1]/g, a[..., 0]/g], order=1, mode='nearest') for k in (0, 1)], -1)
def vieleck(pk, n=900, weit=0):
    from PIL import ImageDraw
    im = Image.new('L', (n, n), 0); ImageDraw.Draw(im).polygon([tuple(x) for x in pk], fill=255); m = np.asarray(im) > 0; return nd.binary_dilation(m, iterations=weit) if weit else m
BR_L, BR_R = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46], [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]
LIPPE = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]
def quelle(b, r):
    """Referenzbild (linear), Haarsträhnen und Glanzlichter entfernt, dazu Masken im Bild"""
    im = np.asarray(Image.open(f'{S}/ref/{b}_gross.png').convert('RGB')).astype(np.float32)/255; im = np.pad(im, ((0, 900-im.shape[0]), (0, 0), (0, 0)), mode='edge')**2.2
    augen = vieleck(r[OL+UL[::-1]], weit=16) | vieleck(r[OR+UR[::-1]], weit=16); brauen = vieleck(r[BR_L], weit=9) | vieleck(r[BR_R], weit=9); lippen = vieleck(r[LIPPE], weit=5); nase = vieleck(r[[98, 97, 2, 326, 327, 460, 1, 240]], weit=6)
    fest = augen | brauen | lippen | nase; Y = im@[.3, .55, .15]; zu = nd.grey_closing(nd.gaussian_filter(Y, .7), size=(13, 13)); auf = nd.grey_opening(nd.gaussian_filter(Y, .7), size=(15, 15))
    haar = ((zu-Y)/zu > .20) & ~fest; glanz = ((Y-auf)/np.maximum(auf, .01) > .30) & ~augen & ~brauen & ~lippen; weg = nd.binary_dilation(nd.binary_opening(haar, iterations=1) | haar & (nd.uniform_filter(haar.astype(float), 9) > .22), iterations=2) | nd.binary_dilation(glanz & (nd.uniform_filter(glanz.astype(float), 5) > .3), iterations=1)
    gw = (~weg).astype(np.float32); fill = im.copy()
    for s_ in (3, 7, 16):
        w = nd.gaussian_filter(gw*(~fest | weg), s_); f = np.stack([nd.gaussian_filter(im[..., k]*gw*(~fest | weg), s_) for k in range(3)], -1)/np.maximum(w, 1e-4)[..., None]
        if s_ == 3: fill = f; gut = w
        else: q_ = stufe(.02, .15, gut)[..., None]; fill = fill*q_+f*(1-q_); gut = np.maximum(gut, w)
    im = np.where(weg[..., None], fill, im); kern = vieleck(r[OL+UL[::-1]], weit=7) | vieleck(r[OR+UR[::-1]], weit=7); return im, dict(augen=augen, augenkern=kern, brauen=brauen, lippen=lippen, nase=nase, dicht=nd.gaussian_filter(weg.astype(np.float32), 14))
def quellen(P, Nn, da):
    """jeder Hautpunkt aus beiden Bildern abgetastet, direkt und gespiegelt"""
    m = np.load(S+'/ref/netz.npz'); kams = [k['kam'] for k in json.load(open(S+'/ref/liste.json'))]; L = np.load(S+'/ref/L.npy'); BIAS = np.load(S+'/ref/bias.npz')
    auge = np.load(S+'/ref/lm.npy', allow_pickle=True).item()['auge']; feld = da & (P[..., 2] > .030) & (P[..., 1] > auge[1]-.130) & (P[..., 1] < auge[1]+.090); ix = np.where(feld); p = P[ix]; nn = Nn[ix]; sp = np.array([-1, 1, 1.]); erg = {}
    for i, b in enumerate(['g1', 'g2']):
        kam = kams[i]; r = np.load(f'{S}/ref/{b}.npy')[:, :2]; im, mk = quelle(b, r); A0, R0, MA, RO, RU, Zb, *_ = konturen(b, m, kam, np.load(f'{S}/ref/e_{b}.npy')[:, :2])
        a = proj(L, kam)[0]+BIAS[b]; 
        for li_ in (BR_L, BR_R):
            for kn_, ob_ in enumerate((li_[:5], li_[9:4:-1])):
                for nr_, h_ in zip(ob_, np.interp(np.linspace(0, 1, 5), [0, .5, 1], [BRAUEN_HOCH['aussen'][kn_], BRAUEN_HOCH['mitte'][kn_], BRAUEN_HOCH['innen'][kn_]])): a[nr_, 1] -= h_
        raus = set(OL+UL+OR+UR+LO+LU+[62, 292, 76, 306, 183, 407, 184, 408, 96, 325, 77, 307, 61, 291, 185, 409, 146, 375]); ok = np.array([k not in raus for k in range(468)]) & (np.linalg.norm(r[:468]-a, axis=1) < 40)
        ring, rr = [], []
        for nm, o_, u_ in (('ringR', OL, UL), ('ringL', OR, UR)):
            q = proj(m[nm], kam)[0]; ia = np.argmax(np.abs(m[nm][:, 0])); ring += [kurve(q[:ia+1]), kurve(np.r_[q[ia:], q[:1]])]; rr += [kurve(r[o_[::-1]]), kurve(r[u_])]
        oben_ = {0, 37, 39, 40, 267, 269, 270, 11, 12, 72, 73, 74, 41, 38, 268, 271, 272, 302, 303, 304, 42, 80}; unten_ = {17, 84, 181, 91, 314, 405, 321, 15, 16, 85, 86, 87, 180, 179, 90, 89, 315, 316, 404, 403, 320, 319}; W = {}
        for ist_oben, RL, weg in ((True, RO, unten_), (False, RU, oben_)):
            g = ok & np.array([k not in weg for k in range(468)]); W[ist_oben] = warpfeld(np.concatenate([a[g]]+ring+[MA]), np.concatenate([r[:468][g]]+rr+[RL]))
        for spiegel in (False, True):
            p_ = p*sp if spiegel else p; n_ = nn*sp if spiegel else nn; px, z = proj(p_, kam); blick = np.array(kam['o'])-p_; blick /= np.linalg.norm(blick, axis=1, keepdims=True); co = (n_*blick).sum(1); hol = lambda B, q: nd.map_coordinates(B, [q[:, 1]-.5, q[:, 0]-.5], order=1, mode='nearest')
            zb = nd.map_coordinates(Zb, [px[:, 1]-.5, px[:, 0]-.5], order=0, mode='constant', cval=9); sicht = stufe(.15, .50, co)*(z < zb+.0012); unter = px[:, 1] > np.interp(px[:, 0], MA[:, 0], MA[:, 1]); t = np.where(unter[:, None], anwenden(W[False], px), anwenden(W[True], px))
            erg[b, spiegel] = (np.stack([hol(im[..., k], t) for k in range(3)], 1), sicht*stufe(.70, .25, hol(mk['dicht'], t)), {k: hol(v.astype(np.float32), t) for k, v in mk.items()})
    return erg, ix, p, feld
HAUT = np.array([.430, .232, .138])         # Grundton der Haut (linear)
LIPPEN = np.array([.270, .096, .080])        # Lippenfarbe (linear)
BRAUEN_HOCH = dict(innen=(0., 0.), mitte=(0., 0.), aussen=(0., 0.))     # Brauen höher setzen: Oberkante, Unterkante (Bildpunkte, 4,6 = 1 mm)
AUGENHELL = .42      # wie stark der Schatten zwischen Braue und Auge aufgehellt wird
BRAUEN_DICHTE = 0.; BRAUE_LAENGER = .0065
def ab_(w, ix, N): z = np.zeros((N, N), np.float32); z[ix] = w; return z
# Form einer Braue von innen nach außen in mm: Abstand zur Mitte, Unterkante und Oberkante (über der Augenmitte)
BRAUE = np.array([(10.4, 13.6, 19.0), (13.6, 13.0, 20.3), (20., 13.7, 21.7), (27., 15.3, 23.1), (34., 16.9, 24.0), (40., 17.6, 23.7), (46., 17.1, 22.1), (52., 15.2, 19.0), (57.5, 12.6, 15.3), (61.5, 10.3, 11.6)])/1000
BRAUE_TIEFER, BRAUE_NEIGUNG = .0010, .050      # alle Brauen tiefer (Meter); Neigung: größer = außen höher
BRAUE[:, 1:] += -BRAUE_TIEFER+(BRAUE[:, :1]-.027)*BRAUE_NEIGUNG
def brauenende(bild, N, saat=8):
    """malt die Brauen Haar für Haar: innen aufgestellt, dann nach außen gelegt, am Ende spitz auslaufend"""
    from PIL import ImageDraw; from scipy.spatial import cKDTree; from scipy.interpolate import PchipInterpolator
    ay = np.load(S+'/ref/lm.npy', allow_pickle=True).item()['auge'][1]; r = np.random.default_rng(saat); P = bild['P']; gr = 2 if N > 1500 else 4; bi = Image.new('L', (N*gr, N*gr), 0); zd = ImageDraw.Draw(bi)
    wo = np.where(bild['da'] & (P[..., 2] > .05) & (P[..., 1] > ay+.004) & (P[..., 1] < ay+.036)); bm = cKDTree(P[wo][:, :2]); u = np.linspace(0, 1, len(BRAUE)); x_, un, ob = [PchipInterpolator(u, BRAUE[:, k]) for k in range(3)]
    for s_ in (1, -1):
        for i in range(3400):
            t = r.uniform(0, 1)**1.12; o = r.beta(1.25, 1.25)*2-1; m = np.array([x_(t), ay+(un(t)+ob(t))/2+o*(ob(t)-un(t))/2]); ri = np.array([x_.derivative()(t), (un.derivative()(t)+ob.derivative()(t))/2]); ri /= np.linalg.norm(ri)
            w = np.interp(t, [0, .10, .25, .5, 1], [1.25, .85, .45, .16, .02])-o*np.interp(t, [0, .2, .6], [.15, .42, .35])+r.normal(0, .10); l = np.interp(t, [0, .3, .7, 1], [.0050, .0068, .0062, .0040])*r.uniform(.7, 1.1); bieg = -np.interp(t, [0, .3, 1], [.5, .35, .15])
            q = [m]; [q.append(q[-1]+l/7*np.array([ri[0]*np.cos(w_)-ri[1]*np.sin(w_), ri[0]*np.sin(w_)+ri[1]*np.cos(w_)])) for w_ in w+bieg*np.linspace(0, 1, 7)]; pt = np.array(q)-ri*l*.35; pt[:, 0] *= s_
            _, k_ = bm.query(pt); uv = np.stack([wo[1][k_], wo[0][k_]], 1)*float(gr)+gr/2
            if np.abs(np.diff(uv, axis=0)).max() > 30*gr*N/1024: continue
            uv = np.stack([np.convolve(np.pad(uv[:, c], 1, mode='edge'), [.25, .5, .25], 'valid') for c in (0, 1)], 1); st = np.interp(t, [0, .06, .18, .8, 1], [.18, .46, .90, .95, .75])*r.uniform(.55, 1)
            for k in range(7): zd.line([tuple(uv[k]), tuple(uv[k+1])], fill=int(255*st*[.55, .9, 1, 1, .9, .7, .4][k]), width=max(1, round([3, 4, 4, 4, 3, 2, 2][k]*N*gr/4096)))
    a = np.asarray(bi.resize((N, N), Image.LANCZOS)).astype(np.float32)/255; a = np.clip(a*.88+nd.gaussian_filter(a, 2.5*N/1024)*.80, 0, .96); bild['farbe'] = bild['farbe']*(1-a[..., None])+np.array([.0150, .0095, .0068])*a[..., None]; bild['rau'] = bild['rau']+.12*a
def augenrahmen(bild, N, ringe, q):
    """dunkle Wimpernlinie am Lidrand; Haut um die Augen heller und weniger rot"""
    from scipy.spatial import cKDTree
    P = bild['P']; HL = HAUT/(HAUT@np.array([.3, .55, .15])); lum = bild['farbe']@np.array([.3, .55, .15])
    for s_, weg in ringe.items():
        l = q[weg]; ia = np.argmax(np.abs(l[:, 0])); mi = (l.max(0)+l.min(0))/2; d0 = np.hypot((P[..., 0]-mi[0])/.027, (P[..., 1]-mi[1]-.003)/.020); m = stufe(1.25, .75, d0)*(P[..., 2] > .06)
        if not m.any(): continue
        hell = lum*(1+1.25*m*np.clip(1.15-lum/(HAUT@np.array([.3, .55, .15])), 0, 1)); bild['farbe'] = bild['farbe']*(hell/np.maximum(lum, 1e-3))[..., None]; bild['farbe'] = bild['farbe']*(1-.55*m[..., None])+hell[..., None]*HL*np.array([.97, 1.015, 1.03])*.55*m[..., None]; lum = bild['farbe']@np.array([.3, .55, .15])
        au_ = np.hypot((P[..., 0]-mi[0]+s_*.003)/.026, (P[..., 1]-mi[1]-.0105)/.0095); bild['farbe'] = bild['farbe']*(1+AUGENHELL*stufe(1.25, .35, au_)*(P[..., 2] > .06))[..., None]      # Schatten unter der Braue aufhellen
        nah = np.where((np.linalg.norm(P-mi, axis=-1) < .035) & bild['da'])
        for teil, breit, st in ((l[:ia+1], .0013, .88), (np.r_[l[ia:], l[:1]][::-1], .0007, .30)):
            u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(teil, axis=0), axis=1))]; u /= u[-1]; t = np.linspace(0, 1, 400); d, k = cKDTree(np.stack([np.interp(t, u, teil[:, c]) for c in range(3)], 1)).query(P[nah]); a = stufe(breit*np.interp(t[k], [0, .3, .9], [.5, 1, 1.35]), .0001, d)*st*np.interp(t[k], [0, .12, .35], [.15, .7, 1])
            bild['farbe'][nah] = bild['farbe'][nah]*(1-a[:, None])+np.array([.030, .017, .012])*a[:, None]
def lege_auf(bild, N):
    """malt das Gesicht aus den Fotos über die Grundhaut in bild['farbe']; ergänzt feine Unebenheiten"""
    erg, ix, p, feld = quellen(bild['P'], bild['Nn'], bild['da']); lm = np.load(S+'/ref/lm.npy', allow_pickle=True).item(); au, mu, na = lm['auge'], lm['mund'], lm['nase']; g = lambda B, s: nd.gaussian_filter(B, s*N/1024)
    x, y = p[:, 0], p[:, 1]; links = stufe(-.004, .004, x); oben = stufe(au[1]-.017, au[1]-.007, y); mund = stufe(1.5, 1.1, np.hypot(x/.032, (y-mu[1])/.017))
    vor = {('g2', False): links*(1-mund)+.02, ('g2', True): (1-links)*oben+.02, ('g1', False): (1-links)*(1-oben)*(1-mund)+mund+.03, ('g1', True): .01+0*x}; su = np.zeros((N, N, 3)); sw = np.zeros((N, N)); detail = np.zeros((N, N)); merk = np.zeros((N, N))
    for k, (f, sicht, mm) in erg.items():
        F = np.zeros((N, N, 3), np.float32); F[ix] = f; s = np.zeros((N, N), np.float32); s[ix] = sicht; s = np.clip(g(nd.grey_erosion(s, size=(1+2*int(5*N/1024),)*2), 4), 0, 1); s = s*(nd.grey_dilation(s, size=(3, 3)) > .02)
        mk = np.zeros((N, N), np.float32); mk[ix] = np.maximum.reduce([mm['brauen'], mm['lippen'], mm['nase'], mm['augenkern']]); Y = F@[.3, .55, .15]; ms = s*(1-np.clip(mk*1.3, 0, 1))+1e-5
        tief = g(Y*ms, 17)/g(ms, 17); fein_ = g(Y*ms, 8)/g(ms, 8); da_ = np.clip(g(ms, 8)*2.5, 0, 1); tief = tief*(1-da_*.55)+fein_*da_*.55
        farb = np.stack([g(F[..., c]*ms, 9)/g(ms, 9) for c in range(3)], -1); farb = farb/np.maximum(farb@[.3, .55, .15], .003)[..., None]          # Licht und Farbstich dieser Gegend
        q = F/np.maximum(tief, .004)[..., None]/np.clip(farb, .3, 3); w0 = ms > .5; ton = np.median(q[w0], 0); q = q/ton; Yq = q@[.3, .55, .15]; Yz = np.where(Yq > 1.10, 1.10+(Yq-1.10)*.35, Yq); q = q*(Yz/np.maximum(Yq, .01))[..., None]
        ag = np.clip(g(ab_(mm['augen'], ix, N), 5)*1.3, 0, 1)*.75; q = q*(1-ag[..., None])+(q@[.3, .55, .15])[..., None]*np.array([1.02, .99, .97])*ag[..., None]
        # glatte Haut: Reste von Schatten abschwächen; Brauen etwas lichter und ohne helle Punkte
        ab = lambda n_: (lambda z_: (z_.__setitem__(ix, mm[n_]), z_)[1])(np.zeros((N, N), np.float32)); bm = np.clip(g(ab('brauen'), 2)*1.2, 0, 1); lum = q@[.3, .55, .15]; glatt = np.clip(1-g(mk, 3)*1.6, 0, 1); mild = lum/np.maximum(g(lum*ms, 4)/g(ms, 4), .02)
        ruhig = np.clip(mild, .80, 1.12)*np.clip(g(lum*ms, 4)/g(ms, 4), .94, 1.04); zl = lum*(1-glatt)+ruhig*glatt; q = q*(zl/np.maximum(lum, .01))[..., None]; med = nd.median_filter(lum, size=max(3, 5*N//1024)); al = np.clip((.90-np.minimum(lum, med*1.12))/.80, 0, 1)*bm*BRAUEN_DICHTE; lx = np.zeros((N, N), np.float32); lx[ix] = stufe(.0500, .0340, np.abs(x)); al = al*lx; q = np.where(bm[..., None] > .02, q*(1-bm[..., None])+bm[..., None]*np.clip(q, .93, 1.05), q); q = q*(1-al[..., None])+np.array([.060, .068, .080])*al[..., None]
        v = np.zeros((N, N), np.float32); v[ix] = vor[k]; w = s**1.5*v; su += q*w[..., None]; sw += w; m_ = np.zeros((N, N), np.float32); m_[ix] = mm['lippen']; merk += m_*w
    gut = sw > .010; q = np.where(gut[..., None], su/np.maximum(sw, 1e-6)[..., None], 0); merk = np.where(gut, merk/np.maximum(sw, 1e-6), 0)
    # verdeckte Stellen (Lippeninnenseite, Nasenloch) aus der Umgebung füllen
    lig = nd.distance_transform_edt(~gut, return_distances=False, return_indices=True); q = np.where(gut[..., None], q, q[tuple(lig)]); q = np.where(gut[..., None], q, np.stack([g(q[..., k], 2) for k in range(3)], -1)); merk = merk[tuple(lig)]
    # Lippen: gleichmäßige natürliche Farbe, Falten bleiben erhalten
    lm_ = np.clip(merk*1.15-.05, 0, 1); lz = np.zeros((N, N), np.float32); lz[ix] = mund; lm_ = lm_*lz; Yl = q@[.3, .55, .15]; Yt = g(Yl*lm_, 9)/np.maximum(g(lm_, 9), 1e-3); lf = np.clip(Yl/np.maximum(Yt, .02), .72, 1.22)[..., None]*LIPPEN; lk = lm_[..., None]*.80
    grund = np.stack([g(bild['farbe'][..., c], 3) for c in range(3)], -1)*.8+HAUT*.2; neu = q*grund*(1-lk)+lf*lk; W = np.zeros((N, N), np.float32); zone = np.maximum(stufe(au[1]+.034, au[1]+.022, y)*stufe(.050, .036, np.abs(x)+.25*np.maximum(au[1]-.045-y, 0)), stufe(1.25, .85, np.hypot((np.abs(x)-.031)/.0235, (y-au[1]-.006)/.021)))*stufe(mu[1]-.052, mu[1]-.034, y); W[ix] = zone
    sicher = np.clip(g(sw, 10)/.25, 0, 1); nahm = np.zeros((N, N), np.float32); nahm[ix] = np.maximum(mund, 0); W = W*np.maximum(sicher, nahm); W = np.clip(g(W, 4), 0, 1); W[~feld] = 0; W = np.maximum(W, nahm*feld)
    bild['farbe'] = bild['farbe']*(1-W[..., None])+neu*W[..., None]; lippe = np.clip(merk*1.2-.1, 0, 1)*W*nahm
    brauenende(bild, N)
    # feine Unebenheiten aus den Bildern: Lippenfalten, Poren, Brauenhaare
    Yn = np.log(np.maximum(neu@[.3, .55, .15], .003)); d = np.clip(Yn-g(Yn, 3.), -.5, .5)*W; h = d*(1.2e-4+.8e-4*lippe); ny = -(np.roll(h, -1, 0)-np.roll(h, 1, 0))/(2*bild['ty']); nx = -(np.roll(h, -1, 1)-np.roll(h, 1, 1))/(2*bild['tx'])
    no = bild['normal'].copy(); no[..., 0] += np.clip(nx, -.35, .35); no[..., 1] += np.clip(ny, -.35, .35); no[..., 2] = np.maximum(no[..., 2], .3); bild['normal'] = no/np.linalg.norm(no, axis=-1, keepdims=True); bild['rau'] = bild['rau']*(1-.36*lippe)+.10*np.clip(-d*2, 0, 1); bild['lippe'] = lippe; bild['W'] = W
if __name__ == '__main__':
    import sys; from PIL import ImageDraw
    m = np.load(S+'/ref/netz.npz'); kams = [k['kam'] for k in json.load(open(S+'/ref/liste.json'))]; aus = Image.new('RGB', (1800, 1800))
    for i, b in enumerate(['g1', 'g2']):
        E = np.load(f'{S}/ref/e_{b}.npy')[:, :2]; A, R, MA, RO, RU, *_ = konturen(b, m, kams[i], E)
        for bild, li, y in ((f'e_{b}.png', A+[MA], 0), (f'{b}_gross.png', R+[RO, RU], 900)):
            im = Image.open(f'{S}/ref/{bild}').convert('RGB'); d = ImageDraw.Draw(im)
            for l in li: d.line([tuple(x) for x in l], fill=(0, 255, 0), width=2)
            aus.paste(im, (900*i, y))
    aus.save(S+'/ref/konturen.png')
