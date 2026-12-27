"""Local geometry corrections in WWF coordinates (metres)."""
import numpy as np


def fair_fringe(vertices, triangles, view, resolution):
    # The tetrahedral surface has short, steep dimples where the density
    # crosses the threshold. Diffuse along mesh edges only, never across
    # the gap between the lip and face.
    x,y,z = vertices[:,:3].T
    band = np.clip(1-abs(z-2.53)/.72,0,1)*np.clip((4.3-x)*2,0,1)
    if view == "headland":
        weight = np.clip((y+1.6)*.8,0,1)*np.clip((z-2.04)*4,0,1)
    elif view == "tube":
        weight = np.clip((4.1-z)*2,0,1)*np.clip((5-x)*2,0,1)
    elif view == "outside":
        weight = np.zeros_like(z)
    else:
        return
    region = np.clip((7-x)*2,0,1)*np.clip(x+1,0,1)
    if view != "tube":
        shoulder = weight*region
        weight = np.maximum(weight, band)
    weight *= region
    # Work in the one-ring neighbourhood. Cap the support of the
    # Laplacian where the far ocean changes tessellation.
    faces = triangles[np.any(weight[triangles]>0,axis=1)]
    a,b = faces.ravel(),faces[:,[1,2,0]].ravel()
    dx = vertices[b,:3]-vertices[a,:3]
    short = np.einsum("ij,ij->i",dx,dx)<.4**2
    ids,inv = np.unique(np.stack((a[short],b[short])),return_inverse=True)
    a,b = inv.reshape(2,-1)
    values = vertices[ids]
    degree = np.maximum(1,np.bincount(a,minlength=len(ids)))
    if view != "tube":
        delta = np.stack([np.bincount(a,v[b]-v[a],minlength=len(ids))/degree
                          for v in values[:,:3].T],axis=1)
        dents = np.clip((np.linalg.norm(delta,axis=1)*resolution-.14)*8,0,1)
        weight[ids] = np.maximum(shoulder[ids],weight[ids]*dents)
    gain = .55*weight[ids]/degree
    for _ in range(24 if view == "tube" else 18):
        for v in (values[:,:3] if view == "tube" else values).T:
            v += gain*np.bincount(a, v[b]-v[a], minlength=len(ids))
    vertices[ids] = values


def corridor(vertices, triangles, x, y, z):
    """Clamp the lens to air between the wall and descending lip."""
    # Intersect a horizontal ray with the closed surface. A half-open
    # crossing rule counts a shared edge once. Keep scratch storage bounded.
    hits = []
    for start in range(0, len(triangles), 200000):
        tri = triangles[start:start+200000]
        heights = vertices[tri,2]
        tri = tri[(heights.min(1)<=z)&(heights.max(1)>z)]
        if not len(tri):
            continue
        p = vertices[tri,:3]
        q = p[:,[1,2,0]]
        a,b = np.nonzero((p[:,:,2]<=z)!=(q[:,:,2]<=z))
        u = p[a,b]
        v = q[a,b]-u
        section = (u+v*((z-u[:,2])/v[:,2])[:,None]).reshape(-1,2,3)
        first,last = section.transpose(1,0,2)
        crosses = (first[:,1]<=y)!=(last[:,1]<=y)
        u = first[crosses]
        v = last[crosses]-u
        hits.extend(u[:,0]+v[:,0]*(y-u[:,1])/v[:,1])
    edges = [-np.inf,*sorted(hits),np.inf]
    candidates = [np.clip(x,a+.17,b-.17) for a,b in zip(edges[::2],edges[1::2])
                  if b-a>.34]
    return min(candidates,key=lambda value:abs(value-x),default=x)
