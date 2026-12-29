"""Liest den freien MakeHuman-Grundkörper (CC0) und formt daraus eine Figur."""
import gzip, json, struct, numpy as np, os
A = os.environ.get('MH', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vorlage/package/assets'))   # Ordner mit den CC0-Daten, siehe LIESMICH.md
def lade(name):
    b = gzip.open(os.path.join(A, name)).read()
    n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8+n]); d = b[8+n:]
    if (8+n) % 4: d = b[8+n+(4-(8+n)%4):] if False else d
    aus = {a['name']: np.frombuffer(d, dtype=np.dtype({'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2'}[a['type']]), count=a['length'], offset=a['offset']) for a in h['arrays']}
    return h['meta'], aus
_bm, B = lade('base.pack'); META = _bm
_tm, T = lade('targets.pack'); ZIELE = _tm['targets']
_ix = T['idx'].astype(int)
_roh = np.stack([(T[c+'lo'].astype(np.uint16) | (T[c+'hi'].astype(np.uint16) << 8)) for c in 'xyz'], 1)
def ziel(name):
    """Werte sind als Unterschied zum Vorgänger gespeichert"""
    s, n, f = ZIELE[name][:3]
    d = (np.cumsum(_roh[s:s+n].astype(np.int64), 0) & 65535).astype(np.uint16).astype(np.int16)
    return np.cumsum(_ix[s:s+n]), d*float(f)
GRUND = B['positions'].reshape(-1, 3).astype(np.float64)
FLAECHEN = B['faceVerts'].reshape(-1, 4).astype(int); FUV = B['faceUVs'].reshape(-1, 4).astype(int); UV = B['uvs'].reshape(-1, 2)
def form(gewichte):
    p = GRUND.copy()
    for k, g in gewichte.items():
        if g and k in ZIELE:
            i, d = ziel(k); np.add.at(p, i, d*g)
        elif g: print('fehlt', k)
    return p
def regler(name, wert, paar):
    return {name+'-'+(paar[1] if wert > 0 else paar[0]): abs(wert)}
