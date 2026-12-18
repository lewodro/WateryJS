// Sierra Water (MIT) · Rehan and Sierra Water contributors. See LICENSE.
// Two independent finite-fetch wave bands. World wavelengths are in metres.
// The spectrum follows a directional k^-4 tail, a soft low-k cutoff and a
// short-wave cap. The variance parameter is RMS surface slope (dimensionless).
// These are art-directed inland wind conditions, not measured wind speeds.
import {rand,smooth} from './world.js';

export const periods=[26.4,5.82];
export const waveBands=[
  {length:periods[0],peak:4.6,heading:0.48,spread:3.9,rms:.081},
  {length:periods[1],peak:.96,heading:.26,spread:2.25,rms:.051}
];
const tau=2*Math.PI,cutoff=.45;
export const dispersion=(k)=>Math.sqrt(9.81*k+.000074*k**3);
export const spatialFrequency=(i,n)=>i<n/2?i:i-n;

// Both bands use the long sea's peak for direction. The second band
// resolves the short tail while keeping its own radial energy spectrum.
const peakK=tau/waveBands[0].peak,peakRate=dispersion(peakK);
// Match the integrated power of max(cos(theta),0)^spread. Integrate one
// quadrant once at startup. Divide by sqrt(2*pi) for each Gaussian.
const branchMass=waveBands.map(({spread})=>{
  const step=Math.PI/1024;
  let sum=0;
  for(let i=0;i<512;i++)sum+=Math.cos((i+.5)*step)**spread;
  return sum*step/Math.sqrt(tau);
});

// Directional density relative to the band heading. The existing peak and
// return lobe survive. Shorter waves turn either side of the wind, using
// the wrapped pair in Grainger et al. (2023), Eq. 2.4 and Appendix A.
// The crossfade, finite split and widths are art-directed for this lake.
export function windSpread(ca,k,band){
  const {spread}=waveBands[band];
  let forward=Math.max(0,ca)**spread;
  const weight=smooth(1.15,2.75,k/peakK);
  if(weight>0){
    const inv=peakRate/dispersion(k);
    // At 45 degrees the pair contributes equal along- and crosswind
    // slope variance. Wider angles would make crosswind slopes dominate.
    const angle=Math.min(Math.PI/4,2*Math.exp(-2.12*inv));
    const width=.43-(.145/3)*(4*inv*inv-inv**8);
    const theta=Math.acos(Math.min(1,Math.max(-1,ca)));
    const a=(theta-angle)/width,b=(theta+angle)/width;
    const c=(theta+angle-tau)/width; // nearest wrap on [0,pi]
    const pair=(Math.exp(-.5*a*a)+Math.exp(-.5*b*b)+Math.exp(-.5*c*c))*branchMass[band]/width;
    forward+=weight*(pair-forward);
  }
  return .012+.96*forward+.08*Math.max(0,-ca)**(spread*.53);
}

export function waveSeeds(n,fromLake=false) {
  const data=new Float32Array(4*n*n), random=rand(3847103);
  const sign=fromLake?-1:1;
  waveBands.forEach(({length,peak,heading,rms},band)=>{
    const step=length/n,frequency=tau/length, kp=tau/peak;
    let slopeVariance=0;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=spatialFrequency(i,n),z=spatialFrequency(j,n);
      const m=Math.hypot(x,z);
      if(!m||m>=n*cutoff)continue;
      const k=frequency*m, ca=sign*(Math.cos(heading)*z+Math.sin(heading)*x)/m;
      const directional=windSpread(ca,k,band);
      // The two bands overlap gently. Suppress the high-frequency edge
      // before the Nyquist limit, where differences underresolve the slope.
      const taper=1-smooth(.24,cutoff,m/n);
      const density=directional*taper*taper*Math.exp(-1.28*(kp/k)**2)/(k**4);
      const amp=Math.sqrt(-2*Math.log(Math.max(1e-7,random()))*density);
      const phase=tau*random(), idx=4*(i+j*n)+2*band;
      data[idx]=amp*Math.cos(phase);
      data[idx+1]=amp*Math.sin(phase);
      const dx=Math.sin(tau*x/n)/step, dz=Math.sin(tau*z/n)/step;
      slopeVariance+=.5*amp*amp*(dx*dx+dz*dz);
    }
    const factor=rms/Math.sqrt(slopeVariance);
    for(let i=band*2;i<data.length;i+=4){
      data[i]*=factor; data[i+1]*=factor;
    }
  });
  return data;
}
