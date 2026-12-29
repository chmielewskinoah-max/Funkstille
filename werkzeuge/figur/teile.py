"""Skelett und Grundteile aus dem MakeHuman-Körper."""
from mara_form import *; from netz import *
def zutat(name, p):
    m, a = lade('proxies/'+name+'.pack'); r = a['refs'].reshape(-1, 3).astype(int); w = a['weights'].reshape(-1, 3); o = a['offsets'].reshape(-1, 3)
    sk = [abs(p[int(i), ax]-p[int(j), ax])/d for ax, (i, j, d) in enumerate(m['scale'])]
    q = (p[r]*w[..., None]).sum(1) + o*np.array(sk)
    return q, a['faceVerts'].reshape(-1, 4).astype(int), a['uvs'].reshape(-1, 2), a['faceUVs'].reshape(-1, 4).astype(int), m
REG = B['regions']; KOERPER = REG != 255
P = form(gewichte()); BODEN = P[KOERPER][:, 1].min(); P = (P - [0, BODEN, 0])/10   # Meter, Füße bei 0
_gf = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gesicht_form.npz')
if os.path.exists(_gf): P = P+np.load(_gf)['d']      # freie Feinform aus passform.py, an die Referenzbilder angepasst
# ---------- Skelett: aus 163 Knochen werden gut 50 ----------
ZU = {}
for b in META['bones']:
    n = b['name']; k = n.split('.')[0]; s = n[len(k):].replace('.L', 'L').replace('.R', 'R')
    if k in ('root', 'pelvis'): z = 'huefte'
    elif k in ('spine05', 'spine04'): z = 'bauch'
    elif k in ('spine03', 'spine02', 'breast'): z = 'ruecken'
    elif k == 'spine01': z = 'brust'
    elif k.startswith('neck'): z = 'hals'
    elif k in ('clavicle', 'shoulder01'): z = 'schulter'+s
    elif k == 'upperarm01': z = 'oberarm'+s
    elif k == 'upperarm02': z = 'oberarmB'+s
    elif k == 'lowerarm01': z = 'unterarm'+s
    elif k == 'lowerarm02': z = 'unterarmB'+s
    elif k == 'wrist' or k.startswith('metacarpal'): z = 'hand'+s
    elif k.startswith('finger'): z = k.replace('-', '_')+s
    elif k.startswith('upperleg'): z = 'schenkel'+s
    elif k.startswith('lowerleg'): z = 'schienbein'+s
    elif k == 'foot': z = 'fuss'+s
    elif k.startswith('toe'): z = 'zehen'+s
    elif k == 'eye': z = 'auge'+s
    elif k == 'jaw' or k.startswith('tongue'): z = 'kiefer'
    elif k in ('oris01', 'oris02', 'special04') or k in ('oris06', 'oris07') and s: z = 'kiefer'
    else: z = 'kopf'
    ZU[n] = z
def _gelenk(n): return P[META['joints'][n]].mean(0)
def kopf_von(b): return _gelenk(b+'____head')
def ende_von(b): return _gelenk(b+'____tail')
KN = [('huefte', None, 'root'), ('bauch', 'huefte', 'spine05'), ('ruecken', 'bauch', 'spine03'), ('brust', 'ruecken', 'spine01'), ('hals', 'brust', 'neck01'), ('kopf', 'hals', 'head'), ('kiefer', 'kopf', 'jaw')]
for s in 'LR':
    q = '.'+s
    KN += [('auge'+s, 'kopf', 'eye'+q), ('schulter'+s, 'brust', 'clavicle'+q), ('oberarm'+s, 'schulter'+s, 'upperarm01'+q), ('oberarmB'+s, 'oberarm'+s, 'upperarm02'+q),
           ('unterarm'+s, 'oberarmB'+s, 'lowerarm01'+q), ('unterarmB'+s, 'unterarm'+s, 'lowerarm02'+q), ('hand'+s, 'unterarmB'+s, 'wrist'+q)]
    for f in range(1, 6):
        for g in range(1, 4): KN.append((f'finger{f}_{g}{s}', 'hand'+s if g == 1 else f'finger{f}_{g-1}{s}', f'finger{f}-{g}{q}'))
    KN += [('schenkel'+s, 'huefte', 'upperleg01'+q), ('schienbein'+s, 'schenkel'+s, 'lowerleg01'+q), ('fuss'+s, 'schienbein'+s, 'foot'+q), ('zehen'+s, 'fuss'+s, 'toe2-1'+q)]
KN += [('zopf1', 'kopf', None), ('zopf2', 'zopf1', None), ('zopf3', 'zopf2', None), ('zopf4', 'zopf3', None)]
NAMEN = [k[0] for k in KN]; NR = {n: i for i, n in enumerate(NAMEN)}
ORT = {n: kopf_von(b) for n, _, b in KN if b}
_h = P[(REG == 0) & (np.abs(P[:, 0]) < .012) & (np.abs(P[:, 1]-ORT['augeL'][1]-.016) < .012)]
KNOTEN = np.array([0, ORT['augeL'][1]+.016, _h[:, 2].min()-.016])      # hier sitzt das Haargummi
for i, o in enumerate([(0, 0, 0), (-.012, -.045, -.030), (-.022, -.125, -.028), (-.030, -.215, -.014)]): ORT[f'zopf{i+1}'] = KNOTEN+np.array(o)
e = lambda v: v/np.linalg.norm(v)
def rahmen(unten, x):
    """Drehung, die (0,-1,0) auf 'unten' und (1,0,0) möglichst auf 'x' legt"""
    y = -e(unten); x = e(x - y*np.dot(x, y)); return np.stack([x, y, np.cross(x, y)], 1)
DREH = {n: np.eye(3) for n in NAMEN}
for s, v in (('L', 1), ('R', -1)):
    o, u, h = ORT['oberarm'+s], ORT['unterarm'+s], ORT['hand'+s]; mf = np.mean([ORT[f'finger{f}_1{s}'] for f in (2, 3, 4, 5)], 0)
    beuge = np.cross(u-o, h-u); beuge = e(beuge)*np.sign(np.dot(beuge, [1, 0, 0]) or 1)      # Ellbogenachse
    # Ellbogen beugt nach vorn: Achse so wählen, dass eine negative Drehung um x den Unterarm nach vorn bringt
    if np.dot(np.cross(beuge, u-o), [0, 0, 1]) > 0: beuge = -beuge
    A1 = rahmen(u-o, beuge); A2 = rahmen(h-u, beuge)
    quer = e(ORT['finger2_1'+s]-ORT['finger5_1'+s])         # Zeigefinger -> kleiner Finger; hängend zeigt das nach vorn (+z)
    runter = -e(mf-h); zz = e(quer - runter*np.dot(quer, runter)); A3 = np.stack([np.cross(runter, zz), runter, zz], 1)
    for k in ('oberarm', 'oberarmB'): DREH[k+s] = A1
    for k in ('unterarm', 'unterarmB'): DREH[k+s] = A2
    DREH['hand'+s] = A3
    for f in range(1, 6):
        pk = [ORT[f'finger{f}_{g}{s}'] for g in (1, 2, 3)]+[ende_von(f'finger{f}-3.{s}')]
        for g in range(3):
            d = pk[g+1]-pk[g]; achse = A3[:, 2] if f > 1 else e(np.cross(d, A3[:, 0]))
            # Finger: z-Achse der Hand ist die Beugeachse
            y = -e(d); z = e(achse - y*np.dot(achse, y)); DREH[f'finger{f}_{g+1}{s}'] = np.stack([np.cross(y, z), y, z], 1)
    hu, kn, fu = ORT['schenkel'+s], ORT['schienbein'+s], ORT['fuss'+s]
    DREH['schenkel'+s] = rahmen(kn-hu, np.array([1., 0, 0])); DREH['schienbein'+s] = rahmen(fu-kn, np.array([1., 0, 0]))
    z = ORT['zehen'+s]-fu; z[1] = 0; z = e(z); DREH['fuss'+s] = DREH['zehen'+s] = np.stack([np.cross([0, 1, 0], z), [0, 1., 0], z], 1)
# ---------- Gewichte ----------
def _gew():
    n = len(P); W = np.zeros((n, len(NAMEN))); off = B['wOff']; bn = [NR[ZU[b['name']]] for b in META['bones']]
    pt = np.repeat(np.arange(n), np.diff(off)); np.add.at(W, (pt, np.array(bn)[B['wBone']]), B['wVal'])
    su = W.sum(1); W[su == 0, NR['huefte']] = 1; return W/W.sum(1, keepdims=True)
GEW = _gew()
def _mische(Rneu, alt, neu, p, W):
    """Punkte mit den Knochen mitnehmen: Rneu = Zusatzdrehung je Knochen, alt/neu = Gelenkorte"""
    aus = np.zeros_like(p)
    for i, n in enumerate(NAMEN):
        w = W[:, i]; m = w > 0
        if m.any(): aus[m] += w[m, None]*((p[m]-alt[n])@Rneu[n].T+neu[n])
    return aus
def _von_nach(a, b):
    a, b = e(a), e(b); v = np.cross(a, b); c = a@b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+K+K@K/(1+c)
def haltung():
    """Arme locker hängen lassen, Beine etwas enger: In dieser Haltung werden die Kleider geformt"""
    global P, KNOTEN
    from scipy.spatial.transform import Rotation as Ro
    dr = {n: np.eye(3) for n in NAMEN}
    for s, v in (('L', 1), ('R', -1)):
        o, u, h = ORT['oberarm'+s], ORT['unterarm'+s], ORT['hand'+s]
        sch = Ro.from_rotvec([0, 0, -v*np.radians(5)]).as_matrix(); r1 = _von_nach(u-o, [v*np.sin(np.radians(17)), -np.cos(np.radians(17)), -.02])
        # Unterarm: nach dem Senken des Oberarms auf 16 Grad Beugung bringen, Hand mitnehmen
        ziel_ = e(np.array([v*.17, -.95, .26])); r2 = _von_nach(r1@(h-u), ziel_)@r1
        for k in ('schulter',): dr[k+s] = sch
        for k in ('oberarm', 'oberarmB'): dr[k+s] = r1
        for k in ['unterarm', 'unterarmB', 'hand']+[f'finger{f}_{g}' for f in range(1, 6) for g in (1, 2, 3)]: dr[k+s] = r2
        hu, fu = ORT['schenkel'+s], ORT['fuss'+s]; zf = np.array([v*.140, fu[1], fu[2]]); rb = _von_nach(fu-hu, zf-hu)
        for k in ('schenkel', 'schienbein'): dr[k+s] = rb
    neu = {}
    for n, eltern, _ in KN: neu[n] = ORT[n].copy() if not eltern else neu[eltern]+dr[eltern]@(ORT[n]-ORT[eltern])
    P = _mische(dr, ORT, neu, P, GEW)
    for n in NAMEN: DREH[n] = dr[n]@DREH[n]; ORT[n] = neu[n]
    KNOTEN = ORT['zopf1'].copy(); tief = P[KOERPER][:, 1].min(); P -= [0, tief, 0]; KNOTEN[1] -= tief
    for n in NAMEN: ORT[n] = ORT[n]-[0, tief, 0]
haltung()
def beste4(W):
    W = np.asarray(W); i = np.argsort(-W, 1)[:, :4]; g = np.take_along_axis(W, i, 1); g = g/g.sum(1, keepdims=True); return i, g
def skelett_in(g):
    start = len(g.j['nodes'])
    for i, (name, eltern, _) in enumerate(KN):
        if eltern: R = DREH[eltern].T @ DREH[name]; o = DREH[eltern].T @ (ORT[name]-ORT[eltern])
        else: R = DREH[name]; o = ORT[name]
        g.j['nodes'].append(dict(name=name, translation=[round(float(x), 6) for x in o], rotation=quat(R)))
        if eltern: g.j['nodes'][start+NR[eltern]].setdefault('children', []).append(start+i)
        else: g.j['scenes'][0]['nodes'].append(start+i)
    ib = np.zeros((len(KN), 4, 4), '<f4')
    for i, n in enumerate(NAMEN):
        ib[i, :3, :3] = DREH[n]; ib[i, 3, :3] = -DREH[n].T @ ORT[n]; ib[i, 3, 3] = 1   # spaltenweise gespeichert
    a = g.feld(ib.reshape(-1, 16), 'MAT4', None)
    g.j.setdefault('skins', []).append(dict(joints=list(range(start, start+len(KN))), inverseBindMatrices=a)); return len(g.j['skins'])-1
def quat(R):
    from scipy.spatial.transform import Rotation
    return [round(float(x), 6) for x in Rotation.from_matrix(R).as_quat()]
def _inseln():
    from scipy.sparse.csgraph import connected_components; import scipy.sparse as sp_
    n = len(UV); G = sp_.coo_matrix((np.ones(FUV.size), (FUV.reshape(-1), np.roll(FUV, 1, 1).reshape(-1))), (n, n)); _, c = connected_components(G, directed=False); return c[FUV[:, 0]]
INSEL = _inseln(); _uvm = 1-UV[FUV].mean(1)[:, 1]; _uum = UV[FUV].mean(1)[:, 0]; _kf = KOERPER[FLAECHEN].all(1)
AUGENHOEHLE = (_uum < .16) & (_uvm > .35) & (_uvm < .47); MUNDRAUM = (_uum > .745) & (_uvm > .85)
_nase = np.where(_kf)[0]; _nase = _nase[np.argmax(P[FLAECHEN[_nase]].mean(1)[:, 2]-10*np.abs(P[FLAECHEN[_nase]].mean(1)[:, 0])-10*(P[FLAECHEN[_nase]].mean(1)[:, 1] < 1.55))]; GESICHTSFLAECHEN = _kf & (INSEL == INSEL[_nase]) & ~AUGENHOEHLE
def fein(k=1):
    """ganzer Körper, k-mal verfeinert: Punkte-Matrix, Flächen, uv, uv-Flächen, Ursprungsfläche"""
    wahl = np.where(_kf & ~AUGENHOEHLE)[0]; M = __import__('scipy.sparse', fromlist=['x']).identity(len(P), format='csr'); F = FLAECHEN[wahl]; u, fu = np.stack([UV[:, 0], 1-UV[:, 1]], 1), FUV[wahl]; her = wahl
    for _ in range(k): m, F = verfeinere(M.shape[0], F); M = (m@M).tocsr(); u, fu = verfeinere_uv(u, fu); her = np.repeat(her, 4)
    return M, F, u, fu, her
if __name__ == '__main__':
    print(len(NAMEN), 'Knochen; Größe', P[KOERPER][:, 1].max())
    for n in ['huefte', 'brust', 'kopf', 'oberarmL', 'unterarmL', 'handL', 'schenkelL', 'schienbeinL', 'fussL', 'zehenL', 'augeL']: print(n, ORT[n].round(3), DREH[n].round(2).tolist())
