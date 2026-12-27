"""Motion-compensated temporal luma residual on two independent PGM sequences."""
from pathlib import Path
import sys
import numpy as np


def residual(pair):
    # Estimate one symmetric displacement per 32 px tile using only the two
    # neighbours. Never fit the central frame whose flicker is being tested.
    if pair.shape[0]!=2 or pair.shape[1]<3 or min(pair.shape[2:])<80:
        raise ValueError("Need two matching sequences of at least three 80 px crops")
    seeds,frames,h,w = pair.shape
    blocks = pair[:,:,:h//4*4,:w//4*4].reshape(2,frames,h//4,4,w//4,4).mean((3,5))
    guide = blocks.mean(0)
    errors = []
    for t in range(1,frames-1):
        for y in range(4,h//4-11,8):
            for x in range(4,w//4-11,8):
                def tile(a,dy,dx):
                    return a[...,y+dy:y+dy+8,x+dx:x+dx+8]
                def score(step):
                    dy,dx = step
                    d = tile(guide[t-1],-dy,-dx)-tile(guide[t+1],dy,dx)
                    return np.mean(d*d)+.000025*(dy*dy+dx*dx)
                u,v = min(((i,j) for i in range(-4,5) for j in range(-4,5)),key=score)
                e = tile(blocks[:,t],0,0)-.5*(tile(blocks[:,t-1],-u,-v)+tile(blocks[:,t+1],u,v))
                errors.append(e.reshape(2,4,2,4,2).mean((2,4)))
    a,b = np.stack(errors,axis=1)
    # Independent sampling noise cancels in expectation in the cross moment.
    return np.sqrt(max(0,np.mean(a*b))), np.sqrt(np.mean((a-b)**2)/2)


def read(path):
    with path.open('rb') as f:
        if f.readline().strip()!=b'P5':
            raise ValueError('Expected a binary grayscale PGM')
        w,h = map(int,f.readline().split())
        if int(f.readline())!=255:
            raise ValueError('Expected 8-bit luma')
        return np.fromfile(f,np.uint8).reshape(h,w)/255


if __name__=='__main__':
    a,b = map(Path,sys.argv[1:])
    names = sorted(p.name for p in a.glob('*.pgm'))
    if len(names)<3 or names!=sorted(p.name for p in b.glob('*.pgm')):
        raise ValueError('Mismatched or missing crops')
    pair = np.array([[read(root/name) for name in names] for root in (a,b)])
    if np.array_equal(*pair):
        raise ValueError('Use independent render seeds')
    rms,noise = residual(pair)
    print(f'8 px temporal RMS {100*rms:.2f}%, single-seed noise RMS {100*noise:.2f}%')
