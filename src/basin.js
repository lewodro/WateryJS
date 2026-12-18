import {fixedFrequency,wavefront,smoothDelay} from './vendor/sierra-water/shoal.js';
import {waveBands} from './vendor/sierra-water/spectrum.js';
import {smooth,clamp} from './vendor/sierra-water/world.js';

// Adapted from Sierra Water's fetch.js (MIT, Rehan and contributors).
// A fan of seven headings reaches across a surveyed basin. A row reuses
// its upwind neighbour's open length, so islands and winding canals cast
// a lee without seven independent ray marches at every water vertex.
const rays=[-.57,-.32,-.15,0,.15,.32,.57].map(turn=>{
  const angle=waveBands[1].heading+turn;
  return {slope:Math.tan(angle),step:1/Math.cos(angle),weight:Math.exp(-6*turn*turn)};
});
const mass=rays.reduce((sum,ray)=>sum+ray.weight,0);
const k0=2*Math.PI/waveBands[0].peak;

function fetchField(depth,nx,nz,cell,recovery){
  const field=new Float32Array(depth.length);
  const a=new Float32Array(nx),b=new Float32Array(nx);
  for(const ray of rays){
    let last=a,row=b;
    last.fill(0);
    for(let j=1;j<nz;j++){
      row.fill(0);
      for(let i=1;i<nx-1;i++){
        const at=i+j*nx;
        if(depth[at]<=0)continue;
        const x=clamp(i-ray.slope,0,nx-1.00001);
        const left=Math.floor(x),right=left+1,t=x-left;
        const before=(j-1)*nx;
        const back=(1-t)*depth[before+left]+t*depth[before+right];
        const interval=cell*ray.step;
        const span=back<=0 ? interval*depth[at]/(depth[at]-back) :
          interval+(1-t)*last[left]+t*last[right];
        row[i]=Math.min(span,recovery);
        field[at]+=(ray.weight/mass)*smooth(.45,recovery,span);
      }
      const swap=last;last=row;row=swap;
    }
  }
  return field;
}

// All distances in chart metres. depthAt is positive in water. The returned
// offsets are a phase distance (not a time) and a dimensionless exposure.
// Sample once at construction and retain just the two floats per vertex.
export function basinChart({minX,maxX,minZ,maxZ,depthAt,cell=.36,recovery=39}){
  if(!(maxX>minX&&maxZ>minZ&&cell>0&&recovery>.45)||
      ![minX,maxX,minZ,maxZ,cell,recovery].every(Number.isFinite))
    throw new RangeError('Invalid basin extent');
  cell=Math.max(cell,(maxX-minX)/248,(maxZ-minZ)/248);
  const nx=Math.ceil((maxX-minX)/cell)+7,nz=Math.ceil((maxZ-minZ)/cell)+7;
  const x0=minX-3*cell,z0=minZ-3*cell;
  const depth=new Float32Array(nx*nz),index=new Float64Array(nx*nz);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const at=i+j*nx,h=depthAt(x0+i*cell,z0+j*cell);
    if(!Number.isFinite(h))throw new RangeError('Non-finite basin depth');
    depth[at]=h;
    // Remove the singular zero-depth limit at the last wet texel. The
    // wave breaks there, the dry boundary carries the incident plane.
    const ratio=h>0?fixedFrequency(Math.max(.18,h),k0).k/k0:1;
    index[at]=1+Math.min(.83,ratio-1)*smooth(0,.14,h);
  }
  const {delay,cycles,change}=wavefront(index,nx,nz);
  const phase=smoothDelay(delay,nx,nz);
  const exposure=fetchField(depth,nx,nz,cell,recovery);
  function sample(x,z,out){
    const u=clamp((x-x0)/cell,0,nx-1.00001),v=clamp((z-z0)/cell,0,nz-1.00001);
    const i=Math.floor(u),j=Math.floor(v),a=j*nx+i,dx=u-i,dz=v-j;
    function bilinear(f){
      return (1-dz)*((1-dx)*f[a]+dx*f[a+1])+dz*((1-dx)*f[a+nx]+dx*f[a+nx+1]);
    }
    out[0]=cell*bilinear(phase);
    out[1]=clamp(bilinear(exposure),0,1);
    return out;
  }
  return {sample,stats:{nx,nz,cell,cycles,change}};
}
