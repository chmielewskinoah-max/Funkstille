"""Eisblöcke (Seracs) als Abstandsfunktion: glatte, muschelförmige Abbrüche, Jahresschichten, Spalten, obendrauf eine Schneehaube."""
import numpy as np, numba as nb
from felsform import wuerfel, fbm, bruch, weich
@nb.njit(fastmath=True, cache=True)
def smin(a, b, k):
    h = max(0., k-abs(a-b))/k; return min(a, b)-h*h*k*.25
@nb.njit(fastmath=True, cache=True)
def eine(px, py, pz, E, S, R, achse, deckel, saat, fein):
    """fein wie in felsform.py. Liefert Abstand, Risstiefe und ob hier Schnee liegt"""
    x = px+fbm(px*1.3, py*.8, pz*1.3, saat+1, 2)*.09; y = py+fbm(px*1.3+5, py*1.3, pz*1.3, saat+2, 2)*.05; z = pz+fbm(px*1.3, py*.8+3, pz*1.3, saat+3, 2)*.09; roh = -9.; zweite = -9.; summe = 0.
    for k in range(len(E)):
        v = x*E[k, 0]+y*E[k, 1]+z*E[k, 2]-E[k, 3]
        summe += np.exp(min(30., v/.075))
        if v > roh: zweite = roh; roh = v
        elif v > zweite: zweite = v
    # Kanten etwas gebrochen
    h = max(0., .05-(roh-zweite))/.05; d = roh+h*h*.014
    for k in range(len(S)):         # muschelförmige Abbrüche: Kugeln, die ein Stück herausnehmen
        q = S[k, 3]-np.sqrt((x-S[k, 0])**2+((y-S[k, 1])*S[k, 4])**2+(z-S[k, 2])**2)
        if q > d: d = q
    t = x*achse[0]+y*achse[1]+z*achse[2]; lage = t*7.+fbm(x, y, z, saat+4, 2)*.8; l = np.floor(lage); r = lage-l; a = wuerfel(int(l), 1, 1, saat+5); b = wuerfel(int(l)+1, 1, 1, saat+5); d += .030*(a+(b-a)*weich(.62, 1., r)-.5); riss = 0.
    for k in range(len(R)):         # Spalten quer durch den Block
        v = abs(x*R[k, 0]+y*R[k, 1]+z*R[k, 2]-R[k, 3]+fbm(x*3, y*3, z*3, saat+6+k, 2)*.05); w = .010+.022*wuerfel(k, 2, 2, saat); c = 1-weich(w*.5, w*1.6, v); d += c*.055; riss = max(riss, c)
    if fein >= 0:
        h, k = bruch(x*3.2, y*2.2, z*3.2, saat+20); d -= h*.026; c = (1-weich(0., .05, k))*weich(.12, .5, fbm(x*2, y*2, z*2, saat+21, 2)); d += c*.010; riss = max(riss, c*.5)
    if fein >= 1:
        u = lage*3.6+fbm(x*3, y*3, z*3, saat+30, 2)*.7; m = np.floor(u); d += .009*(wuerfel(int(m), 3, 1, saat+31)-.5)*weich(-.2, .3, fbm(x*1.6, y*1.6, z*1.6, saat+32, 2)); h, k = bruch(x*8., y*5.5, z*8., saat+33); d -= h*.0075*weich(-.1, .3, fbm(x*2.2, y*2.2, z*2.2, saat+34, 2))
    if fein >= 2:
        d -= fbm(x*17, y*6., z*17, saat+40, 4)*.010                       # senkrechte Schmelzrillen
        h, k = bruch(x*21, y*15, z*21, saat+41); d -= h*.0030*weich(0., .3, fbm(x*4, y*4, z*4, saat+42, 2))
    # Schneehaube: folgt der Oberkante, rund und etwas überstehend
    s = -smin(-(.075*np.log(summe)-.032-.05*fbm(px*2.3, py*2.3, pz*2.3, saat+50, 2)), (px*deckel[0]+py*deckel[1]+pz*deckel[2]-deckel[3])-.12*fbm(px*3.1, 2., pz*3.1, saat+51, 2)+.07, .16); s -= .004*fbm(px*9, py*9, pz*9, saat+52, 3)
    aus = smin(d, s, .05); return aus, riss, weich(.012, -.012, s-d)
@nb.njit(parallel=True, fastmath=True, cache=True)
def feld(P, E, S, R, achse, deckel, saat, fein):
    n = len(P); D = np.empty(n); C = np.empty(n); W = np.empty(n)
    for i in nb.prange(n): D[i], C[i], W[i] = eine(P[i, 0], P[i, 1], P[i, 2], E, S, R, achse, deckel, saat, fein)
    return D, C, W
class Eis:
    def __init__(s, saat, breit=.72):
        r = np.random.default_rng(saat+500); s.saat = saat*100+7; w = r.uniform(0, 6.28); k = np.radians(r.uniform(2, 11)); s.achse = np.array([np.sin(k)*np.cos(w), np.cos(k), np.sin(k)*np.sin(w)]); E = []; n = r.integers(5, 8)
        for i in range(n): a = w+(i+r.uniform(-.28, .28))*6.2832/n; q = r.uniform(-.16, .26); E.append([np.cos(a)*np.cos(q), np.sin(q), np.sin(a)*np.cos(q), breit*r.uniform(.78, 1.12)])
        q = np.array([r.normal(0, .22), 1, r.normal(0, .22)]); q /= np.linalg.norm(q); hoch = r.uniform(.86, 1.08); E.append([*q, hoch])
        for i in range(3): a = r.uniform(0, 6.28); m = np.array([np.cos(a), r.uniform(.5, 1.6), np.sin(a)]); m /= np.linalg.norm(m); E.append([*m, m[1]*hoch+np.hypot(m[0], m[2])*breit*r.uniform(.45, .78)])
        S = []
        for i in range(8): a = r.uniform(0, 6.28); g = r.uniform(.35, 1.1); ab = breit*r.uniform(.72, .98)+g; S.append([np.cos(a)*ab, r.uniform(-.7, 1.), np.sin(a)*ab, g, r.uniform(.55, 1.)])
        R = []
        for i in range(3): m = r.normal(0, 1, 3)*[1, .35, 1]; m /= np.linalg.norm(m); R.append([*m, r.uniform(-.35, .35)])
        s.E, s.S, s.R = map(np.array, (E, S, R)); s.deckel = np.array([*q, hoch-.10])
    def alles(s, P, fein=2): return feld(np.ascontiguousarray(P, float), s.E, s.S, s.R, s.achse, s.deckel, s.saat, fein)
    def __call__(s, P, fein=2): return s.alles(P, fein)[:2]
    def schnee(s, P): return s.alles(P, 2)[2]
    def richtung(s, P, fein=2, h=.003):
        G = np.stack([s(P+v, fein)[0]-s(P-v, fein)[0] for v in np.eye(3)*h], 1); return G/np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-9)
