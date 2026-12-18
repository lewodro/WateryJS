import { BufferAttribute,BufferGeometry,Color,DoubleSide,InstancedMesh,MeshStandardMaterial,Object3D } from 'three'
import { random,turn } from './seed.js'
export const species = {whiteWaterLily:2,waterCrowfoot:1,yellowIris:1,woodFern:1,butterbur:1,sedge:1}

// Six instancing prototypes baked from WeedsJS. The scene owns all GPU
// resources. Only the small packed input survives a change of scene.
let packed
export async function preparePlants() {
  if(packed)return
  const response = await fetch(new URL('./land/plants.bin',import.meta.url))
  if (!response.ok) throw Error('Could not load the bank plants')
  packed = await response.arrayBuffer()
}
function unpack() {
  const data = new DataView(packed)
  const result = {}
  let offset = 0
  for(const name of Object.keys(species)) {
    const n=data.getUint32(offset,true), count=data.getUint32(offset+4,true)
    offset+=8
    const g=new BufferGeometry()
    const position=Float32Array.from(new Int16Array(packed,offset,n*3),v=>v/16000)
    const normal=Float32Array.from(new Int8Array(packed,offset+6*n,3*n),v=>v/127)
    const color=Float32Array.from(new Uint8Array(packed,offset+9*n,3*n),v=>(v/255)**2)
    g.setAttribute('position',new BufferAttribute(position,3))
    g.setAttribute('normal',new BufferAttribute(normal,3))
    g.setAttribute('color',new BufferAttribute(color,3))
    offset+=12*n
    g.setIndex(new BufferAttribute(new Uint16Array(packed,offset,count),1))
    offset+=count*2
    result[name]=g
  }
  return result
}

export function aquaticPlants(scene,{seed,lake,center,bed,light,shelf,clear}) {
  const rng=random(seed+751), types=unpack(), transform=new Object3D()
  const spots=Object.fromEntries(Object.keys(types).map(name=>[name,[]]))
  const pigment=new Color(),floaters=[]
  function plant(name,x,y,z,size) {
    spots[name].push([x,y,z,size,rng()*turn])
  }
  if (lake) {
    const pads=[]
    for(const [x,z,r] of [[3.92,1.58,0.84],[2.34,1.97,0.51],[3.62,-0.94,1.02],[0.06,-3.81,1.6],[-1.2,0.32,1.31]]) {
      for(let j=0;j<20;j++){
        const a=turn*rng(), d=r*Math.sqrt(rng()), px=x+d*Math.cos(a),pz=z+d*Math.sin(a)
        if(bed(px,pz)>-0.09) continue
        const large=rng()<0.45, size=(0.62+0.38*rng())*Math.min(1,r+0.32)
        // A study clearing removes pads after their draws; others stay put.
        if(clear?.(px,pz))continue
        const space=size*(large?0.31:0.11)
        if(pads.some(([u,v,s])=>(px-u)**2+(pz-v)**2<(space+s)**2))continue
        pads.push([px,pz,space])
        plant(large?'whiteWaterLily':'waterCrowfoot',px,0,pz,size)
      }
    }
  }
  // Walk each bank until the root touches the specified wetness band.
  for(const side of [-1,1]) for(let i=0;i<42;i++){
    const z=2.15-(i+rng())*0.215, mid=center(z), water=shelf(z)
    let d=lake?2.45:0.86
    while(d<7 && bed(mid+d*side,z)<water-0.035)d+=0.041
    if(d>=7)continue
    for(const [kind,offset,scale] of [['sedge',0,0.69],['woodFern',0.32,0.68],['butterbur',0.62,0.57],['yellowIris',-0.025,0.59]]){
      if(kind==='butterbur' && rng()<0.73 || kind==='yellowIris' && rng()<0.83)continue
      const x=mid+side*(d+offset+0.22*rng()), y=bed(x,z), size=scale*(0.56+0.75*rng())
      // A study can keep an open bank without changing the other draws.
      if(clear?.(x,z))continue
      plant(kind,x,y-0.025,z,size)
    }
  }
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:0.77})
  for(const [name,instances] of Object.entries(spots)) {
    if(!instances.length)continue
    const m=new InstancedMesh(types[name],material,instances.length)
    m.name=name
    if(name==='whiteWaterLily'||name==='waterCrowfoot')floaters.push(m)
    for(const [i,[x,y,z,s,a]] of instances.entries()) {
      transform.position.set(x,y,z)
      transform.rotation.set(0,a,0)
      transform.scale.setScalar(s)
      transform.updateMatrix()
      m.setMatrixAt(i,transform.matrix)
      const l=(0.55+0.57*light(x,z))*(lake?1.31:1.01)
      m.setColorAt(i,pigment.setRGB(l*1.03,l,l*0.9))
    }
    m.castShadow=m.receiveShadow=true
    scene.add(m)
  }
  if(!floaters.length)return null
  let last
  return (water,t)=>{
    if(last===t)return
    last=t
    for(const mesh of floaters){
      const array=mesh.instanceMatrix.array
      for(let k=0;k<array.length;k+=16){
        const x=array[k+12],z=array[k+14]
        const span=mesh.name==='whiteWaterLily'?.116:.036
        const base=water.heightAt(x,z,t)
        const sx=(water.heightAt(x+span,z,t)-water.heightAt(x-span,z,t))/(2*span)
        const sz=(water.heightAt(x,z+span,t)-water.heightAt(x,z-span,t))/(2*span)
        // The small supporting patch deforms vertically with the local
        // water tangent. No projection over the edge of a reflected bank.
        array[k+1]=array[k]*sx+array[k+2]*sz
        array[k+9]=array[k+8]*sx+array[k+10]*sz
        array[k+13]=base-.0015*array[k+5]
      }
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}
