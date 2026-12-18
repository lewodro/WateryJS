// GPU twin of the W04 cascade in plunge.js. One texel pair per vertex:
// even = (x, y, z, foam), odd = (material, signed wet margin, 0, 0).
// clock = (t, 2*columns, rows, tail(t)). Custom headAt/tailAt stay on the CPU.
import {gridProgram} from './sheet-grid.js'
import {lit} from './offshore/dialect.js'

const OFFSET={low:-.196,normal:0,high:.122}

// Upstream head, specialised per flow state. The cycle repeats every 16 s.
function headSource(stage,flow){
  if(flow!=='cycle')return `
fn plungeHead(time:f32)->f32{return ${lit(stage+OFFSET[flow])};}`
  return `
fn plungeHead(time:f32)->f32{
  let t:f32=time-16.*floor(time/16.);
  return ${lit(stage-.187)}+.293*(smoothstep(.42,1.22,t)-smoothstep(2.45,3.8,t))+.187*(smoothstep(4.6,6.8,t)-smoothstep(12.1,15.2,t));
}`
}

// Hydraulic jump surface over the pool rest matrix.
function poolBody(local,start){
  return `
  let o:vec4f=LOAD(control,i,0);
  let r:vec4f=LOAD(rail,i,id.y);
  let v:f32=f32(id.y)/(clock.z-1.);
  let z:f32=${lit(start)}-.25+v*3.53${local?'':'+v*v*v*v*v*v*12.3'};
  let x:f32=r.x;
  let d:f32=z-o.x;
  let rel:f32=z-o.w;
  if(id.x!=2*i){return vec4f(.78+.12*clamp(rel*.63,.0,1.),1.,.0,.0);}
  let lowWave:f32=plungeNoise(vec2f(2.53*x+.45*r.z+.46*t,3.4*z-3.13*t),grain);
  let boil:f32=plungeNoise(vec2f(x*5.62+lowWave*.51,z*6.83-6.64*t+.53*r.z),grain);
  let crest:f32=plungeBell((d-.157-.11*lowWave-.084*r.z)*4.38)*sqrt(o.y);
  // Bubble trail resurfacing downstream of the older impact line.
  let trail:f32=smoothstep(.0,.28,rel)*exp(-1.72*max(.0,rel-.29))*o.z;
  let sheet:f32=plungeBell(d*7.26)*o.y;
  let chop:f32=plungeNoise(vec2f(12.4*x+boil,11.3*z-8.3*t),grain);
  let h:f32=r.y*(.011*lowWave+.008*boil+.008*r.w+crest*(.075+.076*boil+.048*lowWave+.03*chop)-.021*sheet+trail*(.045*lowWave+.019*boil));
  let weight:f32=${local?'1.-smoothstep(.34,.5,max(abs(v-.5),abs(f32(i)/(clock.y*.5-1.)-.5)))':'1.'};
  return vec4f(x,clock.w+h*weight,z,weight*clamp(.71*sqrt(sheet)+crest*(.68+.21*boil+.19*chop)+trail*(.68+.48*lowWave+.26*boil+.13*r.z),.0,1.));`
}

// Approach rows then the ballistic curtain, released at t-age.
function fallBody(local,headRows,level){
  const H=headRows,L=lit(level)
  return `
  let a:vec4f=LOAD(control,i,0);
  let b:vec4f=LOAD(control,i,1);
  if(id.y<${H}){
    let r:vec4f=LOAD(rail,i,id.y);
    let d:f32=r.z;
    let n:f32=plungeNoise(vec2f(r.x*3.9,(r.y-t*1.27)*3.3),grain);
    let surface:f32=plungeHead(t)+${local?'(1.-smoothstep(.39,1.34,d))*':''}(.022*n+.016*plungeNoise(vec2f(r.x*1.6,r.y*1.55-t*2.15),grain));
    if(id.x!=2*i){return vec4f(.15*max(.0,1.-d/.45),mix(b.w,.12,smoothstep(.0,.65,d)),.0,.0);}
    return vec4f(r.x,mix(b.z,surface,smoothstep(.0,.62,d)),r.y,.37+.63*clamp((.075+.13*n)*(1.-smoothstep(.08,.84,d)),.0,1.));
  }
  let f:f32=f32(id.y-${H})/(clock.z-${lit(H+1)});
  let age:f32=f*a.w;
  let time:f32=t-age;
  let up:f32=plungeHead(time);
  let x:f32=a.x;
  let na:f32=plungeNoise(vec2f(2.3*x+.24*time,1.78*time+4.2),grain);
  let nb:f32=plungeNoise(vec2f(x*6.41-.56*time,3.3*time-2.),grain);
  let nc:f32=plungeNoise(vec2f(14.86*x+.8*time,6.17*time),grain);
  // Critical depth over the higher of crest and tailwater, d=.71*headroom.
  let sill:f32=max(a.z,${L});
  let headroom:f32=up+.029*na+.014*nb+.005*nc-sill;
  let depth:f32=.71*max(.0,headroom);
  let u:f32=sqrt(9.81*depth)*1.28;
  let vy:f32=-.145-.122*u;
  let vx:f32=(b.x+.061*na+.024*nb)*smoothstep(.0,.085,depth);
  let vz:f32=max(.48,u*(1.+b.y+.075*nb+.04*nc));
  let churn:f32=.45*na+.37*nb+.18*nc;
  // Free flight; discharge q=d*u is conserved so thickness=q/speed.
  let fy:f32=vy-age*9.81;
  let thick:f32=depth*u/sqrt(vx*vx+fy*fy+vz*vz);
  let py:f32=sill+depth+age*(vy-.5*9.81*age);
  let fine:f32=plungeNoise(vec2f(x*22.2+1.5*age,8.2*time),grain);
  let remaining:f32=thick-.001-f*f*(.0028+.009*(.5+.5*fine));
  // Signed wet margin: negative where the fragmenting jet has torn open.
  if(id.x!=2*i){
    let chord:f32=depth*u/vz;
    return vec4f(.15+.62*age,min(headroom-.003,thick-.0019*f*f),chord,min(py,up+.032)-chord-(${L}));
  }
  let cover:f32=smoothstep(.0,.028,headroom)*smoothstep(-.008,.021,remaining);
  let air:f32=clamp((.14+.26*f+.34*f*f+.39*churn+.18*fine+.13*(1.-smoothstep(.01,.048,thick)))*smoothstep(.02,.36,f),.0,1.);
  return vec4f(x+age*vx+f*.007*fine,min(py,up+.032),a.y+age*vz+.013*f*fine,.37*cover+.63*air*smoothstep(.68,1.,cover));`
}

export function plungeKernel({pool=false,local=false,headRows,start=-1.62,level=0,stage=.89,flow='normal'}={}){
  if(typeof pool!=='boolean'||typeof local!=='boolean'||![start,level,stage].every(Number.isFinite)||
    !['low','normal','high','cycle'].includes(flow)||(!pool&&!(Number.isInteger(headRows)&&headRows>=1)))
    throw new RangeError('Invalid plunge kernel')
  const fn=`
fn sheetVertex(uv0:vec2f,clock:vec4f,control: texture_2d<f32>,rail: texture_2d<f32>,grain: texture_2d<f32>)->vec4f{
  let id:vec2i=vec2i(uv0*clock.yz);
  let i:i32=id.x/2;
  let t:f32=clock.x;${pool?poolBody(local,start):fallBody(local,headRows,level)}
}`
  // Hardware bilinear filtering quantises sub-texel coordinates enough
  // to change coverage at very thin tips. Match the CPU interpolation.
  const library=`
fn plungeBell(x:f32)->f32{return exp(-x*x);}
fn plungeNoise(p:vec2f,tex: texture_2d<f32>)->f32{
  let f:vec2f=fract(p);
  let v:vec2f=f*f*(vec2f(3.)-2.*f);
  let a:vec2i=vec2i(floor(p))&vec2i(255);
  let b:vec2i=(a+vec2i(1))&vec2i(255);
  let lo:f32=mix(LOAD(tex,a.x,a.y).r,LOAD(tex,b.x,a.y).r,v.x);
  let hi:f32=mix(LOAD(tex,a.x,b.y).r,LOAD(tex,b.x,b.y).r,v.x);
  return mix(lo,hi,v.y);
}${pool?'':headSource(stage,flow)}`
  return gridProgram(fn,library)
}
