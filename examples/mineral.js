import { ventWaves } from './vent-waves.js'
import { travertine } from './travertine.js'
import { suspension } from './suspension.js'
import * as T from 'three'
import { noiseField, randomStream, paint, pixels } from '../src/living/field.js'
import { surfaceLayer } from '../src/living/layers.js'

export function mineral(scene, camera, low) {
  const n = noiseField(74), random = randomStream(824)
  const floor=travertine(n,random,low)
  const { elevation }=floor
  scene.add(floor.mesh)
  const milk=paint(768)
  pixels(milk,(u,v,d,i)=>{
    const x=8*u-4,z=8*v-4
    const path=Math.max(0,-elevation(x,z))
    const deep=1-Math.exp(-1.26*path*path)
    const fleck=n(x*28,z*36)+.41*n(x*93,z*87)
    const light=14*fleck+9*(random()-.5)
    d[i]=34-31*deep+light
    d[i+1]=195-139*deep+light
    d[i+2]=191-78*deep+light
    d[i+3]=24+173*(1-Math.exp(-2.1*path))
  })
  const water=surfaceLayer(milk.canvas,8,low?80:144)
  const {position:p}=water.mesh.geometry.attributes
  const tint=new T.BufferAttribute(new Float32Array(p.count*4),4)
  water.mesh.geometry.setAttribute('color',tint)
  water.mesh.material.vertexColors=true
  const phase=new Float32Array(p.count), side=Math.sqrt(p.count)
  const waves=ventWaves(side-1,8), h=waves.height, gradient=(side-1)/16
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    phase[i]=n(x*2,z*2)*4
  }
  scene.add(water.mesh)
  scene.background=new T.Color(0xd5efeb)
  scene.fog=new T.FogExp2(0xcceae6,.094)
  camera.position.set(.6,2.65,2.72)
  camera.lookAt(0,0,.03)
  const uv=water.mesh.geometry.attributes.uv, base=uv.array.slice()
  const rise=vents(scene,camera,elevation,random,low,waves.pop)
  const runoff=glaze(floor)
  const drift=steam(scene,camera,n,low)
  let time=0
  return dt=>{
    time+=dt
    rise(dt,time)
    waves.advance(dt)
    drift(time)
    runoff(time)
    for(let i=0;i<uv.count;i++){
      const u=base[i*2], v=base[i*2+1]
      const x=p.getX(i),z=p.getZ(i)
      const a=13*x+7*z+time*2+phase[i], b=5*x-18*z-time*2.7
      const dx=.038*Math.cos(a)+(i%side && i%side<side-1?(h[i+1]-h[i-1])*gradient:0)
      const dz=.032*Math.sin(b)+(i>=side && i+side<p.count?(h[i+side]-h[i-side])*gradient:0)
      p.setY(i,.003*Math.sin(a)+.002*Math.cos(b)+h[i])
      uv.setXY(i,u+.072*dx,v+.081*dz)
      const vx=camera.position.x-x, vy=camera.position.y, vz=camera.position.z-z
      const cosine=Math.max(0,Math.min(1,(vy-vx*dx-vz*dz)/Math.sqrt(vx*vx+vy*vy+vz*vz)))
      const fresnel=.022+.978*(1-cosine)**5
      const sky=fresnel*(.66+.23*Math.cos(a+b))
      const streak=Math.max(0,Math.min(1,-z-.31))*Math.max(0,1-26*Math.abs(dx+.043))**3
      const flash=Math.min(1.7,Math.max(-.26,h[i]*175))
      tint.setXYZW(i,1+sky*2+streak+flash,1+sky*.46+streak*.65+flash,1+sky*.44+streak*.61+flash,.94+.15*sky)
    }
    tint.needsUpdate=p.needsUpdate=uv.needsUpdate=true
  }
}

// A group shares one sprite size, while individual parcels rise at different speeds.
function vents(scene, camera, elevation, random, low, pop) {
  const sprite=paint(64)
  const rim=sprite.createRadialGradient(32,32,1,32,32,31)
  rim.addColorStop(0,'#2b706911')
  rim.addColorStop(.71,'#16413d55')
  rim.addColorStop(.88,'#eaffff85')
  rim.addColorStop(1,'#ffffff00')
  sprite.fillStyle=rim
  sprite.fillRect(0,0,64,64)
  sprite.fillStyle='#fff'
  sprite.beginPath()
  sprite.ellipse(20,14,11,5,-.54,0,2*Math.PI)
  sprite.fill()
  const map=new T.CanvasTexture(sprite.canvas)
  const streams=[]
  for(let k=0;k<4;k++){
    const count=k===0?(low?900:5000):Math.floor((low?165:290)/k**2)
    const p=new T.BufferAttribute(new Float32Array(count*3),3)
    const sync=suspension(scene,camera,p,map,[.006,.021,.036,.059][k],k?.83:.44,true)
    const origin=new Float32Array(count*3)
    for(let i=0;i<count;i++){
      const vent=i%4, width=.008+.047*random()**2
      const x=k?[-.82,.33,.06,1][vent]+(random()-.5)*width:random()*4-2
      const z=k?[.46,-.65,.23,.5][vent]+(random()-.5)*width:random()*3-1.5
      origin.set([x,Math.min(-.05,elevation(x,z)),z],3*i)
      p.setXYZ(i,x,random()*origin[i*3+1],z)
    }
    streams.push({p,origin,sync})
  }
  return (dt,time)=>{
    for(let k=0;k<streams.length;k++){
      const {p,origin,sync}=streams[k]
      for(let i=0;i<p.count;i++){
        const y=p.getY(i)+dt*(.014+.082*k)*(1+(i%13)*.053)
        const phase=time*(.34+k)+i
        const reach=1-y/origin[i*3+1]
        const drift=reach*Math.sin(2*origin[i*3+2]+time*.48+reach*3)
        const x=origin[i*3]+(k?.083:.31)*drift+(k?.021:.067)*Math.sin(phase)*reach
        const z=origin[i*3+2]+(k?.025:.12)*reach*Math.cos(phase*.75)
        if(y>0){
          if(k) pop(x,z,.009*k)
          p.setXYZ(i,origin[i*3],origin[i*3+1],origin[i*3+2])
        }else p.setXYZ(i,x,y,z)
      }
      sync()
    }
  }
}

// Soft, torn veils of condensate spread and fade above the vents.
function steam(scene,camera,n,low){
  const c=paint(128)
  pixels(c,(u,v,d,i)=>{
    const r=Math.hypot(u-.5,v-.5)
    const w=n(u*5,v*3)+.31*n(u*16,v*10)
    d[i]=233; d[i+1]=249; d[i+2]=255
    d[i+3]=255*Math.max(0,1-2*r)**2*w
  })
  const count=low?20:52, rand=randomStream(929)
  const geo=new T.PlaneGeometry(1,1)
  const mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial({
    map:new T.CanvasTexture(c.canvas),transparent:true,depthWrite:false,opacity:.31
  }),count)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  scene.add(mesh)
  const m=new T.Object3D()
  const x=new Float32Array(count),z=x.slice()
  for(let i=0;i<count;i++){
    x[i]=rand()*3-1.5
    z[i]=rand()*1.5-.99
  }
  return time=>{
    for(let i=0;i<count;i++){
      const age=(i*.618+time*(.095+.007*(i%7)))%1
      const spread=Math.sin(Math.PI*age)**.54
      m.position.set(x[i]+age*(.67+.26*Math.sin(i+time)),.02+.56*age,z[i]+.13*Math.cos(i+age*7))
      m.quaternion.copy(camera.quaternion)
      m.rotateZ(.24*Math.sin(i+age*3))
      m.scale.set(spread*(.91+age),spread*(.46+.76*age),1)
      m.updateMatrix()
      mesh.setMatrixAt(i,m.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
}

// Thin water shares terrace vertices. Animate only wet channel samples
// and let the reflected strip move toward lower elevations.
function glaze({mesh,channel}){
  const {position:p,normal,color}=mesh.geometry.attributes
  const wet=[], field=[], original=[]
  for(let i=0;i<p.count;i++){
    const h=p.getY(i)
    if(h<0||h>.48) continue
    const x=p.getX(i),z=p.getZ(i)
    const film=channel(x,z)*Math.min(1,(.48-h)*6)
    if(film<.1) continue
    wet.push(i)
    field.push(film,45*h+4*x+z,Math.max(0,normal.getY(i))**3)
    original.push(color.getX(i),color.getY(i),color.getZ(i))
  }
  return time=>{
    for(let k=0;k<wet.length;k++){
      const j=k*3, depth=field[j], shade=1-.36*depth
      const light=depth*(.08+field[j+2])*Math.max(0,Math.sin(field[j+1]+time*3.1))**12
      color.setXYZ(wet[k],shade*original[j]+light,shade*original[j+1]+light*1.35,shade*original[j+2]+light*1.8)
    }
    color.needsUpdate=true
  }
}
