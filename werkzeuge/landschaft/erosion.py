"""Berge formen: Wasser und Lawinen graben Rinnen, dazwischen bleiben scharfe Grate stehen."""
import numpy as np, numba as nb
@nb.njit(cache=True)
def _empfaenger(h, fest, dx):
    n, m = h.shape; R = np.empty(n*m, np.int64); L = np.empty(n*m); S = 0
    for j in range(n):
        for i in range(m):
            k = j*m+i; R[k] = k; L[k] = dx; b = 0.
            if fest[j, i]: continue
            tief = 1e9
            for a in range(-1, 2):
                for c in range(-1, 2):
                    if (a == 0 and c == 0) or not (0 <= j+a < n and 0 <= i+c < m): continue
                    l = dx*(1.41421356 if a and c else 1.); s = (h[j, i]-h[j+a, i+c])/l; tief = min(tief, h[j+a, i+c])
                    if s > b: b = s; R[k] = (j+a)*m+i+c; L[k] = l
            if R[k] == k: h[j, i] = tief+1e-3    # Mulde auffüllen
    return R, L
@nb.njit(cache=True)
def _reihe(R):
    n = len(R); z = np.zeros(n+1, np.int64)
    for k in range(n):
        if R[k] != k: z[R[k]+1] += 1
    for k in range(n): z[k+1] += z[k]
    D = np.empty(z[n], np.int64); p = z[:-1].copy()
    for k in range(n):
        if R[k] != k: D[p[R[k]]] = k; p[R[k]] += 1
    S = np.empty(n, np.int64); a = 0; e = 0
    for k in range(n):
        if R[k] == k: S[e] = k; e += 1
    while a < e:
        k = S[a]; a += 1
        for q in range(z[k], z[k+1]): S[e] = D[q]; e += 1
    return S
@nb.njit(cache=True)
def _graben(h, fest, dx, hebung, K, dt, m_, steilste, runden):
    n, m = h.shape; A = np.empty(n*m)
    for r in range(runden):
        R, L = _empfaenger(h, fest, dx); S = _reihe(R); A[:] = dx*dx
        for q in range(n*m-1, -1, -1):
            k = S[q]
            if R[k] != k: A[R[k]] += A[k]
        f = h.ravel(); Kf = K.ravel(); U = hebung.ravel(); F = fest.ravel(); T = steilste.ravel()
        for q in range(n*m):
            k = S[q]
            if F[k] or R[k] == k: continue
            c = Kf[k]*dt*A[k]**m_/L[k]; f[k] = (f[k]+U[k]*dt+c*f[R[k]])/(1+c)
            g = f[R[k]]+T[k]*L[k]               # steiler hält der Fels nicht
            if f[k] > g: f[k] = g
    return A.reshape(n, m)
def graben(h, fest, dx, hebung=None, K=.01, dt=1., m=.45, steilste=1.3, runden=60):
    h = np.ascontiguousarray(h, float).copy(); e = np.ones_like(h); A = _graben(h, np.ascontiguousarray(fest, bool), dx, e*0 if hebung is None else np.ascontiguousarray(hebung, float), np.ascontiguousarray(e*K), dt, m, np.ascontiguousarray(e*steilste), runden); return h, A
