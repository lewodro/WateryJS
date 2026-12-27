import * as T from 'three'
import { BufferAttribute } from 'three'
import { noiseField, randomStream, pixels, paint } from '../src/living/field.js'
import { surfaceLayer } from '../src/living/layers.js'

export function saltPan(scene,low,camera){
  scene.background=new T.Color(0xd4e5e6)
  scene.fog=new T.FogExp2(0xd4e5e6,.073)
  const n=noiseField(486),rand=randomStream(73)
  const atlas=paint(low?1024:2560)
  // Distance to the bisector of the closest two brine pockets. Keep a
  // shared height and pigment field for the crust and its mineral fringe.
  let height,red,green,blue
  function deposit(x,z){
    // Slow compression along two oblique axes crowds the evaporation
    // fronts in one basin and opens broad pans in the next. Keep both
    // derivatives positive so no second copy of a pool can fold back.
    const across=.8*x+.6*z, along=.8*z-.6*x
    const aShift=.57*Math.sin(1.71*across+.9)
    const bShift=.72*Math.sin(1.47*along-1.6)
    const u=x*1.72+.8*aShift-.6*bShift+.091*n(x*7,z*8)+.026*n(x*37,z*36)
    const v=z*1.72+.6*aShift+.8*bShift+.13*n(x*6,z*4)+.034*n(x*19,z*17)
    const a=Math.floor(u),b=Math.floor(v)
    let first=9,second=9,cell=0
    for(let i=a-1;i<=a+1;i++) for(let j=b-1;j<=b+1;j++){
      const dx=i+.1+.8*n(i,j)-u, dz=j+.1+.8*n(j+90,i-42)-v
      const d=dx*dx+dz*dz
      if(d<first){
        second=first
        first=d
        cell=n(i+69,j)
      }else if(d<second) second=d
    }
    const edge=Math.sqrt(second)-Math.sqrt(first)
    const grain=n(53*x,61*z)+.4*n(x*146,z*141)
    const salt=n(3*x,4*z)+.36*n(x*13,z*17)+.29*grain
    const width=.038+.15*salt**3
    const crest=Math.exp(-((edge/width)**2))
    const dry=Math.max(0,Math.min(1,(salt-.95+.42*cell-.53*edge)*5))
    const rim=Math.max(dry,Math.min(1,crest*2.7))
    // Dissolution hollows the centre. Successive high stands leave
    // shallow benches and a narrow pale submerged waterline.
    const inset=Math.max(0,edge-width)
    const hollow=Math.min(1,inset*3.1)
    const bench=Math.min(1,Math.max(0,(inset-.13)*28))
    const pit=.004+(.025+.077*cell)*hollow+.022*bench
    const shelf=Math.exp(-((edge/(width+.17))**2))
    height=.035*crest*(.59+.47*grain)+.009*rim+.005*dry*grain-pit*(1-Math.max(shelf,dry))
    const pink=Math.min(1,Math.max(0,(n(.61*x,.75*z)+cell*.53-.54)*3))
    const depth=Math.max(0,-height)
    const shallows=49*Math.exp(-32*depth)
    const tideMark=23*Math.exp(-105*Math.abs(inset-.118))
    const light=33+38*cell+shallows+tideMark+6*grain
    const through=Math.exp(-7*depth)
    // Tiny stepped cleavage planes have a sunward and a shaded face.
    // Keep them in the deposit so no isolated open frames sit above it.
    const facet=n(Math.floor(x*182+z*79),Math.floor(z*182-x*79))
    const grainLight=(10+12*grain)*(Math.floor(facet*4)-1.5)
    const crust=139+42*grain+34*crest+grainLight
    red=(23+133*pink+light*.58)*through*(1-rim)+crust*rim
    green=(95-71*pink+light)*(.23+.77*through)*(1-rim)+(crust+5)*rim
    blue=(122-74*pink+light*.85)*(.53+.47*through)*(1-rim)+(crust+2)*rim
  }
  pixels(atlas,(u,v,d,i)=>{
    deposit(6*u-3,6*v-3)
    const fleck=rand()*(height>0?16:4)
    d[i]=red+fleck; d[i+1]=green+fleck; d[i+2]=blue+fleck; d[i+3]=255
  })
  const layer=surfaceLayer(atlas.canvas,6,low?190:384,false)
  const geo=layer.mesh.geometry, p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    deposit(p.getX(i),p.getZ(i))
    p.setY(i,height)
  }
  const side=Math.sqrt(p.count)
  // The finest crystals belong to the optical grain. Reconstruct the
  // supporting ridge over a finite footprint so a lone high sample
  // cannot form a peak between two submerged cells.
  const raw=new Float32Array(p.count)
  for(let i=0;i<p.count;i++) raw[i]=p.getY(i)
  for(let row=1;row<side-1;row++) for(let col=1;col<side-1;col++){
    const i=row*side+col
    const cross=raw[i-1]+raw[i+1]+raw[i-side]+raw[i+side]
    const corners=raw[i-side-1]+raw[i-side+1]+raw[i+side-1]+raw[i+side+1]
    const mean=(2*cross+corners)/12
    const keep=.26+.5*Math.exp(-220*Math.abs(raw[i]-mean))
    p.setY(i,mean+(raw[i]-mean)*keep)
  }
  geo.computeVertexNormals()
  const normal=geo.attributes.normal, rgb=new BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++){
    // Trace short rays into the ridge facing the light. The submerged
    // floor receives diffuse skylight even under a tall crust.
    let slope=0
    for(let k=1;k<=12 && i%side>=k;k++){
      const j=i-k-side*Math.round(k*.47)
      if(j<0) break
      slope=Math.max(slope,(p.getY(j)-p.getY(i))*side/(6.63*k))
    }
    const direct=Math.max(0,Math.min(1,(1-slope)*2))
    const l=.28+.13/(1+slope)+direct*Math.max(0,.61*normal.getY(i)-.71*normal.getX(i)-.31*normal.getZ(i))
    rgb.setXYZ(i,l,l,l)
  }
  geo.setAttribute('color',rgb)
  layer.mesh.material.vertexColors=true
  const update=brine(layer.mesh,n,low,camera)
  return {...layer,update}
}

// The opaque bed occludes the liquid wherever crust breaches the level.
// A shallow broken sky reflection strengthens at grazing incidence.
function brine(ground,noise,low,camera){
  const count=low?96:212
  const geo=new T.PlaneGeometry(6,6,count,count).rotateX(-Math.PI/2)
  const p=geo.attributes.position
  const color=new BufferAttribute(new Float32Array(p.count*4),4)
  const phase=new Float32Array(p.count)
  // Project a broken cloud deck through the mirror direction. Only the
  // slope perturbation changes between frames of a fixed camera.
  const skyLight=paint(512)
  pixels(skyLight,(u,v,d,i)=>{
    const x=12*u, z=17*v
    const bank=noise(x,z)+.42*noise(x*3,z*3)+.19*noise(13*x,z*11)
    const sun=Math.exp(-430*((u-.42)**2+(v-.54)**2))
    const cloud=Math.min(1,Math.max(0,5*(bank-.77)))
    d[i]=99+144*cloud+111*sun
    d[i+1]=146+102*cloud+98*sun
    d[i+2]=193+62*cloud+57*sun
    d[i+3]=62+132*cloud+170*sun
  })
  const skyMap=new T.CanvasTexture(skyLight.canvas)
  skyMap.colorSpace=T.SRGBColorSpace
  const uv=geo.attributes.uv, base=uv.array.slice()
  geo.setAttribute('color',color)
  const sheet=new T.Mesh(geo,new T.MeshBasicMaterial({map:skyMap,transparent:true,vertexColors:true,depthWrite:false}))
  ground.add(sheet)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    phase[i]=noise(x*6,z*7)*5.7+noise(17*x,22*z)*2.1

  }
  // Trace the mirror ray towards the opposite lip when the camera
  // moves. Cache visibility separately from the capillary ripples.
  const eye=new T.Vector3(Infinity,Infinity,Infinity)
  const visible=new Float32Array(p.count), reflection=visible.slice(), fresnel=visible.slice()
  const bed=ground.geometry.attributes.position
  const side=Math.sqrt(bed.count), step=6/(side-1)
  function trace(){
    eye.copy(camera.position)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), z=p.getZ(i)
      const dx=x-eye.x, dz=z-eye.z
      const length=Math.max(.0001,Math.hypot(dx,dz))
      const cosine=eye.y/Math.hypot(length,eye.y)
      base[2*i]=.5+.47*dx/Math.hypot(length,eye.y)
      base[2*i+1]=.5-.47*dz/Math.hypot(length,eye.y)
      fresnel[i]=.86*(1-cosine)**5
      let horizon=-1
      for(let j=1;j<=16;j++){
        const col=Math.round((x+3)/step+j*dx/length)
        const row=Math.round((z+3)/step+j*dz/length)
        if(col<0||row<0||col>=side||row>=side) break
        const k=row*side+col
        const clearance=bed.getY(k)/(step*j)-eye.y/length
        if(clearance>horizon){
          horizon=clearance
          reflection[i]=ground.geometry.attributes.color.getX(k)*.47
        }
      }
      visible[i]=Math.max(0,Math.min(1,.5-horizon*4))
    }
  }
  let time=0
  return dt=>{
    if(!eye.equals(camera.position)) trace()
    time+=dt
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)
      const a=17*x+33*z+phase[i]-time*1.73
      const b=23*z-11*x+time*1.38-.63*phase[i]
      const ripple=Math.sin(a)+.52*Math.cos(b)
      p.setY(i,.0012*ripple)
      const slopeX=.013*Math.cos(a)+.007*Math.sin(b)
      const slopeZ=.019*Math.cos(a)-.014*Math.sin(b)
      uv.setXY(i,base[2*i]+slopeX,base[2*i+1]-slopeZ)
      const sunX=base[2*i]+slopeX-.42,sunZ=base[2*i+1]-slopeZ-.54
      const gleam=Math.max(0,1-174*(sunX*sunX+sunZ*sunZ))**5
      const open=visible[i], lip=(1-open)*reflection[i]
      const opacity=Math.min(1,.17+fresnel[i]+.47*gleam*open)
      color.setXYZW(i,lip+open,lip+open,lip+open,opacity)
    }
    uv.needsUpdate=p.needsUpdate=color.needsUpdate=true
  }
}
