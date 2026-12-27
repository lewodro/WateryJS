import { suspension } from './suspension.js'
import * as T from 'three'
import { randomStream, paint } from '../src/living/field.js'
import { mineral } from './mineral.js'


export function depth(scene,camera,spring,low){
  if(spring) return { mesh:new T.Group(), update:mineral(scene,camera,low) }
  const r=randomStream(61), ctx=paint(256)
  const glow=ctx.createRadialGradient(128,128,0,128,128,128)
  glow.addColorStop(0,'#cfffffff')
  glow.addColorStop(.24,'#60eaff87')
  glow.addColorStop(1,'#00aaff00')
  ctx.fillStyle=glow
  ctx.fillRect(0,0,256,256)
  const map=new T.CanvasTexture(ctx.canvas)
  const p=new T.BufferAttribute(new Float32Array(3600),3)
  for(let i=0;i<p.count;i++) p.setXYZ(i,10*r()-5,5*r(),6*r()-3)
  const sync=suspension(scene,camera,p,map,.038,.43)
  scene.background=new T.Color(0x003780)
  camera.position.set(.78,6.65,3.15)
  camera.lookAt(0,1.44,0)
  const source=new T.PointLight(0x5bddff,13)
  source.position.set(-1,.54,.3)
  // Grazing light from the far row separates the shadowed risers.
  const bounce=new T.DirectionalLight(0x56cfff,1.8)
  bounce.position.set(1,-2,-3)
  scene.add(bounce)
  scene.add(source,new T.AmbientLight(0x479cfe,.6))
  scene.fog=new T.FogExp2(0x004f9d,.19)
  const pipe=new T.CylinderGeometry(.082,.16,5.5,20)
  // Light from the front wells grazes the rolled lips of the collars.
  const fill=new T.PointLight(0x56deff,9,3.8,2)
  fill.position.set(.84,.24,1.82)
  scene.add(fill)
  const dark=new T.MeshStandardMaterial({color:0x276499,metalness:.29,roughness:.43})
  const flange=[[0,-.06],[.173,-.06],[.193,-.043],[.193,-.021],
    [.177,-.014],[.177,.023],[.191,.029],[.191,.046],[.174,.06],[0,.06]]
    .map(([r,y])=>new T.Vector2(r,y))
  chamber(scene,dark)
  const volume=scatter(low)
  for(let i=0;i<9;i++){
    const group=new T.Group()
    group.position.set((i%3-1)*1.48,-.19+r()*.13,(Math.floor(i/3)-1)*1.36)
    scene.add(group)
    const power=.53+r()*.63
    volume.attach(group,power)
    const diffuser=new T.RingGeometry(.253,.554,108,9)
    const xy=diffuser.attributes.position
    const light=new T.BufferAttribute(new Float32Array(xy.count*3),3)
    for(let j=0;j<xy.count;j++){
      const radius=Math.hypot(xy.getX(j),xy.getY(j))
      const angle=Math.atan2(xy.getY(j),xy.getX(j))
      const shutter=.71+.29*Math.sin(3*angle+i*1.72)
      const l=power*shutter*Math.exp(-62*(radius-.37)**2)*(.73-.26*Math.cos(angle*18))
      light.setXYZ(j,.021+.27*l,.16+.83*l,.28+.86*l)
    }
    diffuser.setAttribute('color',light)
    const core=new T.Mesh(diffuser,new T.MeshBasicMaterial({vertexColors:true,fog:false}))
    core.rotation.x=-Math.PI/2
    group.add(core)
    const rod=new T.Mesh(pipe,dark)
    // Leave service wells open above their lower manifolds. Full
    // bundles extend through the water, while the short ones expose
    // the diffuser and its scattered column from above.
    const short=i===1||(i>=4 && i<=7)
    const length=short?.16+.035*(i%3):1
    rod.scale.y=length
    rod.position.set(0,2.75*length,0)
    bundle(group,i,dark,length)
    group.add(rod)
    for(let j=0;j<18;j++){
      const angle=j*Math.PI/9
      const fin=new T.Mesh(new T.BoxGeometry(.37,.042,.023),dark)
      fin.position.set(.416*Math.cos(angle),.033,.416*Math.sin(angle))
      fin.rotation.y=-angle
      group.add(fin)
    }
    if(short){
      const cover=new T.Mesh(new T.LatheGeometry(flange,16),dark)
      cover.scale.set(1.37,1,1.37)
      cover.position.y=5.5*length
      group.add(cover)
      for(let j=0;j<6;j++){
        const bolt=new T.Mesh(new T.CylinderGeometry(.025,.025,.052,6),dark)
        bolt.position.set(.174*Math.cos(j*Math.PI/3),cover.position.y+.066,.174*Math.sin(j*Math.PI/3))
        group.add(bolt)
      }
    }
    for(let j=0;j<(short?2:5);j++){
      const collar=new T.Mesh(new T.LatheGeometry(flange,20),dark)
      collar.position.y=short?.18+j*.59:1.9+j*.84
      group.add(collar)
    }
  }
  batchChamber(scene,dark)
  // Two return pipes curl around the wells at staggered heights.
  const steel=new T.MeshStandardMaterial({color:0x367184,roughness:.36,metalness:.45})
  for(const sign of [-1,1]){
    // Route the front feeds around the light shaft above the service cap.
    const feed=new T.CatmullRomCurve3([
      new T.Vector3(sign*.09,.86,0),new T.Vector3(sign*.17,1.14,0),
      new T.Vector3(sign*.52,1.46,-.08),new T.Vector3(sign*.59,1.87,-.12),
      new T.Vector3(sign*.59,5.55,-.12)
    ])
    const riser=new T.Mesh(new T.TubeGeometry(feed,36,.043,10),steel)
    riser.position.z=1.36
    scene.add(riser)
    const path=new T.CatmullRomCurve3([
      new T.Vector3(sign*4,2.1,-.8), new T.Vector3(sign*2.7,1.93,-.7),
      new T.Vector3(sign*2.45,.81,.61), new T.Vector3(sign*1.54,.8,.82),
      new T.Vector3(sign*.74,.97,.72), new T.Vector3(sign*.72,.94,-1.15), new T.Vector3(0,.61,-1.36)
    ])
    scene.add(new T.Mesh(new T.TubeGeometry(path,48,.065,10,false),steel))
  }

  // Jumper leads between the side couplings dip below the collars.
  for(const z of [-1.36,0,1.36]){
    const x=z>0?-1.48:0
    const lead=new T.CatmullRomCurve3([
      new T.Vector3(x,.41,z),new T.Vector3(x+.44,.32,z+.19),
      new T.Vector3(x+1.12,.24,z+.15),new T.Vector3(x+1.48,.65,z)
    ])
    scene.add(new T.Mesh(new T.TubeGeometry(lead,22,.031,7,false),steel))
  }
  const previous=new T.Quaternion(0,0,0,0)
  return {mesh:new T.Group(),update(dt){
    if(!previous.equals(camera.quaternion)){
      previous.copy(camera.quaternion)
      volume.orient(previous)
    }
    for(let i=0;i<p.count;i++) p.setZ(i,p.getZ(i)<-3?3:p.getZ(i)-dt*(.03+.00006*i))
    sync()
  }}
}

// Concentric service rails and a slotted diffuser hold the light wells.
function chamber(scene, dark) {
  const block=new T.BoxGeometry()
  const slab=(x,y,z,w,h,d,angle=0)=>{
    const part=new T.Mesh(block,dark)
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    part.rotation.y=angle
    scene.add(part)
  }
  slab(0,-.7,0,13,.4,13)
  for(let i=0;i<24;i++){
    const a=2*Math.PI*i/24, x=Math.sin(a),z=Math.cos(a)
    slab(4.5*x,2.1,4.5*z,1.22,6,.2,a)
    slab(4.25*x,2.1,4.25*z,.1,6,.13,a)
    for(let k=0;k<3;k++){
      const radius=2.95+k*.17
      slab(radius*x,.16+k*.06,radius*z,.82,.08,.08,a)
    }
    if(i%3===0) slab(3.43*x,-.05,3.43*z,.28,.26,2,a)
  }
  for(const x of [-2.18,-.74,.74,2.18]){
    slab(x,-.1,0,.13,.52,4.5)
    slab(0,-.1,x,4.5,.52,.13)
  }
}

function bundle(group, index, dark, length) {
  const pipe=new T.CylinderGeometry(.036,.054,5.9,10)
  const frame=new T.Group()
  frame.rotation.y=index*2.39
  frame.scale.y=length<1?length*5.5/5.9:length
  group.add(frame)
  for(let j=0;j<3+index%4;j++){
    const a=j*2.4
    const tube=new T.Mesh(pipe,dark)
    const gauge=.58+.41*Math.sin(1.7*index+j)**2
    tube.scale.set(gauge,1,gauge)
    tube.position.set(.19*Math.cos(a),2.95,.19*Math.sin(a))
    frame.add(tube)
  }
  for(let j=0;j<4;j++){
    const plate=new T.Mesh(new T.CylinderGeometry(.26,.26,.085,12),dark)
    plate.position.y=.12+1.16*j+index%3*.09
    frame.add(plate)
  }
}

// Batch identical static solids in world space. Keep the translucent light
// volumes separate so their depth ordering can change with the camera.
function batchChamber(scene, material){
  const families=new Map()
  scene.updateMatrixWorld(true)
  scene.traverse(part=>{
    if(part.material!==material) return
    const key=JSON.stringify(part.geometry.parameters)
    if(!families.has(key)) families.set(key,[])
    families.get(key).push(part)
  })
  for(const parts of families.values()){
    const geometry=parts[0].geometry
    const batch=new T.InstancedMesh(geometry,material,parts.length)
    for(let i=0;i<parts.length;i++){
      batch.setMatrixAt(i,parts[i].matrixWorld)
      parts[i].removeFromParent()
      if(parts[i].geometry!==geometry) parts[i].geometry.dispose()
    }
    scene.add(batch)
  }
}

// Integrate the column in camera-facing depth slices. The chamber depth
// buffer cuts each ray off at the first piece of solid machinery.
function scatter(low) {
  const count=low?12:21, cells=low?24:42, side=cells+1
  const samples=count*side*side
  const p=new T.BufferAttribute(new Float32Array(samples*3),3)
  const rgba=new T.BufferAttribute(new Float32Array(samples*4),4)
  const indices=new T.BufferAttribute(new Uint16Array(count*cells*cells*6),1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',p)
  geo.setAttribute('color',rgba)
  geo.setIndex(indices)
  function attach(group,opacity){
    const material=new T.MeshBasicMaterial({
      side:T.DoubleSide, vertexColors:true, blending:T.NormalBlending,
      transparent:true, depthWrite:false, fog:false, opacity
    })
    material.forceSinglePass=true
    group.add(new T.Mesh(geo,material))
  }
  const point=new T.Vector3()
  function orient(orientation){
    for(let i=0;i<samples;i++){
      point.set((i%side/cells-.5)*3,(Math.floor(i/side)%side/cells-.5)*3,
        ((Math.floor(i/(side*side))+.5)/count-.5)*3).applyQuaternion(orientation)
      const x=point.x,y=point.y+.76,z=point.z
      p.setXYZ(i,x,y,z)
      const r=Math.sqrt(x*x+z*z)
      const beam=(r-.39)/(.32+.48*Math.max(y,0))
      const slot=.5+.5*Math.cos(Math.atan2(z,x)*18)
      const flux=Math.exp(-beam*beam-1.68*y)*(1-.68*slot**3*Math.exp(-y*3))
      const fade=Math.min(1,Math.max(0,y*14),Math.max(0,(2-y)*2),Math.max(0,(1.34-r)*3))
      // Exponential transmittance keeps overlapping volumes bounded.
      const opacity=1-Math.exp(-4.2*fade*flux/count)
      rgba.setXYZW(i,.018,.38+.38*flux,.92,opacity)
    }
    // Discard all-zero cells before rasterization. The nine parallel wells
    // use the same local light field and differ only in source power.
    let used=0
    for(let slice=0;slice<count;slice++){
      for(let j=1;j<=cells;j++) for(let i=1;i<=cells;i++){
        const d=(slice*side+j)*side+i, c=d-1, b=d-side, a=b-1
        if(!(rgba.getW(a)||rgba.getW(b)||rgba.getW(c)||rgba.getW(d))) continue
        indices.setXYZ(used,a,c,d)
        indices.setXYZ(used+3,a,d,b)
        used+=6
      }
    }
    geo.setDrawRange(0,used)
    indices.needsUpdate=p.needsUpdate=rgba.needsUpdate=true
  }
  return {attach,orient}
}
