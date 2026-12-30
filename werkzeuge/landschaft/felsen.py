"""Baut Felsen oder Eisblöcke: felsen.py <Zielordner> [fels|eis] [Teiler]  -> felsen.bin, felsen-gross-*.webp, felsen-klein-*.webp (oder eis…)"""
import numpy as np, sys, time, os; from PIL import Image; from scipy import ndimage as nd; from felsform import Fels; from eisform import Eis; from felsnetz import netz, abwickeln, raster
AUS = sys.argv[1]; EIS = 'eis' in sys.argv[2:3]; NAME = 'eis' if EIS else 'felsen'; T = int(sys.argv[3]) if len(sys.argv) > 3 else 1; t0 = time.time()
# Saat, Dreiecke, Kantenlänge der Textur, Platz im Blatt (x, y), Blatt, Blöcke
GROSS, KLEIN = 2048//T, 1024//T
SORTEN = [(1, 3400, 1024, (0, 0), 0, 9), (3, 3400, 1024, (1024, 0), 0, 9), (6, 3400, 1024, (0, 1024), 0, 9), (7, 3400, 1024, (1024, 1024), 0, 9),
          (4, 900, 512, (0, 0), 1, 7), (2, 900, 512, (512, 0), 1, 7), (12, 900, 512, (0, 512), 1, 6), (21, 260, 256, (512, 512), 1, 3), (22, 260, 256, (768, 512), 1, 2), (23, 260, 256, (512, 768), 1, 3), (24, 260, 256, (768, 768), 1, 2)]
if EIS: SORTEN = [(1, 1500, 1024, (0, 0), 0, 0), (2, 1500, 1024, (1024, 0), 0, 0), (3, 1500, 1024, (0, 1024), 0, 0), (4, 1500, 1024, (1024, 1024), 0, 0),
                  (5, 340, 512, (0, 0), 1, 0), (6, 340, 512, (512, 0), 1, 0), (7, 340, 512, (0, 512), 1, 0), (8, 340, 512, (512, 512), 1, 0)]
B = [np.zeros((G, G, 6), 'f4') for G in (GROSS, KLEIN)]; W = [np.zeros((G, G), bool) for G in (GROSS, KLEIN)]; teile = []
for saat, dre, G, (px, py), blatt, bl in SORTEN:
    G //= T; px //= T; py //= T; F = Eis(saat) if EIS else Fels(saat, bloecke=bl); v, t = netz(F, dre, 1 if dre > 1000 else 0); v, t, uv, m = abwickeln(v, t, G, max(2, G//200)); fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); key = np.unique(m, return_inverse=True)[1]; vn = np.zeros((key.max()+1, 3)); [np.add.at(vn, key[t[:, i]], fn) for i in range(3)]; vn = vn[key]; l = np.linalg.norm(vn, axis=1, keepdims=True); vn /= np.maximum(l, 1e-9)
    # Wo sich zwei Flächen genau aufheben, gäbe es keine Richtung und im Spiel ein schwarzes Dreieck
    leer = (l[:, 0] < 1e-7) | ~np.isfinite(vn).all(1); vn[leer] = F.richtung(v[leer], 0, .02) if leer.any() else vn[leer]; assert (np.linalg.norm(vn, axis=1) > .9).all()
    # Winzige Dreiecke ohne Platz im Bild weglassen
    a_, b_ = uv[t[:, 1]]-uv[t[:, 0]], uv[t[:, 2]]-uv[t[:, 0]]; t = t[np.abs(a_[:, 0]*b_[:, 1]-a_[:, 1]*b_[:, 0]) > 1e-9]
    N, A = raster(uv, t, G); ok = N >= 0; A = A[ok]; I = t[N[ok]]; P = np.einsum('ni,nij->nj', A, v[I]); n0 = np.einsum('ni,nij->nj', A, vn[I]); n0 /= np.maximum(np.linalg.norm(n0, axis=1, keepdims=True), 1e-9); h = max(1.6/G, .0016); P0 = P.copy()
    # auf die feine Fläche schieben, aber nicht weit weg
    for k in range(4): d = F(P)[0]; P = P-n0*np.clip(d*.8, -.03, .03)[:, None]
    N2 = F.richtung(P, h=h); weg = ((N2*n0).sum(1) < -.1) | (np.abs(F(P)[0]) > .06); N2[weg] = n0[weg]; weg = nd.binary_dilation(np.isin(np.arange(G*G), np.flatnonzero(ok)[weg]).reshape(G, G))[ok]; ao = np.zeros(len(P)); kante = np.zeros(len(P))
    for s in (.03, .08, .2, .45): ao += np.clip(F(P+(N2*.5+n0*.5)*s, 0 if s > .1 else 1)[0]/s, 0, 1)
    ao = np.clip(ao/4*1.25, 0, 1); 
    for a_ in np.eye(3): kante += F(P+a_*.012, 2)[0]+F(P-a_*.012, 2)[0]
    kante = np.clip(.5+kante/.012*.35, 0, 1); riss = F(P)[1]
    B[blatt][py:py+G, px:px+G][ok] = np.c_[N2*.5+.5, kante, ao*(1-.35*riss), F.schnee(P) if EIS else np.zeros(len(P))]; gut = ok.copy(); gut[ok] = ~weg; W[blatt][py:py+G, px:px+G] = gut; teile.append((v, vn, t, (uv*G+[px, py])/B[blatt].shape[0], blatt)); print(saat, len(v), len(t), ok.mean().round(2), 'weg', weg.mean().round(3), round(time.time()-t0, 1), flush=True)
os.makedirs(AUS, exist_ok=True)
for b, w, name in zip(B, W, ('gross', 'klein')):
    i = nd.distance_transform_edt(~w, return_indices=True)[1]; b = b[tuple(i)]; bild = lambda a, n, q: Image.fromarray((np.clip(a, 0, 1)*255+.5).astype('u1')).save(f'{AUS}/{NAME}-{name}-{n}.webp', quality=q, method=6); bild(b[..., :3], 'richtung', 88); bild(np.stack([b[..., 3], b[..., 4], b[..., 5]], -1), 'ton', 82)
# Datei: Anzahl; je Fels: Punkte, Dreiecke, Blatt; dann Orte int16 (/16000), Richtung int8, UV uint16, Ecken uint16
with open(f'{AUS}/{NAME}.bin', 'wb') as f:
    kopf = [len(teile)]; daten = b''
    for v, n, t, uv, blatt in teile:
        kopf += [len(v), len(t), blatt]
        for a in (np.round(np.c_[v, v[:, :1]*0]*16000).astype('<i2'), np.round(np.c_[n, n[:, :1]*0]*127).astype('i1'), np.round(uv*65535).astype('<u2'), t.astype('<u2')): x = a.tobytes(); daten += x+b'\0'*(-len(x) % 4)
    f.write(np.array(kopf, '<u4').tobytes()+daten)
print({n: os.path.getsize(AUS+'/'+n)//1024 for n in os.listdir(AUS) if n.startswith(NAME)}, round(time.time()-t0, 1))
