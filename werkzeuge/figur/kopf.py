"""Baut Maras Kopf, Hände, Augen, Wimpern und Haare -> figur/mara.glb + Texturen"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from teile import *; import hauttextur as ht; import haare as ha; from PIL import Image
AUS = sys.argv[1]; BAU = os.path.dirname(os.path.abspath(__file__)); N = int(sys.argv[2]) if len(sys.argv) > 2 else 1024; os.makedirs(AUS, exist_ok=True); t0 = time.time()
W = GEW; mitte = P[FLAECHEN].mean(1); innen, mundinnen = AUGENHOEHLE, MUNDRAUM
import lider as li
M, F, uv, FU, her = fein(1); q = M@P; Wk = M@W; _ag = zutat('eyes_high-poly', P)[0]; KUGEL = {s: li.kugel(_ag[_ag[:, 0]*s > 0]) for s in (1, -1)}; _wg = np.unique(F[GESICHTSFLAECHEN[her]])
for s in (1, -1):
    w_ = _wg[q[_wg, 0]*s > 0]
    if os.path.exists(BAU+'/auge_ziel.npz'): q = li.forme(q, li.ring(F, GESICHTSFLAECHEN[her], q, KUGEL[s][0]), KUGEL[s][0], ORT['augeL' if s > 0 else 'augeR'], w_, np.load(BAU+'/auge_ziel.npz'))
    q = li.lider_frei(q, w_, *KUGEL[s])
import lippen as lp; _i, _d = ziel('expression/units/caucasian/mouth-open'); _dp = np.zeros_like(P); np.add.at(_dp, _i, _d/10); q, LIPPE_Y = lp.forme(q, F, GESICHTSFLAECHEN[her], MUNDRAUM[her], (M@_dp)[:, 1])
n = normalen(q, F)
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
import foto as fo
os.makedirs(BAU+'/../ref', exist_ok=True); fo.merke(q, n, F, v, T, FN, un, uo, dabei, her, M, P, ziel, lm, N or 1024, {s: li.ring(F, GESICHTSFLAECHEN[her], q, KUGEL[s][0]) for s in (1, -1)})
FOTOS = os.path.exists(BAU+'/../ref/liste.json')
if N and not FOTOS: print('Keine Referenzbilder in werkzeuge/ref: Form wird gebaut, haut.webp bleibt, wie es ist (siehe LIESMICH.md)')
if N and FOTOS:
    SP = BAU+f'/../ref/bild_{N}.pkl'; import pickle
    if os.environ.get('SCHNELL') and os.path.exists(SP): bild = pickle.load(open(SP, 'rb'))
    else: bild = ht.male(q[v], n[v], un, uo, Tb, lm, N=N, A=A, foto=True); pickle.dump(bild, open(SP, 'wb'))
    fo.lege_auf(bild, N); fo.augenrahmen(bild, N, {s: li.ring(F, GESICHTSFLAECHEN[her], q, KUGEL[s][0]) for s in (1, -1)}, q); print('gemalt', round(time.time()-t0, 1)); np.save(os.path.dirname(os.path.abspath(__file__))+'/hautton.npy', bild['mittel'])
    bild['farbe'][int(N*.9965):, int(N*.9965):] = [.045, .008, .006]; bild['rau'][int(N*.9965):, int(N*.9965):] = .5; bild['farbe'][:int(N*.0036), :int(N*.0036)] = [.25, .115, .085]; bild['rau'][:int(N*.0036), :int(N*.0036)] = .30
    Image.fromarray(ht.srgb(bild['farbe'])).save(AUS+'/haut.webp', quality=88, method=5)
    no = bild['normal']; nb = np.stack([no[..., 0]*.5+.5, no[..., 1]*.5+.5, np.clip(bild['rau'], 0, 1)], -1)      # blau = Rauheit, z wird im Spiel ausgerechnet
    Image.fromarray((nb*255+.5).astype(np.uint8)).save(AUS+'/haut-fein.webp', quality=86, method=5)
# Formen: Blinzeln, Lächeln …
def regung(namen):
    """Summe mehrerer Gesichtsregungen; ':unten' nimmt nur den Teil unterhalb der Augenmitte (Unterlid), ':oben' nur den darüber"""
    dp = np.zeros_like(P); y0 = ORT['augeL'][1]
    for k, g in namen.items():
        k, _, teil = k.partition(':'); i, d = ziel('expression/units/caucasian/'+k); w = np.ones(len(i)) if not teil else ht.stufe(.001, -.003, P[i, 1]-y0) if teil == 'unten' else ht.stufe(-.003, .001, P[i, 1]-y0); np.add.at(dp, i, d*g*w[:, None]/10)
    return dp
def morph(namen):
    dp = regung(namen)
    d = M@dp; d = d+(M@P-q)*(ht.stufe(.034, .024, np.abs(q[:, 1]-ORT['augeL'][1]))*(q[:, 2] > .06))[:, None] if 'eye-left-closure' in namen and namen['eye-left-closure'] == 1 else d; return d[v], (normalen(q+d, F)-n)[v]
FORMEN = {'blinzeln': {'eye-left-closure': 1, 'eye-right-closure': 1}, 'laecheln': {'mouth-corner-puller': .8, 'eye-left-slit': .15, 'eye-right-slit': .15}, 'mundauf': {'mouth-open': .35, 'mouth-part-later': .3}, 'anstrengung': {'eyebrows-left-down': .7, 'eyebrows-right-down': .7, 'eye-left-slit': .45, 'eye-right-slit': .45, 'nose-compression': .25},
    'freundlich': {'mouth-corner-puller': .28, 'eye-left-slit:unten': .65, 'eye-right-slit:unten': .65, 'eye-left-opened-up:oben': .32, 'eye-right-opened-up:oben': .32}}      # freundlicher Blick: Unterlid leicht gehoben, Oberlid offener, Mundwinkel etwas hoch
import hohl as hh
augen_netz = (auge, dreiecke(af)); dicht = hh.baum([(q[v], T), augen_netz])
HK = hh.frei(dicht, q[v], n[v], .09, 40); HK = np.where(mraum, HK*.15, HK); _a = np.hypot((np.abs(q[v][:, 0])-.031)/.026, (q[v][:, 1]-ORT['augeL'][1]-.007)/.014); HK = HK+(1-HK)*.55*ht.stufe(1.2, .6, _a)*(q[v][:, 2] > .08)*(~mraum); print('Schatten', round(time.time()-t0, 1))
g = GLB(); sk = skelett_in(g)
def rein(name, p, n, F, uv, W, formen=None, **k):
    j, w = beste4(W); return g.netz(name, p, n, dreiecke(F) if F.shape[1] == 4 else F, uv=uv, gelenke=j, gewichte=w, formen=formen, material=g.material(name), skin=sk, **k)
# Lidkanten an die Haut anhängen
RING = {s: li.ring(F, GESICHTSFLAECHEN[her], q, KUGEL[s][0]) for s in (1, -1)}; v2, FN2, p2, n2, u2, h2 = [v], [FN], [q[v]], [n[v]], [un], [HK]; o_ = len(v)
for s in (1, -1):
    pr, fr_, wr = li.randstreifen(q, RING[s], KUGEL[s][0], n); fr_ = fr_ if np.cross(pr[fr_[0, 1]]-pr[fr_[0, 0]], pr[fr_[0, 3]]-pr[fr_[0, 0]])@(KUGEL[s][0]+[0, 0, .01]-pr[0]) > 0 else fr_[:, ::-1]
    nr_ = normalen(pr, fr_); nr_ = nr_*.5+np.array([0, 0, .8]); nr_ /= np.linalg.norm(nr_, axis=1, keepdims=True); ia_ = np.argmax(np.abs(q[RING[s]][:, 0])); ob_f = (fr_ % len(RING[s])).min(1) < ia_; ob_f &= (fr_ % len(RING[s])).max(1) <= ia_
    for teil_, uv_ in ((ob_f, .9983), (~ob_f, .0017)): v2.append(wr); FN2.append(fr_[teil_]+o_); o_ += len(pr); p2.append(pr); n2.append(nr_); u2.append(np.tile([uv_, uv_], (len(pr), 1)))      # oben dunkle Wimpernlinie, unten feuchter Lidrand
    ob_ = np.interp(pr[:, 1]-KUGEL[s][0][1], [-.0015, .0012], [.55, .10]); h2 += [np.repeat([1., .85, .45], len(RING[s]))*ob_]*2
vg = np.concatenate(v2); MO = {}
for k, x in FORMEN.items():
    dp, dn = morph(x); alle = np.zeros((len(q), 3)); alle[v] = dp; MO[k] = (alle[vg], np.concatenate([dn, np.zeros((len(vg)-len(v), 3))]))
rein('haut', np.concatenate(p2), np.concatenate(n2), np.concatenate(FN2), np.concatenate(u2), Wk[vg], MO, hohl=np.concatenate(h2))
# Augen: eigene glatte Kugeln mit Hornhaut-Wölbung
for s in (1, -1):
    pk = auge[(auge[:, 0]*s) > 0]; hinten = pk[pk[:, 2] < np.median(pk[:, 2])]; c = (pk.min(0)+pk.max(0))/2; r = (pk[:, 0].max()-pk[:, 0].min())/2; c, r = KUGEL[s]
    ns, nr = 40, 26; pts = []; uvs = []
    for i in range(nr+1):
        th = (i/nr)**1.15*np.pi*.62
        for j in range(ns+1):
            ph = j/ns*2*np.pi; d = np.array([np.sin(th)*np.cos(ph), np.sin(th)*np.sin(ph), np.cos(th)])
            beule = li.beule(th)
            pts.append(c+d*r*(1+beule)); rr = th/(np.pi*.62)*.5; uvs.append([.5+np.cos(ph)*rr, .5-np.sin(ph)*rr])
    pts = np.array(pts); uvs = np.array(uvs); ix = np.arange((nr+1)*(ns+1)).reshape(nr+1, ns+1); Fa = np.stack([ix[:-1, :-1], ix[1:, :-1], ix[1:, 1:], ix[:-1, 1:]], -1).reshape(-1, 4)
    na = normalen(pts, Fa); na[:ns+1] = [0, 0, 1]
    # Naht schließen
    for i in range(nr+1): m = na[ix[i, 0]]+na[ix[i, ns]]; na[ix[i, 0]] = na[ix[i, ns]] = m/np.linalg.norm(m)
    Wa = np.zeros((len(pts), len(NAMEN))); Wa[:, NR['augeL' if s > 0 else 'augeR']] = 1
    rein('auge'+('L' if s > 0 else 'R'), pts, na, Fa, uvs, Wa, hohl=li.lidschatten(pts, q[RING[s]])); print('Auge', c.round(4), round(r, 4), ORT['augeL'].round(4))
ZAHN_Z = .1530
def karten(name, neu, formen=False):
    qz, fz, uz, fu, mm = zutat(name, P); vv, tt, ff = ecken(fz, fu); nn = normalen(qz, fz)
    _, naeh = cKDTree(q).query(qz); Wz = Wk[naeh]
    fm = None
    if formen:
        fm = {}
        for k, x in FORMEN.items():
            dp = regung(x)
            q2 = zutat(name, P+dp)[0]; fm[k] = ((q2-qz)[vv], np.zeros_like(qz[vv]))
    if neu == 'zaehne': m_z = np.array([0, qz[:, 1].mean(), qz[:, 2].min()]); qz = m_z+(qz-m_z)*[.76, .95, .90]
    if neu == 'zaehne':      # eigene Schneidezähne vor die alte Zahnreihe setzen
        zp, zn, zf, zh = lp.zaehne(LIPPE_Y, ZAHN_Z); k0 = len(vv); nul = np.zeros_like(zp); wz_ = np.zeros((len(zp), len(NAMEN))); wz_[:, NR['kopf']] = 1; fm = {k: (np.concatenate([a, nul]), np.concatenate([b, nul])) for k, (a, b) in fm.items()}
        rein(neu, np.concatenate([qz[vv], zp]), np.concatenate([nn[vv], zn]), np.concatenate([ff, zf+k0]), np.zeros((k0+len(zp), 2)), np.concatenate([Wz[vv], wz_]), fm, hohl=np.concatenate([np.full(k0, .12), zh])); return qz
    rein(neu, qz[vv], nn[vv], ff, np.stack([uz[tt][:, 0], 1-uz[tt][:, 1]], 1), Wz[vv], fm, hohl=hh.frei(hh.baum([(q[v], T), (qz, dreiecke(fz))]), qz[vv], nn[vv], .05, 32, ab=.004) if neu.startswith('haar') else np.interp(qz[vv][:, 1]-ORT['augeL'][1], [-.005, -.001], [.42, 1.]) if neu == 'wimpern' else np.ones(len(vv))); return qz
from scipy.spatial import cKDTree
# Wimpern: einzeln, wandern beim Blinzeln mit dem Lid und klappen dabei nach unten
wt = [li.wimpern(q, RING[s], KUGEL[s][0], 3+s) for s in (1, -1)]; o_ = len(wt[0][0]); wp, wn, wu = [np.concatenate([a[i] for a in wt]) for i in (0, 1, 2)]; wt3 = np.concatenate([wt[0][3], wt[1][3]+o_]); wr, wz = [np.concatenate([a[i] for a in wt]) for i in (4, 5)]
fmw = {}; oben_ = wn[:, 1] > 0
for k, x in FORMEN.items():
    alle = np.zeros((len(q), 3)); alle[v] = morph(x)[0]; d_ = alle[wr]; kl = {'blinzeln': 1.05, 'anstrengung': .35, 'laecheln': .1}.get(k, 0)*oben_; h_ = wp-wz; cs, sn = np.cos(kl), np.sin(kl); d_ = d_+np.stack([0*cs, h_[:, 1]*(cs-1)-h_[:, 2]*sn, h_[:, 1]*sn+h_[:, 2]*(cs-1)], 1); fmw[k] = (d_, np.zeros_like(d_))
rein('wimpern', wp, wn, wt3, wu, Wk[wr], fmw, hohl=np.ones(len(wp))); print('Wimpern', len(wt3), 'Dreiecke')
karten('teeth_teeth_base', 'zaehne', True)
import haare as ha
KM = np.array([0, ORT['augeL'][1]+.012, .008]); hb_ = hh.baum([(P, dreiecke(FLAECHEN[(REG[FLAECHEN] <= 1).all(1) & ~innen & ~mundinnen]))]); form_k = ha.Kopfform(hb_, KM)
_KF = fein(0); KB = hh.baum([(P, dreiecke(_KF[1]))]); (hp, hn, huv, hf, hho, hton, hl), oz = ha.offen(form_k, lm['auge'], KB); lose = np.arange(len(hp)) >= oz
# oben folgt das Haar dem Kopf, auf den Schultern zur Hälfte der Brust
Wh = np.zeros((len(hp), len(NAMEN))); tief_ = ht.stufe(lm['auge'][1]-.10, lm['auge'][1]-.22, hp[:, 1])*.75; Wh[:, NR['kopf']] = 1-tief_; Wh[:, NR['hals']] = tief_*.35; Wh[:, NR['brust']] = tief_*.65
def teil_haar(name, m):
    FF = hf[m[hf].all(1)]; nu, inv = np.unique(FF, return_inverse=True); FF = inv.reshape(FF.shape); f4 = np.stack([hton[nu]/2, hl[nu], hton[nu]/2, np.ones(len(nu))], 1)
    rein(name, hp[nu], hn[nu], FF, huv[nu], Wh[nu], hohl=hho[nu], farbe=f4); print(name, len(FF)*2, 'Dreiecke')
teil_haar('haar', ~lose); teil_haar('straehnen', lose)
if N or not os.path.exists(AUS+'/haar.webp'): ha.bild(AUS+'/haar.webp')
li.wimpernbild(AUS+'/wimpern.webp')
g.speichere(AUS+'/mara.glb'); print(os.path.getsize(AUS+'/mara.glb')//1024, 'KB', round(time.time()-t0, 1), 's')
