"""Consecutive wall-only block flow residual on consecutive 8-bit PGM crops."""
from pathlib import Path
import argparse
import numpy as np
from flicker import read


def measure(frames):
    if len(frames)<2 or frames.shape[1:] != (96,90):
        raise ValueError("Expected at least two wall crops, 90 by 96 pixels")
    # Suppress single-pixel path noise before fitting translations.
    kernel = np.exp(-.5*(np.arange(-6,7)/1.5)**2)
    kernel /= kernel.sum()
    for axis in (1,2):
        frames = np.apply_along_axis(
            lambda v: np.convolve(np.pad(v,6,mode='symmetric'),kernel,'valid'),axis,frames)
    pairs = []
    for first,last in zip(frames,frames[1:]):
        errors = []
        for y in range(10,75,16):
            for x in range(10,69,16):
                window = last[y-10:y+26,x-10:x+26]
                blocks = np.lib.stride_tricks.sliding_window_view(window,(16,16))
                delta = blocks-first[y:y+16,x:x+16]
                errors.append((delta**2).mean((2,3)).min())
        pairs.append(np.mean(errors))
    return np.sqrt(np.mean(pairs)),np.std(frames)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument("--first",type=int,default=48)
    parser.add_argument("--count",type=int,default=6)
    parser.add_argument("directories",nargs="+")
    args = parser.parse_args()
    for directory in args.directories:
        crops = np.stack([read(Path(directory)/f'{n:05}.pgm')[:96,:90] for n in range(args.first,args.first+args.count)])
        rms,contrast = measure(crops)
        print(f'{directory} RMS {100*rms:.3f}% luma SD {100*contrast:.3f}%')
