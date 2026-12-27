"""Persistent secondary droplets from WWA4 parcels. Units are metres and seconds."""
import numpy as np


def radii(u):
    # Inverse CDF for number density proportional to radius^-3.
    return .0025/np.sqrt(1-u*(1-(2.5/15)**2))


def siblings(ids, seed, count, capacity):
    # A stable fractional last sibling, independent of visibility, order,
    # and every other parcel in the frame.
    whole, remainder = divmod(count, min(4000000,capacity))
    h = (ids ^ np.uint32(seed))*np.uint32(0x7feb352d)
    h = (h^(h>>16))*np.uint32(0x846ca68b)
    return whole+(h < (2**32*remainder)//min(4000000,capacity)).astype(np.int32)


def populate(spray, local, camera, seed, count, ids=None, offset=(0,0,0), capacity=None):
    if not 1 <= count <= 20000000:
        raise ValueError("WATERY_DROPS must be between 1 and 20000000")
    # The exported radius includes the square root of the optical fade.
    distance = np.linalg.norm(spray[:,:3]-np.asarray(camera,dtype='f'),axis=1)
    strength = np.clip((local-.06)/2,0,1) if ids is None else np.ones(len(spray),dtype="f")
    strength *= np.clip((distance-1.05)/1.15,0,1)**2
    strength *= np.clip((spray[:,2]-1.88)*3,0,1)
    strength *= np.clip(spray[:,3]*2100,0,1)**2
    strength *= np.clip(.74+spray[:,7]*1.6,.06,1)
    # Backtrace a short distance to keep the folds aligned with the flow.
    # Oblique bands at metre scales concentrate the carried mass in sheets.
    x,y,z = (spray[:,:3]-.065*spray[:,4:7]).T
    x += offset[0]
    y += offset[1]
    roll = np.sin(3.4*x+1.6*y-2.7*z+spray[:,7])
    folds = np.cos(2.8*z-2.1*y+1.4*roll)+.64*np.sin(4.2*x+3*y+roll)
    strength *= .18+.82*np.clip(.64+.82*folds,0,1)**2
    if ids is None:
        ids = np.rint((spray[:,7]+1)*32767).astype('uint32')
    if not len(ids) or not np.any(strength):
        return np.empty((0,7),dtype='f')
    copies = siblings(ids,seed,count,capacity or len(ids))
    # Prefix sums only address output storage. The number of children
    # never depends on the instantaneous sum of entrainment weights.
    ends = np.cumsum(copies,dtype=np.int64)
    out = np.empty((ends[-1],7),dtype=np.float32)
    for start in range(0,len(out),131072):
        block = out[start:start+131072]
        index = np.arange(start,start+len(block))
        parent = np.searchsorted(ends,index,side="right")
        p = spray[parent]
        rank = index-ends[parent]+copies[parent]
        key = (ids[parent] ^ rank.astype('uint32')*np.uint32(2654435761) ^ np.uint32(seed))

        def unit(channel):
            h = key+np.uint32(channel*7919)
            h = (h^(h>>16))*np.uint32(0x7feb352d)
            h = (h^(h>>15))*np.uint32(0x846ca68b)
            return (h>>8).astype('f')*(1/16777216)

        # A dense packet follows the parcel. The dilute portion samples
        # longer arcs, with transverse spreading in the rising crown.
        tail = unit(1)**4
        t = ((unit(2)-.35)*(.009+.075*tail))[:,None]
        crown = np.clip((2.72-p[:,2])*2,0,1)*np.clip(p[:,6]-.5,0,1)
        fan = np.column_stack((unit(3),unit(4),unit(5)))-.5
        # Turn rising spray over the spent wave, leaving descending
        # curtains on their measured trajectory. Keep the cross-flow thin.
        velocity = p[:,4:7].copy()
        rising = np.clip(velocity[:,2]*.5,0,1)
        velocity[:,0] += rising*roll[parent]*.85+crown*(1.4+fan[:,0])
        velocity[:,1] += fan[:,1]*(.3+2.6*crown)
        velocity[:,2] += crown*(1+fan[:,2]*1.8)
        block[:,:3] = p[:,:3]+velocity*t+fan*(.044+.12*tail[:,None])
        block[:,2] -= 4.905*t[:,0]**2
        # Limit the solid angle after advection, including parcels
        # approaching the lens during the exposure.
        near = np.linalg.norm(block[:,:3]-np.asarray(camera,dtype='f'),axis=1)
        radius = radii(unit(6))*(1-.46*tail)
        block[:,3] = np.minimum(np.minimum(radius*1.85,.015),near*.0019)*np.sqrt(strength[parent])
        block[:,4:] = velocity
        block[:,6] -= 9.81*t[:,0]
    return out


def track_pose(track, frame, origin, lateral):
    # Fit in tank coordinates before subtracting the moving grid origin.
    line = (frame-track["intercept"])/track["slope"]
    x = .355*frame-3-origin
    along = np.clip(line,2,15)-lateral
    t = np.clip((frame-32)/47,0,1)
    eye = (7.85+x+1.6*t, -along+.6, 2.67+.23*t)
    target = (2.7+x, -along+2.55, 3.35)
    return eye, target, line-lateral
