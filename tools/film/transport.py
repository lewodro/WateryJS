"""Parcel coordinates and coherent rim emissions in render space."""
import json
import numpy as np


def material(points, root, frame, meta, origin, lateral):
    # v2 preserves row identity. Interpolate displacement, not position,
    # so even sparse surface cells reproduce translation exactly.
    config = json.loads((root/'config.json').read_text())
    if any(config.get(k)!=meta.get(k) for k in ('r','seed','peel','version')):
        raise ValueError('Mismatched parcel cache')
    def markers(i):
        return np.memmap(root/f'{i}.raw', mode='r', dtype='<f4').reshape(-1,6)
    n = int(frame)
    now, ref = markers(n), markers(50)
    after = markers(n+1) if frame!=n else now
    if after.shape!=now.shape:
        raise ValueError('Marker count changed')
    if now.shape!=ref.shape:
        raise ValueError('Incomplete parcel history')
    r = meta['r']
    scale = min(9,r*2)
    shape = np.array([10,6,14])*scale
    size = int(shape.prod())
    # Local grid in tank order x, height, crest.
    start = np.array([origin+8,4,lateral-1],dtype='f')
    start = np.floor(start*scale)/scale
    grid = np.zeros((size,4),'f')
    for i in range(0,len(now),250000):
        pos = now[i:i+250000,:3]
        if frame!=n:
            pos = pos+(frame-n)*(after[i:i+len(pos),:3]-pos)
        q = (pos/r-start)*scale-.5
        keep = ((q>=0)&(q<shape-1)).all(1)
        base = q[keep].astype(np.int32)
        frac = q[keep]-base
        delta = (ref[i:i+len(pos),:3][keep]-pos[keep])/r
        # Continuous trilinear deposition prevents cell boundary switches.
        for corner in np.ndindex(2,2,2):
            weight = np.where(corner,frac,1-frac).prod(1)
            key = np.ravel_multi_index((base+corner).T,shape)
            np.add.at(grid[:,0],key,weight)
            np.add.at(grid[:,1:],key,delta*weight[:,None])
    grid = grid.reshape(*shape,4)
    for _ in range(3):
        for axis in range(3):
            g = np.moveaxis(grid,axis,0)
            g[1:-1] = (g[:-2]+2*g[1:-1]+g[2:])*.25
    out = points[:,[0,2,1]]*[1,1,-1]+[origin+10,3,lateral]
    for i in range(0,len(out),150000):
        pos = out[i:i+150000]
        q = np.clip((pos-start)*scale-.5,0,shape-1.001)
        base = q.astype(int)
        frac = q-base
        sums = np.zeros((len(q),4),'f')
        for corner in np.ndindex(2,2,2):
            weight = np.where(corner,frac,1-frac).prod(1)
            sums += grid[tuple((base+corner).T)]*weight[:,None]
        pos += sums[:,1:]/np.maximum(sums[:,:1],1e-6)
    return (out[:,[0,2,1]]*[1,-1,1]).astype('f')


def jets(vertices, rim, strip, tip, seed, frame):
    # Each strip carries several staggered bursts. The clock is continuous
    # across frame boundaries and the aperture tapers at both ends.
    ids = np.repeat(rim,32)
    rank = np.arange(len(ids))%32
    key = strip[ids]*157.73+seed+rank//8*73.42
    def rand(k):
        return np.mod(np.sin(k)*43758.5453,1)
    particle = key+rank*13.97
    age = (frame/6+rand(key)+.23*rand(particle+2))%1
    t = age*.25
    p = np.zeros((len(ids),8),'f')
    p[:,4:7] = vertices[ids,3:6]
    p[:,4] = p[:,4]*.16+rand(key+1)-.5
    p[:,5] += .8*(rand(particle+5)-.5)
    p[:,6] = np.minimum(-.5,p[:,6])-.9*rand(key+7)
    p[:,:3] = vertices[ids,:3]+t[:,None]*p[:,4:7]
    p[:,1] += (rand(particle+6)-.5)*.046
    p[:,2] -= 4.905*t*t
    p[:,6] -= 9.81*t
    p[:,3] = tip[ids]*(.00022+.005*rand(particle+4)**4)*np.sin(np.pi*age)
    return p[p[:,2]>2.14]


def opening(vertices, faces, strength, stretch):
    # The reflected shoulder joins the pilot grid at -12 m. Filter
    # connected neighbours only, never opposite sides of the hollow.
    x,y,z = vertices[:,:3].T
    gate = strength*np.clip((-y-8.5)*.8,0,1)
    gate *= np.clip((z-2)*2,0,1)*np.clip(6-x,0,1)
    tri = faces[np.any(gate[faces]>0,axis=1)]
    ids,inv = np.unique(tri,return_inverse=True)
    a = inv.reshape(-1,3)
    b = a[:,[1,2,0]].ravel()
    a = a.ravel()
    values = np.column_stack((vertices[ids,:3],vertices[ids,6:],stretch[ids]))
    rate = .55*gate[ids]/np.maximum(1,np.bincount(a,minlength=len(ids)))
    for _ in range(10):
        for v in values.T:
            v += rate*np.bincount(a,v[b]-v[a],minlength=len(ids))
    vertices[ids,:3] = values[:,:3]
    vertices[ids,6:] = values[:,3:5]
    stretch[ids] = values[:,5]
    return gate
