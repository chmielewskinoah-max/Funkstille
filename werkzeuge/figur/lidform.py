"""Formt die Lidränder nach den Augen in den Bildern aus: mittlere Mandelform als Kurve -> auge_ziel.npz"""
import sys; sys.argv = ['x', 'x']; from passform import *; import foto as fo
anteil = 1.; m = np.load(S+'/ref/netz.npz'); kams = [k['kam'] for k in json.load(open(S+'/ref/liste.json'))]; X = []; D = []
for i, b in enumerate(['g1', 'g2']):
    kam = kams[i]; A, R, *_ , = fo.konturen(b, m, kam, np.load(f'{S}/ref/e_{b}.npy')[:, :2])[:2]; Rm = np.array(kam['R'])
    for j in range(4):
        a, r = A[j], R[j]; r = r.copy()
        # Lage des ganzen Auges nicht verschieben, nur die Form (Lage kommt aus passform2)
        both = np.concatenate([A[j//2*2], A[j//2*2+1]]).mean(0); rb = np.concatenate([R[j//2*2], R[j//2*2+1]]).mean(0); u = (r-rb)-(a-both)
        c = ORT['augeL' if j >= 2 else 'augeR']; qz = -((c-kam['o'])@Rm.T)[2]-.011; w = (u*[1, -1])*qz/fo.FL
        q3 = np.stack([(a[:, 0]-450)*qz/fo.FL, -(a[:, 1]-450)*qz/fo.FL, -np.full(len(a), qz)], 1)@Rm+kam['o']; d3 = np.pad(w, ((0, 0), (0, 1)))@Rm
        s = 1 if j >= 2 else -1; X.append((q3-c)*[s, 1, 1]); D.append(d3*[s, 1, 1])
X = np.array(X); D = np.array(D)                 # 8 Linien: je Bild (oben, unten) x (rechts, links)
print('Unterschied je Linie mm', (np.abs(D).mean((1))*1000).round(2).tolist())
xo, do = X[[0, 2, 4, 6]].mean(0), D[[0, 2, 4, 6]].mean(0); xu, du = X[[1, 3, 5, 7]].mean(0), D[[1, 3, 5, 7]].mean(0); print('oben mm', (do*1000).round(1)[::3].tolist(), 'unten', (du*1000).round(1)[::3].tolist())
np.savez(S+'/bau/auge_ziel.npz', oben=xo+do, unten=xu+du)
print((np.c_[xo+do, xu+du]*1000).round(1))
