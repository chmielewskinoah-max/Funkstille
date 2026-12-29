"""Schatten aus der Form: wie frei liegt ein Punkt? (0 = tief drin, 1 = frei)"""
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
def baum(teile):
    p = []; t = []; o = 0
    for q, T in teile: p.append(q); t.append(T+o); o += len(q)
    p = np.concatenate(p); t = np.concatenate(t); return BVHTree.FromPolygons(p.tolist(), t.tolist())
def frei(b, p, n, weite=.12, strahlen=48, saat=1, ab=.0012):
    r = np.random.default_rng(saat); i = np.arange(strahlen)+.5; ph = i*2.39996; ct = np.sqrt(1-i/strahlen); st = np.sqrt(1-ct*ct); L = np.stack([np.cos(ph)*st, np.sin(ph)*st, ct], 1)
    aus = np.zeros(len(p)); f = b.ray_cast
    a = np.where(np.abs(n[:, :1]) > .7, [[0., 1, 0]], [[1., 0, 0]]); u = np.cross(a, n); u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9); w = np.cross(n, u); s = p+n*ab
    for k in range(len(p)):
        D = L@np.stack([u[k], w[k], n[k]]); o = Vector(s[k]); z = 0.
        for d in D.tolist():
            h = f(o, d, weite)[3]
            z += 1. if h is None else min(1., h/weite)*.5
        aus[k] = z/strahlen
    return aus
