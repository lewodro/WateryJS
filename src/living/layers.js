import { raisedFronds } from './fronds.js'
import { BufferAttribute, CanvasTexture, SRGBColorSpace, PlaneGeometry, Mesh, MeshBasicMaterial } from 'three'
import { paint, noiseField, randomStream } from './field.js'

export function surfaceLayer(canvas, size, segments, transparent = true) {
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const geometry = new PlaneGeometry(size,size,segments,segments).rotateX(-Math.PI/2)
  const material = new MeshBasicMaterial({ map, transparent, depthWrite: !transparent })
  const mesh = new Mesh(geometry,material)
  return { mesh, dispose() { map.dispose(); geometry.dispose(); material.dispose() } }
}

export function createDuckweed(options={}) {
  const {size=6,quality='high'}=options
  const cells=quality==='low'?80:160
  const work=duckweedAtlas(options)
  let result=work.next()
  while(!result.done) result=work.next()
  const {canvas,blades}=result.value
  return movingCarpet(surfaceLayer(canvas,size,cells),cells,blades)
}

// The example yields between batches. Synchronous library users can
// consume the same seeded sequence without scheduling any frames.
export function* duckweedAtlas({ size=6, seed=17, quality='high', coverage, sunlight }) {
  if(!(Number.isFinite(size)&&size>0))throw new RangeError('Expected a positive finite size')
  if(quality!=='low'&&quality!=='high')throw new RangeError('Expected low or high quality')
  if(!Number.isFinite(seed))throw new RangeError('Expected a finite seed')
  if(coverage!=null&&typeof coverage!=='function')throw new TypeError('coverage must be a function')
  if(sunlight!=null&&typeof sunlight!=='function')throw new TypeError('sunlight must be a function')
  const low = quality === 'low', n = low ? 1536 : 4096
  const ctx=paint(n), noise=noiseField(seed), rand=randomStream(seed)
  const blades=[]
  const atlas=paint(512)
  for(let k=0;k<1024;k++){
    const species=rand(), g=35+215*(k%32)/31
    atlas.setTransform(3,0,0,3,8+16*(k%32),8+16*(k>>5))
    atlas.rotate(rand()*6.28)
    for(let j=0;j<(species<.35?3:2);j++){
      atlas.rotate(species<.35?2.1:2.9)
      atlas.scale(.88,.88)
      atlas.beginPath()
      atlas.ellipse(.83,0,1.14,species<.2?.43:.84,0,0,6.29)
      atlas.fillStyle='rgba(10,26,2,.8)'
      atlas.lineWidth=.34
      atlas.stroke()
      atlas.fillStyle=`rgb(${g*(.39+species*.38)},${g},${g*.13})`
      atlas.fill()
      atlas.fillStyle='rgba(245,255,162,.42)'
      atlas.fillRect(.75,-.38,.54,.16)
    }
  }
  for (let i=0;i<214000;i++) {
    if(i && i%12288===0) yield
    const x=rand(), y=rand(), zone=noise(x*6,y*6), detail=noise(x*39,y*39)
    const trail=Math.abs(x-.42-.14*Math.sin(y*8)+.065*(noise(22*y,8)-.5))
    if (zone+.23*detail < .345 || trail<.035*detail**2 || rand()>.65+zone*.6) continue
    const worldX=(x-.5)*size, worldZ=(y-.5)*size
    if(coverage && coverage(worldX,worldZ)<detail) continue
    const light=(.2+1.94*noise(x*5+9,y*5)**2+.21*detail+.24*noise(17*x,14*y))*(sunlight?sunlight(worldX,worldZ):1)
    const r=(.0007+rand()*.0012)*(1+zone*.35), species=rand()
    const k=Math.min(31,Math.floor(light*(12+rand()*14)))
    if(species<(low?.033:.11)) blades.push(x,y,r*size*1.52,species*791,((35+k*6)/255)**2)
    const w=5*r*n
    ctx.drawImage(atlas.canvas,k*16,Math.floor(rand()*32)*16,16,16,x*n-w/2,y*n-w/2,w,w)
  }
  // Loose daughter fronds break away from the packed edge. Keep these
  // off the baked sheet so their silhouettes can cross the mirror.
  if(coverage){
    const edge=randomStream(seed+293)
    for(let i=0;i<(low?17000:51000);i++){
      const u=edge(), v=edge(), x=(u-.5)*size, z=(v-.5)*size
      const cover=coverage(x,z)
      if(cover<-.39||cover>.53) continue
      if(cover<=0 && coverage(x+.06,z)<=0 && coverage(x-.06,z)<=0 &&
        coverage(x,z+.06)<=0 && coverage(x,z-.06)<=0) continue
      const density=.06+.75*Math.max(0,cover)+.14*noise(x*28,z*36)
      if(edge()>density) continue
      const angle=edge()*Math.PI*2, r=.0011+.0022*edge()
      const light=(sunlight?sunlight(x,z):1)*(.18+.43*edge())
      blades.push(u,v,r*size,angle,light)
      const a=u+r*Math.cos(angle), b=v+r*Math.sin(angle)
      if(a>0 && a<1 && b>0 && b<1 && edge()<.64){
        blades.push(a,b,.61*r*size,angle+.97,light*1.14)
      }
    }
  }
  return {canvas:ctx.canvas,blades}
}

export function movingCarpet(layer,cells,blades){
  let raised
  function refine(detail){
    const map=layer.mesh.material.map
    map.dispose()
    map.image=detail.canvas
    map.needsUpdate=true
    raised=raisedFronds(layer,detail.blades,cells)
  }
  const p=layer.mesh.geometry.attributes.position, base=p.array.slice()
  const colors=new BufferAttribute(new Float32Array(p.count*4).fill(1),4)
  layer.mesh.geometry.setAttribute('color',colors)
  layer.mesh.material.vertexColors=true
  if(blades) raised=raisedFronds(layer,blades,cells)
  let dirty=false
  const touches=new Float32Array(3*12)
  let next=0, active=false
  function touch(x,z) {
    if(!Number.isFinite(x)||!Number.isFinite(z))throw new RangeError('Expected finite touch coordinates')
    touches[next++]=x
    touches[next++]=z
    touches[next++]=1
    next%=touches.length
    active=true
  }
  function update(dt) {
    if(!Number.isFinite(dt))throw new RangeError('Expected finite seconds')
    if(!active){
      if(dirty) raised?.sync()
      dirty=false
      return
    }
    active=false
    for(let i=2;i<touches.length;i+=3) {
      touches[i]=Math.max(0,touches[i]-dt*.12)
      if(touches[i]) active=true
    }
    for(let i=0;i<base.length;i+=3) {
      const x=base[i], z=base[i+2]
      let dx=0,dz=0,h=0,alpha=1
      for(let j=0;j<touches.length;j+=3) {
        const a=touches[j+2]
        if(!a) continue
        const u=x-touches[j], v=z-touches[j+1], d=Math.sqrt(u*u+v*v), t=(1-a)/.12
        // The leading compression travels with the capillary packet.
        // Leave an open centre while the trailing blades drift back.
        const s=d-1.1*t
        const packet=Math.exp(-s*s*24-1.9*d)
        const pulse=.037*packet*Math.cos(s*17)
        const f=(.17*a*a*Math.exp(-d*4)+pulse)/(d+.012)
        alpha=Math.min(alpha,Math.max(0, 1+d*25-2.6*a*a))
        dx+=u*f; dz+=v*f
        h+=.022*Math.sin(s*36)*packet
      }
      const limit=Math.max(1,Math.sqrt(dx*dx+dz*dz)*6)
      dx/=limit; dz/=limit
      const light=1+Math.max(-.55,Math.min(.55,18*h))
      colors.setXYZW(i/3,light,light,light,alpha)
      p.setXYZ(i/3,x+dx,base[i+1]+h,z+dz)
    }
    colors.needsUpdate=true
    raised?.sync()
    dirty=false
    p.needsUpdate=true
  }
  function dent(x,z,radius,depth){
    if(![x,z,radius,depth].every(Number.isFinite)||!(radius>0))throw new RangeError('Invalid dent')
    dirty=true
    for(let i=0;i<base.length;i+=3){
      const d=(base[i]-x)**2+(base[i+2]-z)**2
      base[i+1]-=depth*Math.max(0,1-d/(radius*radius))**2
      p.setY(i/3,base[i+1])
    }
    p.needsUpdate=true
  }
  const carpet={...layer,touch,update,dent,dispose(){raised?.dispose();layer.dispose()}}
  if(!blades) carpet.refine=refine
  return carpet
}
