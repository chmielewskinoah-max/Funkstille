"""Rechnet Maras Gesichtsform direkt aus beiden Bildern aus (einmaliger Schritt, ausgehend von der Reglerform) -> gesicht_form.npz"""
import sys, os; pf = os.path.dirname(os.path.abspath(__file__))+'/gesicht_form.npz'
if os.path.exists(pf): os.remove(pf)
sys.argv = ['x', 'x']; from passform import *
n = 468; kam0 = json.load(open(S+'/ref/basis_kam.json')); mir = L*[-1, 1, 1]; spg = cKDTree(L).query(mir)[1]
ziele = {}
for b in BILDER:
    e_ = np.load(f'{S}/ref/basis_{b}.npy')[:n, :2]; r = np.load(f'{S}/ref/{b}.npy')[:n, :2]; ziele[b] = r-(e_-proj(L, np.array(kam0[b])))
d, nb = cKDTree(L).query(L, k=9); Lap = np.eye(n)
for i in range(n): Lap[i, nb[i, 1:]] -= 1/8
MUND = np.linalg.norm((L-L[13])*[.6, 1, .6], axis=1) < .017; LID = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]
D = np.zeros((n, 3)); kam = {b: np.array(kam0[b]) for b in BILDER}
for runde in range(12):
    M, z = [], []
    for b, wb in BILDER.items():
        kam[b] = kamera(L+D, ziele[b], ge); x = kam[b]; p = L+D; p0 = proj(p, x); g_ = ge.copy(); g_[MUND] *= .8
        J = np.zeros((n, 2, 3))
        for a in range(3): dd = np.zeros(3); dd[a] = 1e-4; J[:, :, a] = (proj(p+dd, x)-p0)/1e-4
        u = ziele[b]-p0; w = g_*wb/np.maximum(1, np.linalg.norm(u, axis=1)/14)/4600       # Ausreißer dämpfen; Pixel -> Meter
        for k in (0, 1):
            Z = np.zeros((n, 3*n)); 
            for i in range(n): Z[i, 3*i:3*i+3] = J[i, k]*w[i]
            M.append(Z); z.append(u[:, k]*w+(Z@D.ravel()))
    Ls = np.kron(Lap, np.eye(3))*.7; Rg = np.kron(np.eye(n), np.diag([.10, .10, .28])); Sy = np.zeros((3*n, 3*n))
    for i in range(n):
        for a, v in ((0, 1), (1, -1), (2, -1)): Sy[3*i+a, 3*i+a] += 3; Sy[3*i+a, 3*spg[i]+a] += 3*v
    D = np.linalg.lstsq(np.concatenate(M+[Ls, Rg, Sy]), np.concatenate(z+[np.zeros(9*n)]), rcond=None)[0].reshape(-1, 3); D = (D+D[spg]*[-1, 1, 1])/2
    if runde % 3 == 0 or runde == 11: print(runde, {b: float(np.sqrt((((proj(L+D, kam[b])-ziele[b])**2).sum(1)*ge).sum()/ge.sum()).round(2)) for b in BILDER}, 'mm mittel/max', (np.linalg.norm(D, axis=1).mean()*1000).round(2), (np.linalg.norm(D, axis=1).max()*1000).round(2))
for nm, i in {'Kinn': 152, 'Kiefer': 172, 'Wange': 234, 'Nasenspitze': 1, 'Nasenflügel': 129, 'Mundwinkel': 61, 'Oberlippe': 0, 'Unterlippe': 17, 'Lid o': 159, 'Lid u': 145, 'Auge a': 33, 'Auge i': 133, 'Braue i': 55, 'Braue a': 46}.items(): print(nm, (D[i]*1000).round(1))
# auf das Netz übertragen
t = lambda a, b, x: (lambda q: q*q*(3-2*q))(np.clip((x-a)/(b-a), 0, 1)); ey = ORT['augeL'][1]
nah = (P[:, 1] > ey-.20) & (P[:, 1] < ey+.14) & (np.abs(P[:, 0]) < .11)
anker = P[nah & ((P[:, 2] < -.01) | (P[:, 1] > ey+.085) | (P[:, 1] < ey-.150))][::6]; X = np.concatenate([L, anker]); Y = np.concatenate([D, np.zeros_like(anker)]); X, ix = np.unique(X.round(5), axis=0, return_index=True); Y = Y[ix]
rb = RBFInterpolator(X, Y, neighbors=60, smoothing=2e-4, kernel='linear'); dP = np.zeros_like(P); dP[nah] = rb(P[nah])
dP *= (t(-.005, .025, P[:, 2])*t(ey-.165, ey-.135, P[:, 1])*t(ey+.10, ey+.075, P[:, 1]))[:, None]
# Augen: Kugel starr verschieben, Lider bleiben dicht auf der Kugel
for s in 'LR':
    c = ORT['auge'+s].copy(); ku = nah & ~KOERPER & (np.linalg.norm(P-c, axis=1) < .017); li = [i for i in LID if np.linalg.norm(L[i]-c) < .035]
    ver = (L[li]+D[li]).mean(0)-L[li].mean(0); ver[2] *= .6; r0 = np.linalg.norm(P-c, axis=1); rk = np.percentile(r0[ku], 95) if ku.any() else .013
    dP[ku] = ver; haut_ = nah & KOERPER & (r0 < rk*2.2); w = t(rk*2.2, rk*1.25, r0[haut_])[:, None]; q = P[haut_]+dP[haut_]; v = q-(c+ver); r1 = np.linalg.norm(v, axis=1, keepdims=True); soll = v/r1*r0[haut_][:, None]
    dP[haut_] += (soll-v)*w; print('Auge', s, 'verschoben mm', (ver*1000).round(2), 'Radius', rk.round(4), 'Lidpunkte', haut_.sum())
# Mulde unter der Unterlippe weich halten (sonst entsteht eine harte Kerbe)
import scipy.sparse as sp_; e1 = np.concatenate([FLAECHEN[:, [i, (i+1) % 4]] for i in range(4)]); G_ = sp_.coo_matrix((np.ones(len(e1)), (e1[:, 0], e1[:, 1])), (len(P), len(P))); G_ = ((G_+G_.T) > 0).astype(float); G_ = sp_.diags(1/np.maximum(np.asarray(G_.sum(1)).ravel(), 1))@G_
ul = L[17]+D[17]; Q = P+dP; mu_ = KOERPER & (Q[:, 2] > .12); w_ = np.exp(-((Q[:, 0]/.020)**2+((Q[:, 1]-ul[1]+.0045)/.0052)**2))*mu_*t(ul[1]+.001, ul[1]-.002, Q[:, 1])*(P[:, 2] > .140); print('Mulde', (w_ > .3).sum())
for _ in range(8): Q = Q+(G_@Q-Q)*(w_*.6)[:, None]
dP = Q-P; np.savez_compressed(pf, d=dP); print('größte Verschiebung', (np.linalg.norm(dP, axis=1).max()*1000).round(2))
