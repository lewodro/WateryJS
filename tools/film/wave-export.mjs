import {contact} from './contact.mjs'
import {dropRadius} from './ejecta.mjs'
import {fair} from './fair.mjs'
import {shoulders} from './shoulders.mjs'
import {tubeEye} from '../../examples/barrel-eye.js'
import {mkdirSync,readFileSync,writeFileSync,renameSync,openSync,writeSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {rawFrame} from '../barrel/raw.mjs'
import {reconstruction} from '../barrel/reconstruct.mjs'
import {fineSurface} from '../barrel/surface.mjs'
import {waveMesh} from './wave-mesh.mjs'

const [input,out,start='47',end='76']=process.argv.slice(2)
const first=Number(start),last=Number(end)
if(!input||!out||!Number.isInteger(first)||!Number.isInteger(last)||first<24||last<first)
  throw Error('Usage: node tools/film/wave-export.mjs rawDir exportDir first last')
const meta=JSON.parse(readFileSync(join(input,'config.json')))
const {r,width=16,seed}=meta
if(meta.version!==2||!Number.isInteger(r)||r<2||r>24)throw Error('Unsupported wave bake')
mkdirSync(out,{recursive:true})
const reconstruct=reconstruction(r,seed,width,true),refine=fineSurface(r,width,true)
const wings=shoulders(r,width)
const manifest={...meta,first,last,width,format:'WWF1',fps:24}
if(meta.peel)manifest.track=contact(input)
writeFileSync(join(out,'scene.json'),JSON.stringify(manifest,null,2))

// Give clearance to the near plane as well as the camera centre.
// Search around the moving eye, biased towards an unobstructed forward ray.
function eye(volume,field,f){
  const R=r*2
  const x0=2.34+.355*f-3-field.origin/r,y0=2.85
  const z0=Math.min(6.15,6+width*.5-.8)
  const [x,y,z,d]=tubeEye(volume,R,x0,z0,f)
  return [x,-z,y,d]
}

function spray(field){
  const {cloud,origin,lateral,active}=field
  const limit=210000,stride=Math.max(1,active/limit)
  const points=new Float32Array(8*Math.min(limit,active))
  let n=0
  for(let sample=0;sample<Math.min(limit,active);sample++){
    const i=Math.floor(sample*stride)
    const j=i*8,type=cloud[j+7]
    if(type===2)continue
    const x=(cloud[j]-origin)/r-10,y=cloud[j+1]/r-3,z=(cloud[j+2]-lateral)/r
    if(Math.abs(z-6)>Math.min(width*.5,6)-.2||y<1.6||y>8)continue
    const h=(Math.imul(i+seed,0x9e3779b1)>>>0)/4294967296
    const radius=dropRadius(type,cloud[j+6],h)
    if(!radius)continue
    points[n++]=x;points[n++]=-z;points[n++]=y
    points[n++]=radius
    points[n++]=cloud[j+3];points[n++]=-cloud[j+5];points[n++]=cloud[j+4];points[n++]=type>=3?0:type
  }
  return points.subarray(0,n)
}
function write(fd,array){
  const bytes=Buffer.from(array.buffer,array.byteOffset,array.byteLength)
  for(let n=0;n<bytes.length;)n+=writeSync(fd,bytes,n,bytes.length-n)
}
function exportFrame(raw,field,f,cloud){
  const volume=refine(raw,field.bytes,field.mass,field.origin,field.lateral)
  const camera=eye(volume,field,f)
  const {vertices,indices,drops}=waveMesh(volume,r,width,field,f,wings)
  fair(vertices,indices,r)
  const points=wings.extend(cloud,drops)
  const header=Buffer.alloc(64)
  header.write('WWF1')
  for(const [i,n] of [f,vertices.length/8,indices.length/3,points.length/8,r,field.origin,field.lateral].entries())
    header.writeInt32LE(n,4+i*4)
  for(const [i,x] of camera.entries())header.writeFloatLE(x,32+i*4)
  const path=join(out,String(f).padStart(5,'0')+'.wwf')
  const fd=openSync(path+'.part','w')
  try{
    for(const a of [header,vertices,indices,points])write(fd,a)
  }finally{closeSync(fd)}
  renameSync(path+'.part',path)
  console.log(f,vertices.length/8,indices.length/3,points.length/8,drops.length/8,camera,process.memoryUsage().rss)
}
for(let f=24;f<=last;f++){
  const raw=rawFrame(join(input,f+'.raw'))
  const field=reconstruct(raw,f)
  if(f<first-16)continue
  const cloud=spray(field)
  wings.save(field,f,cloud)
  if(f>=first)exportFrame(raw,field,f,cloud)
}
