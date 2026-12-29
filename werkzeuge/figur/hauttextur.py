"""Malt Maras Gesichtshaut in 3D: Grundton aus der freien MakeHuman-Haut, dazu Poren, Lippen, Augenbrauen, Sommersprossen, Kälteröte."""
from malen import *; from PIL import Image, ImageDraw
def warp(x, a, b, anteil):
    """streckt den Bereich a..b auf 'anteil' der Breite"""
    r = 1-anteil; L = r*a/(a+1-b); return np.interp(x, [0, a, b, 1], [0, L, L+anteil, 1])
U0, U1, V0, V1 = .638, 1.0, .172, .855     # Ausschnitt des Kopfes in der Originalhaut
def kopf_uv(uv):
    """Original-UV (v nach unten) -> neue UV: das Gesicht bekommt den meisten Platz"""
    a = (uv[:, 0]-U0)/(U1-U0); b = (uv[:, 1]-V0)/(V1-V0)
    return np.stack([warp(a, .36, .86, .80), warp(b, .335, .665, .64)], 1)*.992+.004
def male(p, n, uv_neu, uv_alt, T, lm, N=2048, haar=(.055, .034, .022), skin='skin_young_caucasian_female2.jpg', A=None, foto=False):
    w, da = raster(uv_neu, T, np.concatenate([p, n, uv_alt], 1), N); w = fuelle(w, da)
    P, Nn, UA = w[..., :3], w[..., 3:6], w[..., 6:8]
    im = np.asarray(Image.open(A+'/textures/'+skin).convert('RGB')).astype(np.float32)/255; im = im**2.2
    f = abtasten(im, UA).clip(0.001, 1)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x); q = P.reshape(-1, 3)
    # Lippenmaske aus der Rötung der Vorlage
    lm_y, lm_z = lm['mund'][1], lm['mund'][2]
    rot = f[..., 0]/(f[..., 1]+.02); nah = stufe(1.35, .85, np.hypot(ax/.026, (y-lm_y)/.0115)) * (z > lm_z-.03)
    lippe = nd.gaussian_filter(stufe(2.25, 2.65, nd.gaussian_filter(rot, 2.5*N/1024))*nah, 1.6*N/1024); lippe = stufe(.22, .72, lippe)
    kopfhaut = stufe(lm['haaransatz'], lm['haaransatz']+.012, y+ (z-.05)*.0)   # nur grob, wird vom Haar verdeckt
    # Flecken der Vorlage glätten, dann eigenen feinen Verlauf geben
    glatt = np.stack([nd.gaussian_filter(f[..., k], 7) for k in range(3)], -1); f = np.where((lippe > .2)[..., None], f, glatt*.55+f*.45)
    haut = np.array([.445, .236, .136]); mittel = np.median(f[(da) & (z > lm['nase'][2]-.05) & (y < lm['auge'][1]+.05) & (y > lm_y-.04) & (lippe < .05)], 0)
    f = f*(haut/mittel)**.85
    nz = rauschen3(q, .018, 1).reshape(N, N); nf = rauschen3(q, .0035, 2, 3).reshape(N, N)
    f = f*(1+.05*nz[..., None]*np.array([.6, 1, 1.1])+.035*nf[..., None])
    if foto: lippe = lippe*0
    # Lippen: zartes Rosé, mit feinen senkrechten Linien
    linien = np.sin(x/.00062 + 2.2*rauschen3(q, .004, 5, 2).reshape(N, N))*.5+.5
    lf = np.array([.275, .084, .072])*(.80+.24*nd.gaussian_filter(linien, 1.2)+.10*nz)[..., None]
    oben = stufe(lm_y-.0015, lm_y+.0015, y)[..., None]; lf = lf*(1-.16*oben)
    f = f*(1-lippe[..., None]*.88)+lf*lippe[..., None]*.88; saum_l = np.exp(-((lippe-.45)/.22)**2)*nah; f = f*(1-.16*saum_l[..., None]*np.array([.6, 1, 1]))
    # Kälteröte auf Wangen, Nase, Ohren
    def fleck(m, r): return np.exp(-((ax-m[0])**2/r[0]**2+(y-m[1])**2/r[1]**2+(z-m[2])**2/r[2]**2))
    wange = fleck(lm['wange'], (.019, .013, .03)); nas = fleck(lm['nase'], (.011, .010, .02)); kinn = fleck(lm['kinn'], (.014, .010, .02))
    roete = np.clip(wange*.38+nas*.34+kinn*.10+.22*lm['ohrmaske'](P), 0, 1)*(1+.35*nz)*(1-lippe)
    f = f*(1-roete[..., None]*np.array([.03, .34, .32]))
    # Sommersprossen: klein, warm, verschieden stark
    d, zu = poren(q, .0042, 11); stark = (stufe(.32, .10, d[:, 0])*(zu > .45)*zu).reshape(N, N)
    d, zu = poren(q, .0026, 12); stark += (stufe(.30, .10, d[:, 0])*(zu > .55)*zu*.7).reshape(N, N)
    wo = np.clip(fleck((.022, lm['auge'][1]-.020, lm['nase'][2]-.02), (.030, .013, .05))+fleck((0, lm['auge'][1]-.017, lm['nase'][2]-.006), (.016, .010, .03))*.9, 0, 1)
    f = f*(1-(stark*wo*(1-lippe)*.55)[..., None]*np.array([.42, .62, .72]))
    # Lid: dunkler Saum am Wimpernkranz, sanfter Schatten in der Lidfalte
    au = lm['auge']; e = np.hypot((ax-au[0])/lm['lid'][0], (y-au[1])/lm['lid'][1])
    lid = np.exp(-((e-1.0)/.17)**2)*(.55+.45*stufe(-.002, .003, y-au[1]))*(z > au[2]-.03)
    if not foto: f = f*(1-.16*np.clip(np.exp(-((ax-au[0]-.002)/.019)**2-((y-au[1]-.0080)/.0052)**2), 0, 1)[..., None]*np.array([.75, .85, .85])*(z > au[2]-.03)[..., None])
    if not foto: f = f*(1-lid[..., None]*np.array([.68, .66, .62]))
    # Schatten aus der Form (vorgerechnet)
    # Augenbrauen: jedes Haar einzeln gemalt
    gr = 2; br = Image.new('L', (N*gr, N*gr), 0); zd = ImageDraw.Draw(br); r = np.random.default_rng(4)
    vorn = np.where(da.reshape(-1) & (z.reshape(-1) > au[2]-.035) & (np.abs(y.reshape(-1)-lm['braue'][0][1]) < .02))[0]; baum = cKDTree(q[vorn][:, :2])
    def uvv(pt): d, i = baum.query(pt); return np.stack([vorn[i] % N, vorn[i]//N], -1)*gr+gr/2
    K = np.array(lm['braue']); tk = np.linspace(0, 1, len(K)); K[:, 1] += np.interp(tk, [0, .3, .65, 1], [.0022, .0004, .0002, .0034]); K[:, 2] *= np.interp(tk, [0, .25, .5, 1], [.60, .80, .88, 1.05])                                  # Mittellinie innen -> außen: x, y, halbe Höhe
    if not foto:
     for seite in (1, -1):
         m = 800; t = r.uniform(0, 1, m)**.9; mx = np.interp(t, np.linspace(0, 1, len(K)), K[:, 0]); my = np.interp(t, np.linspace(0, 1, len(K)), K[:, 1]); mh = np.interp(t, np.linspace(0, 1, len(K)), K[:, 2])*1.12
         o = r.uniform(-1, 1, m); wink = np.radians(np.interp(t, [0, .12, .35, .7, 1], [82, 58, 30, 8, -12]))-o*.42*np.interp(t, [0, .3, 1], [.3, 1, .7]) + r.normal(0, .10, m)
         l = np.interp(t, [0, .15, .6, 1], [.0050, .0062, .0060, .0042])*r.uniform(.7, 1.15, m)
         px, py = mx, my+o*mh
         pk = [np.stack([seite*(px+np.cos(wink-.25*s)*l*(s-.35)), py+np.sin(wink-.25*s)*l*(s-.35)], -1) for s in np.linspace(0, 1, 6)]
         uvk = np.stack([uvv(k) for k in pk], 1); hell = r.uniform(.55, 1., m)*np.interp(t, [0, .1, .25, .85, 1], [.45, .75, 1, .95, .6])
         for i in range(m):
             if np.abs(np.diff(uvk[i], axis=0)).max() > 40*N/1024*gr: continue
             for j in range(5): zd.line([tuple(uvk[i, j]), tuple(uvk[i, j+1])], fill=int(255*hell[i]*[.7, 1, 1, .8, .45][j]), width=max(1, round([4, 4, 4, 3, 2][j]*N/2048*1.15)))
    brauen = np.asarray(br.resize((N, N), Image.LANCZOS)).astype(np.float32)/255; unter = nd.gaussian_filter(brauen, 9*N/1024)
    bf = np.array(haar)*.26; f = f*(1-np.clip(unter*.9, 0, .5)[..., None])+bf*np.clip(unter*.9, 0, .5)[..., None]; f = f*(1-brauen[..., None]*.92)+bf*brauen[..., None]*.92
    # Kopfhaut unter den Haaren dunkel, am Rand weich in feine Haare auslaufend
    an = lm['haare'](P); str_ = rauschen3(q*np.array([1, 1, .25]), .0016, 31, 2).reshape(N, N); kh = stufe(-.0015, .0190, an+.0030*str_); f = f*(1-kh[..., None]*.93)+np.array(haar)*.55*kh[..., None]*.93
    # Höhe: Poren, feine Haut, Lippenlinien
    d1, z1 = poren(q, .00125, 21); por = stufe(.42, .12, d1[:, 0])*(.4+.6*z1); d2, z2 = poren(q, .00062, 22); zell = (d2[:, 1]-d2[:, 0])
    por = por.reshape(N, N); zell = zell.reshape(N, N).astype(np.float32)
    staerke = (.45+.75*nas+.45*wange)*(1-lippe)
    h = -por*7e-5*staerke + zell*3.0e-5*(1-lippe) + nf*2.2e-5 - lippe*(1-nd.gaussian_filter(linien, 1.4))*9e-5 + brauen*5e-5
    tx = np.linalg.norm(np.roll(P, -1, 1)-P, axis=-1); ty = np.linalg.norm(np.roll(P, -1, 0)-P, axis=-1)
    tx = nd.median_filter(tx[::4, ::4], 5).repeat(4, 0).repeat(4, 1).clip(2e-5, 4e-3); ty = nd.median_filter(ty[::4, ::4], 5).repeat(4, 0).repeat(4, 1).clip(2e-5, 4e-3)
    nor = normal_aus_hoehe(h, tx, ty, da)
    # Rauheit: Lippen und T-Zone glänzen etwas mehr
    tz = np.clip(fleck((0, lm['nase'][1]+.012, lm['nase'][2]), (.012, .03, .03))+fleck((0, lm['auge'][1]+.045, lm['nase'][2]-.02), (.03, .02, .03))*.6, 0, 1)
    rau = .455-.10*tz-.17*lippe+.05*por+.04*nz+.12*brauen; rau = rau*(1-kh)+kh
    return dict(farbe=f, normal=nor, rau=rau, lippe=lippe, P=P, da=da, poren=por, mittel=mittel, Nn=Nn, kh=kh, tx=tx, ty=ty, h=h)
def srgb(f): return (np.clip(f, 0, 1)**(1/2.2)*255+.5).astype(np.uint8)

HAUTTON = np.array([.445, .236, .136])
def koerperhaut(P, Nn, UA, da, mittel, A, skin='skin_young_caucasian_female2.jpg'):
    """Haut an Armen, Schultern, Händen: gleiche Farbe wie im Gesicht, dazu Poren, Sommersprossen, etwas Schmutz"""
    N = len(da); im = np.asarray(Image.open(A+'/textures/'+skin).convert('RGB')).astype(np.float32)/255; f = abtasten(im**2.2, UA).clip(.001, 1); q = P.reshape(-1, 3)
    glatt = np.stack([nd.gaussian_filter(f[..., k], 7*N/2048) for k in range(3)], -1); hand = P[..., 1] < 1.0; glatt = np.stack([nd.gaussian_filter(f[..., k], 22*N/2048) for k in range(3)], -1)*.5+glatt*.5; f = np.where(hand[..., None], f*.8+glatt*.2, glatt*.8+f*.2); f = f*(HAUTTON/mittel)**.85
    nz = rauschen3(q, .018, 1).reshape(N, N); nf = rauschen3(q, .0035, 2, 3).reshape(N, N); f = f*(1+.05*nz[..., None]*np.array([.6, 1, 1.1])+.035*nf[..., None])
    d, zu = poren(q, .0052, 13); spr = (stufe(.30, .10, d[:, 0])*(zu > .62)*zu).reshape(N, N)*stufe(1.36, 1.44, P[..., 1]); f = f*(1-(spr*.40)[..., None]*np.array([.42, .62, .72]))
    # Schmutz und Schrammen vom Klettern
    s1 = rauschen3(q*np.array([1, .45, 1]), .016, 71, 4).reshape(N, N); s2 = rauschen3(q, .05, 72, 2).reshape(N, N); arm = stufe(.11, .15, np.abs(P[..., 0])); dreck = np.clip(stufe(.10, .85, s1+.7*s2-.22+.35*nf)*arm, 0, 1)*.60
    kr = np.abs(rauschen3(q*np.array([1, .18, 1]), .006, 73, 2).reshape(N, N)); kratz = stufe(.03, .0, kr)*stufe(.35, .6, s2)*arm
    f = f*(1-dreck[..., None]*.72)+np.array([.055, .034, .022])*dreck[..., None]*.72; f = f*(1-kratz[..., None]*np.array([.25, .5, .5]))
    d1, z1 = poren(q, .00135, 21); por = (stufe(.42, .12, d1[:, 0])*(.4+.6*z1)).reshape(N, N); h = -por*5e-5+nf*3e-5
    if hand.any(): h = h+hand*np.clip((nd.gaussian_filter(f.mean(-1), 6)-f.mean(-1))*-.0022, -.0004, .0004)
    return f, h, np.clip(.50+.05*por+.05*nz+.25*dreck, 0, 1)
