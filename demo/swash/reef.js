import {
  BufferGeometry, Color, DataTexture, DoubleSide, Group, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshBasicMaterial
} from 'three'
import { meadowPack, readBeds } from '../lagoon/bed.js'

// The cove looks down through a few hand spans of water. Instead of
// drawing the full thalli, cache a low turf on the existing sand and
// let only the taller plants break its silhouette. The wave solver
// refracts both surfaces together.
function turfMap(){
  const size=512, span=16, k=size/span, pixels=new Uint8Array(size*size*4)
  const tint=[2.4,2.2,2.4]
  for(let j=0,i=0;j<size;j++)for(let a=0;a<size;a++,i+=4){
    const x=(a+.5)/k-8,z=(j+.5)/k-12
    const sand=Math.max(0,Math.min(1,(-z-.45)/2.3,(12+z)/2,(6.4-Math.abs(x))*.8))
    const roll=.054*Math.cos(23*z+6*x+2.7*Math.sin(2.1*x+1.6*z))
    const glow=sand*(.93+roll+.087*Math.cos(z*4.6-x*1.9))
    pixels[i]=255*(.93+.36*glow)/tint[0]
    pixels[i+1]=255*(.93+.69*glow)/tint[1]
    pixels[i+2]=255*(.93+.91*glow)/tint[2]
    pixels[i+3]=255
  }
  function stamp(x,z,radius,albedo,phase){
    const u=(x+8)*k-.5,v=(z+12)*k-.5,r=k*radius
    const a=Math.cos(phase), b=Math.sin(phase)
    for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(v+r,size-1);j++)for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(u+r,size-1);i++){
      const dx=(i-u)/r,dz=(j-v)/r
      const sx=dx*a-dz*b,sz=dz*a+dx*b
      const d=(sx*sx+1.28*sz*sz)*(1+.17*Math.sin(12*sx+4*sz)*Math.cos(6*sz))
      if(d>=1)continue
      const alpha=.87*(1-d*d)*Math.min(1,r*.124), index=(j*size+i)*4
      // Broad lobes and a broken pale fringe still read under ripples.
      const petal=.5+.5*Math.cos(18*sx+3*sz)*Math.cos(13*sz-2*sx)
      const band=.5+.5*Math.sin(8*Math.sqrt(d)+1.2*petal)
      const value=(.18+.41*band+.66*petal)*(.69+.28*d+.17*dx-.2*dz)
      for(let c=0;c<3;c++){
        const rgb=(.09+.034*petal+.013*c+value*albedo[c])*255/tint[c]
        pixels[index+c]+=alpha*(rgb-pixels[index+c])
      }
    }
  }
  const map=new DataTexture(pixels,size,size)
  map.generateMipmaps=true
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  // The host's sand UVs repeat every 55 cm. Recover metres without
  // changing that mesh, its normals or the wave and spray receivers.
  map.repeat.setScalar(.55/span)
  map.offset.set(.5,.75)
  map.needsUpdate=true
  return {stamp,map,tint}
}

export { meadowPack }

export function createShallows(packed,beach,ground){
  const group=new Group(), bare=ground.material
  group.name='Reef lagoon'
  group.visible=false
  const {stamp,map,tint}=turfMap()
  const floor=bare.clone()
  floor.map=map
  floor.color.setRGB(...tint)
  // This submerged shelf is pale sand between the darker holdfasts.
  const colorAt=ground.geometry.attributes.color, pts=ground.geometry.attributes.position
  const original=colorAt.array, coast=original.slice()
  for(let i=0;i<pts.count;i++){
    const x=pts.getX(i),z=pts.getZ(i),depth=beach.level-pts.getY(i)
    if(depth<.09||z< -16||Math.abs(x)>9)continue
    const weight=Math.min(1,(depth-.09)/.14,(16+z)*.19,(9-Math.abs(x))*.36)
    const v=.82+.17*Math.sin(z*1.6+x*.74)+.05*Math.cos(4*x-1.6*z)
    const k=3*i
    coast[k]+=weight*(.689*v-coast[k])
    coast[k+1]+=weight*(.817*v-coast[k+1])
    coast[k+2]+=weight*(.72*v-coast[k+2])
  }
  const sprig=new MeshBasicMaterial({side:DoubleSide,vertexColors:true})
  const pose=new Matrix4(), color=new Color(),stats={count:0,triangles:0,draws:0}
  const sample={}
  for(const {height,capacity,levels,roots} of readBeds(packed,BufferGeometry,true)){
    const [geometry]=levels
    const {position:p,color:c,normal:n}=geometry.attributes
    const mesh=new InstancedMesh(geometry,sprig,capacity)
    mesh.name=geometry.name
    let amount=0
    const tone=new Color(0,0,0)
    for(let j=0;j<p.count;j++){
      const h=Math.min(1,Math.max(0,p.getY(j)/height))
      color.fromBufferAttribute(c,j)
      tone.r+=color.r*h; tone.g+=color.g*h; tone.b+=color.b*h
      amount+=h
      color.multiplyScalar((.22+1.02*h)*(.84+.19*Math.abs(n.getY(j))+.29*n.getX(j)))
      c.setXYZ(j,color.r,color.g,color.b)
    }
    const pigment=tone.multiplyScalar(1/Math.max(.1,amount)).toArray()
    let count=0
    roots((x,z,base,angle,vigor)=>{
      if(z>-.89||z< -10)return
      const {y}=beach.surface(x,z,sample), depth=beach.level-y
      if(depth<.174||beach.stones.some(s=>(s.x-x)**2+(s.z-z)**2<(s.r+.074)**2))return
      const margin=Math.min(1,(depth-.164)/.129,(z+10)/1.4)
      const width=base*margin*(height<.16?.735:.92)
      if(width<.29)return
      const rise=Math.min(.91*width,(depth-.144)/(1.25*height))
      stamp(x+.019*width,z,.214*width,pigment,angle)
      if(width<.69)return
      pose.makeRotationY(-angle)
      pose.scale({x:width,y:rise,z:width})
      pose.setPosition(x,y-.009*rise,z)
      mesh.setMatrixAt(count,pose)
      const hot=.5+.3*Math.cos(.83*x+2.42*z)+.2*Math.sin(5.1*x+.49*z)
      const light=(.57+.56*vigor)*(.9+.21*Math.sin(angle))
      mesh.setColorAt(count,color.setRGB((1.24+1.16*hot)*light,(.91+.51*hot)*light,(1.96-1.4*hot)*light))
      count++
    })
    mesh.count=count
    mesh.visible=count>0
    if(count){
      mesh.computeBoundingSphere()
      stats.count+=count
      stats.triangles+=count*geometry.index.count/3
      stats.draws++
    }
    group.add(mesh)
  }
  function show(visible){
    if(group.visible===visible)return
    colorAt.array=visible?coast:original
    colorAt.needsUpdate=true
    group.visible=visible
    ground.material=visible?floor:bare
  }
  function dispose(){
    if(!group.children.length)return
    show(false)
    group.removeFromParent()
    for(const mesh of group.children){mesh.dispose();mesh.geometry.dispose()}
    group.clear()
    map.dispose();floor.dispose();sprig.dispose()
  }
  return {group,show,stats,dispose}
}
