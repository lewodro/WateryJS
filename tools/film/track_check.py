"""Measure lens clearance and parcel turnover in paired film caches."""
import json
from pathlib import Path
import struct
import sys
import numpy as np
from foam_drops import track_pose


def check(film, impact, first, last):
    meta = json.loads((film/'scene.json').read_text())
    previous = None
    nearest, turnover, errors = [], [], []
    for frame in range(first,last+1):
        with (impact/f'{frame:05d}.wwa').open('rb') as stream:
            magic,number,bins,count,_,_,_,r,_,_,ox,oz = struct.unpack('<4s9I2i',stream.read(48))
            if magic!=b'WWA4' or number!=frame or stream.read(4)!=b'ID32' or r!=meta['r']:
                raise ValueError('Need matching labelled WWA4 frames')
            stream.seek(64+16*bins)
            data = np.fromfile(stream,'<u2',8*count).reshape(count,8)
            ids = np.fromfile(stream,'<u4',count)
        eye,_,line = track_pose(meta['track'],frame,ox/r,oz/r)
        pos = data[:,[0,2,1]].astype('f')/3000
        pos[:,0] -= 10
        pos[:,1] *= -1
        distance = np.linalg.norm(pos-np.asarray(eye,dtype='f'),axis=1)
        nearest.append(distance.min(initial=np.inf))
        pos[:,0] += ox/r
        pos[:,1] -= oz/r
        velocity = (data[:,[4,6,5]].astype('f')-32768)/512
        velocity[:,1] *= -1
        if previous is not None:
            labels, predicted = previous
            both,i,j = np.intersect1d(labels,ids,return_indices=True)
            if len(both):
                errors.append(np.percentile(np.linalg.norm(pos[j]-predicted[i],axis=1),95))
                turnover.append(1-len(both)/len(labels))
        previous = ids,pos+velocity/24
        print(frame,round(line+oz/r,3),round(float(nearest[-1]),3),count)
    print('Nearest parcel (m)',min(nearest))
    if turnover:
        print('Median exported spray exit fraction',np.median(turnover))
        print('Median p95 one-step prediction error (m)',np.median(errors))


if __name__ == '__main__':
    check(Path(sys.argv[1]),Path(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]))
