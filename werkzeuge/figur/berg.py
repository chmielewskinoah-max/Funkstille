"""Kleidung 2: Berganzug (orange), Handschuhe, Bergstiefel mit Steigeisen, Klettergurt. -> berg.glb Teil 1"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); t0 = time.time()
from kleid import *; from PIL import Image; from schmuck import *; import schuh, hohl as hh
AUS = sys.argv[1]; N = int(sys.argv[2])
R = REG[FLAECHEN]; wahl = KOERPER[FLAECHEN].all(1) & np.isin(R, [1, 2, 3, 4, 5, 7, 8]).all(1); H = Huelle(wahl, 1); nr, F = H.kompakt(1); b = H.p(1)[nr]; n = normalen(b, F); W = (H.M[1]@GEW)[nr]
y, x, z = b[:, 1], np.abs(b[:, 0]), b[:, 2]; KN, FU = ORT['schienbeinL'][1], ORT['fussL'][1]; TAILLE = 1.045
gw = lambda *k: W[:, [NR[a+s_] for a in k for s_ in 'LR']].sum(1); AW, UA_ = gw('oberarm', 'oberarmB', 'unterarm', 'unterarmB', 'hand'), gw('unterarm', 'unterarmB', 'hand')
# --- Dicke der Isolierung ---
d = np.where(y > TAILLE, .024, .019)*(1-AW)+.017*AW; d = d-.010*np.exp(-((y-TAILLE)/.028)**2)*(1-AW); d = np.where((y < .92), .018-.004*stufe(.45, .30, y), d); d = d+.012*stufe(.36, .24, y)*(y < .5)
d = d-.004*stufe(.21, .27, x)*(y > .85)*UA_
sp_ = spanne(b, n, F, d, 200, .6, gew=np.clip(.35+.65*stufe(1.05, 1.2, y), 0, 1)); ns = normalen(sp_, F)
zc = lambda y: np.interp(y, [.9, 1.0, 1.1, 1.2, 1.35, 1.5], [.005, .0, .01, .02, .02, .0])
def lage(q, w):
    """Koordinaten für Nähte und Falten; w = (Armanteil links, rechts)"""
    aL, aR = arm(q, 'L'), arm(q, 'R'); al, ar = w[..., 0:1], w[..., 1:2]; s = np.where(ar[..., 0] > al[..., 0], aR[0], aL[0]); lo = np.where(ar > al, aR[1], aL[1]); return s, lo, aL[2], aL[3]
def wulst(d, breite, tief=1.): return -np.exp(-(np.abs(d)/(breite*.22))**2)*tief*.9-np.exp(-(np.abs(d)/breite)**1.2)*.8*tief      # Naht: schmale Rille + weites Tal
def knautsch(q, k=1.):
    """große weiche Falten + wenige scharfe Knicke, wie bei dickem, glattem Stoff"""
    v = np.stack([rauschen3(q, .11, 70+i, 1) for i in range(3)], -1)*.022; w = q+v
    a = grat(rauschen3(w@np.array([[.85, .5, 0], [-.5, .85, 0], [0, 0, 1]])*np.array([1, .45, 1]), .050, 3, 1), 1.); b_ = grat(rauschen3(w@np.array([[.8, -.6, 0], [.6, .8, 0], [0, 0, 1]])*np.array([1, .40, 1]), .034, 4, 1), 1.7)
    return k*(a*.0042+b_*.0026*stufe(-.15, .45, rauschen3(q, .09, 6, 2)))
def hoehe(q, nq, w, fein=True):
    y, x, z = q[..., 1], np.abs(q[..., 0]), q[..., 2]; aw = np.clip(w[..., 0]+w[..., 1], 0, 1); aw = stufe(.35, .65, aw); th, rb = bein(q); s, lo, L1, L2 = lage(q, w); beine = stufe(.90, .86, y)*(1-aw); rumpf = (1-aw)*(1-beine); hinten = np.clip(-np.cos(th), 0, 1); h = 0
    vz = z-zc(y); thr = np.arctan2(q[..., 0], vz)
    # wenige, weiche Kammern
    for yy in (1.375, 1.165): h = h+rumpf*wulst(y-yy-.012*np.cos(thr*2)*.5, .016, .0024)
    for ss in (.050, .190, .395): h = h+aw*wulst(s-ss, .015, .0024)
    for yy in (.77, .650): h = h+beine*wulst(y-yy-.010*np.cos(th), .014, .0020)
    h = h+knautsch(q, 1.)*(1-.3*beine)
    # gestauchte Falten an Ellenbogen, Handgelenk, Taille, Knie, Knöchel, Schritt
    h = h+aw*falten(lo, .026, .034, .060, 7, 1)*.0062*(np.exp(-((s-L1)/.060)**2)+.8*stufe(L1+L2-.10, L1+L2-.03, s)+.6*np.exp(-((s-.05)/.05)**2))
    h = h+rumpf*falten(q, .026, .06, .085, 8, 1)*.0062*np.exp(-((y-TAILLE)/.06)**2)
    h = h+beine*falten(q, .030, .042, .070, 9, 1)*(.0062*np.exp(-((y-KN)/.07)**2)*(.35+.8*hinten)+.0070*stufe(.34, .24, y)+.0045*np.exp(-((y-.84)/.05)**2))
    c = np.array([0, .885]); w_ = np.arctan2(y-c[1], x); r = np.hypot(x, y-c[1]); h = h+(1-aw)*grat(rauschen3(np.stack([w_*3., r*6, np.sign(q[..., 0])*3+np.sign(z)], -1), 1., 8, 1))*np.exp(-((r-.09)/.06)**2)*.0045
    if fein:
        h = h+rauschen3(q, .012, 21, 2)*.00016+grat(rauschen3(q, .020, 23, 2), 2.4)*.0005*stufe(.0, .5, rauschen3(q, .06, 24, 2))
        for nm in naehte(q, w): h = h-np.exp(-(nm/.0013)**2)*.0014+np.exp(-((nm-.004)/.0022)**2)*.0006
        for dz, m in reissver(q, w): h = h+m*(np.exp(-(dz/.0075)**4)*.0016-np.exp(-(dz/.0019)**2)*.0016)
    return h
def felder(q, w):
    """Farbflächen: 1 = schwarzer Besatz. Knie, Schienbein/Gamasche, Innenseite, Bündchen"""
    y, x = q[..., 1], np.abs(q[..., 0]); aw = stufe(.35, .65, np.clip(w[..., 0]+w[..., 1], 0, 1)); th, _ = bein(q); s, lo, L1, L2 = lage(q, w); vorn = np.cos(th)
    knie = np.minimum(np.minimum(y-(.395+.012*vorn), (.640-.030*(1-vorn))-y), (vorn-.02)*.075); gam = (.262+.030*vorn)-y; innen = np.minimum(np.minimum(.80-y, y-.30), (-np.sin(th)-.62)*.07); buend = np.minimum(s-(L1+L2-.045), 1)
    bein_ = np.where(aw < .5, np.maximum(np.maximum(knie, gam), innen), -1); return np.maximum(bein_, np.where(aw > .5, buend, -1))
def naehte(q, w):
    f = felder(q, w); y = q[..., 1]; th, _ = bein(q); aw = np.clip(w[..., 0]+w[..., 1], 0, 1); aus = [np.abs(f)]
    aus.append(np.where((aw < .3) & (y > .3) & (y < .95), np.abs(np.angle(np.exp(1j*(th-np.pi/2))))*.08, 1)); aus.append(np.where((aw < .35) & (y > .95), np.abs(q[..., 2]-zc(y)+.012), 1)*np.where(np.abs(q[..., 0]) > .09, 1, 50)); return aus
def reissver(q, w):
    """Reißverschlüsse: (Abstand zur Mitte, wo)"""
    y, x, xs, z = q[..., 1], np.abs(q[..., 0]), q[..., 0], q[..., 2]; rumpf = stufe(.4, .2, np.clip(w[..., 0]+w[..., 1], 0, 1))*(z > .02); r = lambda a, b: stufe(a-.004, a, y)*stufe(b+.004, b, y)
    return [(np.abs(xs-.004), rumpf*(y > .93)), (np.abs(xs-.052-.10*(y-1.24)), rumpf*r(1.170, 1.330)), (np.abs(xs+.052+.10*(y-1.24)), rumpf*r(1.190, 1.330)), (np.abs(xs-.080-.10*(y-1.24)), rumpf*r(1.215, 1.330)), (np.abs(x-.112-.35*(y-.90)), stufe(.4, .2, w[..., 0]+w[..., 1])*(z > 0)*r(.865, .975))]
WA = np.stack([W[:, [NR[a+s_] for a in ('oberarm', 'oberarmB', 'unterarm', 'unterarmB', 'hand')]].sum(1) for s_ in 'LR'], 1)
SOHLE, HO, DICK = .028, .215, .004; fs = schuh.stiefel(HO, DICK)
def ueber_stiefel(p):
    p = p.copy()
    for s_ in 'LR':
        i = np.where((p[:, 1] < .24) & (p[:, 0]*(1 if s_ == 'L' else -1) > 0))[0]; D = DREH['fuss'+s_]; o = np.array([ORT['fuss'+s_][0], -SOHLE, ORT['fuss'+s_][2]]); q_ = (p[i]-o)@D
        if s_ == 'R': q_[:, 0] *= -1
        for _ in range(8):
            r_ = q_*[1, 0, 1]-[.004, 0, -.006]; r_[:, 1] = 0; r_ /= np.linalg.norm(r_, axis=1, keepdims=True); ab = np.maximum(np.linalg.norm((q_-[.004, 0, -.006])[:, [0, 2]], axis=1), 1e-3); q_ = q_+r_*np.maximum(.066-ab+.004, 0)[:, None]*(q_[:, 1] > .115)[:, None]; q_ = q_+r_*np.clip(.005-fs(q_), 0, .01)[:, None]*(q_[:, 1] <= .15)[:, None]
        if s_ == 'R': q_[:, 0] *= -1
        p[i] = q_@D.T+o
    return p
sp_[:, 1] = np.where(sp_[:, 1] < .27, .27-(.27-sp_[:, 1])*(.27-.070)/(.27-.150), sp_[:, 1]); sp_ = glaette(ueber_stiefel(sp_), F, 4, .5, stufe(.27, .22, sp_[:, 1])*stufe(.09, .10, sp_[:, 1])); sp_ = ueber_stiefel(sp_); ns = normalen(sp_, F)
sg = sp_+ns*hoehe(sp_, ns, WA, False)[:, None]; ng = normalen(sg, F)
g = GLB(); sk = skelett_in(g); v, t, FN = ecken(F, H.FU[1]); uv = H.uv[1][t]; T = dreiecke(FN)
s_, _, L1, L2 = lage(sg, WA); f = np.minimum(np.minimum(-weichmin(sg[:, 1]-1.462, .089-np.hypot(sg[:, 0]*.90, (sg[:, 2]-.018)*np.where(sg[:, 2] < .018, 1.12, 1.)), .020), sg[:, 1]-(FU+.004+.022*stufe(.0, .06, sg[:, 2]))), np.where(WA.sum(1) > .5, (L1+L2-.012)-s_, 1))
q, T2, ex, rand = schneide(sg[v], T, f[v], np.concatenate([ng[v], uv, W[v]], 1)); 
from scipy.sparse.csgraph import connected_components; _, kl = np.unique(np.round(q/1e-5).astype(int), axis=0, return_inverse=True); kl = kl.reshape(-1); E_ = kl[T2]; _, c_ = connected_components(sp.coo_matrix((np.ones(len(E_)*2), (np.r_[E_[:, 0], E_[:, 1]], np.r_[E_[:, 1], E_[:, 2]])), (kl.max()+1,)*2), directed=False); T2 = T2[c_[E_[:, 0]] == np.bincount(c_[E_[:, 0]]).argmax()]
print('Anzug', len(T2), round(time.time()-t0, 1))
ORANGE = np.array([.56, .112, .017]); SCHWARZ = np.array([.020, .021, .023])
def frost(Q, Nq, h, saat=61):
    """angewehter Schnee: oben, auf Kanten der Falten, in Flecken"""
    a = rauschen3(Q, .085, saat, 3); k = rauschen3(Q, .0026, saat+1, 2); k2 = rauschen3(Q, .0040, saat+2, 2); oben = np.clip(Nq[..., 1], -.3, 1); kante = np.clip((h-np.median(h))/.003, -1, 1.2)
    lage_ = stufe(.0, .40, .75*oben+.42*a+.30*kante+.75*k-.92); koernchen = stufe(.74, .92, k2+.25*a)*.7; return np.clip(np.maximum(lage_, koernchen), 0, 1)
if N:
    B_ = Bild(uv, T, np.concatenate([sp_[v], ns[v], sg[v], ng[v], WA[v]], 1), N); Q, Nq, Qs, Ns, Wq = B_.w[..., :3], B_.w[..., 3:6], B_.w[..., 6:9], B_.w[..., 9:12], B_.w[..., 12:14]; Nq = Nq/np.linalg.norm(Nq, axis=-1, keepdims=True); Ns = Ns/np.linalg.norm(Ns, axis=-1, keepdims=True)
    h = hoehe(Q, Nq, Wq); nb = normalbild(Q+Nq*h[..., None], Qs, Ns, B_.da); ao = hell_dunkel(h, B_.da, (4, 10, 26))
    Image.fromarray((np.clip(np.stack([nb[..., 0]*.5+.5, nb[..., 1]*.5+.5, ao], -1), 0, 1)*255+.5).astype(np.uint8)).save(AUS+'/berg-fein.webp', quality=86, method=5)
    be = stufe(-.0006, .0006, felder(Q, Wq)); gr = rauschen3(Q, .07, 40, 4)[..., None]; fk = ORANGE*(1-be[..., None])+SCHWARZ*be[..., None]; fk = fk*(1+.13*gr+.08*rauschen3(Q, .010, 41, 3)[..., None]); fk = fk*(1+.20*np.clip(h/.004, -.6, 1)[..., None])
    for dz, m in reissver(Q, Wq): k_ = (m*stufe(.0085, .0075, dz))[..., None]; fk = fk*(1-k_)+SCHWARZ*k_; zahn = (m*stufe(.0024, .0016, dz)*(.55+.45*np.sign(np.sin(Q[..., 1]*2400))))[..., None]; fk = fk*(1-zahn*.6)+np.array([.12, .12, .125])*zahn*.6
    for nm in naehte(Q, Wq): st = (np.exp(-((nm-.0045)/.0007)**2)*(np.sin(Q.sum(-1)*1500) > -.2))[..., None]; fk = fk*(1-.45*st)
    dreck = np.clip(stufe(.2, .9, rauschen3(Q, .04, 44, 4)+.6*stufe(.5, .1, Q[..., 1])-.1), 0, 1)[..., None]; fk = fk*(1-.35*dreck)+np.array([.10, .075, .05])*.25*dreck
    fr = frost(Q, Nq, h)[..., None]; fk = fk*(1-.80*fr)+np.array([.70, .74, .78])*.80*fr
    Image.fromarray((np.clip(fk, 0, 1)**(1/2.2)*255+.5).astype(np.uint8)).save(AUS+'/berg-farbe.webp', quality=86, method=5); print('Bilder', round(time.time()-t0, 1))
if __name__ == '__main__' and '--nur' in sys.argv:
    j, w = beste4(ex[:, 5:]); g.netz('kleid_berg', q, ex[:, :3]/np.linalg.norm(ex[:, :3], axis=1, keepdims=True), T2, uv=ex[:, 3:5], gelenke=j, gewichte=w, material=g.material('kleid_berg'), skin=sk, hohl=hh.frei(hh.baum([(q, T2)]), q, ex[:, :3], .08, 16, ab=.003)); g.speichere(AUS+'/berg.glb'); print(round(time.time()-t0, 1))
