"""Passt Maras Gesicht frei an die zwei Bilder an (gleiche Merkpunkte im Bild und im eigenen Render).
passform.py kamera  -> Kameras zu beiden Bildern bestimmen, Liste für foto.mjs schreiben
passform.py schritt <staerke> -> Unterschied messen und die Form verschieben (gesicht_form.npz)"""
import sys, os, json; S = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, S+'/bau')
from teile import *; from scipy.optimize import least_squares; from scipy.interpolate import RBFInterpolator; from scipy.spatial import cKDTree
kw = np.load(S+'/ref/zuordnung.npz'); K, W_ = kw['K'], kw['W']; L = (P[K]*W_[..., None]).sum(1); FOV = 22.; BB = 900; fl = BB/2/np.tan(np.radians(FOV)/2)
OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
ge = np.ones(468); ge[OVAL] = .5; ge[[10, 338, 297, 332, 284, 103, 67, 109, 54, 21, 251, 162, 389, 127, 356]] = .08
BILDER = {'g1': 1., 'g2': 1.}
from scipy.spatial.transform import Rotation as Ro
def proj(p, x):
    R = Ro.from_rotvec(x[:3]).as_matrix(); q = (p-L.mean(0))@R.T+[x[3], x[4], -x[5]]; return np.stack([BB/2+fl*q[:, 0]/-q[:, 2], BB/2-fl*q[:, 1]/-q[:, 2]], 1)
def kamera(p, r, g):
    f = lambda x: ((proj(p, x)-r)*g[:, None]).ravel(); return least_squares(f, [0, 0, 0, 0, 0, .8], loss='soft_l1', f_scale=6.).x
def bildkam(x):
    R = Ro.from_rotvec(x[:3]).as_matrix(); o = L.mean(0)-R.T@np.array([x[3], x[4], -x[5]]); return dict(o=o.tolist(), R=R.tolist())
if __name__ == '__main__':
    KD = S+'/ref/kameras.json'
    if sys.argv[1] == 'kamera':
        aus = {}
        for b in BILDER: r = np.load(f'{S}/ref/{b}.npy')[:468, :2]; x = kamera(L, r, ge); aus[b] = x.tolist(); print(b, np.degrees(x[:3]).round(1), x[3:].round(3), 'px', np.sqrt((((proj(L, x)-r)**2).sum(1)*ge).sum()/ge.sum()).round(2))
        json.dump(aus, open(KD, 'w')); np.save(S+'/ref/L.npy', L); json.dump([dict(w=0, f=FOV, ohne=2, kam=bildkam(aus[b])) for b in BILDER], open(S+'/ref/liste.json', 'w'))
    else:
        st = float(sys.argv[2]); kam = {k: np.array(v) for k, v in json.load(open(KD)).items()}; spg = cKDTree(L).query(L*[-1, 1, 1])[1]; n = 468
        # Nachbarschaft für glatten Verlauf
        d, nb = cKDTree(L).query(L, k=9); Lap = np.eye(n)
        for i in range(n): Lap[i, nb[i, 1:]] -= 1/8
        M = []; z = []
        for b, wb in BILDER.items():
            r = np.load(f'{S}/ref/{b}.npy')[:468, :2]; e_ = np.load(f'{S}/ref/e_{b}.npy')[:468, :2]; x = kam[b]
            # Lage nachführen: Rest aus Verschiebung/Drehung/Größe herausnehmen
            C = np.concatenate([e_, np.ones((n, 1))], 1); A2 = []; t2 = []
            for i in range(n): A2 += [[e_[i, 0], -e_[i, 1], 1, 0], [e_[i, 1], e_[i, 0], 0, 1]]; t2 += [r[i, 0], r[i, 1]]
            g2 = np.repeat(ge, 2); s_ = np.linalg.lstsq(np.array(A2)*g2[:, None], np.array(t2)*g2, rcond=None)[0]; ea = (np.array(A2)@s_).reshape(-1, 2)
            u = r-ea; print(b, 'Abstand mm', (np.sqrt((u**2).sum(1)@ge/ge.sum())*x[5]/fl*1000).round(2)); R = Ro.from_rotvec(x[:3]).as_matrix(); m = x[5]/fl
            for ax, sg in ((0, 1), (1, -1)):
                Z = np.zeros((n, 3*n)); 
                for i in range(n): Z[i, 3*i:3*i+3] = R[ax]*ge[i]*wb
                M.append(Z); z.append(u[:, ax]*sg*m*ge[i if False else slice(None)]*wb)
        Ls = np.kron(Lap, np.eye(3))*.9; Rg = np.kron(np.eye(n), np.diag([.10, .10, .32])); Sy = []
        for i in range(n):
            j = spg[i]
            for a, v in ((0, 1), (1, -1), (2, -1)): q = np.zeros(3*n); q[3*i+a] += 3.; q[3*j+a] += 3.*v; Sy.append(q)
        AA = np.concatenate(M+[Ls, Rg, np.array(Sy)]); bb = np.concatenate(z+[np.zeros(3*n), np.zeros(3*n), np.zeros(len(Sy))]); D = np.linalg.lstsq(AA, bb, rcond=None)[0].reshape(-1, 3); D = (D+D[spg]*[-1, 1, 1])/2
        print('Verschiebung mm: mittel', (np.linalg.norm(D, axis=1).mean()*1000).round(2), 'max', (np.linalg.norm(D, axis=1).max()*1000).round(2))
        # auf das ganze Netz übertragen; am Haaransatz, Ohr und Hals auslaufen lassen
        ey = ORT['augeL'][1]; nah = (P[:, 1] > ey-.20) & (P[:, 1] < ey+.14) & (np.abs(P[:, 0]) < .11); u_, iu = np.unique(L.round(5), axis=0, return_index=True)
        anker = P[nah & ((P[:, 2] < -.01) | (P[:, 1] > ey+.085) | (P[:, 1] < ey-.150))][::6]; X = np.concatenate([L[iu], anker]); Y = np.concatenate([D[iu], np.zeros_like(anker)]); X, ix = np.unique(X.round(5), axis=0, return_index=True); Y = Y[ix]
        rb = RBFInterpolator(X, Y, neighbors=80, smoothing=1e-7, kernel='linear'); dP = np.zeros_like(P); w = stufe_(P[nah]) if False else 1
        dP[nah] = rb(P[nah]); t = lambda a, b, x: (lambda q: q*q*(3-2*q))(np.clip((x-a)/(b-a), 0, 1)); f = t(-.005, .025, P[:, 2])*t(ey-.165, ey-.135, P[:, 1])*t(ey+.10, ey+.075, P[:, 1]); dP *= f[:, None]
        # Augäpfel starr mitnehmen (Größe bleibt)
        for s in (1, -1):
            c = ORT['augeL' if s > 0 else 'augeR']; mk = nah & ~KOERPER & (np.linalg.norm(P-c, axis=1) < .017); dP[mk] = dP[mk].mean(0)*[1, 1, .5] if mk.any() else 0; print('Auge', mk.sum(), (dP[mk].mean(0)*1000).round(2) if mk.any() else '')
        pf = S+'/bau/gesicht_form.npz'; alt = np.load(pf)['d'] if os.path.exists(pf) else np.zeros_like(P); np.savez_compressed(pf, d=alt+dP*st)
