import { surfaceLayer } from '../src/living/layers.js'
import * as T from 'three'
import { paint, pixels, noiseField, randomStream } from '../src/living/field.js'

export function vessel(scene,camera,warm){
  const c=paint(1024)
  // Unwrap the reflected room around the inside of a brushed metal lip.
  for(let x=0;x<1024;x++){
    const angle=x*Math.PI/512
    const light=Math.max(0,Math.cos(3*angle+.4))**12
    const window=Math.max(0,Math.sin(7*angle))**64
    const g=33+60*Math.sin(angle)**2+114*light+139*window
    const strip=c.createLinearGradient(0,0,0,1024)
    for(const [stop,scale] of [[0,.22],[.36,.71],[.68,1],[.78,2.4],[.88,.45],[.94,1.8],[1,.27]]){
      const l=g*scale
      strip.addColorStop(stop,`rgb(${l*(warm?1.08:.81)},${l},${l*(warm?.92:1.13)})`)
    }
    c.fillStyle=strip
    c.fillRect(x,0,1,1024)
  }
  const map=new T.CanvasTexture(c.canvas)
  map.colorSpace=T.SRGBColorSpace
  const profile=[[2.39,-.08],[2.39,.02],[2.4,.15],[2.415,.19],[2.44,.2],[2.46,.17],[2.47,.12]]
  const rim=new T.Mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),192),
    new T.MeshBasicMaterial({map,side:T.DoubleSide}))
  const counter=new T.Mesh(new T.RingGeometry(2.46,12,192),new T.MeshBasicMaterial({color:0x101215}))
  counter.rotation.x=-Math.PI/2
  counter.position.y=.12
  scene.add(rim,counter)
  camera.position.set(0,3.51,1.06)
  camera.lookAt(0,0,0)
  return skylight(scene,camera)
}

// A shaded tarn continues underneath the transparent free slick.
export function tarn(scene) {
  const c=paint(768), n=noiseField(83)
  const haze=paint(512)
  pixels(haze,(u,v,d,i)=>{
    const ridge=.18+.13*n(5*u,1)+.047*n(22*u,2)
    const light=29+51*Math.max(0,1-v*4)+19*n(u*16,v*5)
    const mist=v<ridge?light:light*.47
    d[i]=mist*.74; d[i+1]=mist+11; d[i+2]=mist+15; d[i+3]=255
  })
  scene.background=new T.CanvasTexture(haze.canvas)
  scene.background.colorSpace=T.SRGBColorSpace
  pixels(c,(u,v,data,i)=>{
    const ripples=n(18*u,124*v+n(u*9,v*8))
    const sky=Math.max(0,.64-v)*(.4+n(u*12,v*4))
    const l=7+sky*(40+85*ripples**3)
    data[i]=l*.74
    data[i+1]=l+9
    data[i+2]=l+13
    data[i+3]=255
  })
  const bed=surfaceLayer(c.canvas,20,1,false)
  bed.mesh.position.y=-.018
  scene.add(bed.mesh)
  const r=randomStream(4), xyz=[],rgb=[],faces=[]
  const color=new T.Color()
  // Keep the bases at different depths and lay their broken reflections
  // on the continuation of the water outside the pigment grid.
  for(let i=0;i<230;i++){
    const cx=r()*12-6
    const spit=1.38*n(.61*cx,1)**2+.38*Math.cos(3*cx)
    const cz=-5.1+spit-r()*1.6
    const scale=(.09+.91*n(cx*1.6,cz*.74))*(.48+.92*n(cx*.76,4))
    for(let j=0;j<21;j++){
      const x=cx+.46*(r()-.5), z=cz+.39*(r()-.5)
      const length=scale*(.46+.76*r()), lean=.61*(r()-.34)
      const width=.006+.015*r()
      color.setHSL(.16+.13*r(),.27+.35*r(),.08+r()**3*.36)
      for(let reflected=0;reflected<2;reflected++){
        const end=reflected?9:5
        for(let k=0;k<=end;k++){
          const base=xyz.length/3, t=k/end
          const bend=length*(lean*t*t+.06*t)
          // Project the virtual tip towards the foreground and break
          // its silhouette into rippled segments on the water plane.
          const advance=reflected?t*length/(.45+t*length):0
          const u=(x+bend)*(1-advance*.55)+.13*advance*Math.sin(29*z+32*t)
          const y=reflected?-.017:-.036+t*length
          const v=z+(reflected?advance*(1-z)*.78:.24*t*t*length)
          const w=width*(1-.98*t)
          xyz.push(u-w,y,v,u+w,y,v)
          const shade=reflected?(.26+.52*Math.sin(24*t+z)**2)*(1-t):.21+.86*t
          for(const l of [.49,1]) rgb.push(color.r*l*shade,color.g*l*shade,color.b*l*shade)
          if(k) faces.push(base-2,base-1,base,base,base-1,base+1)
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(faces)
  scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})))
}

// Reflect a split skylight in the liquid. Project onto a horizontal
// window plane, perturbing the outgoing ray with capillary slopes.
function skylight(scene,camera){
  const c=paint(512)
  c.filter='blur(3px)'
  c.fillStyle='#daeaff'
  for(let i=0;i<3;i++) for(let j=0;j<2;j++){
    c.fillRect(85+i*114,104+j*148,106,139)
  }
  const layer=surfaceLayer(c.canvas,4.78,96)
  const {geometry:grid,material}=layer.mesh
  material.opacity=.22
  material.blending=T.AdditiveBlending
  layer.mesh.renderOrder=2
  scene.add(layer.mesh)
  // Use only triangles inside the rolled lip.
  const {position:p,uv}=grid.attributes
  const indices=[]
  for(let i=0;i<grid.index.count;i+=3){
    const j=grid.index.getX(i)
    if(Math.hypot(p.getX(j),p.getZ(j))<2.35) indices.push(j,grid.index.getX(i+1),grid.index.getX(i+2))
  }
  grid.setIndex(indices)
  let time=0
  return dt=>{
    time+=dt
    const scale=3.1/Math.max(.05,camera.position.y)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)
      const u=x+(x-camera.position.x)*scale+2.7
      const v=z+(z-camera.position.z)*scale+3.1
      const wave=Math.sin(x*11+z*14-time)+.45*Math.sin(x*31-z*9+2*time)
      uv.setXY(i,.5+(u+.28*v+.035*wave)/2.3,.5+(v-.28*u+.055*wave)/2.3)
    }
    uv.needsUpdate=true
  }
}
