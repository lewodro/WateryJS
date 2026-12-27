"""CPU checks for the foam extractor and optional 8-bit PGM film crops."""
import sys
import numpy as np
from foam_drops import populate, radii, siblings
from flicker import residual


def peak(image, period):
    # Hann window, remove DC and whiten the radial falloff before
    # comparing the strongest directional bin to its local background.
    h,w = image.shape
    if not 2.5 <= period <= min(w,h)/4:
        raise ValueError("Need at least four cycles below Nyquist")
    win = np.outer(np.hanning(h), np.hanning(w))
    spectrum = np.fft.fft2(win*(image-np.average(image, weights=win)))
    radius = np.hypot(np.fft.fftfreq(h)[:,None], np.fft.fftfreq(w))
    power = abs(spectrum)**2*radius**2
    distance = abs(radius-1/period)*min(h,w)
    background = power[(distance>1.5)&(distance<3.5)]
    return power[distance<=.75].max()/(1e-12+np.median(background))


def metrics(image):
    """Display luma histogram and RMS contrast about the local mean."""
    luma = image.astype(np.float64)/255
    histogram = np.histogram(luma, bins=10, range=(0,1))[0]/luma.size
    contrast = []
    for side in (2,8,32,128):
        h,w = luma.shape
        data = np.pad(luma, ((side//2,side//2),(side//2,side//2)),mode="reflect")
        integral = data.cumsum(0).cumsum(1)
        mean = (integral[side:,side:]+integral[:-side,:-side]
                -integral[side:,:-side]-integral[:-side,side:])/side**2
        contrast.append(np.sqrt(np.mean((luma-mean)**2)))
    return histogram, np.array(contrast)


def check():
    samples = np.linspace(0,1,10001)
    assert np.allclose(radii(samples)[[0,-1]],[.0025,.015])
    assert np.all(np.diff(radii(samples))>0)
    spray = np.zeros((8,8),dtype=np.float32)
    spray[:,2:4] = (2.4,.001)
    spray[:,4] = 9
    spray[:,7] = np.linspace(-.4,.4,len(spray))
    args = (spray,np.full(8,3,dtype=np.float32),(3,3,3))
    drops = populate(*args,17,512)
    assert len(drops)==512 and np.array_equal(drops,populate(*args,17,512))
    assert not np.array_equal(drops,populate(*args,18,512))
    assert np.all((drops[:,3]>0)&(drops[:,3]<=.015))
    assert np.all(drops[:,3]<=.001901*np.linalg.norm(drops[:,:3]-args[2],axis=1))
    spray[:,6] = -4
    falling = populate(*args,17,512)
    assert np.all(falling[:,6]<0) and np.all(falling[:,4]==9)
    spray[:,6] = 3
    rising = populate(*args,17,512)
    assert np.mean(rising[:,6])>3 and np.ptp(rising[:,5])>1
    assert np.ptp(drops[:,0])>4*np.ptp(drops[:,1])
    # Random access and compaction must preserve the children of every
    # surviving parcel, even when its neighbours change optical weight.
    ids = np.array([3,5,21,31,57,79,115,151],dtype='uint32')
    parent = spray.copy()
    parent[:,0] = np.arange(len(parent))*.1
    copies = siblings(ids,17,29,8)
    children = populate(parent,args[1],args[2],17,29,ids,capacity=8)
    for i in range(len(ids)):
        survivor = populate(parent[i:i+1],np.zeros(1),args[2],17,29,ids[i:i+1],capacity=8)
        start = copies[:i].sum()
        assert np.array_equal(survivor,children[start:start+copies[i]])
    # A translated texture has zero compensated residual. A flash
    # shared by the seeds persists after independent noise subtraction.
    base = np.random.default_rng(77).random((96,128))
    pair = np.array([[np.roll(base,4*i,axis=1) for i in range(6)]]*2)
    assert residual(pair)[0]<1e-8
    pair[:,2] += .15
    assert residual(pair)[0]>.06
    assert not len(populate(spray,np.zeros(8),(0,0,0),17,512))
    assert np.array_equal(metrics(np.zeros((64,64)))[1],np.zeros(4))
    assert np.all(metrics(np.indices((64,64)).sum(axis=0)%2*255)[1]>.45)
    noise = np.random.default_rng(42).standard_normal((144,192))
    assert peak(noise,12)<32
    assert peak(noise+np.cos(np.arange(192)*np.pi/6),12)>32


if __name__ == "__main__":
    check()
    if len(sys.argv)>1:
        with open(sys.argv[1],"rb") as stream:
            assert stream.readline().strip()==b"P5"
            w,h = map(int,stream.readline().split())
            assert stream.readline().strip()==b"255"
            image = np.fromfile(stream,np.uint8).reshape(h,w)
        hist, contrast = metrics(image)
        print("Histogram %",np.round(hist*100,1),"RMS %",np.round(contrast*100,2))
        for period in map(float,sys.argv[2:]):
            score = peak(image,period)
            print(f"{period:g} px peak/background {score:.2f}")
            if score>=32:
                raise SystemExit("Narrow spectral peak")
