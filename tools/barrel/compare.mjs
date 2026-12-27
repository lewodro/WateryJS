// Both inputs must start with the same ordered markers.
import {readFileSync} from 'node:fs'

const [reference,run,...frames]=process.argv.slice(2)
const config=dir=>JSON.parse(readFileSync(dir+'/config.json'))
const {r,width=16,seed}=config(reference)
const other=config(run)
if(other.r!==r||(other.width??16)!==width||other.seed!==seed)throw Error('Different initial conditions')
function measure(p,other){
  const wet=new Uint8Array(42*12*width*r**3)
  let energy=0,position=0,velocity=0,cells=0
  for(let i=0;i<p.length;i+=6){
    const j=Math.floor(p[i])+42*r*(Math.floor(p[i+1])+12*r*Math.floor(p[i+2]))
    if(!wet[j]){wet[j]=1;cells++}
    energy+=9.81*p[i+1]/r
    for(let d=0;d<3;d++){
      energy+=.5*p[i+3+d]**2
      position+=((p[i+d]-other[i+d])/r)**2
      velocity+=(p[i+d+3]-other[i+d+3])**2
    }
  }
  const count=p.length/6
  return {energy:energy/count,occupied:cells/r**3,rmsMetres:Math.sqrt(position/count),rmsSpeed:Math.sqrt(velocity/count)}
}
function read(dir,f){
  const b=readFileSync(dir+'/'+f+'.raw')
  return new Float32Array(b.buffer,b.byteOffset,b.length/4)
}
for(const f of frames){
  const a=read(reference,f),b=read(run,f)
  if(a.length!==b.length)throw Error('Marker count changed')
  const baseline=measure(a,a)
  console.log(f,{cpuEnergy:baseline.energy,cpuVolume:baseline.occupied,...measure(b,a)})
}
