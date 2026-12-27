import { BufferGeometry, BufferAttribute, Mesh, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from 'three'
import { paint, randomStream } from './field.js'

function bubbleMap(warm){
  const c=paint(512)
  for(let k=0;k<16;k++){
    c.save()
    c.translate(128*(k%4),128*(k>>2))
    const g=c.createRadialGradient(64,64,0,64,64,63)
    g.addColorStop(0,warm?'#2a17084d':'#31546142')
    g.addColorStop(.71,warm?'#110e0d70':'#071e2480')
    g.addColorStop(.86,'#fffada22')
    g.addColorStop(.928,warm?'#fffbd9ed':'#cbf3ffa8')
    g.addColorStop(.95,warm?'#45291353':'#112b3c70')
    g.addColorStop(1,'#eee9cc00')
    c.fillStyle=g
    c.fillRect(0,0,128,128)
    c.translate(64,64)
    c.rotate(-.27+.24*Math.cos(k))
    if(!warm){
      // A broken sky arc on the tarn, with no indoor window panes.
      c.beginPath()
      c.arc(0,0,45,3.38,4.35+.63*Math.sin(k))
      c.strokeStyle='#ecffffbb'
      c.lineWidth=5
      c.stroke()
      c.restore()
      continue
    }
    const windowScale=.96+.32*Math.sin(k*2.7)
    c.fillStyle='#fffeeded'
    for(let i=0;i<6;i++){
      const a=i%3
      const x=(a-1.6)*15*windowScale-12
      const y=-36+Math.floor(i/3)*9*windowScale+6*Math.cos(k)
      c.beginPath()
      c.moveTo(x,y)
      c.quadraticCurveTo(x+6*windowScale,y-1,x+13*windowScale,y)
      c.lineTo(x+14*windowScale,y+7*windowScale)
      c.lineTo(x,y+7*windowScale)
      c.fill()
    }
    c.beginPath()
    c.arc(0,0,53,.28,.97+k*.035)
    c.strokeStyle='#ffedbb88'
    c.lineWidth=2
    c.stroke()
    c.restore()
  }
  const map=new CanvasTexture(c.canvas)
  map.colorSpace=SRGBColorSpace
  return map
}

export function bubbles(count,size,seed,warm,advect){
  const rand=randomStream(seed)
  const geometry=new BufferGeometry(), map=bubbleMap(warm)
  // Three concentric rings describe a shallow spherical cap. The static
  // profile is shared by all bubbles, including their curved UV footprint.
  const sides=count>400?24:16, stride=1+3*sides
  const p=new BufferAttribute(new Float32Array(count*stride*3),3)
  const uv=new BufferAttribute(new Float32Array(count*stride*2),2)
  const indices=new Uint16Array(count*sides*15)
  const cap=new Float32Array(stride*3)
  const rise=warm?.62:.33
  cap[1]=rise
  for(let k=0;k<3;k++){
    const radial=[.56,.946,1][k]
    for(let j=0;j<sides;j++){
      const angle=j*2*Math.PI/sides
      const offset=(1+k*sides+j)*3
      cap[offset]=radial*Math.cos(angle)
      cap[offset+1]=rise*Math.sqrt(1-radial*radial)
      cap[offset+2]=radial*Math.sin(angle)
    }
  }
  const x=new Float32Array(count), y=x.slice(), radius=x.slice(), life=x.slice()
  const origin=new Float32Array(count*2), centres=origin.slice()
  // Patches of nucleation along the meniscus feed groups of small caps.
  const patches=Float32Array.from({length:13},()=>rand()*Math.PI*2)
  function spawn(i){
    const t=warm && i%4!==0?patches[i%patches.length]+.22*(rand()-.5):rand()*Math.PI*2
    const d=rand()<(warm?.24:.75)?.11+.21*rand():.393-.067*rand()**2
    origin[i*2]=.5+d*Math.cos(t)
    origin[i*2+1]=.5+d*Math.sin(t)
    radius[i]=.0018+(warm?.016:.007)*rand()**7
    if(i%3===0){
      // Narrow strips of nuclei in material space turn into curved
      // strings as the same two eddies fold the liquid around them.
      const strip=i%5, offset=(rand()-.5)*.136
      origin[i*2]=.34+.081*strip+offset
      origin[i*2+1]=.51+.094*Math.sin(strip*4.1)+offset*(strip-2)*.49+(rand()-.5)*.038
      radius[i]=.0011+(warm?.009:.004)*rand()**4
    }
    // Seed close-packed satellites around a larger cap at the meniscus.
    // Keep these positions in material space so detaching rafts can turn.
    if(warm && i%4===1 && life[i]===0){
      const site=(i>>2)%patches.length, slot=Math.floor(i/(4*patches.length))
      const angle=patches[site]
      const radial=.359+.009*Math.cos(site*7)
      const spread=slot?.019+.0049*Math.sqrt(slot):0
      const turn=slot*2.399+site
      const along=spread*Math.sin(turn)
      const inward=Math.min(.392,radial+spread*Math.cos(turn))
      origin[i*2]=.5+inward*Math.cos(angle)-along*Math.sin(angle)
      origin[i*2+1]=.5+inward*Math.sin(angle)+along*Math.cos(angle)
      radius[i]=slot?.002+.0021*rand():.009+.004*rand()
    }
    life[i]=1+rand()*22
  }
  for(let i=0;i<count;i++){
    spawn(i)
    const base=i*stride, angle=(rand()-.5)*.8
    for(let j=0;j<stride;j++){
      const u=cap[j*3],v=cap[j*3+2]
      const column=i%4, row=(i>>2)%4
      uv.setXY(base+j,(column+.5+.5*(u*Math.cos(angle)-v*Math.sin(angle)))/4,
        (row+.5+.5*(u*Math.sin(angle)+v*Math.cos(angle)))/4)
    }
    for(let j=0;j<sides;j++){
      const a=base+1+j, b=base+1+(j+1)%sides
      const offset=(i*sides+j)*15
      indices.set([base,a,b],offset)
      for(let k=0;k<2;k++){
        const inner=a+sides*k, next=b+sides*k
        indices.set([inner,inner+sides,next,next,inner+sides,next+sides],offset+3+k*6)
      }
    }
  }
  geometry.setAttribute('position',p)
  geometry.setAttribute('uv',uv)
  geometry.setIndex(new BufferAttribute(indices,1))
  const mesh=new Mesh(geometry,new MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  mesh.frustumCulled=false
  mesh.renderOrder=3
  function update(dt,time){
    for(let i=0;i<count;i++){
      life[i]-=dt
      if(life[i]<-.35) spawn(i)
    }
    advect(centres,origin,time,true)
    for(let i=0;i<count;i++){
      x[i]=centres[2*i]
      y[i]=centres[2*i+1]
      for(let j=0;j<i;j++){
        const dx=x[i]-x[j], dy=y[i]-y[j]
        if(life[j]>0 && life[i]>0 && dx*dx+dy*dy<.71*(radius[i]+radius[j])**2){
          radius[j]=Math.sqrt(radius[i]**2+radius[j]**2)
          life[i]=-.01
          break
        }
      }
    }
    // Complete collisions before writing any vertices, so both sides of
    // a merge change area on the same frame.
    for(let i=0;i<count;i++){
      const s=size*radius[i]*Math.min(1,Math.max(0,life[i]*8))
      // Large merged caps roll inward against the circular meniscus.
      let u=size*(x[i]-.5),v=size*(.5-y[i])
      if(warm && s>0){
        const distance=Math.hypot(u,v)
        const limit=Math.max(0,.395*size-s)
        if(distance>limit){
          u*=limit/distance
          v*=limit/distance
        }
      }
      for(let j=0;j<stride;j++){
        p.setXYZ(i*stride+j,u+s*cap[j*3],.001+s*cap[j*3+1],v-s*cap[j*3+2])
      }
    }
    p.needsUpdate=true
  }
  return {mesh,update,dispose(){ map.dispose(); geometry.dispose(); mesh.material.dispose() }}
}
