import { bubbles } from './bubbles.js'
import { noiseField, randomStream, paint, pixels } from './field.js'
import { surfaceLayer } from './layers.js'

// Backtrack a characteristic through two compact, incompressible rotations.
// Integrate oscillating angular velocity analytically to avoid cumulative diffusion.
export function advectFilm(uv,base,time,forward=false){
  const first=1.6*Math.sin(.17*time), second=1.2*Math.sin(.23*time)
  for(let i=0;i<base.length;i+=2){
    let x=base[i], y=base[i+1]
    for(let stage=0;stage<2;stage++){
      // Material points traverse the inverse rotations in reverse order.
      const k=forward?1-stage:stage
      const dx=x-(k?.34:.62),dy=y-(k?.58:.42)
      const w=Math.max(0,1-(dx*dx+dy*dy)*9)
      const a=(forward?-1:1)*w*w*(k?first:second), c=Math.cos(a)-1,s=Math.sin(a)
      x+=dx*c-dy*s
      y+=dx*s+dy*c
    }
    uv[i]=x
    uv[i+1]=y
  }
}

export function createSurfaceFilm({size=6,quality='high',seed=83,warm=false}={}){
  if(!(Number.isFinite(size)&&size>0))throw new RangeError('Expected a positive finite size')
  if(quality!=='low'&&quality!=='high')throw new RangeError('Expected low or high quality')
  if(!Number.isFinite(seed))throw new RangeError('Expected a finite seed')
  const low=quality==='low', ctx=paint(low?768:2048)
  const n=noiseField(seed), r=randomStream(seed)
  pixels(ctx,(x,y,data,i)=>{
    // Stretch a seeded pigment distribution with successive shears. Each
    // shear has unit determinant, so thin features survive the initial folds.
    let u=x*4,v=y*4
    for(let k=0;k<4;k++){
      u+=.45*(n(v*1.63,k*21)-.5)
      v+=.38*(n(k*38,u*1.8)-.5)
    }
    if(!warm){
      // A stretched free-water slick tears across the shear, retaining
      // nested filaments inside a much broader patch of open water.
      const bend=n(5*x,3*y)
      const shear=3*y+.58*n(3*x,5*y)+.087*n(22*x,17*y)
      const fold=n(2*u+shear,v*.74)+.33*n(4*u,6*v)
      const lane=shear+.21*fold+.041*n(u*16,v*15)+.012*n(85*x,71*y)
      // Stretch fine wisps along pigment contours, breaking their
      // continuity where the local shear changes sign.
      const fibre=n(18*u,143*lane+3*fold)
      const wisp=(fibre-.5)*n(9*v,22*lane)
      const thread=n(x*6,lane*31)+.37*n(u*5,lane*102)
      const density=Math.min(1,Math.max(0,2.1*(.75*fold+.48*bend+.36*thread+.27*wisp-.63)))
      const l=21+100*thread+95*wisp+41*r()+47*n(u*2,v*3)+29*r()
      data[i]=l*.89
      data[i+1]=l
      data[i+2]=l*1.04
      const margin=Math.min(x,y,1-x,1-y)
      data[i+3]=density*244*Math.min(1,margin*(6+9*bend))
      return
    }
    const pigment=n(u,v)+.3*n(u*5,v*5)+.086*n(u*23,v*23)
    const thread=Math.exp(-70*Math.abs(pigment-.71))
    const grain=r()
    const density=Math.min(1,Math.max(0,1.66*(pigment-.34)))
    const rim=Math.hypot(x-.5,y-.5)
    const raft=Math.exp(-115*Math.abs(rim-.394))
    const strands=n(24*pigment,3*u)+.5*n(81*pigment,v)
    const g=8+93*density+52*thread+grain*21+57*strands+raft*62
    data[i]=g*1.18
    data[i+1]=g*.92
    data[i+2]=g*.65
    data[i+3]=Math.min(241,42+140*density+grain*47+raft*109)
  })
  const layer=surfaceLayer(ctx.canvas,size,low?80:192)
  const uv=layer.mesh.geometry.attributes.uv, base=uv.array.slice()
  const raft=bubbles(low?360:800,size,seed,warm,advectFilm)
  layer.mesh.add(raft.mesh)
  let time=5
  function update(dt){
    if(!Number.isFinite(dt))throw new RangeError('Expected finite seconds')
    time+=dt
    raft.update(dt,time)
    advectFilm(uv.array,base,time)
    uv.needsUpdate=true
  }
  return {...layer,update,dispose(){ raft.dispose(); layer.dispose() }}
}
