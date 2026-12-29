"""Netz-Werkzeuge: glätten (Catmull-Clark), Normalen, GLB schreiben."""
import numpy as np, scipy.sparse as sp, json, struct
def verfeinere(n, F):
    """n Punkte, F Vierecke -> (Matrix neu x alt, neue Vierecke)"""
    F = np.asarray(F); m = len(F)
    e = np.stack([F, np.roll(F, -1, 1)], 2).reshape(-1, 2); es = np.sort(e, 1)
    ke, inv, anz = np.unique(es, axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(-1); ne = len(ke)
    fz = np.repeat(np.arange(m), 4)
    FP = sp.csr_matrix((np.full(m*4, .25), (fz, F.reshape(-1))), (m, n))
    EM = sp.csr_matrix((np.full(ne*2, .5), (np.repeat(np.arange(ne), 2), ke.reshape(-1))), (ne, n))
    EF = sp.csr_matrix((np.ones(m*4), (inv, fz)), (ne, m))
    innen = anz == 2
    EP = sp.diags(np.where(innen, .5, 1.)) @ EM + sp.diags(np.where(innen, .25, 0.)) @ EF @ FP
    # Eckpunkte
    VF = sp.csr_matrix((np.ones(m*4), (F.reshape(-1), fz)), (n, m)); nf = np.asarray(VF.sum(1)).ravel()
    VE = sp.csr_matrix((np.ones(ne*2), (ke.reshape(-1), np.repeat(np.arange(ne), 2))), (n, ne)); nv = np.asarray(VE.sum(1)).ravel()
    rand = np.zeros(n, bool); rand[ke[~innen].reshape(-1)] = True
    s = lambda a: np.divide(1., a, out=np.zeros(len(a)), where=a > 0)
    innenV = (~rand) & (nf > 0)
    Q = sp.diags(s(nf)) @ VF @ FP; R = sp.diags(s(nv)) @ VE @ EM
    VPi = sp.diags(s(nv)) @ (Q + 2*R) + sp.diags(np.where(nv > 0, (nv-3)*s(nv), 1))
    RE = sp.csr_matrix((np.ones((~innen).sum()*2), (ke[~innen].reshape(-1), np.repeat(np.where(~innen)[0], 2))), (n, ne))
    VPr = sp.identity(n)*.5 + .25*(RE @ EM)
    nr = np.asarray(RE.sum(1)).ravel()
    starr = rand & (nr != 2)
    VP = sp.diags(innenV.astype(float)) @ VPi + sp.diags((rand & ~starr).astype(float)) @ VPr + sp.diags((starr | (nf == 0)).astype(float))
    M = sp.vstack([VP, EP, FP]).tocsr()
    E = inv.reshape(m, 4) + n; C = np.arange(m) + n + ne
    neu = np.stack([np.stack([F[:, i], E[:, i], C, E[:, (i-1) % 4]], 1) for i in range(4)], 1).reshape(-1, 4)
    return M, neu
def verfeinere_uv(uv, FU):
    """UV geradlinig teilen, passend zur Reihenfolge von verfeinere()"""
    m = len(FU); c = uv[FU]; mitte = c.mean(1); h = (c + np.roll(c, -1, 1))/2
    ecken = np.stack([np.stack([c[:, i], h[:, i], mitte, h[:, (i-1) % 4]], 1) for i in range(4)], 1).reshape(-1, 4, 2)
    r, inv = np.unique(np.round(ecken.reshape(-1, 2), 6), axis=0, return_inverse=True)
    return r, inv.reshape(-1, 4)
def dreiecke(F): return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
def normalen(p, F):
    a, b, c, d = (p[F[:, i]] for i in range(4)); fn = np.cross(c-a, d-b)
    n = np.zeros_like(p)
    for i in range(4): np.add.at(n, F[:, i], fn)
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def normalen3(p, T):
    fn = np.cross(p[T[:, 1]]-p[T[:, 0]], p[T[:, 2]]-p[T[:, 0]]); n = np.zeros_like(p)
    for i in range(3): np.add.at(n, T[:, i], fn)
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def ecken(F, FU):
    """Punkte an UV-Nähten doppeln: -> (Punkt je Ecke, UV je Ecke, neue Flächen)"""
    k = np.stack([F.reshape(-1), FU.reshape(-1)], 1); u, inv = np.unique(k, axis=0, return_inverse=True)
    return u[:, 0], u[:, 1], inv.reshape(F.shape)

class GLB:
    def __init__(s):
        s.j = dict(asset=dict(version='2.0', generator='Funkstille'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], buffers=[]); s.b = bytearray()
    def sicht(s, a, ziel=None):
        while len(s.b) % 4: s.b += b'\0'
        v = dict(buffer=0, byteOffset=len(s.b), byteLength=len(a)); s.b += a
        if ziel: v['target'] = ziel
        s.j['bufferViews'].append(v); return len(s.j['bufferViews'])-1
    def feld(s, a, art, ziel=34962, norm=False, grenzen=False):
        a = np.ascontiguousarray(a); ct = {'f4': 5126, 'u1': 5121, 'i1': 5120, 'u2': 5123, 'i2': 5122, 'u4': 5125}[a.dtype.str[1:]]
        breite = a.itemsize*(a.shape[1] if a.ndim > 1 else 1); daten = a
        v = s.sicht(daten.tobytes(), ziel)
        acc = dict(bufferView=v, componentType=ct, count=len(a), type=art)
        if norm: acc['normalized'] = True
        if grenzen: acc['min'] = [float(x) for x in np.atleast_1d(a.min(0))]; acc['max'] = [float(x) for x in np.atleast_1d(a.max(0))]
        s.j['accessors'].append(acc); return len(s.j['accessors'])-1
    def netz(s, name, p, n, tri, uv=None, farbe=None, gelenke=None, gewichte=None, formen=None, material=0, skin=None, uv2=None, extra=None, hohl=None):
        at = dict(POSITION=s.feld(p.astype('<f4'), 'VEC3', grenzen=True), NORMAL=s.feld(np.pad(np.round(n*127).astype('i1'), ((0, 0), (0, 1))), 'VEC3', norm=True))
        s.j['bufferViews'][-1]['byteStride'] = 4
        if uv is not None: at['TEXCOORD_0'] = s.feld(np.round(uv*65535).astype('<u2'), 'VEC2', norm=True) if uv.min() >= 0 and uv.max() <= 1 else s.feld(uv.astype('<f4'), 'VEC2')
        if uv2 is not None: at['TEXCOORD_1'] = s.feld(uv2.astype('<f4'), 'VEC2')
        if farbe is not None: at['COLOR_0'] = s.feld(np.round(np.clip(farbe, 0, 1)*255).astype('u1'), 'VEC4', norm=True)
        if hohl is not None: at['_HOHL'] = s.feld(np.pad(np.round(np.clip(hohl, 0, 1)*255).astype('u1')[:, None], ((0, 0), (0, 3))), 'SCALAR', norm=True); s.j['bufferViews'][-1]['byteStride'] = 4
        if gelenke is not None:
            at['JOINTS_0'] = s.feld(gelenke.astype('u1'), 'VEC4'); g = np.round(gewichte*255).astype(int); g[:, 0] += 255-g.sum(1)
            at['WEIGHTS_0'] = s.feld(g.astype('u1'), 'VEC4', norm=True)
        ix = tri.reshape(-1); ix = ix.astype('<u2' if len(p) < 65536 else '<u4')
        prim = dict(attributes=at, indices=s.feld(ix, 'SCALAR', 34963), material=material)
        mesh = dict(name=name, primitives=[prim])
        if formen:
            prim['targets'] = []
            for d, dn in formen.values():
                a = s.feld(np.pad(np.round(np.clip(d, -1, 1)*32767).astype('<i2'), ((0, 0), (0, 1))), 'VEC3', norm=True); s.j['bufferViews'][-1]['byteStride'] = 8; s.j['accessors'][a]['min'] = [float(x) for x in np.round(d.min(0)*32767)]; s.j['accessors'][a]['max'] = [float(x) for x in np.round(d.max(0)*32767)]
                b = s.feld(np.pad(np.round(np.clip(dn, -1, 1)*127).astype('i1'), ((0, 0), (0, 1))), 'VEC3', norm=True); s.j['bufferViews'][-1]['byteStride'] = 4; prim['targets'].append(dict(POSITION=a, NORMAL=b))
            mesh['extras'] = dict(targetNames=list(formen)); mesh['weights'] = [0]*len(formen)
        s.j['meshes'].append(mesh); k = dict(name=name, mesh=len(s.j['meshes'])-1)
        if skin is not None: k['skin'] = skin
        if extra: k['extras'] = extra
        s.j['nodes'].append(k); s.j['scenes'][0]['nodes'].append(len(s.j['nodes'])-1); return len(s.j['nodes'])-1
    def material(s, name): s.j['materials'].append(dict(name=name)); return len(s.j['materials'])-1
    def skelett(s, knochen):
        """knochen = [(name, eltern-Index oder -1, Weltposition)], ohne eigene Drehung"""
        start = len(s.j['nodes'])
        for i, (name, e, p) in enumerate(knochen):
            o = p - (knochen[e][2] if e >= 0 else 0)
            s.j['nodes'].append(dict(name=name, translation=[float(x) for x in o]))
            if e >= 0: s.j['nodes'][start+e].setdefault('children', []).append(start+i)
            else: s.j['scenes'][0]['nodes'].append(start+i)
        ib = np.tile(np.eye(4, dtype='<f4'), (len(knochen), 1, 1))
        for i, k in enumerate(knochen): ib[i, 3, :3] = -k[2]
        a = s.feld(ib.reshape(-1, 16), 'MAT4', None)
        s.j.setdefault('skins', []).append(dict(joints=list(range(start, start+len(knochen))), inverseBindMatrices=a)); return len(s.j['skins'])-1
    def speichere(s, pfad):
        while len(s.b) % 4: s.b += b'\0'
        s.j['buffers'] = [dict(byteLength=len(s.b))]
        if not s.j['materials']: s.j['materials'] = [dict(name='x')]
        j = json.dumps({k: v for k, v in s.j.items() if v != []}, separators=(',', ':'), ensure_ascii=False).encode(); j += b' '*(-len(j) % 4)
        open(pfad, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28+len(j)+len(s.b), len(j), 0x4E4F534A)[:20] + j + struct.pack('<II', len(s.b), 0x004E4942) + bytes(s.b))
