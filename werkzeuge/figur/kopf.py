"""Baut Maras Kopf, Hände, Augen, Wimpern und Haare -> figur/mara.glb + Texturen"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from teile import *; import hauttextur as ht; import haare as ha; from PIL import Image
AUS = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 1024; os.makedirs(AUS, exist_ok=True); t0 = time.time()
W = GEW; mitte = P[FLAECHEN].mean(1); innen, mundinnen = AUGENHOEHLE, MUNDRAUM
M, F, uv, FU, her = fein(1); q = M@P; n = normalen(q, F); Wk = M@W
v, t, FN = ecken(F, FU); uo = uv[t]; un = ht.kopf_uv(uo); dabei = GESICHTSFLAECHEN[her] | (MUNDRAUM[her])
nu, inv = np.unique(FN[dabei], return_inverse=True); FN = inv.reshape(-1, 4); v = v[nu]; uo = uo[nu]; un = un[nu]; T = dreiecke(FN); FK = F[dabei]
mraum = (uo[:, 0] > .745) & (uo[:, 1] > .85); un[mraum] = [.9985, .9985]; Tb = T[~mraum[T].any(1)]
print('Kopf', len(v), 'Punkte', len(T), 'Dreiecke')
# Merkpunkte im Gesicht
auge, af, au, afu, am = zutat('eyes_high-poly', P); auL = auge[auge[:, 0] > 0]
vorn = q[np.abs(q[:, 0]) < .004]; vorn = vorn[(vorn[:, 1] > ORT['kopf'][1]-.03)]
nase = vorn[np.argmax(vorn[:, 2]-(np.abs(vorn[:, 1]-ORT['augeL'][1]+.035) > .025)*1)]
lid = (.0155, .0062); am_ = auL[auL[:, 2] > auL[:, 2].max()-.004].mean(0)
lz = [y for y in np.linspace(nase[1]-.012, nase[1]-.05, 60)]
prof = np.array([[y, vorn[np.argsort(np.abs(vorn[:, 1]-y))[:4]][:, 2].max()] for y in lz])
ju = (0.905*2048, 0.516*2048)
lipp = np.where((np.abs(uo[v*0+np.arange(len(v))][:, 0]-.9135) < .004) & (np.abs(uo[:, 1]-.5165) < .006))[0]
mund = q[v[lipp]].mean(0); mund[0] = 0
a = am_; br = [(.0100, a[1]+.0090, .0034), (.0165, a[1]+.0108, .0040), (.0250, a[1]+.0134, .0037), (.0340, a[1]+.0156, .0029), (.0430, a[1]+.0152, .0019), (.0500, a[1]+.0118, .0006)]
lm = dict(mund=mund, nase=nase, auge=a, lid=lid, haaransatz=a[1]+.07, wange=(.040, nase[1]+.004, a[2]-.012), kinn=(0, mund[1]-.026, mund[2]), braue=br,
          haare=lambda PP: ha.haaransatz(PP, a), ohrmaske=lambda PP: ht.stufe(.058, .068, np.abs(PP[..., 0]))*ht.stufe(-.035, -.01, PP[..., 1]-a[1]+.0)*(PP[..., 1] < a[1]+.03))
print({k: np.round(x, 4) for k, x in lm.items() if k not in ('ohrmaske', 'haare')})
if N:
    bild = ht.male(q[v], n[v], un, uo, Tb, lm, N=N, A=A); print('gemalt', round(time.time()-t0, 1)); np.save(os.path.dirname(os.path.abspath(__file__))+'/hautton.npy', bild['mittel'])
    bild['farbe'][int(N*.9965):, int(N*.9965):] = [.045, .008, .006]; bild['rau'][int(N*.9965):, int(N*.9965):] = .5
    Image.fromarray(ht.srgb(bild['farbe'])).save(AUS+'/haut.webp', quality=88, method=5)
    no = bild['normal']; nb = np.stack([no[..., 0]*.5+.5, no[..., 1]*.5+.5, np.clip(bild['rau'], 0, 1)], -1)      # blau = Rauheit, z wird im Spiel ausgerechnet
    Image.fromarray((nb*255+.5).astype(np.uint8)).save(AUS+'/haut-fein.webp', quality=86, method=5)
# Formen: Blinzeln, Lächeln …
def morph(namen):
    dp = np.zeros_like(P)
    for k, g in namen.items(): i, d = ziel('expression/units/caucasian/'+k); np.add.at(dp, i, d*g/10)
    q2 = M@(P+dp); return (q2-q)[v], (normalen(q2, F)-n)[v]
FORMEN = {'blinzeln': {'eye-left-closure': 1, 'eye-right-closure': 1}, 'laecheln': {'mouth-corner-puller': .8, 'eye-left-slit': .15, 'eye-right-slit': .15}, 'mundauf': {'mouth-open': .35, 'mouth-part-later': .3}, 'anstrengung': {'eyebrows-left-down': .7, 'eyebrows-right-down': .7, 'eye-left-slit': .45, 'eye-right-slit': .45, 'nose-compression': .25}}
import hohl as hh
augen_netz = (auge, dreiecke(af)); dicht = hh.baum([(q[v], T), augen_netz])
HK = hh.frei(dicht, q[v], n[v], .09, 40); print('Schatten', round(time.time()-t0, 1))
g = GLB(); sk = skelett_in(g)
def rein(name, p, n, F, uv, W, formen=None, **k):
    j, w = beste4(W); return g.netz(name, p, n, dreiecke(F) if F.shape[1] == 4 else F, uv=uv, gelenke=j, gewichte=w, formen=formen, material=g.material(name), skin=sk, **k)
rein('haut', q[v], n[v], FN, un, Wk[v], {k: morph(x) for k, x in FORMEN.items()}, hohl=HK)
# Augen: eigene glatte Kugeln mit Hornhaut-Wölbung
for s in (1, -1):
    pk = auge[(auge[:, 0]*s) > 0]; hinten = pk[pk[:, 2] < np.median(pk[:, 2])]; c = (pk.min(0)+pk.max(0))/2; r = (pk[:, 0].max()-pk[:, 0].min())/2; c = ORT['augeL' if s > 0 else 'augeR'].copy(); r = pk[:, 2].max()-c[2]-.0006
    ns, nr = 40, 26; pts = []; uvs = []
    for i in range(nr+1):
        th = (i/nr)**1.15*np.pi*.62
        for j in range(ns+1):
            ph = j/ns*2*np.pi; d = np.array([np.sin(th)*np.cos(ph), np.sin(th)*np.sin(ph), np.cos(th)])
            ir = .485; beule = .085*ht.stufe(ir+.10, .0, th)
            pts.append(c+d*r*(1+beule)); rr = th/(np.pi*.62)*.5; uvs.append([.5+np.cos(ph)*rr, .5-np.sin(ph)*rr])
    pts = np.array(pts); uvs = np.array(uvs); ix = np.arange((nr+1)*(ns+1)).reshape(nr+1, ns+1); Fa = np.stack([ix[:-1, :-1], ix[1:, :-1], ix[1:, 1:], ix[:-1, 1:]], -1).reshape(-1, 4)
    na = normalen(pts, Fa); na[:ns+1] = [0, 0, 1]
    # Naht schließen
    for i in range(nr+1): m = na[ix[i, 0]]+na[ix[i, ns]]; na[ix[i, 0]] = na[ix[i, ns]] = m/np.linalg.norm(m)
    Wa = np.zeros((len(pts), len(NAMEN))); Wa[:, NR['augeL' if s > 0 else 'augeR']] = 1
    rein('auge'+('L' if s > 0 else 'R'), pts, na, Fa, uvs, Wa, hohl=hh.frei(hh.baum([(q[v], T)]), pts, na, .05, 40, ab=.0004)); print('Auge', c.round(4), round(r, 4), ORT['augeL'].round(4))
def karten(name, neu, formen=False):
    qz, fz, uz, fu, mm = zutat(name, P); vv, tt, ff = ecken(fz, fu); nn = normalen(qz, fz)
    _, naeh = cKDTree(q).query(qz); Wz = Wk[naeh]
    fm = None
    if formen:
        fm = {}
        for k, x in FORMEN.items():
            dp = np.zeros_like(P)
            for kk, gg in x.items(): i, d = ziel('expression/units/caucasian/'+kk); np.add.at(dp, i, d*gg/10)
            q2 = zutat(name, P+dp)[0]; fm[k] = ((q2-qz)[vv], np.zeros_like(qz[vv]))
    rein(neu, qz[vv], nn[vv], ff, np.stack([uz[tt][:, 0], 1-uz[tt][:, 1]], 1), Wz[vv], fm, hohl=hh.frei(hh.baum([(q[v], T), (qz, dreiecke(fz))]), qz[vv], nn[vv], .05, 32, ab=.004) if neu.startswith('haar') else np.interp(qz[vv][:, 1]-ORT['augeL'][1], [-.005, -.001], [.42, 1.]) if neu == 'wimpern' else np.ones(len(vv))); return qz
from scipy.spatial import cKDTree
karten('eyelashes_eyelashes01', 'wimpern', True)
karten('teeth_teeth_base', 'zaehne', True)
import haare as ha
KM = np.array([0, ORT['augeL'][1]+.012, .008]); hb_ = hh.baum([(P, dreiecke(FLAECHEN[(REG[FLAECHEN] <= 1).all(1) & ~innen & ~mundinnen]))]); form_k = ha.Kopfform(hb_, KM)
(hp, hn, huv, hf, hho, hton, hl), oz = ha.baue(form_k, lm['auge'], KNOTEN); Wh = np.zeros((len(hp), len(NAMEN))); Wh[:, NR['kopf']] = 1
lose = (np.arange(len(hp)) >= oz[0]) & (np.arange(len(hp)) < oz[1]); idx = np.arange(len(hp)) >= oz[1]; tz_ = np.linalg.norm(ORT['zopf1']-hp, axis=1); st = np.array([0, .055, .135, .225]); fr = np.interp(ORT['zopf1'][1]-hp[:, 1], [.0, .045, .125, .215, .30], [0, 1, 2, 3, 3.0])
for i in range(4): Wh[idx, NR[f'zopf{i+1}']] = np.clip(1-np.abs(fr[idx]-i), 0, 1)
Wh[idx, NR['kopf']] = 0
def teil_haar(name, m):
    FF = hf[m[hf].all(1)]; nu, inv = np.unique(FF, return_inverse=True); FF = inv.reshape(FF.shape); f4 = np.stack([hton[nu]/2, hl[nu], hton[nu]/2, np.ones(len(nu))], 1)
    rein(name, hp[nu], hn[nu], FF, huv[nu], Wh[nu], hohl=hho[nu], farbe=f4); print(name, len(FF)*2, 'Dreiecke')
teil_haar('haar', ~idx & ~lose); teil_haar('straehnen', lose); teil_haar('zopf', idx)
if N or not os.path.exists(AUS+'/haar.webp'): ha.bild(AUS+'/haar.webp')
# Haargummi
u_, w_ = np.meshgrid(np.linspace(0, 2*np.pi, 21), np.linspace(0, 2*np.pi, 9), indexing='ij'); ga = e(np.array([-.05, -.05, -1.])); g1 = e(np.cross(ga, [1, 0, 0])); g2 = np.cross(ga, g1)
gp = (KNOTEN+[0, 0, -.003])+((.0105+.0042*np.cos(w_))[..., None]*(np.cos(u_)[..., None]*g1+np.sin(u_)[..., None]*g2)+(.0060*np.sin(w_))[..., None]*ga); gi = np.arange(21*9).reshape(21, 9); gf = np.stack([gi[:-1, :-1], gi[1:, :-1], gi[1:, 1:], gi[:-1, 1:]], -1).reshape(-1, 4); gp = gp.reshape(-1, 3); gn = normalen(gp, gf)
Wg = np.zeros((len(gp), len(NAMEN))); Wg[:, NR['kopf']] = 1; rein('haargummi', gp, gn, gf, np.zeros((len(gp), 2)), Wg, hohl=np.ones(len(gp)))
Image.open(A+'/textures/eyelashes_eyelashes01.png').convert('RGBA').split()[3].convert('RGB').save(AUS+'/wimpern.webp', quality=88)
g.speichere(AUS+'/mara.glb'); print(os.path.getsize(AUS+'/mara.glb')//1024, 'KB', round(time.time()-t0, 1), 's')
