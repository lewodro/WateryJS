import { Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, IcosahedronGeometry } from 'three'

// Bounded ballistic spray for turbulent sources and short-lived impacts.
// Time is supplied by the host. Radius fades out at both ends of a flight,
// so no transparent sorting, billboard axes or frame-rate dependent drift.
export function createWaterSpray({emitters=[],budget=512,seed=1,track}={}) {
  if (!Number.isInteger(budget) || budget<1 || budget>16384 || !Array.isArray(emitters))
    throw new RangeError('Invalid spray budget')
  const sources=emitters.map(({x,z,y=0,vx=0,vz=0,radius=.08,speed=1.2,size=.005,fall=false})=>{
    if (![x,y,z,vx,vz,radius,speed,size].every(Number.isFinite) || radius<0 || speed<=0 || size<=0)
      throw new RangeError('Invalid spray source')
    return {x,z,y,vx,vz,radius,speed,size,fall}
  })
  const object=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshBasicMaterial({color:0xe9f3f5}),budget)
  object.instanceMatrix.setUsage(DynamicDrawUsage)
  object.name='WateryJS spray'
  object.count=0
  object.frustumCulled=false
  const tint=new Color()
  let state=seed>>>0
  const roll=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const seeds=Array.from({length:budget},(_,i)=>{
    const a=roll()*Math.PI*2
    const l=.29+1.23*roll()
    object.setColorAt(i,tint.setRGB(l*.84,l*.97,l))
    return {x:Math.cos(a),z:Math.sin(a),s:.42+.84*roll(),r:roll(),phase:roll(),size:.37+roll()**2}
  })
  const hits=Array.from({length:6},()=>({start:-Infinity}))
  let cursor=0
  function impact(x,y,z,seconds,strength=1) {
    if (![x,y,z,seconds,strength].every(Number.isFinite) || strength<0 || strength>4)
      throw new RangeError('Invalid spray impact')
    Object.assign(hits[cursor],{x,y,z,start:seconds,strength})
    cursor=(cursor+1)%hits.length
  }
  const launch={x:0,y:0,z:0}, o={x:0,y:0,z:0,vx:0,vy:0,vz:0,duration:0}
  // Opt-in cache of immutable launch responses, 9 doubles per seed:
  // [birth cycle (NaN=empty), valid, x, y, z, vx, vy, vz, duration]. A null result is cached too.
  const cache=track?.cacheLaunch===true&&sources.length>0 ? new Float64Array(budget*9).fill(NaN) : null
  function clear(){
    cache?.fill(NaN)
    for(const hit of hits)hit.start=-Infinity
    cursor=0;object.count=0;object.visible=false
  }
  let n=0,eye=null
  // Flatten a track result (or source) into the work object, with the same defaults as before.
  function resolve(p,s) {
    o.x=p.x;o.y=p.y;o.z=p.z
    if(s.fall){o.vx=p.vx;o.vy=p.vy;o.vz=p.vz;o.duration=p.duration??0}
    else{o.vx=p.vx??s.vx;o.vy=p.speed??s.speed;o.vz=p.vz??s.vz;o.duration=0}
  }
  function droplet(x,y,z,vx,vy,vz,t,size,fallTime=0) {
    const h=t*(vy-4.905*t)
    if (fallTime>0 ? t>=fallTime : h<=0) return
    const wy=vy-9.81*t, px=x+t*vx, py=y+h, pz=z+t*vz
    const life=fallTime>0?Math.min(1,t*9,(fallTime-t)*27):Math.min(1,h*120)
    // Inside the spray, a close drop must never become an opaque shard.
    let maxSize=size
    if(eye){const dx=eye.x-px,dy=eye.y-py,dz=eye.z-pz;maxSize=.00178*Math.max(0,Math.sqrt(dx*dx+dy*dy+dz*dz)-.094)}
    const r=Math.min(size,maxSize)*life
    if(r<=.00001)return
    const len=Math.sqrt(vx*vx+wy*wy+vz*vz), inv=1/(len||1)
    // Rotation taking +Y to the velocity, times the stretched radius.
    // The quaternion has no Y component. An exact reversal uses +Z.
    let qx=vz*inv,qz=-vx*inv,qw=1+wy*inv
    if(qw<Number.EPSILON){qx=0;qz=1;qw=0}
    const q=2/(qx*qx+qz*qz+qw*qw), sy=r*(1.10+.42*len)
    const xx=qx*qx*q,xz=qx*qz*q,zz=qz*qz*q,wx=qw*qx*q,wz=qw*qz*q
    const e=object.instanceMatrix.array, i=n++*16
    e[i]=(1-zz)*r;e[i+1]=wz*r;e[i+2]=xz*r;e[i+3]=0
    e[i+4]=-wz*sy;e[i+5]=(1-xx-zz)*sy;e[i+6]=wx*sy;e[i+7]=0
    e[i+8]=xz*r;e[i+9]=-wx*r;e[i+10]=(1-xx)*r;e[i+11]=0
    e[i+12]=px;e[i+13]=py;e[i+14]=pz;e[i+15]=1
  }
  function update(seconds,camera) {
    if (!Number.isFinite(seconds)) throw new RangeError('Invalid spray time')
    n=0;eye=camera?.position??null
    for (const hit of hits) {
      const dt=seconds-hit.start
      if (dt<0 || dt>1.3) continue
      const scale=Math.sqrt(hit.strength)
      for(let j=0;j<68 && n<budget;j++) {
        const d=seeds[j%budget], age=dt-.071*d.phase
        if(age<=0)continue
        const radial=(.32+.83*d.r)*scale
        droplet(hit.x+.024*d.x,hit.y,hit.z+.024*d.z,d.x*radial,1.56*d.s*scale,d.z*radial,age,.0054*d.size*scale)
      }
    }
    if(sources.length) for(let j=n;j<budget;j++) {
      const d=seeds[j], source=sources[j%sources.length]
      const vy=source.speed*d.s, duration=source.fall ? .52+d.r*.08 : 2*vy/9.81
      const cycle=seconds/duration+d.phase
      const travel=source.radius*d.r, lateral=vy*(.12+.55*d.phase)
      const age=(cycle-Math.floor(cycle))*duration
      if(cache){
        // Use the birth cycle so every seek reconstructs the same launch instant.
        const k=Math.floor(cycle), c=j*9
        if(cache[c]!==k){
          const origin=track(source,(k-d.phase)*duration,launch)
          cache[c]=k;cache[c+1]=origin?1:0
          if(origin){
            resolve(origin,source)
            cache[c+2]=o.x;cache[c+3]=o.y;cache[c+4]=o.z;cache[c+5]=o.vx;cache[c+6]=o.vy;cache[c+7]=o.vz;cache[c+8]=o.duration
          }
        }
        if(!cache[c+1])continue
        o.x=cache[c+2];o.y=cache[c+3];o.z=cache[c+4];o.vx=cache[c+5];o.vy=cache[c+6];o.vz=cache[c+7];o.duration=cache[c+8]
      }else{
        const origin=track ? track(source,seconds-age,launch) : source
        if(!origin)continue
        resolve(origin,source)
      }
      if(source.fall){
        const spread=.068+.31*d.r
        droplet(o.x+d.x*travel,o.y,o.z+d.z*travel,
          o.vx+spread*d.x,o.vy+.16*(d.s-.57),o.vz+spread*(.55+d.z),age,source.size*d.size,o.duration)
        continue
      }
      droplet(o.x+d.x*travel,o.y,o.z+d.z*travel,
        o.vx+d.x*lateral,o.vy*d.s,o.vz+d.z*lateral,age,source.size*d.size)
    }
    object.count=n
    object.visible=n>0
    if(n) object.instanceMatrix.needsUpdate=true
  }
  function dispose() { object.removeFromParent();object.dispose();object.material.dispose();object.geometry.dispose() }
  return {object,impact,update,clear,dispose}
}
