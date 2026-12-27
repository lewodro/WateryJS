import * as T from 'three'
import { noiseField, randomStream } from '../src/living/field.js'

// A low, undermined bank under the fern roots. Keep moss cushions and
// their sporophytes on the same profile so the wet undercut stays bare.
export function pondBank(scene,low){
  const n=noiseField(827),rand=randomStream(392)
  const cols=low?176:334, rows=low?18:32
  const xyz=[],rgb=[],faces=[]
  const color=new T.Color()
  function surface(x,t){
    const lobe=n(2.6*x,1.3)+.41*n(8*x,8.2)
    const cushion=n(13*x,t*4)+.47*n(32*x,t*8)
    const patch=Math.max(0,Math.min(1,1.9*(lobe-.36)))
    const y=-.063+(.06+.28*patch)*t+.074*cushion*patch
    const z=-2.69+.38*lobe+.096*cushion+.072*Math.sin(5*t)-.39*t*t*t
    xyz.push(x,y,z)
    const light=Math.max(.014,Math.min(.5,y*2.7))*(.06+.58*cushion**2)*(.21+.74*n(x*1.65,t))
    color.setHSL(.16+.075*rand(),.61+.28*rand(),Math.min(.58,light*1.45),T.SRGBColorSpace)
    rgb.push(color.r,color.g,color.b)
    return light
  }
  for(let i=0;i<=cols;i++){
    for(let j=0;j<=rows;j++){
      const k=xyz.length/3
      surface(6*i/cols-3,j/rows)
      if(i&&j) faces.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1)
    }
  }
  for(let i=0;i<(low?2400:8500);i++){
    const x=rand()*6-3, t=.15+.66*rand()
    const base=xyz.length/3
    const light=surface(x,t)
    const y=xyz[base*3+1], z=xyz[base*3+2]
    const h=.011+.043*rand()**3, lean=(rand()-.5)*h
    xyz.push(x+.005,y,z,x+lean,y+h,z+h*.33)
    rgb.push(color.r,color.g,color.b,color.r*1.42,color.g*1.69,color.b*.74)
    faces.push(base,base+1,base+2)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(faces)
  scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})))
}
