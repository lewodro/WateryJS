"""Measure camera path stability in display code values, with and without ice tracking."""
import json
from pathlib import Path
import sys

import bpy
import numpy as np


def luma(path):
    image = bpy.data.images.load(str(path), check_existing=False)
    try:
        # Read the stored PNG samples without applying another view transform.
        image.colorspace_settings.name = "Non-Color"
        w, h = image.size
        rgba = np.empty((h, w, 4), dtype=np.float32)
        image.pixels.foreach_get(rgba.ravel())
        return (rgba[:,:,:3] @ np.array([.2126,.7152,.0722], dtype=np.float32))*255
    finally:
        bpy.data.images.remove(image)


def track(previous, current, old, new, lens, extent):
    # Intersect current pixel centres with y=0, then project into the
    # preceding frame. Blender supplies image rows from bottom to top.
    h, w = current.shape
    f = lens*w/36
    v, u = np.indices((h,w), dtype=np.float32)
    u, v = (u+.5-w/2)/f, (v+.5-h/2)/f
    x,y,z,yaw,pitch = new
    forward = np.cos(pitch)-v*np.sin(pitch)
    down = -np.sin(pitch)-v*np.cos(pitch)
    t = y/np.maximum(down, 1e-6)
    a = x+t*(u*np.cos(yaw)+forward*np.sin(yaw))
    b = z+t*(u*np.sin(yaw)-forward*np.cos(yaw))
    valid = (down>0) & (np.maximum(abs(a),abs(b))<extent)
    x,y,z,yaw,pitch = old
    right = (a-x)*np.cos(yaw)+(b-z)*np.sin(yaw)
    along = (a-x)*np.sin(yaw)-(b-z)*np.cos(yaw)
    depth = along*np.cos(pitch)-y*np.sin(pitch)
    scale = f/np.maximum(depth, 1e-6)
    i = right*scale+w/2-.5
    j = (-along*np.sin(pitch)-y*np.cos(pitch))*scale+h/2-.5
    valid &= (depth>0) & (i>=0) & (j>=0) & (i<w-1) & (j<h-1)
    i,j = i[valid],j[valid]
    c,r = i.astype(int),j.astype(int)
    dx,dy = i-c,j-r
    q = (1-dy)*((1-dx)*previous[r,c]+dx*previous[r,c+1])
    q += dy*((1-dx)*previous[r+1,c]+dx*previous[r+1,c+1])
    return np.mean(abs(current[valid]-q))


def measure(cache, folder):
    views = json.loads((cache/"scene.json").read_text())["views"]
    poses = views["own"] if "own" in views else views["glide"]
    bounds = json.loads(Path(__file__).with_name("lake.json").read_text())
    previous = luma(folder/"00000.png")
    rows = []
    for frame in range(1,len(poses)):
        current = luma(folder/f"{frame:05}.png")
        if previous.shape != current.shape:
            raise ValueError(f"Resolution changed at frame {frame}")
        rows.append((np.mean(abs(current-previous)),
                     track(previous,current,poses[frame-1],poses[frame],bounds["lens"],bounds["sheet"])))
        previous = current
    for name, data in zip(("screen","ice"), np.array(rows).T):
        print(f"{name} ({len(rows)} pairs) mean {data.mean():.3f}, "
              f"p95 {np.percentile(data,95):.3f}, max {data.max():.3f} at {data.argmax()+1}")


if __name__ == "__main__":
    measure(*map(Path,sys.argv[sys.argv.index("--")+1:]))
