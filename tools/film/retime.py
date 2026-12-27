"""Sample a phased shot in cache time. Positions are in metres."""
import os
from pathlib import Path
import subprocess
import tempfile
import numpy as np


def ticks(first,last,factor):
    for tick in range(first*factor,last*factor+1):
        yield tick,tick/factor


def surface(root,time,meta):
    with tempfile.TemporaryDirectory() as work:
        path = Path(work)/'mesh'
        subprocess.run([os.environ.get('WATERY_NODE','node'),Path(__file__).with_name('subframe.mjs'),
                        root,str(time),str(meta['r']),str(meta['seed']),path],check=True)
        with path.open('rb') as f:
            nv,nt,x,y = np.fromfile(f,'<i4',4)
            v = np.fromfile(f,'<f4',8*nv).reshape(nv,8)
            t = np.fromfile(f,'<i4',3*nt).reshape(nt,3)
    return v,t,np.empty((0,8),'f'),None,x/meta['r'],y/meta['r']


def match(a,ia,b,ib,u):
    """Match persistent birth labels, including entry and re-entry."""
    if u==0:
        return a,ia
    if u==1:
        return b,ib
    _,i,j = np.intersect1d(ia,ib,assume_unique=True,return_indices=True)
    alive = np.ones(len(a),bool)
    alive[i] = False
    born = np.ones(len(b),bool)
    born[j] = False
    out = a.copy()
    out[i] += (b[j]-a[i])*u
    out[alive,:3] += a[alive,4:7]*(u/24)
    out[alive,3] *= 1-u
    new = b[born].copy()
    new[:,:3] -= new[:,4:7]*((1-u)/24)
    new[:,3] *= u
    return np.concatenate((out,new)),np.concatenate((ia,ib[born]))


def advect_bins(packed,parents,u,delta):
    # Sparse mist cells have no IDs. Transport their mass and grain by
    # local particle velocity, then combine collisions in the moving grid.
    size = np.array([400,240,200])
    key = packed[:,0].view('<i4')
    xyz = np.stack((key%400,key//80000,key//400%200),1)
    cell = np.floor((parents[:,:3]+[10,0,0])*[5,-5,5]).astype(int)
    cell = np.clip(cell,0,size//4-1)
    stride = np.array([1,100,6000])
    idx = cell@stride
    src = (xyz//4)@stride
    count = np.maximum(1,np.bincount(idx,minlength=300000)[src])
    for axis in range(3):
        v = np.bincount(idx,parents[:,4+axis],minlength=300000)[src]/count
        xyz[:,axis] += np.rint((v*u/24+delta[axis])*[20,-20,20][axis]).astype(int)
    keep = ((xyz>=0)&(xyz<size)).all(1)
    keys,inv = np.unique(xyz[keep]@[1,80000,400],return_inverse=True)
    out = np.zeros((len(keys),4),'f')
    out[:,0].view('<i4')[:] = keys
    for axis in (1,2,3):
        out[:,axis] = np.bincount(inv,packed[keep,axis])
    out[:,3] /= np.maximum(1,np.bincount(inv))
    return out
