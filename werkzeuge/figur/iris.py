"""Fasern der Iris: rot = Fasern, grün = Wolken"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0]); from malen import *; from PIL import Image
N = 512; Y, X = np.mgrid[0:N, 0:N]; x = (X+.5)/N*2-1; y = (Y+.5)/N*2-1; r = np.hypot(x, y)*2; w = np.arctan2(y, x)   # Bild zeigt den Bereich bis zum Zweifachen des Irisrands
g = np.random.default_rng(3)
def ring(k, saat, s=1.):
    t = np.random.default_rng(saat).uniform(0, 1, (24, k)); a = (w/(2*np.pi)*k) % k; return nd.map_coordinates(np.concatenate([t, t[:, :2]], 1), [np.clip(r*6*s, 0, 23), a], order=1)
f = .45*ring(150, 1, .5)+.3*ring(70, 2, .8)+.25*ring(260, 3, .4); f = stufe(.28, .75, f); f = f*(.65+.35*ring(24, 4, 1.4)); lak = stufe(.72, .80, ring(17, 5, 2.2))*stufe(.35, .5, r)*stufe(.9, .75, r); f = f*(1-.45*lak)
c = ring(9, 6, 1.5)*.6+ring(30, 7, .7)*.4
Image.fromarray((np.stack([f, c, c], -1).clip(0, 1)*255).astype(np.uint8)).save(sys.argv[1]+'/auge.webp', quality=88)
