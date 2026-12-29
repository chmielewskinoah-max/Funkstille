import sys; sys.path.insert(0,'bau'); sys.argv=['x','x']
from passform import *
d=np.load('bau/gesicht_form.npz')['d']; L0=L-(d[K]*W_[...,None]).sum(1); kam=json.load(open('ref/basis_kam.json'))
def pr(p,x):
    R=Ro.from_rotvec(x[:3]).as_matrix(); q=(p-L0.mean(0))@R.T+[x[3],x[4],-x[5]]; return np.stack([BB/2+fl*q[:,0]/-q[:,2],BB/2-fl*q[:,1]/-q[:,2]],1)
o={b:np.load(f'ref/basis_{b}.npy')[:468,:2]-pr(L0,np.array(kam[b])) for b in BILDER}; print({b:np.abs(v).mean(0) for b,v in o.items()}); np.savez('ref/bias.npz',**o)
