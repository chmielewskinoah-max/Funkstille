"""Schnürstiefel als Abstandsfunktion. Örtlich: y hoch, z zur Fußspitze, Sohle bei y = 0 (linker Fuß; der rechte wird gespiegelt)."""
from geo import *
def stufe(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def umriss(x, z):
    """Sohlenumriss von oben, < 0 = innen (x > 0 = außen)"""
    p = np.stack([x, z], -1); k = lambda a, b, ra, rb: s_kapsel(p, a, b, ra, rb); d = weichmin(k([-.002, -.052], [.004, .05], .036, .036), k([.006, .095], [.001, .105], .047, .048), .03); return weichmin(d, k([.001, .11], [-.008, .168], .046, .034), .03)
def stiefel(hoch=.205, dick=0., profil=.006, steif=False):
    def f(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; u = umriss(x, z); sohle_o = .030+.010*stufe(.03, -.03, z)
        # Oberleder
        leib = weichmin(s_kapsel(p*[1, 1, 1], [0, .062, -.044], [.002, .078, .035], .040+dick, .043+dick), s_kapsel(p*[.94, 1.10, 1], [.003, .084, .045], [-.005, .057, .160], .047+dick, .038+dick), .028)
        q = np.stack([(x-.004)*1.06, y, (z+.006+.03*(y-.10))*.92], -1); schaft = np.maximum(np.linalg.norm(q[..., [0, 2]], axis=-1)-(.050+dick+.004*stufe(.12, hoch, y)), np.maximum(y-hoch, .07-y))
        d = weichmin(leib, schaft, .030); d = np.maximum(d, u-.0045); d = np.maximum(d, sohle_o-.004-y)
        # Zunge und Polster am Rand
        zunge = s_kasten(p, [0, hoch-.010, .052-.03*(hoch-.11)], [.026, .030, .006], .006); d = weichmin(d, zunge, .008)
        polster = np.hypot(np.linalg.norm(q[..., [0, 2]], axis=-1)-(.052+dick), y-hoch+.008)-.0075; d = weichmin(d, polster, .006)
        # Geröllschutz aus Gummi, Fersenkappe, Nähte
        schutz = np.maximum(d-.0022, y-(.054+.012*stufe(.10, .17, z)+.006*stufe(-.02, -.07, z))); d = np.minimum(d, schutz)
        naht = np.abs(y-(.098+.25*np.maximum(-z-.02, 0)-.35*np.maximum(z-.02, 0))); d = d+.0011*np.exp(-(naht/.0016)**2)*(z < .06)*(np.abs(x) > .02)
        naht = np.abs(np.abs(x)-(.020+.10*np.maximum(z-.05, 0)))*1.; d = d+.0014*np.exp(-(naht/.0020)**2)*(z > .035)*(y > .06)*stufe(.135, .125, z)
        # innen hohl
        d = np.maximum(d, -np.maximum(np.linalg.norm(q[..., [0, 2]], axis=-1)-(.0432+dick), (hoch-.030)-y))
        # Sohle mit Stollen
        so = np.maximum(u-.004-.0012*np.sin(y*900), np.maximum(y-sohle_o, .002+.008*stufe(.13, .185, z)-y)); ril = np.minimum(np.abs(((z+.004) % .021)-.0105)-.0030, np.where(np.abs(z-.022) < .020, -1, 1)*.02)
        so = np.maximum(so, -np.maximum(np.maximum(ril, y-.0105-.004*stufe(.13, .185, z)), .010-np.abs(x)-0.0)); so = np.maximum(so, -np.maximum(np.abs(z-.030)-.019, y-.012))
        return np.minimum(d, so)
    return f
def schnuerung(f, hoch, r=.0022, paare=6, baum=None):
    """Schnürsenkel über den Rist, dazu Ösen: Wege auf der Oberfläche suchen"""
    def lage(t, x):
        """t 0 = vorn unten, 1 = oben am Schaft; von außen auf die Fläche zulaufen"""
        z0 = np.interp(t, [0, .55, .75, 1], [.118, .058, .044, .034]); y0 = np.interp(t, [0, .55, .75, 1], [.075, .118, .145, hoch-.022]); w = np.interp(t, [0, .55, .8, 1], [1.05, .75, .25, .1]); r_ = np.array([x*6.5, np.sin(w), np.cos(w)]); r_ = r_/np.linalg.norm(r_)
        o = np.array([x, y0, z0])-r_*.02; s = np.linspace(.06, 0, 61)[:, None]; q = o+r_*s; d = f(q); i = np.argmax(d < 0); return q[max(i-1, 0)]+r_*(r*.6), r_
    ts = np.linspace(.04, .97, paare); links = [lage(t, -.021) for t in ts]; rechts = [lage(t, .021) for t in ts]; mitte = [lage((ts[i]+ts[i+1])/2, 0) for i in range(paare-1)]; teile = []; oesen = []
    from scipy.interpolate import CubicSpline
    zug = lambda pk, k=9, zu=False: CubicSpline(np.linspace(0, 1, len(pk)), np.array(pk))(np.linspace(0, 1, k))
    teile.append(rohr(zug([links[0][0], lage(ts[0], 0)[0]+lage(ts[0], 0)[1]*.001, rechts[0][0]]), r, k=6))
    for i in range(paare-1):
        m = mitte[i]; teile.append(rohr(zug([links[i][0], m[0]+m[1]*.0012, rechts[i+1][0]]), r, k=6)); teile.append(rohr(zug([rechts[i][0], m[0]+m[1]*.0042, links[i+1][0]]), r, k=6))
    # Schleife
    k0, rn = lage(.985, 0); k0 = k0+rn*.003; teile.append(kasten(k0, [.0045, .0035, .0035], .003))
    for s in (1, -1):
        teile.append(rohr(zug([k0, k0+[s*.018, .012, .010], k0+[s*.036, -.002, .012], k0+[s*.024, -.016, .010], k0+[s*.004, -.004, .004]], 16), r, k=6)); teile.append(rohr(zug([k0, k0+[s*.010, -.014, .012], k0+[s*.018, -.036, .016]], 9), r, k=6))
    for q, rn in links+rechts: oesen.append(ring(q-rn*.0005, rn, .0042, .0013, 12, 6))
    return teile, oesen
def vereine(teile):
    o = 0; T = []
    for t in teile: T.append(t[2]+o); o += len(t[0])
    return np.concatenate([t[0] for t in teile]), np.concatenate([t[1] for t in teile]), np.concatenate(T)
def spiegle(t): p, n, T = t; return p*[-1, 1, 1], n*[-1, 1, 1], T[:, ::-1]
if __name__ == '__main__':
    import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from netz import GLB; import time; t0 = time.time(); f = stiefel(); a = aus_abstand(f, [-.07, -.004, -.10], [.07, .225, .22], .0022, 7000); print(len(a[2]), round(time.time()-t0, 1)); l, oe = schnuerung(f, .205); g = GLB()
    for t, fa in ((a, [.05, .05, .05, 1]), (vereine(l), [.10, .10, .10, 1]), (vereine(oe), [.4, .4, .4, 1])): g.netz('s', t[0], t[1], t[2], farbe=np.tile(fa, (len(t[0]), 1)), material=g.material('x'))
    g.speichere(sys.argv[1]); print(round(time.time()-t0, 1))
