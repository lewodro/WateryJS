import {sampleCurrent} from './current.js'
import {createWaterSheet} from './sheet.js'
import {obstacleHead} from './stone-head.js'

const sat=x=>Math.min(1,Math.max(0,x))
const ramp=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
const mix=(a,b,t)=>a+(b-a)*t
const fract=x=>x-Math.floor(x)

// Same bounded lattice polynomial as the grid vertex shader. Integer
// operations stay exactly representable in a 32 bit float.
function hash(x,z){
  const u=x-127*Math.floor(x/127),v=z-113*Math.floor(z/113)
  const k=17*u+43*v+7*u*v
  const p=k-251*Math.floor(k/251)
  const q=p*(p+31)
  return (q-257*Math.floor(q/257))/128-1
}
function band(x,z){
  const i=Math.floor(x),j=Math.floor(z),u=ramp(0,1,x-i),v=ramp(0,1,z-j)
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
function froth(x,z){return .67*band(x*3.86+z*.91,z*3.86-x*.91)+.33*band(x*8.34-z*3.32,z*8.34+x*3.32)}
// Three samples drift with the water, a third of a cycle apart. Raised
// cosine weights keep both their sum and their sum of squares constant,
// so neither the relief nor its stretching beats with the cycle. Every
// pass takes a fresh piece of the pattern, or the stream plays a loop.
function parcel(x,z,vx,vz,t){
  const s=vx*vx+vz*vz,fresh=.9*(1-Math.exp(-8*s))
  let sum=0
  for(let i=0;i<3;i++){
    const at=t/.81+i/3,a=fract(at),d=(a-.5)*.81
    const id=3*(Math.floor(at)-128*Math.floor(Math.floor(at)/128))+i
    sum+=froth(x-vx*d+fresh*(fract(id*.7548777)-.5),z-vz*d+fresh*(fract(id*.5698403)-.5))*(1-Math.cos(2*Math.PI*a))
  }
  return sum/3/Math.sqrt(.5+.5*Math.exp(-10.5*s))
}

// Bake the pressure jump from the same velocities and bed sampled by the
// host. A slowing, supercritical tongue raises a stationary roller. The
// small surface relief and air entrained in it travel downstream.
// `obstacles` (stone sections) raise a cushion on their upstream face, cut
// the level on the flanks and in the lee, and shed foam off the shoulders.
export function createRapids({field,bed,center=()=>0,level=0,width=5.5,columns=128,rows=228,
    minZ=field?.minZ,maxZ=field?.maxZ,skirt=6,flow=1,velocityScale=1,obstacles=[]}={}){
  if(!field||typeof center!=='function'||typeof bed!=='function'||!Number.isFinite(width)||
     ![level,minZ,maxZ,skirt,flow,velocityScale].every(Number.isFinite)||minZ>=maxZ||width<=0||
     flow<0||velocityScale<=0||![columns,rows].every(n=>Number.isInteger(n)&&n>=2&&n<=1024))
    throw RangeError('Invalid rapids transect')
  const n=columns*rows,v={},left={},right={}
  const coords=new Float32Array(n*3),values=new Float32Array(n*4)
  const air=new Float32Array(n),axis=new Float32Array(rows)
  const stones=obstacles.length?obstacleHead({field,obstacles,flow,depthAt:(x,z)=>level-bed(x,z)}):null
  const rest=new Float32Array(stones?n:0),role={}
  const stats={speed:0,peakSpeed:0,supercritical:0,wet:0,meanAir:0}
  const spacing=width/(columns-1)
  for(let j=0;j<rows;j++){
    const u=j/(rows-1)
    axis[j]=mix(minZ,maxZ,u)+skirt*(2*u-1)**13
    const z=axis[j],mid=center(z)
    for(let i=0;i<columns;i++){
      const k=j*columns+i,x=mid+spacing*i-width*.5,y=level
      const depth=y-bed(x,z)
      sampleCurrent(field,x,z,v)
      const speed=Math.hypot(v.x,v.z)*flow
      const inv=flow/Math.max(.035,speed),dx=v.x*inv,dz=v.z*inv
      const upstream=.16+speed*.048
      const d0=level-bed(x-dx*upstream,z-dz*upstream)
      sampleCurrent(field,x+dx*upstream,z+dz*upstream,right)
      sampleCurrent(field,x-dx*upstream,z-dz*upstream,left)
      const wet=ramp(-.018,.098,depth)
      const fast=ramp(.23,1.63,speed)
      const h=Math.max(.026,depth)
      const froude=speed/Math.sqrt(9.81*h)
      const supercritical=ramp(.72,1.7,froude)
      const incoming=Math.hypot(left.x,left.z)*flow
      const slowdown=sat((incoming-Math.hypot(right.x,right.z)*flow)*.74)
      const rise=ramp(.015,.245,depth-d0)
      const shear=sat(.72*Math.abs(right.x*dz-right.z*dx)+.68*Math.abs(left.x*dz-left.z*dx))
      const compression=slowdown*fast+.54*supercritical*rise
      const source=wet*sat(v.foam*.84+.68*compression+.47*shear*fast+.24*supercritical)
      // Carry remnants through a turn by following an upstream streamline.
      let px=x,pz=z,stock=source,thin=0,churn=0
      if(stones){
        stones.sample(x,z,role)
        rest[k]=wet*role.head
        // The cushion itself is green water with a torn crest. The dead
        // water behind the stone stays smooth under its slow rafts.
        stock=Math.max(stock*(1-.4*role.near*(1-role.shear)),.46*role.bow*fast,.74*role.shear*fast,.34*role.lee*fast)
        thin=role.lee;churn=role.bow+.6*role.shear
      }
      for(let m=1;m<=6;m++){
        sampleCurrent(field,px,pz,left)
        px-=left.x*.098*flow;pz-=left.z*.098*flow
        if(level-bed(px,pz)<.008)break
        let shed=left.foam
        if(stones)shed=Math.max(shed,.8*fast*stones.sample(px,pz,role).shear)
        stock=Math.max(stock,shed*Math.exp(-.145*m)*(1-.5*thin))
      }
      const lift=wet*(.061*compression+.029*rise*fast+.011*source-.012*supercritical)
      const agitation=wet*(.006+.026*fast+.037*source+.026*compression+.016*churn*fast)*(1-.45*thin)*ramp(0,.23,speed)
      const q=4*k
      values[q]=v.x*flow*velocityScale;values[q+1]=v.z*flow*velocityScale
      values[q+2]=lift;values[q+3]=agitation
      coords[3*k]=x;coords[3*k+1]=y;coords[3*k+2]=z
      air[k]=wet*sat(stock)
      if(wet>.5&&z>=minZ&&z<=maxZ){
        stats.wet++;stats.speed+=speed;stats.peakSpeed=Math.max(stats.peakSpeed,speed)
        if(froude>1)stats.supercritical++
        stats.meanAir+=air[k]
      }
    }
  }
  stats.speed/=Math.max(1,stats.wet)
  stats.meanAir/=Math.max(1,stats.wet)
  // Smooth explosive one-texel gradients in the static pressure and
  // velocity only. Every moving sample keeps its physical time coordinate.
  const unfiltered=values.slice()
  for(let j=1;j<rows-1;j++)for(let i=1;i<columns-1;i++){
    const q=4*(columns*j+i)
    for(let k=q;k<q+4;k++)values[k]=.5*unfiltered[k]+.125*(unfiltered[k-4]+unfiltered[k+4]+unfiltered[k-4*columns]+unfiltered[k+4*columns])
  }
  // The head is smooth already and would lose its crest in that filter.
  for(let k=0;k<rest.length;k++)values[4*k+2]+=rest[k]
  const sheet=createWaterSheet({columns,rows,sample(u,v,p,k){
    p.x=coords[k*3];p.y=coords[k*3+1];p.z=coords[k*3+2];p.foam=air[k]
  },profile:{type:0,write(data,k,i){
    data[k]=values[4*i];data[k+1]=values[4*i+1];data[k+2]=values[4*i+2];data[k+3]=values[4*i+3]
  }}})
  function vertex(k,t){
    const q=k*4,a=parcel(coords[k*3],coords[k*3+2],values[q],values[q+1],t)
    return level+values[q+2]+values[q+3]*(a+.43*a*a-.038)
  }
  function columnAt(x,y,z,t,out={}){
    let lo=0,hi=rows-1
    while(hi-lo>1){const mid=(lo+hi)>>1;if(z>=axis[mid])lo=mid;else hi=mid}
    const u=(x-center(z))/spacing+(columns-1)*.5
    const i=Math.max(0,Math.min(columns-2,Math.floor(u))),k=lo*columns+i
    const fx=sat(u-i),fz=sat((z-axis[lo])/(axis[hi]-axis[lo]))
    const a=vertex(k,t),b=vertex(k+1,t),c=vertex(k+columns,t),d=vertex(k+columns+1,t)
    const surface=fx+fz<1?a+(b-a)*fx+(c-a)*fz:d+(b-d)*(1-fz)+(c-d)*(1-fx)
    const inside=u>=0&&u<=columns-1&&z>=axis[0]&&z<=axis[rows-1]
    // Interpolate on the same pair of triangles as the displacement grid.
    const at=(data,step,offset)=>{
      const a=k*step+offset,c=a+step*columns
      return fx+fz<1?data[a]*(1-fx-fz)+data[a+step]*fx+data[c]*fz:
        data[c+step]*(fx+fz-1)+data[a+step]*(1-fz)+data[c]*(1-fx)
    }
    out.vx=inside?at(values,4,0):0;out.vz=inside?at(values,4,1):0;out.foam=inside?at(air,1,0):0
    out.layers=inside?1:0;out.height=inside?surface:-Infinity
    out.floor=bed(x,z);out.wet=inside&&y>=out.floor&&y<surface
    out.ceiling=out.wet?surface:Infinity
    return out
  }
  return {...sheet,columnAt,chart:3,stats}
}
