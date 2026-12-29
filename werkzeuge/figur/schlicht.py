"""Kleidung 1: Trägertop, enge Hose, Gürtel, Oberschenkelriemen, Wanderschuhe, Kette. -> <ordner>/schlicht.glb"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); t0 = time.time()
from kleid import *; from PIL import Image; from schmuck import *; import schuh, hauttextur as ht
AUS = sys.argv[1]; N = int(sys.argv[2])
R = REG[FLAECHEN]; H = Huelle(np.isin(R, [1, 2, 3, 4, 7, 8, 9]).all(1), 1); nr, F = H.kompakt(1); b = H.p(1)[nr]; n = normalen(b, F); W = (H.M[1]@GEW)[nr]
y, x, z = b[:, 1], np.abs(b[:, 0]), b[:, 2]
KN, FU = ORT['schienbeinL'][1], ORT['fussL'][1]; TAILLE = 1.025
# straff spannen; Brustkorb und Schritt werden überbrückt
sp_ = spanne(b, n, F, np.where(y > TAILLE, .0035, .0030), 260, .6, gew=np.clip(stufe(.06, .14, y)*(1-.65*stufe(.86, .80, y)*1.0), 0, 1)); # Brust: der Stoff liegt nicht an, sondern spannt sich als eine glatte Fläche darüber (Ausgleich in Zylinderkoordinaten)
def glatte_brust(p):
    x, y, z = p.T; w = np.arctan2(x, z-.02); r = np.hypot(x, z-.02); t = (y-1.30)/.14; drin = (np.abs(t) < 1.05) & (np.abs(w) < 2.0) & (np.abs(x) < .168)
    M = np.stack([np.cos(k*w)*t**j for k in range(5) for j in range(4)], 1); c = np.linalg.lstsq(M[drin], r[drin], rcond=None)[0]; ziel = M@c+.0015
    m = (stufe(-1., -.45, t)*stufe(.95, .45, t)*stufe(1.75, 1.15, np.abs(w)))*drin; r2 = r+(ziel-r)*m; return np.stack([np.sin(w)*r2, y, .02+np.cos(w)*r2], 1)
sp_ = glatte_brust(sp_)
ns = normalen(sp_, F)
def hoehe(q, nq, fein=True):
    """Falten in Metern. fein=False: nur die groben, die auch das Netz bekommt"""
    y, x, z = q[..., 1], np.abs(q[..., 0]), q[..., 2]; th, _ = bein(q); hinten = np.clip(-np.cos(th), 0, 1); h = 0; unten = stufe(TAILLE, TAILLE-.004, y)
    fk = falten(q, .017, .030, .050, 3); fk2 = falten(q, .010, .022, .040, 4)
    # Knie: vorn wenige, in der Kniekehle viele Querfalten
    kn_ = np.exp(-((y-KN+.005)/.050)**2); h = h+unten*kn_*(.35+.9*hinten)*(fk*.0040)
    # Knöchel: der Stoff staut sich
    kn2 = stufe(.30, .17, y); h = h+unten*kn2*(fk*.0044)
    # Schritt: Zugfalten schräg nach außen
    c = np.array([0, .885]); dx, dy = x-c[0], y-c[1]; w = np.arctan2(dy, dx); r = np.hypot(dx, dy); zug = grat(rauschen3(np.stack([w*3.4, r*7, np.sign(q[..., 0])*3+np.sign(z)], -1), 1., 8, 2)); h = h+unten*zug*np.exp(-((r-.07)/.06)**2)*.0028
    # Gesäß -> Oberschenkel
    h = h+unten*np.exp(-((y-.845)/.022)**2)*hinten*fk*.0022
    # Top: Querfalten in der Taille, Zug unter der Achsel
    oben = 1-unten; vorn = np.clip(z*8+.4, .25, 1); h = h+oben*np.exp(-((y-1.105)/.060)**2)*falten(q, .024, .06, .12, 12)*.0032+oben*np.exp(-((y-1.045)/.02)**2)*falten(q, .015, .05, .10, 13)*.0018
    ax_ = np.stack([(x-.160)*1., (y-1.325)], -1); wa = np.arctan2(ax_[..., 1], ax_[..., 0]); ra = np.hypot(ax_[..., 0], ax_[..., 1]); h = h+oben*grat(rauschen3(np.stack([wa*3., ra*6, np.sign(q[..., 0])*3+np.sign(z)], -1), 1., 14, 2))*np.exp(-((ra-.05)/.030)**2)*.0018*stufe(.05, .0, z)
    if fein:
        kl = rauschen3(q, .020, 21, 3); h = h+kl*.00045+unten*(kn_*.7+kn2)*fk2*.0011
        # Nähte der Hose: außen und innen am Bein, Bund, Reißverschluss
        for soll in (np.pi/2, -np.pi/2):
            d = np.abs(np.angle(np.exp(1j*(th-soll))))*.065; h = h+unten*(-np.exp(-(d/.0013)**2)*.0010+np.exp(-((d-.005)/.003)**2)*.0004)*stufe(.90, .86, y)
        d = x; h = h-unten*np.exp(-(d/.0012)**2)*.0011*(z > 0)*stufe(.90, .92, y)
        for yy in (.985,): h = h-unten*np.exp(-((y-yy)/.0012)**2)*.0008
        # Taschen vorn (schräg)
        d = (y-.945)-(x-.075)*-.85; h = h-unten*(z > .02)*(np.exp(-(d/.0014)**2)*.0014-np.exp(-((d+.004)/.003)**2)*.0005)*stufe(.055, .065, x)*stufe(.145, .135, x)
        # Seitennaht des Tops
        d = np.abs(z-.015); h = h-oben*np.exp(-(d/.0012)**2)*.0007*(x > .09)*stufe(1.36, 1.34, y)
    return h
sg = sp_+ns*hoehe(sp_, ns, False)[:, None]; ng = normalen(sg, F)
# --- Zuschnitt ---
def ausschnitt(q):
    """> 0 = Top. Runder Ausschnitt, höher als im Vorbild; Träger 3,5 cm breit"""
    x, y, z = np.abs(q[..., 0]), q[..., 1], q[..., 2]; vorn = stufe(-.01, .05, z)
    hv = np.interp(x, [0, .02, .04, .055, .068, .078, .086, .10], [1.372, 1.374, 1.382, 1.396, 1.420, 1.450, 1.49, 1.70]); hh_ = np.interp(x, [0, .02, .04, .055, .068, .078, .086, .10], [1.395, 1.397, 1.404, 1.416, 1.438, 1.462, 1.49, 1.70])
    av = np.interp(y, [1.0, 1.27, 1.295, 1.32, 1.36, 1.41, 1.46, 1.6], [.166, .160, .160, .158, .143, .127, .123, .123]); ah = np.interp(y, [1.0, 1.27, 1.295, 1.32, 1.36, 1.41, 1.46, 1.6], [.168, .162, .162, .160, .145, .127, .122, .122])
    return np.minimum(np.minimum((hv*vorn+hh_*(1-vorn))-y, (av*vorn+ah*(1-vorn))-x), y-(TAILLE-.028))
ARMW = W[:, [NR[k+s] for k in ('oberarm', 'oberarmB', 'unterarm', 'unterarmB', 'hand') for s in 'LR']].sum(1)
f_top = np.where(sg[:, 1] < 1.33, np.minimum(ausschnitt(sg), .42-ARMW), ausschnitt(sg)); f_hose = np.minimum(TAILLE-y, y-(FU+.045))
g = GLB(); sk = skelett_in(g)
v, t, FN = ecken(F, H.FU[1]); uv = H.uv[1][t]; T = dreiecke(FN)
import hohl as hh
def teil(name, f, dazu=0., hebe=None):
    pv = (sg+ng*dazu)[v]; q, T2, ex, rand = schneide(pv, T, f[v], np.concatenate([ng[v], uv, W[v]], 1))
    from scipy.sparse.csgraph import connected_components; _, kl = np.unique(np.round(q/1e-5).astype(int), axis=0, return_inverse=True); kl = kl.reshape(-1); E = kl[T2]; nn = kl.max()+1
    _, c = connected_components(sp.coo_matrix((np.ones(len(E)*2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 2]])), (nn, nn)), directed=False); gr = np.bincount(c[E[:, 0]]).argmax(); T2 = T2[c[E[:, 0]] == gr]; rand = [(a, b) for a, b in rand if c[kl[a]] == gr]
    return q, T2, ex, rand
top = teil('top', f_top, .0012); hose = teil('hose', f_hose)
print('Netz', len(top[1]), len(hose[1]), round(time.time()-t0, 1))
# --- Bilder ---  (Stoff im zweiten Prozess, die Haut gleichzeitig hier)
KIND = os.fork() if N else -1
if KIND == 0:
    B_ = Bild(uv, T, np.concatenate([sp_[v], ns[v], sg[v], ng[v]], 1), N); Q, Nq, Qs, Ns = (B_.w[..., i:i+3] for i in (0, 3, 6, 9)); Nq = Nq/np.linalg.norm(Nq, axis=-1, keepdims=True); Ns = Ns/np.linalg.norm(Ns, axis=-1, keepdims=True)
    h = hoehe(Q, Nq); nb = normalbild(Q+Nq*h[..., None], Qs, Ns, B_.da); ao = hell_dunkel(h, B_.da)
    feinb = np.stack([nb[..., 0]*.5+.5, nb[..., 1]*.5+.5, ao], -1); Image.fromarray((np.clip(feinb, 0, 1)*255+.5).astype(np.uint8)).save(AUS+'/schlicht-fein.webp', quality=88, method=5)
    yy = Q[..., 1]; oben = stufe(TAILLE-.003, TAILLE+.001, yy)[..., None]; gr = rauschen3(Q, .06, 40, 4)[..., None]; kl = rauschen3(Q, .012, 41, 3)[..., None]
    f = np.array([.034, .035, .038])*(1-oben)+np.array([.044, .046, .049])*oben; f = f*(1+.16*gr+.10*kl); f = f*(1+.55*np.clip(h/.004, 0, 1)[..., None])      # Kanten der Falten etwas abgewetzt
    abr = np.exp(-((yy-KN)/.06)**2)*np.clip(np.cos(bein(Q)[0]), 0, 1); f = f*(1+.6*abr[..., None])
    staub = np.clip(stufe(.25, .8, rauschen3(Q, .035, 44, 4)+.35*abr+.35*stufe(.5, .12, yy)-.15), 0, 1)[..., None]; f = f*(1-.35*staub)+np.array([.105, .080, .058])*.35*staub
    Image.fromarray((np.clip(f, 0, 1)**(1/2.2)*255+.5).astype(np.uint8)).save(AUS+'/schlicht-farbe.webp', quality=88, method=5)
    os._exit(0)
# --- Haut: nur was herausschaut ---
Mf, Ff, uf, FUf, her = fein(1); qf = Mf@P; nf = normalen(qf, Ff); Wf = Mf@GEW; Rh = REG[FLAECHEN[her]]
ya = qf[Ff][:, :, 1]; frei_ = ~np.isin(Rh, [3, 7, 8, 9]).any(1) & ~GESICHTSFLAECHEN[her] & ~MUNDRAUM[her]; fq = ausschnitt(qf); armw = Wf[:, [NR[k+s] for k in ('oberarm', 'oberarmB', 'unterarm', 'unterarmB', 'hand') for s in 'LR']].sum(1)
sicht = np.where(armw > .45, True, ((fq < .034) | (qf[:, 1] > 1.38)) & (qf[:, 1] > 1.27)); HF = frei_ & sicht[Ff].any(1)
hand0 = np.isin(REG[FLAECHEN], [6]).all(1); fv, fu_ = Ff[HF & ~hand0[her]], FUf[HF & ~hand0[her]]
# Hände haben von sich aus genug Punkte: grobe Flächen, aber geglättete Lage
q0 = np.where(hand0)[0]; Fa = np.concatenate([fv, FLAECHEN[q0]]); u_ = np.concatenate([uf, np.stack([UV[:, 0], 1-UV[:, 1]], 1)]); FUa = np.concatenate([fu_, FUV[q0]+len(uf)])
vk, tk, FNk = ecken(Fa, FUa); Tk = dreiecke(FNk); ub = u_[tk]; pk, nk, Wk = qf[vk], nf[vk], Wf[vk]; lo, hi = ub.min(0)-.004, ub.max(0)+.004; print('Haut', len(Tk), 'Dreiecke, Bild', lo.round(3), hi.round(3))
ub = (ub-lo)/(hi-lo)
if N:
    bk = Bild(ub, Tk, np.concatenate([pk, nk], 1), N); Pk = bk.w[..., :3]; Nk = bk.w[..., 3:]; Nk = Nk/np.linalg.norm(Nk, axis=-1, keepdims=True); yy_, xx_ = np.mgrid[0:N, 0:N]; UA = np.stack([(xx_+.5)/N, (yy_+.5)/N], -1)*(hi-lo)+lo
    fk, hk, rk = ht.koerperhaut(Pk, Nk, UA, bk.da, np.load(os.path.dirname(os.path.abspath(__file__))+'/hautton.npy'), A); nbk = normalbild(Pk+Nk*hk[..., None], Pk, Nk, bk.da)
    Image.fromarray(ht.srgb(fk)).save(AUS+'/koerper.webp', quality=88, method=5); Image.fromarray((np.clip(np.stack([nbk[..., 0]*.5+.5, nbk[..., 1]*.5+.5, rk], -1), 0, 1)*255+.5).astype(np.uint8)).save(AUS+'/koerper-fein.webp', quality=86, method=5)
pk0, Tk0, Wk0 = pk, Tk, Wk; rk0 = .0065+.10*stufe(1.385, 1.41, pk[:, 1]); pk = pk-nk*(.0070*stufe(.002, .012, fq[vk])*(armw[vk] < .5)*stufe(1.38, 1.42, pk[:, 1]))[:, None]
_, Tk, ex_, _r = (lambda t: t)(schneide(pk, Tk, rk0-fq[vk]+.05*stufe(.2, .5, armw[vk]), np.concatenate([pk, nk, ub, Wk], 1))); pk, nk, ub, Wk = _, ex_[:, 3:6], ex_[:, 6:8], ex_[:, 8:]; nk = nk/np.linalg.norm(nk, axis=1, keepdims=True)
print('Haut gemalt', round(time.time()-t0, 1))
KT = [(pk, Tk), (top[0], top[1]), (hose[0], hose[1])]; bv = hh.baum(KT)
KTp = np.concatenate([k[0] for k in KT]); KTw = np.concatenate([Wk, top[2][:, 5:], hose[2][:, 5:]]); tr_alle = Traeger(bv, KTp, KTw); tr = Traeger(hh.baum(KT[1:]), KTp, KTw); beinR = hose[0][:, 0] < 0; tr_bein = Traeger(hh.baum([(hose[0], hose[1][beinR[hose[1]].all(1)])]), KTp, KTw); nurhals = np.abs(pk0[:, 0]) < .15; tr_hals = Traeger(hh.baum([(pk0, Tk0[nurhals[Tk0].all(1)])]), pk0, Wk0)
# --- Gürtel, Riemen, Schmuck ---
S = Sammler(); LEDER = [.040, .032, .026, .32]; LEDER2 = [.060, .048, .038, .34]; METALL = [.46, .43, .38, .93]; GUMMI = [.012, .012, .013, .18]; SENKEL = [.028, .027, .026, .1]
gy = 1.006; w_, r_ = tr.runde([0, gy, -.005], [0, 1, 0], [0, 0, 1], 64, .0035, lambda w: -.006*np.cos(w)); S.dazu(gurt(w_, r_, .038, .0042, True), LEDER, tr.W)
for d in (.0165, -.0165): S.dazu(rohr(w_+r_*.0016+[0, d, 0], .0011, True, 5), LEDER2, tr.W)
vn = lambda x, y, h=0.: tr.auf([x, y, .0], [x*1.2, 0, 1], h)
m, r0 = vn(0, gy-.006, .0095); 
for t_ in schnalle(m, [1, 0, 0], [0, 1, 0], [0, 0, 1], .026, .024): S.dazu(t_, METALL, tr.W)
m, r0 = vn(-.050, gy-.005, .0075); S.dazu(gurt(np.array([m+[0, y, 0] for y in np.linspace(-.024, .024, 5)]), r0, .010, .0036), LEDER2, tr.W)
# hängender Riemen links vorn
for dx in (0., .013):
    pk_ = [vn(.078+dx+.004*i, gy-.018-.0245*i, .0055+.0008*i)[0] for i in range(7)]; ri = np.array([vn(.078+dx, gy-.02-.024*i)[1] for i in range(7)]); S.dazu(gurt(kurve(pk_, 14), np.repeat(ri, 2, 0), .0085, .0024), LEDER, tr.W)
m, r0 = vn(.108, gy-.172, .0085); 
for t_ in schnalle(m, e(np.array([1, 0, -.35])), [0.05, 1, 0], r0, .0135, .0095, .0017, False): S.dazu(t_, METALL, tr.W)
S.dazu(gurt(kurve([m+[0, .012, 0], m+[.001, 0, .002], m+[.002, -.018, .001], m+[.003, -.034, -.001]], 8), r0, .008, .0022), LEDER2, tr.W)
# Riemen am rechten Oberschenkel
oy = .800; om = (ORT['schenkelR']*(oy-ORT['schienbeinR'][1])+ORT['schienbeinR']*(ORT['schenkelR'][1]-oy))/(ORT['schenkelR'][1]-ORT['schienbeinR'][1]); w_, r_ = tr_bein.runde(om, [.05, 1, 0], [0, 0, 1], 44, .0025, lambda w: .010*np.sin(w)); S.dazu(gurt(w_, r_, .034, .0032, True), LEDER, tr.W)
for d in (.0145, -.0145): S.dazu(rohr(w_+r_*.0012+[0, d, 0], .0009, True, 5), LEDER2, tr.W)
# Säume am Top: dünner Wulst an allen Schnittkanten
for l in linien(top[3], top[0]):
    if len(l) > 12 and l[:, 1].min() > 1.1:
        for _ in range(6): l = (np.roll(l, 1, 0)+np.roll(l, -1, 0)+2*l)/4
        seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([l, l[:1]]), axis=0), axis=1))]; k_ = int(seg[-1]/.009); l2 = np.stack([np.interp(np.linspace(0, seg[-1], k_, endpoint=False), seg, np.r_[l[:, i], l[0, i]]) for i in range(3)], 1); S.dazu(rohr(l2, .0023, True, 7), [.040, .042, .045, .0], tr.W)
# Kette mit kleinem Kompass der Großmutter
kp = kurve([[0, 1.505, -.075], [.046, 1.492, -.045], [.070, 1.472, .0], [.062, 1.445, .045], [.038, 1.414, .085], [.014, 1.390, .1], [0, 1.383, .1], [-.014, 1.390, .1], [-.038, 1.414, .085], [-.062, 1.445, .045], [-.070, 1.472, .0], [-.046, 1.492, -.045]], 84, True)
kp = np.array([tr_hals.auf(q_, e(np.array([q_[0]*6, .55, (q_[2]-.012)*9])), .0014, .12)[0] for q_ in kp])
for _ in range(3): kp = (np.roll(kp, 1, 0)+np.roll(kp, -1, 0)+2*kp)/4
kp[:, 2] += .0008; S.dazu(rohr(kp, .00085, True, 5), [.40, .36, .29, .90], tr.W)
i_ = int(np.argmin(kp[:, 1])); m = kp[i_]+[0, -.0115, .0022]; m, rk_ = tr_hals.auf(m, [0, .25, 1], .0022, .2); S.dazu(ring(m, rk_, .0085, .0016, 22, 8), METALL, tr.W); S.dazu(ring(m+[0, .0102, 0], [1, 0, 0], .0022, .0006, 10, 5), METALL, tr.W)
S.dazu(rohr(np.array([m-rk_*.0014, m+rk_*.0004]), .0082, k=20), [.05, .085, .065, .55], tr.W); S.dazu(rohr(np.array([m+rk_*.0002, m+rk_*.0012]), .0012, k=8), METALL, tr.W); S.dazu(gurt(np.array([m+[-.0045, -.003, 0]+rk_*.001, m+[.0045, .003, 0]+rk_*.001]), rk_, .0014, .0004), [.30, .05, .03, .3], tr.W)
# Höhenmesser am linken Handgelenk, geflochtenes Band rechts
for s_, ar in (('L', 1), ('R', -1)):
    a_, c_ = ORT['unterarm'+s_], ORT['hand'+s_]; ax_ = e(c_-a_); mh = c_-ax_*.022; aus_ = np.array([ar*1., 0, .25])
    if s_ == 'L':
        w_, r_ = tr_alle.runde(mh, ax_, aus_, 30, .0016); S.dazu(gurt(w_, r_, .016, .0024, True), [.016, .017, .019, .15], tr.W); m, r0 = tr_alle.auf(mh, aus_, .006); Aa = np.stack([np.cross(ax_, r0), ax_, r0], 1); Aa[:, 2] = e(r0-ax_*(ax_@r0)); Aa[:, 0] = np.cross(ax_, Aa[:, 2])
        S.dazu(kasten(m, [.0175, .0175, .0048], .004, Aa), [.02, .021, .023, .35], tr.W); S.dazu(ring(m+Aa[:, 2]*.0045, Aa[:, 2], .0145, .0014, 24, 6), METALL, tr.W); S.dazu(rohr(np.array([m+Aa[:, 2]*.003, m+Aa[:, 2]*.0052]), .0138, k=22), [.05, .06, .055, .6], tr.W)
    else:
        for d, fa in ((0, [.16, .025, .018, .05]), (.0034, [.09, .016, .012, .05]), (-.0032, [.045, .035, .025, .05])): w_, r_ = tr_alle.runde(mh+ax_*d, ax_, aus_, 30, .0016, lambda w: .0012*np.sin(w*3+d*900)); S.dazu(rohr(w_, .0017, True, 6), fa, tr.W)
# --- Schuhe ---
SOHLE = .028; HO = .205; fs = schuh.stiefel(HO); leib = aus_abstand(fs, [-.075, -.004, -.10], [.075, .225, .225], .0021, 8200); sn, oes = schuh.schnuerung(fs, HO); sn, oes = schuh.vereine(sn), schuh.vereine(oes)
def an_fuss(t, s_):
    if s_ == 'R': t = schuh.spiegle(t)
    D = DREH['fuss'+s_]; o = np.array([ORT['fuss'+s_][0], -SOHLE, ORT['fuss'+s_][2]]); return t[0]@D.T+o, t[1]@D.T, t[2]
def W_schuh(s_, ort):
    W_ = np.zeros((len(ort), len(NAMEN))); z_ = stufe(.085, .125, ort[:, 2])*stufe(.10, .06, ort[:, 1]); o_ = stufe(.115, .185, ort[:, 1])*.75; W_[:, NR['zehen'+s_]] = z_; W_[:, NR['schienbein'+s_]] = o_*(1-z_); W_[:, NR['fuss'+s_]] = (1-z_)*(1-o_); return W_
SS = Sammler()
for s_ in 'LR':
    for t_, fa in ((leib, None), (sn, SENKEL), (oes, METALL)):
        if fa is None:
            y_ = t_[0][:, 1]; z_ = t_[0][:, 2]; so = (y_ < .030+.010*stufe(.03, -.03, z_))[:, None]; ko = rauschen3(t_[0], .05, 91, 3)[:, None]; fa = np.where(so, [.016, .0155, .015, .12], [.024, .022, .020, .22])*(1+.35*ko*[1, 1, 1, .5]); mat = np.clip(stufe(.065, .0, y_)+.3*ko[:, 0], 0, 1)[:, None]*.30; fa = fa*(1-mat)+np.array([.10, .078, .056, .02])*mat
        SS.dazu(an_fuss(t_, s_), fa, W_schuh(s_, t_[0]))
# --- alles zusammen ---
def rein(name, q, nq, T, uv=None, W=None, **k):
    j, w = beste4(W); return g.netz(name, q, nq, T, uv=np.zeros((len(q), 2)) if uv is None else uv, gelenke=j, gewichte=w, material=g.material(name), skin=sk, **k)
tz, sz = S.fertig(), SS.fertig(); dicht = hh.baum(KT+[(tz[0], tz[2]), (sz[0], sz[2])])
for name, (q, T2, ex, rand) in (('kleid_top', top), ('kleid_hose', hose)): nq = ex[:, :3]/np.linalg.norm(ex[:, :3], axis=1, keepdims=True); rein(name, q, nq, T2, ex[:, 3:5], ex[:, 5:], hohl=hh.frei(dicht, q, nq, .08, 24, ab=.003))
rein('koerper', pk, nk, Tk, ub, Wk, hohl=.5+.5*hh.frei(dicht, pk, nk, .06, 32, ab=.0015))
for name, t_ in (('teile_schmuck', tz), ('teile_schuhe', sz)): rein(name, t_[0], t_[1], t_[2], None, t_[4], farbe=t_[3], hohl=hh.frei(dicht, t_[0], t_[1], .05, 16, ab=.0008)); print(name, len(t_[2]))
g.speichere(AUS+'/schlicht.glb')
if KIND > 0: assert os.waitpid(KIND, 0)[1] == 0, 'Stoffbild fehlgeschlagen'
print(os.path.getsize(AUS+'/schlicht.glb')//1024, 'KB', round(time.time()-t0, 1), 's')
