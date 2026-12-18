// Sierra Water (MIT) · Rehan and Sierra Water contributors. See LICENSE.
// Refraction and shoaling of the longer spectral band. At the entrance to
// shallow water, hold frequency fixed and solve for the new wavenumber.
// A stationary map bends the wave coordinates, so no per-frame FFTs or
// texture uploads are needed beyond the existing deep-water transform.
import {waveBands} from './spectrum.js';

const {peak,heading}=waveBands[0];
const k0=2*Math.PI/peak;
export const windX=Math.sin(heading),windZ=Math.cos(heading);

// Airy gravity waves. Capillary effects here are negligible at 4.6 m.
// k tanh(kh) = k0. With constant ray width the energy flux scales as
// amplitude² times group velocity. Exact group-velocity ratio follows
// from differentiating the finite-depth dispersion relation.
export function fixedFrequency(h,reference=k0){
  if(!(h>0))throw new RangeError('Depth must be positive');
  if(reference*h>20)return {k:reference,gain:1}; // tanh(kh) rounds to 1 for any wavelength.
  let k=Math.sqrt(reference*reference+reference/h);
  for(let i=0;i<5;i++){
    const t=Math.tanh(k*h);
    k-=(k*t-reference)/(t+k*h*(1-t*t));
  }
  const t=Math.tanh(k*h);
  return {k,gain:1/Math.sqrt(t+k*h*(1-t*t))};
}

// Solve |grad T| = k(h)/k0 using a first-order upwind discretization on
// a 1 m grid. T has units of equivalent deep-water path length. The two
// upwind edges carry an incoming plane wave. Dry cells extend that wind
// forcing through the shore with index 1, allowing new fronts to enter.
// This is a stationary phase model, with no reflection or diffraction.
export function wavefront(index,nx,nz,bx=windX,bz=windZ){
  const t=new Float64Array(nx*nz);
  for(let j=0,a=0;j<nz;j++)for(let i=0;i<nx;i++,a++)
    t[a]=i&&j ? 1e6 : bx*i+bz*j;
  function sweep(di,dj){
    let change=0;
    for(let j=dj>0?1:nz-1;j>=1&&j<nz;j+=dj){
      for(let i=di>0?1:nx-1;i>=1&&i<nx;i+=di){
        const a=i+j*nx, n=index[a];
        const x=Math.min(t[a-1],i+1<nx?t[a+1]:1e6);
        const z=Math.min(t[a-nx],j+1<nz?t[a+nx]:1e6);
        const d=Math.abs(x-z);
        // Solve (T-x)² + (T-z)² = n² using only upwind neighbours.
        const candidate=d>=n ? Math.min(x,z)+n : .5*(x+z+Math.sqrt(2*n*n-d*d));
        if(candidate<t[a]){
          change=Math.max(change,t[a]-candidate);
          t[a]=candidate;
        }
      }
    }
    return change;
  }
  let change,cycles=0;
  do{
    change=Math.max(sweep(1,1),sweep(-1,1),sweep(-1,-1),sweep(1,-1));
  }while(++cycles<8&&change>1e-7);
  for(let j=0,a=0;j<nz;j++)for(let i=0;i<nx;i++,a++)
    t[a]=Math.max(0,t[a]-(bx*i+bz*j));
  return {delay:t,cycles,change};
}

export function smoothDelay(delay,nx,nz){
  // Smooth curvature discontinuities across one cell before computing
  // the chain-rule correction for the reflected sky and highlights.
  const phase=Float32Array.from(delay);
  for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){
    const a=i+nx*j;
    phase[a]=.50*delay[a]+.125*(delay[a-nx]+delay[a+nx]+delay[a-1]+delay[a+1]);
  }
  return phase;
}
