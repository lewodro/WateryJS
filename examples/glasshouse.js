import { pondBank } from './pond-bank.js'
import { paint, pixels, randomStream, noiseField } from '../src/living/field.js'
import { surfaceLayer } from '../src/living/layers.js'
import { CanvasTexture, SRGBColorSpace } from 'three'

export function glasshouse(scene,quality) {
  ferns(scene,quality==='low')
  climbers(scene)
  pondBank(scene,quality==='low')
  const c=paint(1536), r=randomStream(73)
  c.scale(1.5,1.5)
  const sky=c.createLinearGradient(0,0,0,560)
  sky.addColorStop(0,'#dbfaff')
  sky.addColorStop(1,'#112305')
  c.fillStyle=sky
  c.fillRect(0,0,1024,1024)
  for(let i=0;i<22000;i++){
    const x=r()*1024,y=10+r()*500+18*Math.sin(x*.012)
    const l=12+r()*45
    c.fillStyle=`hsl(${68+r()*56} 72% ${l}%)`
    c.beginPath()
    c.ellipse(x,y,2+r()*8,3+r()*6,r()*6,0,6.29)
    c.fill()
  }
  for(let x=0;x<1024;x+=215){
    c.fillStyle='#132919b0'
    c.fillRect(x,0,5,585)
  }
  c.fillStyle='#a5e2dc33'
  c.fillRect(0,260,1024,270)
  // Frosted panes separate the direct foliage from the distant canopy.
  const blur=paint(768)
  blur.filter='blur(5px)'
  blur.drawImage(c.canvas,0,0,768,768)
  c.drawImage(blur.canvas,0,0,1024,1024)
  const haze=c.createLinearGradient(0,0,0,440)
  haze.addColorStop(0,'#e2ffff54')
  haze.addColorStop(.33,'#daffe788')
  haze.addColorStop(.55,'#8dc9a643')
  haze.addColorStop(1,'#0b2614ed')
  c.fillStyle=haze
  c.fillRect(0,0,1024,550)
  for(let x=0;x<1024;x+=215){
    c.fillStyle='#061d15a0'
    c.fillRect(x,0,4,490)
    c.fillStyle='#e2fff9ae'
    c.fillRect(x+4,0,1.7,490)
  }
  const dew=randomStream(62)
  for(let i=0;i<8600;i++){
    const x=dew()*1024, y=dew()*420
    c.fillStyle=dew()<.5?'#fffef352':'#28582d29'
    c.fillRect(x,y,.5+dew(),.6+dew()**14*16)
  }
  // Overhanging branches with alternating, folded blades.
  for(let i=0;i<42;i++){
    const root=r()*1024, span=29+137*r(), bend=(r()-.5)*210
    c.strokeStyle='#202409'
    c.lineWidth=1+3*r()
    c.beginPath()
    c.moveTo(root,0)
    c.quadraticCurveTo(root,span*.5,root+bend,span)
    c.stroke()
    for(let j=0;j<14;j++){
      const t=j/14, length=17+40*r(), l=4+r()**3*29
      c.save()
      c.translate(root+bend*t*t,t*span)
      c.rotate((j%2?1:-1)*(.35+r()))
      c.scale(length*.42,length)
      for(let side=-1;side<=1;side+=2){
        c.beginPath()
        c.moveTo(0,0)
        c.bezierCurveTo(side*.88,-.04,side*.73,.54,0,1)
        c.quadraticCurveTo(-.08,.56,0,0)
        const blade=c.createLinearGradient(0,0,0,1)
        const hue=81+r()*28
        blade.addColorStop(0,`hsl(${hue} 73% ${l*.44}%)`)
        blade.addColorStop(.9,`hsl(${hue} 85% ${l*(side===1?.77:1.55)}%)`)
        c.fillStyle=blade
        c.fill()
      }
      c.restore()
    }
  }
  scene.background=new CanvasTexture(c.canvas)
  scene.background.colorSpace=SRGBColorSpace
  // The reflected camera looks past the bank into the overhead trellis.
  // Leave skylights open between clusters so the same opening can reflect
  // both a dark leaf and a bright sliver of glass.
  const ceiling=paint(1536), roofRand=randomStream(152), cluster=noiseField(173)
  const roofLight=ceiling.createRadialGradient(660,870,35,660,870,900)
  roofLight.addColorStop(0,'#e1faff')
  roofLight.addColorStop(.55,'#8eb6bf')
  roofLight.addColorStop(1,'#36554b')
  ceiling.fillStyle=roofLight
  ceiling.fillRect(0,0,1536,1536)
  ceiling.fillStyle='#192817'
  for(let i=0;i<1536;i+=230){
    ceiling.fillRect(i,0,7,1536)
    ceiling.fillRect(0,i,1536,4)
  }
  for(let i=0;i<7000;i++){
    const x=roofRand()*1536, y=roofRand()*1536
    if(cluster(x/210,y/210)<.34) continue
    ceiling.save()
    ceiling.translate(x,y)
    ceiling.rotate(roofRand()*6.28)
    const span=15+38*roofRand()
    const l=4+roofRand()**2*24
    for(const side of [-1,1]){
      ceiling.fillStyle=`hsl(85 74% ${side<0?l:l*.6}%)`
      ceiling.beginPath()
      ceiling.moveTo(0,0)
      ceiling.bezierCurveTo(span*side*.84,-5,span*side*.31,span,0,span)
      ceiling.fill()
    }
    ceiling.restore()
  }
  const roof=surfaceLayer(ceiling.canvas,15,1,false)
  roof.mesh.material.side=T.BackSide
  roof.mesh.position.y=3
  scene.add(roof.mesh)
  // Stand the glazing frame behind the plants so it has parallax in
  // both the grazing view and the water reflection.
  const frame=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),18)
  const bar=new T.Object3D(), tint=new T.Color()
  let count=0
  function rail(x,y,length,angle,width){
    bar.rotation.z=angle
    for(const lit of [false,true]){
      const offset=lit?width*.38:0
      bar.position.set(x+offset*Math.cos(angle),y+offset*Math.sin(angle),lit?-2.884:-2.91)
      bar.scale.set(lit?width*.19:width,length,lit?.004:.046)
      bar.updateMatrix()
      frame.setMatrixAt(count,bar.matrix)
      frame.setColorAt(count++,tint.setHex(lit?0x789276:0x1d3728))
    }
  }
  for(const x of [-2.4,-1.2,0,1.2,2.4]) rail(x+.26,1.44,3.04,0,.055)
  for(const sign of [-1,1]) rail(.26+sign*1.8,.85,Math.hypot(1.2,1.7),sign*Math.atan2(1.2,1.7),.039)
  for(const y of [.57,1.7]) rail(0,y,7.8,-Math.PI/2,.063)
  scene.add(frame)
  const bank=paint(2048)
  bank.scale(2,2)
  for(let i=0;i<460;i++){
    const x=r()*1024, y=880+r()*54
    const length=(.12+r()**3)*56*(1.05+.6*Math.cos(.012*x))
    const lean=r()*3-1.5, light=6+r()*29+14*Math.sin(x*.021)
    bank.save()
    bank.translate(x,y)
    bank.rotate(lean)
    bank.strokeStyle='#5e7933'
    bank.beginPath()
    bank.moveTo(0,0)
    bank.quadraticCurveTo(0,-length*.5,length*.27,-length)
    bank.stroke()
    for(let k=1;k<=22;k++){
      const t=k/22, w=(.015+.108*Math.sin(t*3))*length
      for(let side=-1;side<=1;side+=2){
        bank.fillStyle=`hsl(${68+25*r()} 78% ${light*(.6+t*.55)+7*r()}%)`
        bank.beginPath()
        bank.ellipse(t*t*length*.27+side*w*.68,-length*t,w,w*.21,-side*.54,0,6.29)
        bank.fill()
      }
    }
    bank.restore()
  }
  for(let i=0;i<32000;i++){
    const x=r()*1024, y=910+11*Math.sin(x*.038)+r()*21
    bank.fillStyle=`hsl(${62+r()*26} 74% ${6+r()*30}%)`
    bank.fillRect(x,y,1+r()*2,1+r()*3)
  }
  for(let i=0;i<26;i++){
    const length=.18+r()*.84
    const stem=new T.Mesh(new T.CylinderGeometry(.003,.011,length,6),new T.MeshBasicMaterial({color:0x364319}))
    stem.position.set((i%2?1:-1)*(1.52+r()*1.14),length*.45,-2+r()*2.2)
    stem.rotation.z=(r()-.5)*.81
    scene.add(stem)
  }
  const edge=surfaceLayer(bank.canvas,9,1)
  edge.mesh.rotation.x=Math.PI/2
  edge.mesh.position.set(0,3.55,-2.62)
  scene.add(edge.mesh)
  for(const sign of [-1,1]){
    const side=edge.mesh.clone()
    side.rotateOnWorldAxis(new T.Vector3(0,1,0),-sign*Math.PI/2)
    side.position.set(2.68*sign,3.55,0)
    scene.add(side)
  }
  const mirror=surfaceLayer(paint(1).canvas,6,quality==='low'?80:160,false)
  mirror.mesh.position.y=-.018
  scene.add(mirror.mesh)
  return mirror
}

import * as T from 'three'
export function litter(scene,layer,sunlight){
  const r=randomStream(48), marks=randomStream(83), rot=noiseField(979)
  const points=[], colors=[], shade=[], alpha=[], faces=[]
  for(let i=0;i<78;i++){
    const length=.085+.46*r()**2, width=length*(.05+.23*r())
    const base=new T.Color(['#935212','#cc922c','#46321b','#72712c','#392d1d'][i%5])
    const x=r()*5-2.5,z=r()*4-2.6,angle=r()*Math.PI*2
    const a=Math.cos(angle), b=Math.sin(angle)
    const curl=r()**2*.65, bend=(r()-.5)*.51, fold=.15+.38*r()
    const offset=points.length/3, tip=i%3
    // A softened midrib bends at a partial break. Twist the two sides
    // about the local tangent so the raised edge changes along the blade.
    const hinge=.32+.34*rot(12,i), turn=.83*(rot(i,97)-.5)
    const twist=1.23*(rot(i,39)-.5)
    const curve=u=>bend*u*u+turn*Math.max(0,u-hinge)
    for(let row=0;row<=48;row++){
      const u=row/48
      const taper=Math.sin(Math.PI*u)**(tip===1?.43:.82)*(tip===2?1.52-u:1)
      const slope=2*bend*u+(u>hinge?turn:0)
      const normal=1/Math.sqrt(1+slope*slope)
      const roll=twist*Math.sin(5*u+i)
      const spine=width*curl*(Math.abs(u-.43)*1.6)**3
      for(let j=0;j<=10;j++){
        const s=(j-5)/5, edge=Math.abs(s)
        // Lesions spread in from the margin. Keep the midrib intact.
        const damage=Math.max(0,rot(u*9+i*31,s*1.6)+.32*rot(u*27,s*4+i)-.83+.28*edge)
        const scar=1-edge*(marks()**9*.16+.56*damage)
        const lateral=width*s*taper*.5*scar
        const reach=lateral*normal*Math.cos(roll)
        const v=length*curve(u)+reach, along=u*length-slope*reach
        const px=x+a*along+b*v,pz=z-b*along+a*v
        const h=Math.max(.0006,.0006+spine+width*taper*fold*s*s+lateral*Math.sin(roll))
        points.push(px,h,pz)
        const vein=Math.max(0,Math.cos(81*u-6*edge+3*rot(5*u,i+s)))**8
        const sun=sunlight(px,pz)*(1-.47*s*roll)
        const wet=edge===1 && h<.017?marks()**4*.22*sun:0
        const l=(1+.22*vein)*(j===5?1.8:s<0?.45:1.04)*(.62+.73*marks())*(.73+u*.36)*sun
        const stain=Math.exp(-damage*3.4)
        colors.push(base.r*l*stain+wet,base.g*l*stain*stain+wet,base.b*l*stain+wet*.82)
        shade.push(px+.38*h+.003,.0003,pz+.31*h)
        alpha.push(.007,.009,.002,(.74-.34*edge)*Math.exp(-24*h))
        if(row && j && damage<.55){
          const k=offset+row*11+j
          faces.push(k-12,k-11,k,k-12,k,k-1)
        }
      }
    }
    layer.dent(x+length*(.43*a+b*curve(.43)),z+length*(-.43*b+a*curve(.43)),.044+width,.006)
  }
  function batch(vertices,rgba,shadow){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,shadow?4:3))
    geometry.setIndex(faces)
    const material=new T.MeshBasicMaterial({vertexColors:true,transparent:shadow,depthWrite:!shadow,side:T.DoubleSide})
    material.forceSinglePass=true
    const mesh=new T.Mesh(geometry,material)
    if(shadow) mesh.renderOrder=2
    scene.add(mesh)
  }
  batch(points,colors,false)
  batch(shade,alpha,true)
}
// A rosette sends arching fronds out of the bank. Fold the two halves of
// each pinna separately to catch the broad light from the roof.
function ferns(scene, low) {
  const sun=noiseField(133), rand=randomStream(137), vertices=[], colors=[], indices=[]
  const color=new T.Color()
  function blade(x,y,z,dx,dy,dz,width,l){
    const base=vertices.length/3, magnitude=Math.hypot(dx,dz)||1
    const nx=-dz/magnitude, nz=dx/magnitude
    // Fronds under the canopy receive green bounce. A few gaps in
    // the roof cut across whole rosettes instead of lighting every tip.
    const gap=sun(2*x+z,2*z-y)+.34*sun(7*x,9*z-2*y)
    const direct=Math.min(1,Math.max(0,5*(gap-.65)))
    const facing=.55+.45*(nx*.83-nz*.56)
    const light=l*(.41+.36*facing+direct*1.04)
    color.setHSL(.249+.058*rand()-.044*direct,.84,Math.min(.63,light),T.SRGBColorSpace)
    for(let i=0;i<5;i++){
      const t=i*.25, w=width*(.036+Math.sin(Math.PI*t)**.54)
      for(let j=-1;j<=1;j++){
        vertices.push(x+dx*t+nx*w*j,y+dy*t+w*(j===0?.37:0),z+dz*t+nz*w*j)
        const shade=(j===0?1.41:j===1?.63:1)*(.55+.57*t)*(.81+.52*direct)
        colors.push(color.r*shade,color.g*shade,color.b*shade)
        if(i && j>-1){
          const k=base+i*3+j+1
          indices.push(k-4,k-3,k,k-4,k,k-1)
        }
      }
    }
  }
  for(let i=0;i<26;i++){
    const x=rand()*5.4-2.7
    const cluster=.5+.5*Math.sin(4*x+.8*Math.cos(8*x))
    const z=-2.48+rand()*.24+.34*cluster
    const scale=(.24+rand()*.74)*(.54+.83*cluster), sunny=.39+.13*Math.cos(3*x)+.19*rand()
    for(let j=0;j<(low?6:11);j++){
      const angle=rand()*Math.PI, dx=Math.cos(angle),dz=Math.sin(angle)
      const reach=(.4+.74*rand())*scale, rise=(.52+.71*rand())*scale
      const light=Math.max(.08,sunny)*(.52+.28*rand())
      let px=x, py=0, pz=z
      for(let k=1;k<=17;k++){
        const t=k/17,s=t*t*reach, u=x+s*dx,v=z+s*dz,h=rise*t*(1.9-1.6*t)
        blade(px,py,pz,u-px,h-py,v-pz,.005,light)
        px=u; py=h; pz=v
        if(k<4) continue
        for(let side=-1;side<=1;side+=2){
          const a=.148*scale*Math.sin(t*2.98)*(.75+.48*rand())
          blade(u,h,v,(dx*.51-side*dz)*a,(.29-t)*a,(dz*.51+side*dx)*a,.205*a,light*(.6+.47*t))
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})))
}

export function pondCover(quality){
  const n=noiseField(83)
  return {
    quality,
    coverage(x,z){
      const warp=n(3*x,4*z)-.5
      const tear=Math.hypot((x+.45+.32*warp)*.74,z-1.11+.18*x+.31*warp)
      const wake=Math.abs(x-.42*Math.sin(z*3)+.21*warp-.62)
      const fringe=.092*(n(11*x,13*z)-.5)+.043*(n(31*x,28*z)-.5)
      return Math.min(1,(tear-.31+fringe)*4.8,(wake+.29*fringe)*16+.27+z*z*.4)
    },
    sunlight(x,z){
      const spot=n(1.47*x,2.1*z)+.27*n(6.7*x,7*z)
      const shade=Math.min(1,Math.max(0,6*(spot-.56)))
      return (.55+.86*shade)*(.87-.2*z)
    }
  }
}

// Long petioles carry pendent heart-shaped blades. Sample the curve along
// each midrib, folding the sides independently so they read from below.
function climbers(scene) {
  const rand=randomStream(175), points=[], rgb=[], faces=[], uv=[]
  const dew=randomStream(661), bead=new T.Object3D()
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,8,6),
    new T.MeshPhongMaterial({color:0x9cae76,specular:0xffffff,shininess:54,transparent:true,opacity:.77}),850)
  let count=0
  const color=new T.Color()
  function blade(x,y,z,angle,length,tilt){
    const base=points.length/3, a=Math.cos(angle), b=Math.sin(angle)
    color.setHSL(.198+rand()*.1,.59+rand()*.31,.06+rand()**3*.36)
    const twist=rand()-.5
    for(let i=0;i<=12;i++){
      const t=i/12
      const taper=Math.sqrt(Math.sin(t*Math.PI))*(1.36-t)
      for(let j=0;j<=6;j++){
        const s=(j-3)/3, w=s*taper*.44
        const reach=t-.58*Math.abs(w)*(1-t)
        const curl=Math.abs(s)**4*taper*(.09+.046*Math.sin(t*17+x*8))
        const u=reach*tilt+.21*Math.abs(w)-curl
        uv.push(j/6,1-t)
        points.push(x+length*(a*w+b*u),y-length*(reach*.86+w*twist),z+length*(b*w-a*u))
        if(i>1 && i<12 && dew()<.023 && count<drops.count){
          const radius=length*(.006+.012*dew()**3)
          bead.position.fromArray(points,points.length-3)
          bead.scale.set(radius,radius*1.14,radius)
          bead.updateMatrix()
          drops.setMatrixAt(count++,bead.matrix)
        }
        const l=(j===3?1.23:j<3?.68:1.04)*(.46+.83*t)*(.82+.34*rand())
        rgb.push(color.r*l,color.g*l,color.b*l)
        const k=base+i*7+j
        if(i && j) faces.push(k-8,k-7,k,k-8,k,k-1)
      }
    }
  }
  for(let i=0;i<36;i++){
    const x=rand()*6-3,z=rand()*2.2-2.46
    const opening=Math.exp(-1.6*(x-.24)**2)
    const end=.89+.54*rand()-.21*Math.abs(x)+.85*opening, bend=rand()-.5
    const curve=new T.QuadraticBezierCurve3(new T.Vector3(x,3,z),
      new T.Vector3(x+bend,1.52,z-.22),new T.Vector3(x+.76*bend,end,z+.09))
    const stem=new T.TubeGeometry(curve,14,.005,4,false)
    const offset=points.length/3, p=stem.attributes.position
    for(let j=0;j<p.count;j++){
      points.push(p.getX(j),p.getY(j),p.getZ(j))
      rgb.push(.024,.043,.005)
      uv.push(.03,.07)
    }
    for(const j of stem.index.array) faces.push(j+offset)
    stem.dispose()
    for(let j=1;j<=12;j++){
      const tip=curve.getPoint(j/12)
      blade(tip.x,tip.y,tip.z,rand()*2-1,(.16+.34*rand())*(1-.38*opening),(j%2?1:-1)*(.35+rand()*.73))
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(faces)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const leaf=paint(256)
  leaf.fillStyle='#d3ddc2'
  leaf.fillRect(0,0,256,256)
  for(const sign of [-1,1]){
    for(let i=0;i<11;i++){
      const y=i*23-12
      leaf.beginPath()
      leaf.moveTo(128,y)
      leaf.bezierCurveTo(128+sign*64,y+17,128+sign*103,y+57,128+sign*129,y+68)
      leaf.strokeStyle='#4b613f'
      leaf.lineWidth=6
      leaf.stroke()
      leaf.strokeStyle='#faffb8'
      leaf.lineWidth=3.1
      leaf.stroke()
      for(let j=1;j<10;j++){
        const x=sign*j*13
        leaf.beginPath()
        leaf.moveTo(128+x,y+Math.abs(x)*.49)
        leaf.lineTo(128+x+sign*12,y+Math.abs(x)*.49+23)
        leaf.strokeStyle='#e2ebb77a'
        leaf.lineWidth=1
        leaf.stroke()
      }
    }
  }
  leaf.fillStyle='#f9ffbb'
  leaf.fillRect(125,0,6,256)
  const map=new T.CanvasTexture(leaf.canvas)
  map.colorSpace=T.SRGBColorSpace
  const wax=new T.MeshPhongMaterial({map,side:T.DoubleSide,vertexColors:true,specular:0x777e68,shininess:22})
  const sun=new T.DirectionalLight(0xfff9cd,2.1)
  sun.position.set(-2,3,2)
  drops.count=count
  scene.add(new T.Mesh(geo,wax),sun,drops,new T.HemisphereLight(0xffffff,0xacc470,2.6))
}

// Seed the interactive mesh with the same coverage and light as the atlas.
export function firstGrowth(scene,cover){
  const c=paint(384), rand=randomStream(48), n=noiseField(17)
  pixels(c,(u,v,d,i)=>{
    const x=6*u-3, z=6*v-3
    const light=cover.sunlight(x,z)*(.35+rand()*.78)*(.52+n(5*u,5*v))
    const open=cover.coverage(x,z)<rand()
    const g=open?9+38*n(23*u,21*v):Math.min(222,129*light)
    d[i]=g*.56
    d[i+1]=g
    d[i+2]=g*(open?.46:.09)
    d[i+3]=255
  })
  const carpet=surfaceLayer(c.canvas,6,cover.quality==='low'?80:160)
  const sky=paint(192)
  pixels(sky,(u,v,d,i)=>{
    const l=25+141*n(8*u,9*v)+58*n(36*u,37*v)
    d[i]=l*.61; d[i+1]=l; d[i+2]=l*.39; d[i+3]=255
  })
  scene.background=new T.CanvasTexture(sky.canvas)
  scene.background.colorSpace=T.SRGBColorSpace
  scene.add(carpet.mesh)
  return carpet
}
