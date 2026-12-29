"""Maras Körper- und Gesichtsform: alle Regler an einer Stelle."""
from basis import *
def macro(muskel=.57, gewicht=.42, groesse=.64, alter=.06, oberweite=.50, fest=.65, anteile=dict(caucasian=.86, asian=.14)):
    g = {}
    al = {'young': 1-alter, 'old': alter}
    def drei(x, a, b, c): return {a: max(0, 1-2*x), b: 1-abs(2*x-1), c: max(0, 2*x-1)}
    mu = drei(muskel, 'minmuscle', 'averagemuscle', 'maxmuscle'); ge = drei(gewicht, 'minweight', 'averageweight', 'maxweight')
    gr = drei(groesse, 'minheight', '', 'maxheight'); cu = drei(oberweite, 'mincup', 'averagecup', 'maxcup'); fi = drei(fest, 'minfirmness', 'averagefirmness', 'maxfirmness')
    for a, wa in al.items():
        for r, wr in anteile.items(): g[f'macrodetails/{r}-female-{a}'] = wa*wr
        for m, wm in mu.items():
            for w, ww in ge.items():
                x = wa*wm*ww
                if x <= 0: continue
                g[f'macrodetails/universal-female-{a}-{m}-{w}'] = x
                for h, wh in gr.items():
                    if h and wh: g[f'macrodetails/height/female-{a}-{m}-{w}-{h}'] = x*wh
                g[f'macrodetails/proportions/female-{a}-{m}-{w}-idealproportions'] = x*.55
                for c, wc in cu.items():
                    for f, wf in fi.items():
                        k = f'breast/female-{a}-{m}-{w}-{c}-{f}'
                        if wc*wf and k in ZIELE: g[k] = x*wc*wf
    return g
def beide(d):
    aus = {}
    for k, v in d.items():
        if '/l-' in k: aus[k] = v; aus[k.replace('/l-', '/r-')] = v
        else: aus[k] = v
    return aus
GESICHT = beide({
    'head/head-oval': .35, 'head/head-invertedtriangular': .22, 'head/head-age-decr': .10, 'head/head-fat-decr': .05,
    'head/head-scale-horiz-decr': .10,
    'forehead/forehead-scale-vert-decr': .10,
    'cheek/l-cheek-bones-incr': .45, 'cheek/l-cheek-volume-decr': .10, 'cheek/l-cheek-inner-decr': .10,
    'chin/chin-width-decr': .35, 'chin/chin-height-decr': .20, 'chin/chin-prominent-incr': .15, 'chin/chin-bones-decr': .25,
    'eyes/l-eye-scale-incr': .32, 'eyes/l-eye-corner2-up': .30, 'eyes/l-eye-height2-incr': .12, 'eyes/l-eye-trans-out': .06, 'eyes/l-eye-bag-decr': .4,
    'eyebrows/eyebrows-angle-up': .12, 'eyebrows/eyebrows-trans-up': .12,
    'nose/nose-scale-horiz-decr': .30, 'nose/nose-width1-decr': .25, 'nose/nose-width2-decr': .25, 'nose/nose-width3-decr': .30, 'nose/nose-point-width-decr': .30,
    'nose/nose-scale-vert-decr': .15, 'nose/nose-curve-concave': .18, 'nose/nose-point-up': .22, 'nose/nose-hump-decr': .3, 'nose/nose-nostrils-width-decr': .2, 'nose/nose-scale-depth-decr': .12,
    'mouth/mouth-upperlip-volume-incr': .45, 'mouth/mouth-lowerlip-volume-incr': .50, 'mouth/mouth-upperlip-height-incr': .25, 'mouth/mouth-lowerlip-height-incr': .20, 'mouth/mouth-cupidsbow-incr': .35,
    'mouth/mouth-scale-horiz-incr': .06, 'mouth/mouth-angles-up': .18,
    'ears/l-ear-scale-decr': .3, 'ears/l-ear-wing-decr': .35,
    'neck/neck-scale-horiz-decr': .15, 'neck/neck-scale-vert-incr': .10,
})
import json as _j
_g = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gesicht.json')
if os.path.exists(_g): GESICHT = _j.load(open(_g))   # aus passen.py: an die Referenzbilder angepasst
# Ruhiger Grundausdruck: Lippen einen Spalt offen, Lider leicht gesenkt
AUSDRUCK = {'expression/units/caucasian/mouth-open': .010, 'expression/units/caucasian/mouth-part-later': .005, 'expression/units/caucasian/mouth-corner-puller': .06, 'expression/units/caucasian/eye-left-slit': .05, 'expression/units/caucasian/eye-right-slit': .05}
def gewichte(): return {**macro(), **GESICHT, **AUSDRUCK}
