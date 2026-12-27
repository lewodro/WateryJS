"""Reslice phased WWF surfaces along the moving crest. Requires NumPy."""
import json
from pathlib import Path
import struct
import sys
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'film'))
from landing import contacts

ROWS, PERIOD = 145, 24
planes = np.linspace(-5, 13, ROWS)


def section(v, tri, y, arc):
    side = v[tri,1] > y
    i,j = np.where(side != np.roll(side,-1,axis=1))
    a,b = tri[i,j],tri[i,(j+1)%3]
    edges, ids = np.unique(np.minimum(a,b)*np.int64(len(v))+np.maximum(a,b), return_inverse=True)
    links = [[] for _ in edges]
    for i,j in ids.reshape(-1,2):
        links[i].append(j)
        links[j].append(i)
    p,q = v[edges//len(v)],v[edges%len(v)]
    pts = p+(q-p)*((y-p[:,1])/(q[:,1]-p[:,1]))[:,None]
    # Walk from the foreground to the back, ignoring isolated foam islands.
    for start in np.where(pts[:,0]>=7)[0]:
        for first in links[start]:
            if pts[first,0]>=7:
                continue
            path = [start,first]
            while len(path)<len(pts):
                k = path[-1]
                if pts[k,0]<=-3:
                    line = pts[path][:,[0,2]].astype(float)
                    for end,adj,x in [(0,1,7),(-1,-2,-3)]:
                        d = line[adj]-line[end]
                        line[end] += d*((x-line[end,0])/d[0])
                    s = np.r_[0,np.cumsum(np.linalg.norm(np.diff(line,axis=0),axis=1))]
                    return np.stack([np.interp(arc*s[-1],s,c) for c in line.T],1)
                if len(links[k])!=2 or pts[k,0]>=7:
                    break
                path.append(sum(links[k])-path[-2])


def frame(root,n,track,arc):
    with (root/f'{n:05}.wwf').open('rb') as f:
        magic,num,nv,nt,_,r,o,l = struct.unpack('<4s7i',f.read(32))
        if magic!=b'WWF1' or num!=n:
            raise ValueError(n)
        v = np.memmap(f,'<f4','r',64,(nv,8))
        t = np.memmap(f,'<i4','r',64+32*nv,(nt,3))
        parts = []
        for i in range(0,nt,200000):
            block = t[i:i+200000]
            x = v[block,0]-(.355*n-3-o/r)
            parts.append(block[(v[block,2]>1).any(1)&(x.min(1)<=9)&(x.max(1)>=-5)])
        vertices,idx = np.unique(np.concatenate(parts),return_inverse=True)
        tri = idx.reshape(-1,3)
        p = v[vertices,:3].copy()
    p[:,0] -= .355*n-3-o/r
    p[:,1] += (n-track['intercept'])/track['slope']-l/r
    low,high = p[tri,1].min(1),p[tri,1].max(1)
    rows = []
    # Bucket once instead of scanning the full fine mesh for each cut.
    start = np.searchsorted(planes,low)
    stop = np.searchsorted(planes,high)
    ordered = np.argsort(start)
    offsets = np.searchsorted(start[ordered],np.arange(ROWS+1))
    active = np.empty(0,dtype=int)
    for i,y in enumerate(planes):
        active = np.concatenate((active,ordered[offsets[i]:offsets[i+1]]))
        active = active[stop[active]>i]
        cut = section(p,tri[active],y,arc)
        if cut is None:
            raise ValueError((n,y))
        rows.append(cut)
    return np.array(rows)


def export(root,out):
    meta = json.loads((root/'scene.json').read_text())
    track = meta['track']
    cols = 193 if meta['r']<6 else 321
    arc = np.linspace(0,1,cols-2)
    frames = np.array([frame(root,n,track,arc) for n in range(40,70)])
    # Register the deepest intact overhang before joining the two ends of
    # the shot. Translating in crest space preserves the section shapes.
    shifts = np.zeros(30)
    for n,grid in enumerate(frames):
        depth = np.maximum(0,np.diff(grid[:,:,0],axis=1)).sum(1)
        tip = np.where((depth>1)&(abs(planes)<2.5),grid[:,int(.42*cols):int(.63*cols),1].min(1),np.inf)
        if np.isfinite(tip).any():
            offset = int(tip.argmin())-38
            shifts[n] = offset/8
            grid[:] = grid.take(np.arange(ROWS)+offset,axis=0,mode='clip')
    for i in range(6):
        w = .5-.5*np.cos(np.pi*(i+1)/7)
        frames[i+24] += w*(frames[i]-frames[i+24])
    a = frames[6:]
    for axis in (0,0,1,1,1,1,1,1,2,2):
        a = .5*a+.25*(np.roll(a,1,axis)+np.roll(a,-1,axis)) if not axis else (
            .5*a+.25*(a.take(np.arange(a.shape[axis])-1,axis,mode='clip')+
                       a.take(np.arange(a.shape[axis])+1,axis,mode='clip')))
    # Fade the ends into the ocean before closing the hull.
    flat = np.stack((7-10*arc,np.full_like(arc,2.4)),1)
    w = np.clip(np.minimum(planes+5,13-planes)/2,0,1)
    a = flat+(a-flat)*(w*w*(3-2*w))[None,:,None,None]
    # Fading a folded lip into a level section can pinch neighbouring
    # samples together. Redistribute by final arc length before quantizing.
    for line in a.reshape(-1,len(arc),2):
        s = np.r_[0,np.cumsum(np.linalg.norm(np.diff(line,axis=0),axis=1))]
        line[:] = np.stack([np.interp(arc*s[-1],s,c) for c in line.T],1)
    # Only connected descending lip/trough bridges can seed splash.
    sources = []
    for lane,(n,x,z,speed) in contacts(root,40,69).items():
        if n<46:
            continue
        along = (lane+.5)/4-(n-track['intercept'])/track['slope']+shifts[n-40]
        # Registration can move an isolated bridge ahead of the visible
        # roller. Keep only the spent side of the fitted contact line.
        if along<0:
            continue
        sources.append(((n-46)/24,x-.355*n+3,z,along,speed))
    if not sources or not np.isfinite(a).all() or abs(a).max()>=8:
        raise ValueError('Missing contacts or invalid section bounds')
    with out.open('wb') as f:
        f.write(struct.pack('<4s3If',b'WBL1',PERIOD,ROWS,cols,track['speed']))
        np.rint(a*4096).astype('<i2').tofile(f)
        np.array(sources,'<f4').tofile(f)


if __name__=='__main__':
    export(Path(sys.argv[1]),Path(sys.argv[2]))
