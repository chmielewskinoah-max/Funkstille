"""Kleidung 2, zweiter Teil: Kapuze mit Fell, Mütze, Skibrille, Schlauchschal, Kragen, Rucksack, Gurt, Handschuhe, Stiefel, Steigeisen, Funkgerät"""
import sys; NP = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].isdigit() else 0
exec(open(__file__.replace('pack.py', 'berg.py')).read())
from flaeche import Atlas; import haare as ha
at = Atlas(NP); auge = ORT['augeL']; EY = auge[1]; hW = ex[:, 5:]; hn = ex[:, :3]/np.linalg.norm(ex[:, :3], axis=1, keepdims=True)
Mf, Ff, uf_, FUf, her = fein(1); kopfF = Ff[GESICHTSFLAECHEN[her]]; Pf = Mf@P; Wf = Mf@GEW; kopfbaum = hh.baum([(Pf, dreiecke(kopfF))]); koerperbaum = hh.baum([(Pf, dreiecke(Ff))])
kf = ha.Kopfform(hh.baum([(P, dreiecke(FLAECHEN[(REG[FLAECHEN] <= 1).all(1) & ~AUGENHOEHLE & ~MUNDRAUM]))]), np.array([0, EY+.012, .008])); anzugbaum = hh.baum([(q, T2)]); trA = Traeger(anzugbaum, q, hW)
aermel = hW[:, [NR[a+s_] for a in ('oberarm', 'oberarmB', 'unterarm', 'unterarmB', 'hand') for s_ in 'LR']].sum(1); T_rumpf = T2[(aermel[T2] < .5).all(1)]; trR = Traeger(hh.baum([(q, T_rumpf)]), q, hW)
def gewicht(**k): w = np.zeros(len(NAMEN)); [w.__setitem__(NR[a], b) for a, b in k.items()]; return w
def misch(a, b, t): return a*(1-t)[:, None]+b*t[:, None]
KOPF, HALS, BRUST = gewicht(kopf=1), gewicht(hals=1), gewicht(brust=1); TUCH = []      # Tuch-Teile: (p, n, T, uv, W)
schnee = lambda f_, Q, Nq, h, k=1., saat=61: (lambda fr: f_*(1-.8*fr)+np.array([.70, .74, .78])*.8*fr)(np.clip(frost(Q, Nq, h, saat)*k, 0, 1)[..., None])
knitter = lambda Q, a=1.: a*(knautsch(Q, .30)+grat(rauschen3(Q, .020, 23, 2), 2.4)*.0006*stufe(.0, .5, rauschen3(Q, .06, 24, 2))+rauschen3(Q, .012, 21, 2)*.00016)
melange = lambda Q, f_, s=.12: np.asarray(f_)*(1+s*rauschen3(Q, .05, 40, 3)[..., None]+.10*rauschen3(Q, .004, 42, 2)[..., None])
# ---------- Mütze ----------
def muetze(u, v):
    ph = 2*np.pi*u; c = np.cos(ph); th = np.radians(np.where(c > 0, 95-21*c**1.2 if False else 95-15*np.abs(c)**1.3, 95+20*np.abs(c)))*(1-v)
    dd = np.stack([np.sin(th)*np.sin(ph), np.cos(th), np.sin(th)*np.cos(ph)], -1); r = kf.r(dd)+.0125+.0055*stufe(.30, .27, v)*stufe(-.02, .05, v)+.010*stufe(.5, 1, v)+.0016*np.sin(ph*3+v*9)*stufe(.3, .5, v)*stufe(1., .85, v); return kf.c+dd*r[..., None]
def h_strick(u, v, Q, Nq): r = np.cos(2*np.pi*u*84); m = np.sin(2*np.pi*(v*62+.25*np.abs(((u*84) % 1)-.5)*2)); return .0011*np.abs(r)**.6*np.sign(r)*np.clip((1-v)*3, 0, 1)+.00045*m-.0028*np.exp(-((v-.285)/.012)**2)+.0004*rauschen3(Q, .02, 5, 2)
GRAU = np.array([.040, .043, .048])
m_ = at.dazu(muetze, (0, .5, .5, .75), 56, 22, h_strick, lambda u, v, Q, Nq, h: schnee(melange(Q, GRAU, .2)*(1+90*h[..., None]), Q, Nq, h, .55)); TUCH.append(m_[:4]+(np.tile(KOPF, (len(m_[0]), 1)),))
# ---------- Kapuze ----------
def kapuze(u, v):
    psi = np.pi*(.02+.96*u); al = np.radians(np.interp(v, [0, .10, .30, .55, .80, 1.0], [60, 66, 90, 135, 180, 212])); r = np.interp(np.degrees(al), [60, 66, 90, 115, 135, 160, 180, 212], [.300, .306, .312, .305, .285, .245, .215, .205]); rx = np.interp(v, [0, .1, .3, .55, .8, 1], [.114, .126, .136, .138, .132, .125])
    c, s_ = np.cos(psi), np.sin(psi); cx = np.sign(c)*np.abs(c)**.80; sx = np.abs(s_)**.72; O = np.array([0, 1.540, .004]); rad = r*sx
    kammer = np.zeros_like(u)
    for vv in (.16, .40, .64, .86): kammer = kammer+wulst(v-vv, .045, .0045)
    kammer = kammer+wulst(np.abs(cx)*rx-.052, .012, .0045)*stufe(.03, .12, v); p = np.stack([-cx*rx, O[1]+rad*np.sin(al), O[2]+rad*np.cos(al)], -1); aus = p-np.array([0, 1.62, 0]); aus /= np.linalg.norm(aus, axis=-1, keepdims=True)
    k1 = knautsch(p, 1.3)*stufe(.02, .12, v); return p+aus*(kammer+k1+.004)[..., None]
def h_kap(u, v, Q, Nq):
    h = knitter(Q, 1.1)
    for vv in (.16, .40, .64, .86): h = h-np.exp(-((v-vv)/.004)**2)*.0016
    return h
def f_kap(u, v, Q, Nq, h): fk = ORANGE*(1+.13*rauschen3(Q, .07, 40, 4)[..., None]+.08*rauschen3(Q, .010, 41, 3)[..., None])*(1+.2*np.clip(h/.003, -.6, 1)[..., None]); st = stufe(.028, .022, v)[..., None]; return schnee(fk*(1-st)+SCHWARZ*st, Q, Nq, h, 1.1)
k_ = at.dazu(kapuze, (0, 0, .5, .5), 56, 48, h_kap, f_kap); vk_ = k_[4][:, 1]; tief = np.clip(stufe(1.66, 1.55, k_[0][:, 1])+stufe(.70, 1., vk_), 0, 1); Wkap = misch(np.tile(KOPF, (len(k_[0]), 1)), np.tile(BRUST, (len(k_[0]), 1)), tief*.85); TUCH.append(k_[:4]+(Wkap,))
# ---------- Kragen: steht vorn offen ----------
def kragen(u, v):
    ph = np.radians(-158+316*u)+np.pi*0; ph = ph+np.pi; ph_v = np.radians(180-(158-10*v)) ; w_ = np.pi+np.radians((u-.5)*2*(158-11*np.clip(v*2, 0, 1)*1.0)); auss = np.interp(v, [0, .42, .5, .58, 1], [1, 1, .5, 0, 0]); hoch = np.interp(v, [0, .42, .5, .58, 1], [0, .92, 1, .92, .15])
    s_, c = np.sin(w_), np.cos(w_); vorn = np.clip(c, 0, 1); hoch = hoch*(.30+.70*stufe(0, .055, np.minimum(u, 1-u))); r0 = .112+.010*hoch+.018*vorn*hoch-.012*np.clip(-c, 0, 1); r = r0+(auss-.5)*.026*(1+.5*np.sin(hoch*np.pi)); y0 = 1.484-.034*vorn**1.5-.004*np.abs(s_)+.012*np.clip(-c, 0, 1); H_ = .098-.030*vorn+.01*np.clip(-c, 0, 1)
    p = np.stack([r*s_*1.02, y0+H_*hoch, .012+r*c*1.0+.012*vorn], -1); k1 = knautsch(p, .8); return p+np.stack([s_, 0*s_, c], -1)*(k1*(auss-.5)*2)[..., None]
f_krag = lambda u, v, Q, Nq, h: (lambda inn: schnee((ORANGE*(1+.12*rauschen3(Q, .05, 47, 3)[..., None]))*(1-inn)+SCHWARZ*1.3*inn, Q, Nq, h, .9, 71))(stufe(.515, .53, v)[..., None])
kr = at.dazu(kragen, (.5, .75, 1, 1), 60, 14, lambda u, v, Q, Nq: knitter(Q)-.0016*np.exp(-((v-.40)/.012)**2), f_krag); TUCH.append(kr[:4]+(np.tile(BRUST*.8+HALS*.2, (len(kr[0]), 1)),))
# ---------- Schlauchschal ----------
gu, gv = np.meshgrid(np.linspace(0, 2*np.pi, 73), np.linspace(0, 1, 24), indexing='ij'); GG = np.zeros(gu.shape+(3,))
for i in range(73):
    c, s_ = np.cos(gu[i, 0]), np.sin(gu[i, 0]); oben = np.interp(c, [-1, -.2, .35, .75, 1], [1.660, 1.655, 1.632, 1.609, 1.605])
    for j in range(24):
        yy = 1.462+(oben-1.462)*gv[i, j]; m0 = np.array([0, yy, np.interp(yy, [1.46, 1.56, 1.62], [.010, .035, .045])]); h_ = koerperbaum.ray_cast(Vector(m0+np.array([s_, 0, c])*.16), Vector([-s_, 0, -c]), .16); r_ = .16-h_[3] if h_[0] is not None else .05; GG[i, j] = m0+np.array([s_, 0, c])*(min(r_, .125)+.0075)
rad_ = np.linalg.norm((GG-np.stack([0*gv, GG[..., 1], np.interp(GG[..., 1], [1.46, 1.56, 1.62], [.010, .035, .045])], -1)), axis=-1)
for _ in range(10): rad_[:-1] = np.maximum(rad_[:-1], (np.roll(rad_[:-1], 1, 0)+np.roll(rad_[:-1], -1, 0))/2-.0002); rad_[-1] = rad_[0]; rad_[:, 1:-1] = np.maximum(rad_[:, 1:-1]*.6+.4*(rad_[:, 2:]+rad_[:, :-2])/2, rad_[:, 1:-1]*.995)
from scipy.interpolate import RectBivariateSpline; sR = RectBivariateSpline(gu[:, 0], gv[0], rad_, kx=3, ky=3, s=2e-5); sY = RectBivariateSpline(gu[:, 0], gv[0], GG[..., 1], kx=3, ky=3)
SCHAL_WEITE = [(0, .108), (.30, .1060), (.62, .1000), (.86, .0930), (1, .0900)]      # Höhe (0 unten, 1 Rand am Kinn) -> Weite in Metern
def schlauch(u, v):
    w_ = 2*np.pi*(u % 1); c = np.cos(w_); yy = sY(w_, v, grid=False)+.006*stufe(.6, 1, v)*np.clip(c, 0, 1); weit = np.interp(v, *zip(*SCHAL_WEITE))*(1-.05*np.abs(np.sin(w_))-.13*np.clip(-c, 0, 1)); eng = sR(w_, v, grid=False)+.0045; r = .5*(eng+weit+np.sqrt((eng-weit)**2+.008**2))
    # drei schwere Falten legen sich vorn übereinander
    for v0, sch, st in ((.26, .10, .0085), (.52, -.12, .0095), (.76, .08, .0070)): d_ = v-v0-sch*np.sin(w_+v0*9)*.55; r = r+st*np.where(d_ > 0, np.exp(-(d_/.050)**2), np.exp(-(d_/.115)**2))*(.72+.28*np.sin(w_*3+v0*20))
    r = r+.004*np.clip(c, 0, 1)*stufe(.6, .9, v)-.004*stufe(.95, 1., v)*np.clip(.3-c, 0, 1); z0 = np.interp(yy, [1.46, 1.56, 1.62], [.010, .035, .045]); c, s_ = np.cos(w_), np.sin(w_); p = np.stack([r*s_, yy, z0+r*c], -1); f_ = grat(rauschen3(np.stack([p[..., 0]/.07, p[..., 1]/.021+.8*np.sin(w_*2)*.3, p[..., 2]/.07], -1), 1., 37, 2), 1.2)*.0042*stufe(.0, .12, v)*stufe(1., .9, v); return p+np.stack([s_, 0*s_, c], -1)*f_[..., None]
gs = at.dazu(schlauch, (0, .75, .5, 1), 72, 44, lambda u, v, Q, Nq: knitter(Q, .6)-.0014*np.exp(-((v-.93)/.006)**2)+.00018*np.sin(Q[..., 1]*4200), lambda u, v, Q, Nq, h: schnee(melange(Q, [.034, .036, .040], .2), Q, Nq, h, .8, 81)); tv = gs[4][:, 1]; TUCH.append(gs[:4]+(misch(np.tile(BRUST, (len(tv), 1)), np.tile(KOPF*.75+HALS*.25, (len(tv), 1)), stufe(.15, .85, tv)),))
# ---------- Rucksack ----------
RM = np.array([0, 1.275, -.245]); eck = lambda t, k: np.sign(t)*np.abs(t)**k
def sack(u, v):
    ph = 2*np.pi*u; t = np.radians(-90+180*v); cr = np.cos(t)**.30; yy = eck(np.sin(t), .45); s_, c = np.sin(ph), np.cos(ph); hx = .160+.010*yy-.010*stufe(-.5, -1, yy); hz = .100+.012*np.sin(yy*2.2+.6); x_, z_ = eck(s_, .45)*cr*hx, eck(c, .45)*cr*hz
    tasche = stufe(-.80, -.70, yy)*stufe(.22, .12, yy)*stufe(-.4, -.85, c)*stufe(.112, .092, np.abs(x_))*.034; p = RM+np.stack([x_, yy*.285, z_-tasche], -1)
    for yy_ in (-.30, .42): z_g = wulst(yy-yy_, .10, .008); p = p+np.stack([eck(s_, .45), 0*s_, eck(c, .45)], -1)*(z_g*stufe(.6, .2, c))[..., None]
    f_ = knautsch(p, 1.7)+falten(p, .030, .05, .09, 52)*.004*stufe(.3, .0, c); return p+np.stack([s_, .2*yy, c], -1)*(f_*stufe(.75, .3, c))[..., None]
def f_sack(u, v, Q, Nq, h):
    a = Q-RM; fk = melange(Q, [.026, .028, .031], .22); ta = ((np.abs(a[..., 0]) < .098) & (a[..., 1] > -.225) & (a[..., 1] < .045) & (a[..., 2] < -.06))[..., None]; fk = np.where(ta, melange(Q, [.040, .043, .047], .2), fk); kant = (np.abs(np.abs(a[..., 0])-.128) < .0022)[..., None]&(a[..., 2] < -.03)[..., None]; fk = np.where(kant, [.30, .055, .015], fk); return schnee(fk, Q, Nq, h, 1.0, 91)
rs = at.dazu(sack, (.5, 0, 1, .5), 60, 44, lambda u, v, Q, Nq: knitter(Q, 1.1)-.002*np.exp(-((np.abs(Q[..., 0])-.118)/.0014)**2)*(Q[..., 2] < RM[2]-.03), f_sack); PACK = BRUST*.55+gewicht(ruecken=.45); TUCH.append(rs[:4]+(np.tile(PACK, (len(rs[0]), 1)),))
DM = RM+[0, .300, -.004]
def deckel(u, v):
    ph = 2*np.pi*u; t = np.radians(-90+180*v); cr = np.cos(t)**.42; yy = eck(np.sin(t), .7); s_, c = np.sin(ph), np.cos(ph); p = DM+np.stack([eck(s_, .5)*cr*.158, yy*.060+.010*c*cr, eck(c, .5)*cr*.112], -1); f_ = knautsch(p, 1.7); return p+np.stack([s_*.6, .5*yy, c*.6], -1)*f_[..., None]
dk = at.dazu(deckel, (.5, .5, .75, .75), 44, 22, lambda u, v, Q, Nq: knitter(Q, 1.1), lambda u, v, Q, Nq, h: schnee(np.where((np.abs(Q[..., 1]-DM[1]) < .0035)[..., None], [.30, .055, .015], melange(Q, [.032, .034, .038], .2)), Q, Nq, h, 1.25, 93)); TUCH.append(dk[:4]+(np.tile(PACK, (len(dk[0]), 1)),))
at.speichere(AUS+'/pack'); print('Tücher', sum(len(t_[2]) for t_ in TUCH), round(time.time()-t0, 1))
packbaum = hh.baum([(rs[0], rs[2]), (dk[0], dk[2])]); trP = Traeger(packbaum, rs[0], np.tile(PACK, (len(rs[0]), 1)))
# ---------- feste Teile ----------
S = Sammler(); BAND = [.022, .023, .026, .10]; BAND2 = [.05, .052, .056, .12]; METALL = [.46, .46, .47, .93]; DUNKEL = [.016, .017, .019, .30]; ROT = [.30, .030, .018, .12]; OR = [.55, .115, .02, .15]; KUNST = [.030, .031, .034, .38]
def steck(m, seite, hoch, vorn, b=.020, h=.013):
    """Steckschnalle"""
    A_ = np.stack([seite, hoch, vorn], 1); return [kasten(m, [b*.62, h, .0042], .0022, A_), kasten(m+seite*b*.80, [b*.25, h*.92, .0034], .002, A_), kasten(m-seite*b*.80, [b*.25, h*.92, .0034], .002, A_)]+[kasten(m+hoch*h*.95*s_, [b*.30, .0022, .0036], .0015, A_) for s_ in (1, -1)]
X_, Y_, Z_ = np.eye(3)
# Einfassung am Halsausschnitt
for l in linien(rand, q):
    if len(l) > 12 and l[:, 1].min() > 1.36:
        for _ in range(14): l = (np.roll(l, 1, 0)+np.roll(l, -1, 0)+2*l)/4
        seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([l, l[:1]]), axis=0), axis=1))]; k_ = int(seg[-1]/.010); l2 = np.stack([np.interp(np.linspace(0, seg[-1], k_, endpoint=False), seg, np.r_[l[:, i_], l[0, i_]]) for i_ in range(3)], 1); S.dazu(rohr(l2, .0058, True, 9), DUNKEL, trR.W); print('Halsausschnitt', k_)
# Schultergurte des Rucksacks + Brustgurt
for s_ in (1, -1):
    pk_ = [[s_*.075, 1.455, -.150], [s_*.082, 1.500, -.085], [s_*.088, 1.510, -.02], [s_*.094, 1.475, .06], [s_*.100, 1.40, .11], [s_*.112, 1.30, .11], [s_*.135, 1.21, .07], [s_*.150, 1.15, .0], [s_*.150, 1.10, -.09], [s_*.13, 1.06, -.17]]; ri = [[0, .8, -1], [0, 1, -.6], [0, 1, .1], [0, 1, 1], [0, .3, 1], [s_*.3, 0, 1], [s_*.9, 0, 1], [s_*1, 0, .2], [s_*1, 0, -.5], [s_*.6, 0, -1]]
    kp = kurve(pk_, 40); kr_ = kurve(ri, 40); a_ = [trR.auf(kp[i], kr_[i], .006, .10) for i in range(40)]; w_ = np.array([a[0] for a in a_]); w_[:3] = kp[:3]; w_[-4:] = kp[-4:]
    for _ in range(3): w_[1:-1] = (w_[:-2]+w_[2:]+2*w_[1:-1])/4
    rr = e(kr_); S.dazu(gurt(w_[:26], rr[:26], .052, .012, rund=.45), DUNKEL, trR.W); S.dazu(gurt(w_[:26]+rr[:26]*.0065, rr[:26], .024, .003), BAND2, trR.W); S.dazu(gurt(w_[25:], rr[25:], .022, .003), BAND, trR.W); S.dazu(kasten(w_[25]+rr[25]*.004, [.017, .010, .0045], .002, np.stack([np.cross(e(w_[26]-w_[24]), rr[25]), e(w_[26]-w_[24]), rr[25]], 1)), KUNST, trR.W)
    if s_ > 0: funk = w_[15], rr[15], e(w_[14]-w_[16])
bx = np.linspace(-1, 1, 25); bg = np.array([trR.auf([t*.100, 1.352-.006*(1-t*t), 0], [t*.5, .05, 1], .013)[0] for t in bx]); br = e(np.stack([bx*.45, 0*bx+.05, 0*bx+1], 1)); S.dazu(gurt(bg, br, .021, .0028), BAND, trR.W)
for t_ in steck(bg[12]+[0, 0, .004], X_, Y_, Z_, .024, .0125): S.dazu(t_, KUNST, trR.W)
# Funkgerät am linken Schultergurt, Spiralkabel zum Kragen
m, vo, ho = funk; se = np.cross(ho, vo); Af = np.stack([se, ho, vo], 1); m = m+vo*.020; S.dazu(kasten(m, [.0255, .046, .0145], .005, Af), [.026, .027, .029, .32], trR.W); S.dazu(kasten(m+vo*.0142+ho*.018, [.017, .011, .0016], .0012, Af), [.05, .07, .06, .7], trR.W)
for i in range(4): S.dazu(kasten(m+vo*.0145-ho*(.006+.008*i), [.015, .0014, .0012], .0008, Af), [.008, .008, .009, .1], trR.W)
S.dazu(rohr(np.array([m+ho*.044+se*.014, m+ho*.125+se*.014]), .0042, k=8), [.012, .012, .013, .2], trR.W); S.dazu(rohr(np.array([m+ho*.044-se*.010, m+ho*.057-se*.010]), .0062, k=12), OR, trR.W); S.dazu(gurt(np.array([m+vo*.0155+se*x_ for x_ in np.linspace(-.027, .027, 5)])-ho*.036, vo, .012, .0022), BAND, trR.W)
ka = kurve([m+ho*.05-se*.002, m+ho*.075+vo*.02-se*.015, m+ho*.10+vo*.012-se*.035, [.092, 1.500, .128], [.100, 1.520, .098]], 200); tt, aa, bb = __import__('geo').rahmen(ka); wi = np.linspace(0, 2*np.pi*26, 200); S.dazu(rohr(ka+(aa*np.cos(wi)[:, None]+bb*np.sin(wi)[:, None])*.0052, .0016, k=5), [.014, .014, .015, .2], trR.W)
# Klettergurt
gy = TAILLE-.008; w_, r_ = trR.runde([0, gy, .0], Y_, Z_, 64, .006, lambda w: -.010*np.cos(w)); S.dazu(gurt(w_, r_, .056, .010, True, .45), DUNKEL, trR.W); S.dazu(gurt(w_+r_*.0055, r_, .024, .003, True), BAND2, trR.W); m = trR.auf([-.030, gy-.010, 0], [-.1, 0, 1], .020)[0]
for t_ in steck(m, X_, Y_, Z_, .027, .015): S.dazu(t_, KUNST, trR.W)
w2, r2 = trR.runde([0, gy+.048, .0], Y_, Z_, 56, .004, lambda w: -.004*np.cos(w)); S.dazu(gurt(w2, r2, .030, .003, True), BAND, trR.W); m = trR.auf([.0, gy+.045, 0], [0, 0, 1], .010)[0]
for t_ in steck(m, X_, Y_, Z_, .024, .014): S.dazu(t_, KUNST, trR.W)
schl = []
for s_, nm in ((1, 'L'), (-1, 'R')):
    side = T2[(q[T2][:, :, 0]*s_ > -.004).all(1) & (q[T2][:, :, 1] < .95).all(1) & (aermel[T2] < .5).all(1)]; trB = Traeger(hh.baum([(q, side)]), q, hW); ym = .830; om = np.array([s_*np.interp(ym, [ORT['schienbeinL'][1], ORT['schenkelL'][1]], [ORT['schienbeinL'][0], ORT['schenkelL'][0]]), ym, .012]); w_, r_ = trB.runde(om, [s_*.22, 1, 0], Z_, 44, .005, lambda w: .012*np.cos(w)); S.dazu(gurt(w_, r_, .044, .009, True, .45), DUNKEL, trB.W); S.dazu(gurt(w_+r_*.005, r_, .020, .003, True), BAND2 if s_ > 0 else BAND2, trB.W); i_ = 5 if s_ > 0 else 39
    for t_ in steck(w_[i_]+r_[i_]*.009, np.cross(Y_, r_[i_]), Y_, r_[i_], .019, .012): S.dazu(t_, KUNST, trB.W)
    vb = [w_[2 if s_ < 0 else 42]+[0, .01, .005], trR.auf([s_*.035, .90, 0], [0, 0, 1], .008)[0], trR.auf([s_*.012, .965, 0], [0, 0, 1], .012)[0], trR.auf([0, gy-.02, 0], [0, 0, 1], .014)[0]]; S.dazu(gurt(kurve(vb, 12), [s_*.1, .1, 1], .018, .003), BAND, trR.W)
    hb_ = [trR.auf([s_*.10, .87, 0], [s_*1, 0, -.9], .006)[0], trR.auf([s_*.105, .95, 0], [s_*.8, 0, -1], .008)[0], trR.auf([s_*.10, gy, 0], [s_*.7, 0, -1], .010)[0]]; S.dazu(gurt(kurve(hb_, 10), [s_*.6, 0, -1], .012, .0025), BAND, trR.W)
    # Materialschlaufen
    for a0, a1 in ((40, 72), (84, 118)):
        ws = np.radians(np.linspace(a0, a1, 9)); pk_ = np.array([trR.auf([0, gy-.012, 0], [s_*np.sin(a), 0, np.cos(a)], .016)[0]-[0, .040*np.sin((i/8)*np.pi), 0] for i, a in enumerate(ws)]); S.dazu(rohr(kurve(pk_, 16), .0030, k=7), ROT if a0 == 40 else BAND2, trR.W); schl.append((pk_[4], e(np.array([s_*np.sin(ws[4]), 0, np.cos(ws[4])]))))
sb = trR.auf([0, .945, 0], [0, .1, 1], .016)[0]; S.dazu(rohr(kurve([sb+[0, .055, 0], sb+[.010, .02, .006], sb+[0, -.028, .008], sb+[-.010, .02, .006]], 18, True), .0050, True, 8), ROT, trR.W)
def karabiner(m, auf, gross=1., fa=METALL, dreh=0.):
    a = e(np.asarray(auf, float)); l = np.cross(Y_, a); l = e(l)*np.cos(dreh)+a*np.sin(dreh); pk_ = np.array([[0, 0], [.013, .004], [.017, -.018], [.015, -.046], [.006, -.060], [-.007, -.057], [-.012, -.038], [-.012, -.010]])*gross; w_ = kurve(m+l*pk_[:, 0:1]+Y_*pk_[:, 1:2], 30, True); return [(rohr(w_, .0040*gross, True, 8), fa), (rohr(np.array([m+l*-.0122*gross+Y_*-.034*gross, m+l*-.0122*gross+Y_*-.013*gross]), .0052*gross, k=10), [.36, .33, .30, .92])]
for i, (m, a) in enumerate(schl):
    for d_ in ((-.016, .4), (.012, -.5)) if i in (0, 2) else ((0, .3),):
        l = np.cross(Y_, a)
        for t_, fa in karabiner(m+l*d_[0]+a*.004+[0, .004, 0], a, 1. if i < 2 else .9, METALL if (i+(d_[0] > 0)) % 3 else [.50, .16, .05, .92], d_[1]+1.1): S.dazu(t_, fa, trR.W)
    if i in (0, 3): S.dazu(gurt(kurve([m+a*.008-[0, .050, 0], m+a*.012-[0, .10, 0], m+a*.010-[0, .150, 0]], 8), a, .011, .0032), [.05, .052, .056, .1], trR.W); [S.dazu(t_, fa, trR.W) for t_, fa in karabiner(m+a*.012-[0, .145, 0], a, .9, [.42, .42, .44, .93], .9)]
for t_, fa in karabiner(sb+[.0, -.018, .010], [0, 0, 1], 1.25, METALL, .3): S.dazu(t_, fa, trR.W)
m, a = schl[0]; S.dazu(rohr(kurve([sb+[.004, -.06, .012], [.075, .80, .155], [.125, .745, .135], [.165, .83, .085], m+a*.010-[0, .03, 0]], 26), .0048, k=8), ROT, trR.W)
# Rucksack: Riemen, Matte, Seil
for s_ in (1, -1):
    for y0 in (1.40, 1.19):
        w_ = np.array([trP.auf([RM[0], y0, RM[2]], [s_*np.sin(a), 0, np.cos(a)], .0025, .4)[0] for a in np.radians(np.linspace(75, 158, 14))]); S.dazu(gurt(kurve(w_, 22), e(kurve(w_, 22)-[RM[0], y0, RM[2]]), .018, .0026), BAND2, PACK)
    lp = np.array([trP.auf([s_*.066, y_, RM[2]], [0, .15 if y_ > 1.5 else 0, -1], .003, .4)[0] for y_ in np.linspace(1.615, 1.10, 18)]); S.dazu(gurt(kurve(lp, 24), [0, 0, -1], .020, .0028), BAND, PACK); S.dazu(kasten(lp[7]+[0, 0, -.004], [.015, .010, .0042], .002, np.stack([-X_, Y_, -Z_], 1)), KUNST, PACK)
MM = RM+[0, -.335, -.005]; sp = np.linspace(0, 2*np.pi*4.5, 90); S.dazu(rohr(np.array([MM-[.205, 0, 0], MM-[.10, 0, 0], MM+[.10, 0, 0], MM+[.205, 0, 0]]), .058, k=26), [.055, .066, .058, .04], PACK)
for s_ in (1, -1):
    S.dazu(rohr(np.stack([0*sp+MM[0]+s_*.2055, MM[1]+np.sin(sp)*(.004+.052*sp/sp[-1]), MM[2]+np.cos(sp)*(.004+.052*sp/sp[-1])], 1), .0016, k=5), [.018, .022, .02, .04], PACK); w_ = np.linspace(0, 2*np.pi, 28, endpoint=False); S.dazu(gurt(MM+np.stack([0*w_+s_*.118, np.sin(w_)*.0605, np.cos(w_)*.0605], 1), np.stack([0*w_, np.sin(w_), np.cos(w_)], 1), .020, .0028, True), BAND, PACK)
rnd = np.random.default_rng(5)
for i in range(9): a_ = np.linspace(0, 2*np.pi, 44, endpoint=False); rr = .098+.012*rnd.uniform(-1, 1); S.dazu(rohr(DM+np.stack([np.cos(a_)*rr*1.28, .062+.0068*(i // 2)+.004*np.sin(a_*2+i)+.012*(np.cos(a_)**2 < .1), np.sin(a_)*rr*.84+(i % 2-.5)*.010], 1), .0050, True, 7), np.array(ROT)*[1.1, 1.2, 1.2, 1] if i % 2 else ROT, PACK)
for x0 in (-.05, .05): S.dazu(gurt(kurve([DM+[x0, .055, .095], DM+[x0, .100, .06], DM+[x0, .108, 0], DM+[x0, .100, -.06], DM+[x0, .050, -.112]], 14), e(np.stack([0*np.arange(14.), np.cos(np.linspace(-1.2, 1.2, 14)), -np.sin(np.linspace(-1.2, 1.2, 14))], 1)), .016, .0026), BAND, PACK)
# ---------- Eispickel (eigenes Netz, damit sie später in die Hand können) ----------
def pickel(m, unten, vorn):
    u_ = e(np.asarray(unten, float)); v_ = e(np.asarray(vorn, float)-u_*(u_@vorn)); l = np.cross(u_, v_); P_ = lambda a, b: m+u_*a+v_*b; t = []
    t.append((ziehe(kurve([P_(0, 0), P_(.16, .004), P_(.34, .018), P_(.50, .004)], 16), np.stack([np.cos(np.arange(10)/10*2*np.pi)*.0095, np.sin(np.arange(10)/10*2*np.pi)*.0145], 1), auf=v_, winkel=70), [.035, .036, .040, .45])); t.append((ziehe(kurve([P_(.335, .0175), P_(.42, .013), P_(.505, .003)], 8), np.stack([np.cos(np.arange(10)/10*2*np.pi)*.0125, np.sin(np.arange(10)/10*2*np.pi)*.0175], 1), auf=v_, winkel=70), [.45, .085, .02, .12]))
    b_ = kurve([P_(-.004, -.012), P_(-.012, .03), P_(-.006, .080), P_(.018, .135), P_(.048, .175)], 18); mass = np.interp(np.linspace(0, 1, 18), [0, .2, .8, 1], [1, 1.1, .75, .12]); t.append((ziehe(b_, [[-.0022, -.012], [.0022, -.012], [.0022, .010], [-.0022, .010]], auf=-u_, mass=mass, winkel=30), METALL))
    t.append((kasten(P_(-.004, -.038), [.012, .014, .026], .003, np.stack([l, u_, v_], 1)), METALL)); t.append((kasten(P_(.018, .0), [.0125, .022, .017], .004, np.stack([l, u_, v_], 1)), METALL)); t.append((ziehe(np.array([P_(.50, .003), P_(.545, -.002)]), np.array([[-.005, -.006], [.005, -.006], [.005, .006], [-.005, .006]]), auf=v_, mass=np.array([1, .15]), winkel=30), METALL)); return t
SP = Sammler()
for s_ in (1, -1):
    for t_, fa in pickel(RM+[s_*.105, .19, -.130], [s_*-.10, -1, -.03], [s_*.75, 0, -.55]): SP.dazu(t_, fa, PACK)
# ---------- Skibrille auf der Mütze ----------
BC = np.array([0, EY+.083, .002]); neig = np.radians(-24)
def aufbrille(a, h_, r): """a = Winkel zur Seite, h_ = Höhe, r = Zusatzabstand""" ; y_ = h_*np.cos(neig); rr = .125+r-.10*a**2*.12; p = np.stack([np.sin(a)*rr*.93, y_+0*a, np.cos(a)*rr], -1); p = np.stack([p[..., 0], p[..., 1]*np.cos(neig)-(p[..., 2])*np.sin(neig)*-1*0+p[..., 1]*0, p[..., 2]-h_*np.sin(-neig)*.9], -1); return BC+p
BRILLE = np.array([(0, .050), (.30, .050), (.56, .047), (.72, .038), (.80, .020), (.80, -.004), (.73, -.026), (.58, -.041), (.40, -.043), (.27, -.036), (.17, -.014), (.085, .010), (0, .014)])      # Umriss rechts: Winkel zur Seite, Höhe
_ub = np.concatenate([BRILLE, (BRILLE[1:-1]*[-1, 1])[::-1]]); _us = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[_ub, _ub[:1]]*[.125, 1], axis=0), axis=1))]; _us /= _us[-1]
def rand_b(t, k=1.):
    """Umriss der Skibrille: kantig, mit spitzem Nasenausschnitt; k = Größe"""
    x = (np.asarray(t)/(2*np.pi)) % 1; f = [nd_.gaussian_filter1d(np.interp(np.linspace(0, 1, 1440, endpoint=False), _us, np.r_[_ub[:, i], _ub[0, i]]), 7, mode='wrap') for i in (0, 1)]; g_ = lambda y: np.interp(x, np.linspace(0, 1, 1441), np.r_[y, y[0]])
    return g_(f[0])*k, (g_(f[1])-.006)*k+.006
import scipy.ndimage as nd_
NB = 144; tb = np.linspace(0, 2*np.pi, NB, endpoint=False); a_, h_ = rand_b(tb); vorn_ = e(np.stack([np.sin(a_), 0*a_+.35, np.cos(a_)], 1)); tb_unten = stufe(.012, -.012, h_)
reif = lambda q_, st: np.clip(stufe(.05, .55, rauschen3(q_, .010, 51, 3)+st)*.85, 0, 1)[:, None]
def rahmenfarbe(grund, st): return lambda teil: np.concatenate([(lambda fr: np.asarray(grund[:3])*(1+.30*rauschen3(teil[0], .012, 52, 3)[:, None])*(1-fr)+np.array([.62, .66, .70])*fr)(reif(teil[0], st(teil[0]))), np.full((len(teil[0]), 1), grund[3])], 1)
kante = lambda q_: -.55+1.0*stufe(BC[1]-.004, BC[1]-.040, q_[:, 1]+(q_[:, 2]-BC[2]-.125)*.0)
def ring_b(k, r_, um_, farbe, st=kante): a2, h2 = rand_b(tb, k); t_ = ziehe(aufbrille(a2, h2, r_), np.array(um_), True, vorn_, winkel=28); S.dazu(t_, rahmenfarbe(farbe, st)(t_), KOPF)
RG = [.075, .080, .086, .42]; RD = [.022, .024, .027, .25]
ring_b(1.030, .0215, [[-.0072, -.0120], [.0080, -.0120], [.0100, -.0070], [.0096, .0010], [.0062, .0060], [-.0010, .0074], [-.0056, .0052], [-.0072, .0010]], RG)            # äußerer Rahmen
ring_b(.925, .0265, [[-.0022, -.0040], [.0026, -.0040], [.0026, .0016], [.0008, .0030], [-.0022, .0016]], RD)                                                                  # Dichtung am Glas
ring_b(1.055, .0050, [[-.0055, -.0060], [.0060, -.0060], [.0068, .0000], [.0055, .0048], [-.0055, .0048]], RD)                                                             # zweiter Rahmen dahinter
ring_b(1.010, -.0040, [[-.0070, -.0060], [.0062, -.0060], [.0062, .0050], [-.0070, .0050]], [.016, .016, .018, .02], lambda q_: -9+0*q_[:, 0])                              # Schaumstoff
gl_r = np.linspace(0, .915, 14)[:, None]; aa_, hh2 = rand_b(tb[None], 1.); m_h = .012; LP = aufbrille(aa_*gl_r, m_h+(hh2-m_h)*gl_r, .0225+.0070*(1-gl_r**2)*np.ones_like(aa_)); i_ = np.arange(14*NB).reshape(14, NB); GF = np.stack([i_[:-1], i_[1:], np.roll(i_, -1, 1)[1:], np.roll(i_, -1, 1)[:-1]], -1).reshape(-1, 4); gp = LP.reshape(-1, 3); gn = normalen(gp, GF)
if (gn[:, 2].mean()) < 0: GF = GF[:, ::-1]; gn = -gn
gn[:NB] = gn[NB:2*NB].mean(0)/np.linalg.norm(gn[NB:2*NB].mean(0)); GLAS = (gp, gn, dreiecke(GF)); GLAS_RAND = np.repeat(1-gl_r[:, 0]/.915, NB)      # 0 am Rand
def achsen_b(a0): v_ = e(np.array([np.sin(a0), .32, np.cos(a0)])); s0 = e(np.cross(Y_, v_)); return np.stack([s0, np.cross(v_, s0), v_], 1)
def klotz(a0, h0, r0, halb, fase, farbe, dreh=0.):
    A_ = achsen_b(a0); c_, d_ = np.cos(dreh), np.sin(dreh); A_ = np.stack([A_[:, 0]*c_+A_[:, 1]*d_, A_[:, 1]*c_-A_[:, 0]*d_, A_[:, 2]], 1); t_ = kasten(aufbrille(np.array(a0), np.array(h0), r0), halb, fase, A_); S.dazu(t_, rahmenfarbe(farbe, kante)(t_), KOPF)
klotz(0., .0150, .0265, [.0088, .0078, .0060], .0022, RG); klotz(0., .0245, .0255, [.0055, .0050, .0045], .0016, RD); klotz(0., .0155, .0330, [.0034, .0034, .0014], .0010, [.20, .21, .22, .75])      # Klammer über der Nase mit Schraube
for s_ in (1, -1):
    klotz(s_*.835, .012, .0155, [.0070, .0165, .0075], .0025, RG); klotz(s_*.905, .012, .0110, [.0085, .0110, .0060], .0022, RD); klotz(s_*.835, .020, .0235, [.0026, .0026, .0012], .0009, [.20, .21, .22, .8]); klotz(s_*.835, .003, .0235, [.0026, .0026, .0012], .0009, [.20, .21, .22, .8])      # Gelenk fürs Band
    klotz(s_*.955, .012, .0110, [.0030, .0205, .0035], .0014, RG)                                             # Steg, durch den das Band läuft
    for k_ in range(6): klotz(s_*(.10+.105*k_), .0528-.0042*max(0, k_-3)**1.35, .0075, [.0045, .0016, .0052], .0010, [.006, .006, .007, .02], -s_*.06*max(0, k_-2))    # Lüftungsschlitze oben
    for a0, h0, dr in ((.36, -.0445, .0), (.62, -.0395, .32)): klotz(s_*a0, h0, .0215, [.0085, .0026, .0028], .0012, RD, s_*dr)    # Kerben im unteren Rahmen
ws = np.linspace(.86, 2*np.pi-.86, 40); bp = []
for a in ws: dd = e(np.array([np.sin(a), np.interp(np.cos(a), [-1, .65], [.10, .62]), np.cos(a)])); bp.append(kf.c+dd*(kf.r(dd[None])[0]+.0225))
S.dazu(gurt(np.array(bp), e(np.array(bp)-kf.c), .034, .0028), [.030, .031, .034, .06], KOPF); S.dazu(gurt(np.array(bp)+e(np.array(bp)-kf.c)*.0016, e(np.array(bp)-kf.c), .007, .0016), OR, KOPF)
# ---------- Handschuhe ----------
hf = np.isin(R, [5, 6]).all(1); Hh = Huelle(hf, 0); hnr, HFl = Hh.kompakt(0); hp = P[hnr]; hnn = normalen(hp, HFl); Whh = GEW[hnr]; dh = np.where(REG[hnr] == 6, .0042, .0050); hs = spanne(hp, hnn, HFl, dh, 26, .5); fk1 = falten(hs, .010, .016, .020, 77)*.0022; hs = hs+normalen(hs, HFl)*(fk1*(.4+.6*rauschen3(hs, .03, 78, 2)**2))[:, None]; hnn = normalen(hs, HFl)
hf_ = np.concatenate([[1.] if False else []]); fh = np.array([ (h_-ORT['hand'+('L' if h_[0] > 0 else 'R')])@(DREH['hand'+('L' if h_[0] > 0 else 'R')]) for h_ in hs]); HT = dreiecke(HFl); f_h = .052-fh[:, 1]; hq, hT, hex_, _ = schneide(hs, HT, f_h, np.concatenate([hnn, Whh], 1)); hl = np.concatenate([[0.]]) if False else rauschen3(hq, .03, 79, 3); HANDS = (hq, hex_[:, :3]/np.linalg.norm(hex_[:, :3], axis=1, keepdims=True), hT, np.concatenate([np.array([.024, .025, .028])*(1+.35*hl[:, None]), np.full((len(hq), 1), .16)], 1), hex_[:, 3:])
for s_, ar in (('L', 1), ('R', -1)):
    ax_ = e(ORT['hand'+s_]-ORT['unterarm'+s_]); trH = Traeger(hh.baum([(hq, hT)]), hq, hex_[:, 3:]); mh = ORT['hand'+s_]-ax_*.012; w_, r_ = trH.runde(mh, ax_, [ar, 0, .2], 30, .0030); S.dazu(gurt(w_, r_, .024, .0034, True), BAND2, trH.W); S.dazu(kasten(trH.auf(mh, [ar, 0, .25], .0055, .2)[0], [.010, .013, .0028], .0015, np.stack([np.cross(ax_, r_[0]), ax_, r_[0]], 1)), OR, trH.W)
# ---------- Stiefel und Steigeisen ----------
leib = aus_abstand(fs, [-.08, -.004, -.105], [.08, .16, .232], .0022, 6500); sn, oes = schuh.schnuerung(fs, HO, .0026); sn, oes = schuh.vereine(sn), schuh.vereine(oes); z_ = np.linspace(0, 1, 60); E = []
um = []      # Umriss der Sohle abtasten
for a in np.linspace(0, 2*np.pi, 60, endpoint=False): rr = np.linspace(.01, .16, 200); q_ = np.array([np.sin(a), np.cos(a)]); cz = .058; u_ = schuh.umriss(q_[0]*rr*.9, cz+q_[1]*rr*1.4); k = np.argmax(u_ > -.004); um.append([q_[0]*rr[k]*.9, cz+q_[1]*rr[k]*1.4])
um = np.array(um); E.append(ziehe(np.stack([um[:, 0]*.94, 0*um[:, 0]+.0015, um[:, 1]], 1), [[-.0065, -.0018], [.0065, -.0018], [.0065, .0018], [-.0065, .0018]], True, Y_, winkel=30))
def zacke(x_, z_, l=.030, neig_=(0, 0)): return ziehe(np.array([[x_, .004, z_], [x_+neig_[0]*.5, -l*.45, z_+neig_[1]*.5], [x_+neig_[0], -l, z_+neig_[1]]]), [[-.0055, -.0020], [.0055, -.0020], [.0055, .0020], [-.0055, .0020]], auf=[1., 0, 0] if abs(x_) > .01 else [0, 0, 1.], mass=np.array([1.25, .8, .12]), winkel=25)
for zz in (-.066, -.030, .066, .104, .142): 
    k = np.argsort(np.abs(um[:, 1]-zz)+(um[:, 0] < 0)*9)[0]; k2 = np.argsort(np.abs(um[:, 1]-zz)+(um[:, 0] > 0)*9)[0]; E.append(zacke(um[k, 0]*.94, zz)); E.append(zacke(um[k2, 0]*.94, zz)); E.append(ziehe(np.array([[um[k, 0]*.94, .001, zz], [um[k2, 0]*.94, .001, zz]]), [[-.005, -.0014], [.005, -.0014], [.005, .0014], [-.005, .0014]], auf=Y_, winkel=30))
for x_ in (-.022, .012): E.append(ziehe(np.array([[x_, .003, .165], [x_, .000, .196], [x_, -.012, .222]]), [[-.0022, -.0065], [.0022, -.0065], [.0022, .0065], [-.0022, .0065]], auf=Y_, mass=np.array([1.2, 1., .15]), winkel=25))
E.append(rohr(kurve([[.044, .004, .120], [.036, .040, .165], [0, .052, .182], [-.040, .040, .162], [-.046, .004, .118]], 20), .0022, k=7)); E.append(rohr(kurve([[.036, .004, -.035], [.034, .040, -.078], [0, .050, -.092], [-.034, .040, -.078], [-.036, .004, -.035]], 20), .0022, k=7)); E = schuh.vereine(E)
fsx = lambda m, r: (lambda o, rr: next((o+rr*(.10-t) for t in np.linspace(0, .16, 161) if fs((o+rr*(.10-t))[None])[0] < 0), o))(np.asarray(m, float), e(np.asarray(r, float))); RI = []
for zz, yy in ((.052, .075), (-.010, .100)): pk_ = np.array([fsx([0, yy*.7, zz], [np.sin(a), np.cos(a)*1.0+.0, .25]) + e(np.array([np.sin(a), np.cos(a), .25]))*.0035 for a in np.radians(np.linspace(-108, 108, 22))]); RI.append(gurt(kurve(pk_, 26), e(np.stack([np.sin(np.radians(np.linspace(-108, 108, 26))), np.cos(np.radians(np.linspace(-108, 108, 26))), 0*np.arange(26.)+.25], 1)), .017, .0026))
RI = schuh.vereine(RI)
def an_fuss(t, s_):
    if s_ == 'R': t = schuh.spiegle(t)
    D = DREH['fuss'+s_]; o = np.array([ORT['fuss'+s_][0], -SOHLE, ORT['fuss'+s_][2]]); return t[0]@D.T+o, t[1]@D.T, t[2]
def W_schuh(s_, ort): W_ = np.zeros((len(ort), len(NAMEN))); zz = stufe(.085, .125, ort[:, 2])*stufe(.10, .06, ort[:, 1])*.6; o_ = stufe(.115, .185, ort[:, 1])*.75; W_[:, NR['zehen'+s_]] = zz; W_[:, NR['schienbein'+s_]] = o_*(1-zz); W_[:, NR['fuss'+s_]] = (1-zz)*(1-o_); return W_
SS = Sammler(); gelb = leib[0][:, 1] < .030+.010*stufe(.03, -.03, leib[0][:, 2]); fl = np.where(gelb[:, None], [.030, .030, .032, .15], [.022, .022, .024, .28])*(1+.3*rauschen3(leib[0], .05, 91, 3)[:, None]*[1, 1, 1, .4])
for s_ in 'LR':
    for t_, fa in ((leib, fl), (sn, [.42, .085, .02, .1]), (oes, METALL), (E, [.40, .40, .41, .90]), (RI, [.40, .075, .018, .12])): SS.dazu(an_fuss(t_, s_), fa, W_schuh(s_, t_[0]))
# ---------- Fell am Kapuzenrand und nasse Strähnen ----------
r = np.random.default_rng(11); FB = ha.Band()
kap1 = lambda u, v: kapuze(np.array([u]), np.array([v]))[0]
for i in range(1050):
    u_ = r.uniform(.045, .955); v_ = r.uniform(-.0, .075); p0 = kap1(u_, max(v_, 0.)); d_ = kap1(min(u_+.01, 1.), .02)-kap1(max(u_-.01, 0.), .02); d_ = e(d_); aus = p0-np.array([0, 1.655, .03]); aus[2] = 0; aus = e(aus); vor = np.array([0, .10, 1.]); mi = r.uniform(-.55, 1.1); ri_ = e(aus*(.55+.5*mi)+vor*(.75-.45*mi)+d_*r.normal(0, .28)+r.normal(0, .13, 3)); l = r.uniform(.034, .070); kr_ = e(ri_+np.array([0, -.45, -.1])+aus*.4+r.normal(0, .35, 3)); w_ = kurve([p0, p0+ri_*l*.5, p0+(ri_*.7+kr_*.3)*l], 5); FB.dazu(w_, np.cross(ri_, r.normal(size=3))[None].repeat(5, 0), np.array([.8, 1.1, 1.05, .8, .4])*r.uniform(.009, .015), int(r.integers(4, 7)), np.array([.35, .6, .85, 1, 1]), r.uniform(.65, 1.25)*np.array([.55, .8, 1.05, 1.3, 1.5]), (.0, 1), np.tile(aus*.7+vor*.5, (5, 1)))
fp, fn_, fuv, fF, fho, fton, flt_ = FB.fertig(); FELL = (fp, fn_, dreiecke(fF), fuv, fho, fton, flt_)
(hp_, hn_, huv_, hF_, hho_, hton_, hlt_), _ = ha.offen(kf, np.array([auge[0], EY, auge[2]]), hh.baum([(Pf, dreiecke(Ff)), (gs[0], gs[2])]), 21, True)
# Haar liegt innen an der Kapuze und verschwindet unter der Mütze
STR = (hp_, hn_, dreiecke(hF_), huv_, hho_, hton_, hlt_)
print('Teile', round(time.time()-t0, 1))
# ---------- zusammenbauen ----------
o = 0; Tt = []; 
for t_ in TUCH: Tt.append(t_[2]+o); o += len(t_[0])
tp, tn, tuv, tW = (np.concatenate([t_[i] for t_ in TUCH]) for i in (0, 1, 3, 4)); tT = np.concatenate(Tt); tz, sz, pz = S.fertig(), SS.fertig(), SP.fertig()
dicht = hh.baum([(q, T2), (tp, tT), (tz[0], tz[2]), (sz[0], sz[2]), (hq, hT), (Pf, dreiecke(kopfF))])
def rein(name, q, nq, T, uv=None, W=None, **k): j, w = beste4(W); return g.netz(name, q, nq, T, uv=np.zeros((len(q), 2)) if uv is None else uv, gelenke=j, gewichte=w, material=g.material(name), skin=sk, **k)
rein('kleid_berg', q, hn, T2, ex[:, 3:5], hW, hohl=hh.frei(dicht, q, hn, .10, 20, ab=.003)); rein('kleid_pack', tp, tn, tT, tuv, tW, hohl=hh.frei(dicht, tp, tn, .10, 20, ab=.003))
for name, t_ in (('teile_berg', tz), ('teile_schuhe', sz), ('teile_pickel', pz)): rein(name, t_[0], t_[1], t_[2], None, t_[4], farbe=t_[3], hohl=hh.frei(dicht, t_[0], t_[1], .05, 14, ab=.0008)); print(name, len(t_[2]))
rein('teile_hand', HANDS[0], HANDS[1], HANDS[2], None, HANDS[4], farbe=HANDS[3], hohl=hh.frei(dicht, HANDS[0], HANDS[1], .03, 14, ab=.0008))
rein('glas', *GLAS, None, np.tile(KOPF, (len(GLAS[0]), 1)), hohl=GLAS_RAND)
for name, t_ in (('fell', FELL), ('haar_berg', STR)): rein(name, t_[0], t_[1], t_[2], t_[3], np.tile(KOPF, (len(t_[0]), 1)), hohl=np.broadcast_to(t_[4], len(t_[0])).copy(), farbe=np.stack([t_[5]/2, t_[6], t_[5]/2, np.ones(len(t_[0]))], 1)); print(name, len(t_[2]))
g.speichere(AUS+'/berg.glb'); print(os.path.getsize(AUS+'/berg.glb')//1024, 'KB', round(time.time()-t0, 1), 's')
