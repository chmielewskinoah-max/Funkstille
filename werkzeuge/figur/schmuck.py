"""Hilfen, um Gurte, Riemen und Schmuck auf die Figur zu legen."""
import bpy; from geo import *; from mathutils import Vector
from scipy.spatial import cKDTree; from scipy.interpolate import CubicSpline
class Traeger:
    """Oberfläche (Kleidung/Haut), auf der Teile liegen"""
    def __init__(s, baum, p, W): s.b = baum; s.kd = cKDTree(p); s.Wp = W
    def W(s, q, k=6): d, i = s.kd.query(q, k=k); g = 1/(d+.004)**2; g /= g.sum(1, keepdims=True); return (s.Wp[i]*g[..., None]).sum(1)
    def auf(s, m, r, hoch=0., weit=.5):
        """von außen auf Punkt m zu (aus Richtung r): Treffer + Normale"""
        r = e(np.asarray(r, float)); m = np.asarray(m, float); h = s.b.ray_cast(Vector(m+r*weit), Vector(-r), weit+.3)
        if h[0] is None: return m, r
        return np.array(h[0])+r*hoch, r
    def runde(s, mitte, achse, vorn, k=48, hoch=.003, y=None, glatt=6, huell=True):
        """geschlossener Weg um einen Körperteil; y(winkel) = Verschiebung entlang der Achse"""
        a = e(np.asarray(achse, float)); v = e(np.asarray(vorn, float)-a*(a@np.asarray(vorn, float))); l = np.cross(a, v); w = np.arange(k)/k*2*np.pi; R = np.cos(w)[:, None]*v+np.sin(w)[:, None]*l; o = np.asarray(mitte, float)+(np.zeros((k, 3)) if y is None else y(w)[:, None]*a)
        rad = np.array([(s.auf(o[i], R[i])[0]-o[i])@R[i] for i in range(k)]); rad = np.minimum(rad, np.median(rad)*1.6)
        if huell:      # Gurt spannt sich über Mulden
            for _ in range(60):
                q = o+R*rad[:, None]; m = (np.roll(q, 1, 0)+np.roll(q, -1, 0))/2; rad = np.maximum(rad, np.minimum((m*R).sum(1)-(o*R).sum(1), rad+.004))
        for _ in range(glatt): rad = np.maximum(rad, (np.roll(rad, 1)+np.roll(rad, -1)+2*rad)/4)
        return o+R*(rad+hoch)[:, None], R
def kurve(pk, k, zu=False):
    pk = np.asarray(pk, float)
    if zu: pk = np.concatenate([pk, pk[:1]]); return CubicSpline(np.linspace(0, 1, len(pk)), pk, bc_type='periodic')(np.linspace(0, 1, k, endpoint=False))
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pk, axis=0), axis=1))]; return CubicSpline(u/u[-1], pk)(np.linspace(0, 1, k))
def schnalle(m, seite, hoch, vorn, b, h, r=.0022, dorn=True):
    """eckige Schnalle: Rahmen aus rundem Draht + Dorn"""
    seite, hoch, vorn = (np.asarray(x, float) for x in (seite, hoch, vorn)); w = np.arange(28)/28*2*np.pi; c, s_ = np.cos(w), np.sin(w); q = lambda t: np.sign(t)*np.abs(t)**.42; weg = m+seite*(q(c)*b)[:, None]+hoch*(q(s_)*h)[:, None]; t = [rohr(weg, r, True, 8)]
    if dorn: t += [rohr(kurve([m-seite*b*.98+vorn*r, m+vorn*r*1.8, m+seite*b*1.02+vorn*r*1.3], 7), r*.62, k=7)]
    return t
