"""Fit the optional 48x48 lighting model offline. Never replace the bundled weights."""
import json
import os
from pathlib import Path
import subprocess
import time

for key in ('OMP_NUM_THREADS', 'MKL_NUM_THREADS', 'OPENBLAS_NUM_THREADS'):
    os.environ[key] = '1'

import numpy as np
from scipy.ndimage import gaussian_filter, shift
from scipy.spatial.transform import Rotation

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'dist' / 'training'


def save(params):
    (OUT / 'light.json').write_text(json.dumps(params, separators=(',', ':')), encoding='utf-8')


def gfp():
    data = subprocess.check_output(['node', str(HERE / 'gfp.cjs')])
    return np.frombuffer(data, dtype='<f4').reshape(-1, 4)


def sat(x):
    return np.clip(x, 0, 1)


def smooth(a, b, x):
    q = sat((x-a)/(b-a))
    return q*q*(3-2*q)


S = 48
D = S/2.3
Y,X = np.mgrid[:S,:S].astype('f')
X = (X+.5-S/2)/D
Y = (Y+.5-S/2)/D


def dataset(rng, gfp_view):
    # Orthographic proxy with continuous spherical footprints.
    if rng.random()<.58:
        p = gfp_view.copy()
    else:
        j = rng.integers(1,7)
        centers = rng.normal(size=(j,3))*.365
        n = int(rng.integers(340,1300))
        xyz = centers[rng.integers(j,size=n)]+rng.normal(size=(n,3))*rng.uniform(.09,.32,3)
        xyz/=np.linalg.norm(xyz,axis=1).max()+.04
        p = np.column_stack([xyz,rng.uniform(.034,.083,n)])
    p[:,:3]=p[:,:3]@Rotation.random(random_state=rng).as_matrix()
    scale = rng.uniform(.86,1.15)
    r = p[:,3]*scale*D
    u,v = (p[:,:2]*D+S/2-.5).T
    rr = np.ceil(np.max(r)+1.4).astype(int)
    dy,dx = np.mgrid[-rr:rr+1,-rr:rr+1].reshape(2,-1)
    i = np.rint(u).astype(int)[:,None]+dx
    j = np.rint(v).astype(int)[:,None]+dy
    q = np.sqrt((i-u[:,None])**2+(j-v[:,None])**2)-r[:,None]
    ok = (q<1.35)&(i>=0)&(i<S)&(j>=0)&(j<S)
    mask = np.zeros((S,S),'f')
    height = mask.copy()
    val = sat((1.35-q)/1.57)
    h = ((p[:,2]+p[:,3]*scale)*.5+.5)[:,None]-.11*np.maximum(q,0)**2
    np.maximum.at(mask,(j[ok],i[ok]),val[ok])
    np.maximum.at(height,(j[ok],i[ok]),h[ok]*np.minimum(1,val[ok]*2.2))
    m = gaussian_filter(mask,.8)
    z = gaussian_filter(height,1.0)*2-1
    # Broad cast shadows: visibility of a small area light above the depth surface.
    def visibility(direction):
        total = 0.
        for angle in [-.42,-.19,0,.19,.42]:
            a = direction+angle
            horizon = -np.ones_like(z)
            for step in (1.5,3,5,8,12,17,24):
                z2 = shift(z,[-np.sin(a)*step,-np.cos(a)*step],order=1,cval=-1)
                horizon = np.maximum(horizon,(z2-z)*D/(step+1))
            total+=1-smooth(.085,.97,horizon)
        return total*.2
    a = 2.36
    lit = visibility(a)
    back = visibility(-.5)
    gy,gx = np.gradient(gaussian_filter(z,1.35)*D)
    f = np.sqrt(1+gx*gx+gy*gy)
    normal = sat((.38+.66*gx-.68*gy)/f)
    cold = sat((.16-.93*gx+.32*gy)/f)
    beam = .63+.37*np.exp(-((X*.72+Y-.18)/.42)**2)
    key = lit*(.24+.84*normal)*beam*sat(.74-.52*X+.56*Y+.24*z)
    blue = back*(.11+.86*cold)*(.63+.37*smooth(-.2,.65,X))
    rim = sat((1-1/f)*1.32)*(.25+.75*lit)*(.6+.4*smooth(-.6,.4,Y))
    target = np.stack([key,blue,rim],2)
    target = gaussian_filter(target,(.63,.63,0))
    return np.stack([height,mask,X,Y],2),target,np.maximum(m,.03)[...,None]


def train_light():
    rng = np.random.default_rng(433)
    start = time.time()
    gfp_view = gfp()
    db = [dataset(rng, gfp_view) for _ in range(336)]
    x,y,wt = [np.asarray(z,dtype='f') for z in zip(*db)]
    x[-1].astype('<f4').tofile(OUT / 'valid.bin')
    print('Generated scenes',time.time()-start)
    params = []
    class Conv:
        def __init__(self,a,b,k=3):
            self.k = k
            self.w = (rng.normal(size=(k*k*a,b))*np.sqrt(1.7/(k*k*a))).astype('f')
            self.b = np.zeros(b,'f')
            params.extend([self.w,self.b])
        def f(self,v,last=False):
            self.shape = v.shape
            b,h,w,c = v.shape
            if self.k>1:
                pad = np.pad(v,((0,0),(1,1),(1,1),(0,0)))
                a = np.concatenate([pad[:,dy:dy+h,dx:dx+w,:] for dy in range(3) for dx in range(3)],axis=-1)
            else:a=v
            self.x = a.reshape(-1,self.w.shape[0])
            o = (self.x@self.w+self.b).reshape(b,h,w,-1)
            self.positive = o>0
            return o if last else np.maximum(.09*o,o)
        def bwd(self,g,last=False,first=False):
            if not last:
                g = np.where(self.positive,g,g*.09)
            g = g.reshape(-1,g.shape[-1])
            self.grad = [self.x.T@g,g.sum(0)]
            if first:
                return
            b,h,w,c = self.shape
            dx = g@self.w.T
            if self.k==1:
                return dx.reshape(self.shape)
            dx = dx.reshape(b,h,w,9,c)
            v = np.zeros((b,h+2,w+2,c),'f')
            for k in range(9):
                u,t = divmod(k,3)
                v[:,u:u+h,t:t+w,:]+=dx[:,:,:,k,:]
            return v[:,1:-1,1:-1]
    net = A,B,C,E,F=Conv(4,6),Conv(6,8),Conv(8,8),Conv(14,6),Conv(6,3,1)
    def forward(x):
        skip = A.f(x)
        a = skip.reshape(len(x),24,2,24,2,6).mean((2,4))
        mid = C.f(B.f(a))
        up = mid.repeat(2,1).repeat(2,2)
        return F.f(E.f(np.concatenate((skip,up),axis=3)),True)
    mom = [np.zeros_like(p) for p in params]
    vel = [np.zeros_like(p) for p in params]
    iters = 1800
    for t in range(1,iters+1):
        ii = rng.integers(0,304,4)
        pred = forward(x[ii])
        res = (pred-y[ii])*wt[ii]
        g = E.bwd(F.bwd(res/res.size,last=True))
        grad = B.bwd(C.bwd(g[:,:,:,6:].reshape(4,24,2,24,2,8).sum((2,4))))
        A.bwd(g[:,:,:,:6]+.25*grad.repeat(2,1).repeat(2,2),first=True)
        lr = .0006+.0027*(1+np.cos(t*np.pi/iters))
        for j,(p,dp) in enumerate(zip(params,[a for l in net for a in l.grad])):
            mom[j] = .9*mom[j]+.1*dp
            vel[j] = .999*vel[j]+.001*dp**2
            p-=lr*np.sqrt(1-.999**t)/(1-.9**t)*mom[j]/(np.sqrt(vel[j])+1e-8)
        if t in [1,100,300,600,iters]:
            predtest = np.concatenate([forward(batch) for batch in np.split(x[304:],8)])
            err = np.sum(abs(sat(predtest)-y[304:])*wt[304:],axis=(0,1,2))/wt[304:].sum()
            print(t,err,round(time.time()-start,1),flush=True)
            baseline = (y[:304]*wt[:304]).sum((0,1,2))/wt[:304].sum()
            mae = (abs(y[304:]-baseline)*wt[304:]).sum((0,1,2))/wt[304:].sum()
            layers = [dict(k=layer.k, c=len(layer.b),
                w = layer.w.flatten().astype(float).round(7).tolist(),
                b = layer.b.astype(float).round(7).tolist()) for layer in net]
            save(dict(train=304, test=32, steps=t, mae=err.tolist(), constant_mae=mae.tolist(),
                size = sum(p.size for p in params), layers=layers))
            predtest[-1].astype('<f4').tofile(OUT / 'out.bin')


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True, parents=True)
    train_light()
    if (OUT / 'light.json').read_bytes() == (HERE.parent / 'glint_inertia' / 'light.json').read_bytes():
        print('Weights match the bundled model byte for byte.')
    else:
        print('Different weights. Check the numerical backend and validation error before use.')
