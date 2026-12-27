import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync,openSync,closeSync,writeSync} from 'node:fs'
import {join} from 'node:path'
import {rawFrame} from '../barrel/raw.mjs'
import {reconstruction} from '../barrel/reconstruct.mjs'
import {whitewater} from './whitewater.mjs'

const [input,out,start='47',end='76',limit='8000000']=process.argv.slice(2)
const first=+start,last=+end,capacity=+limit
if(!out||![first,last,capacity].every(Number.isInteger)||first<24||last<first||last>80||capacity<1||capacity>20000000)
  throw Error('Usage: node tools/film/impact.mjs rawDir exportDir first last particleLimit')
const meta=JSON.parse(readFileSync(join(input,'config.json')))
const {r,width=16,seed}=meta
if(meta.version!==2||!Number.isInteger(r)||r<2||r>24)throw Error('Invalid raw config')
mkdirSync(out,{recursive:true})
const manifest=join(out,'impact.json')
const identity=JSON.stringify({...meta,capacity,pass:meta.peel?6:4})
if(existsSync(manifest)&&readFileSync(manifest,'utf8')!==identity)throw Error('Different impact run in directory')
writeFileSync(manifest,identity)
const pilot=reconstruction(r,seed,width,false,true)
const spray=whitewater(meta,capacity)
const checkpoint=join(out,'impact.state')
function atomic(path,arrays){
  const fd=openSync(path+'.part','w')
  try{
    for(const a of arrays){
      const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength)
      for(let i=0;i<b.length;)i+=writeSync(fd,b,i,b.length-i)
    }
  }finally{closeSync(fd)}
  renameSync(path+'.part',path)
}
let begin=24
if(existsSync(checkpoint)){
  const b=readFileSync(checkpoint)
  const pending=b.readUInt32LE(4)+1
  if(b.toString('ascii',0,4)!=='WWS2'||pending<25||pending>81)throw Error('Invalid state')
  let resume=pending<=last+1
  for(let f=first;f<pending&&resume;f++)resume=existsSync(join(out,String(f).padStart(5,'0')+'.wwa'))
  if(resume){
    begin=pending
    let pos=16
    for(const h of pilot.history){
      h.set(new Float32Array(b.buffer,b.byteOffset+pos,h.length))
      pos+=h.byteLength
    }
    const count=b.readUInt32LE(12)
    if(pos+count*(spray.ids?48:44)!==b.length)throw Error('Incomplete checkpoint')
    if(spray.ids)spray.ids.set(new Uint32Array(b.buffer,b.byteOffset+pos+count*44,count))
    spray.restore(new Float32Array(b.buffer,b.byteOffset+pos,count*11),b.readUInt32LE(8))
  }
}

// Sweep each parcel over 1/48 second on a 5 cm grid. Keep the two
// phases separate and average the material-space noise by optical mass.
const cells=400*200*240
const mist=new Float32Array(cells),dense=new Float32Array(cells),noise=new Float32Array(cells)
const drops=new Uint16Array(8*Math.min(capacity,4000000))
const histogram=new Uint32Array(4096)
const voxels=new Float32Array(4*cells)
const ids=new Uint32Array(voxels.buffer)
const labels=spray.ids?new Uint32Array(drops.length/8):null
function exportFrame(f,field){
  const p=spray.particles,counts=new Uint32Array(3)
  mist.fill(0);dense.fill(0);noise.fill(0)
  const bits=new Uint32Array(p.buffer,p.byteOffset,p.length)
  function priority(i){
    return Math.imul((labels?spray.ids[i/11]:bits[i+6])^seed,0x9e3779b1)>>>20
  }
  // Keep the same inclusion decision for the lifetime of a labelled
  // parcel. Leave headroom for variance at the four million record cap.
  let threshold=capacity<=4000000?4096:Math.floor(4096*3950000/capacity)
  if(!labels){
    histogram.fill(0)
    for(let i=0;i<p.length;i+=11)if(p[i+8]===0)histogram[priority(i)]++
    let available=drops.length/8
    threshold=0
    while(threshold<histogram.length&&histogram[threshold]<=available)
      available-=histogram[threshold++]
  }
  let n=0
  for(let i=0;i<p.length;i+=11){
    const x=p[i]-field.origin/r,y=p[i+1]-3,z=p[i+2]-field.lateral/r
    if(x<0||x>=20||y<0||y>=10||z<0||z>=12)continue
    const type=p[i+8]
    counts[type]++
    let fade=Math.min(1,6*p[i+7],z*.72,(12-z)*.72,p[i+2]*2,(width-p[i+2])*2)
    if(labels){
      // Fade before the moving window drops an entire row. Coordinates
      // use the continuous window rather than its integer grid origin.
      const along=p[i+2]-Math.min(4,Math.max(0,2+(52-f)*.12))
      const age=f-Math.floor(spray.ids[i/11]/capacity)
      const u=Math.max(0,Math.min(1,(age+.5)/4,6*p[i+7],(Math.min(along,12-along)-.5/r)/1.4))
      fade=u*u*(3-2*u)
    }
    const radius=p[i+6],vx=p[i+3],vy=p[i+4],vz=p[i+5]
    const weight=fade*Math.min(4,radius*1000)
    const core=type===2?.56:type===1?1:Math.min(1,p[i+9]/3)
    const steps=Math.min(7,1+Math.ceil(Math.max(Math.abs(vx),Math.abs(vy),Math.abs(vz))*20/48))
    const water=weight*core/steps,air=type===0?weight*(1-core)/steps:0
    for(let j=0;j<steps;j++){
      const dt=((j+.5)/steps-.5)/48
      const u=Math.floor((x+vx*dt)*20),v=Math.floor((y+vy*dt)*20),w=Math.floor((z+vz*dt)*20)
      if(u<0||u>=400||v<0||v>=200||w<0||w>=240)continue
      const id=u+400*(v+200*w)
      mist[id]+=air
      dense[id]+=water
      noise[id]+=water*p[i+10]
    }
    if(type!==0||priority(i)>=threshold)continue
    if(n>=drops.length)throw Error('Explicit parcel capacity exceeded')
    if(labels)labels[n/8]=spray.ids[i/11]
    drops[n++]=Math.round(x*3000)
    drops[n++]=Math.round(y*3000)
    drops[n++]=Math.round(z*3000)
    drops[n++]=Math.round(radius*Math.sqrt(fade)*1e6)
    for(let j=3;j<=5;j++)drops[n++]=Math.max(0,Math.min(65535,32768+Math.round(p[i+j]*512)))
    drops[n++]=Math.round((1+p[i+10])*32767)
  }
  let m=0
  for(let i=0;i<cells;i++)if(mist[i]+dense[i]>0){
    ids[m++]=i
    voxels[m++]=mist[i]*8000000/capacity
    voxels[m++]=dense[i]*8000000/capacity
    voxels[m++]=dense[i]?noise[i]/dense[i]:0
  }
  const header=Buffer.alloc(64)
  header.write('WWA4')
  for(const [i,x] of [f,m/4,n/8,...counts,r,capacity,seed>>>0].entries())header.writeUInt32LE(x,4+i*4)
  header.writeInt32LE(field.origin,40);header.writeInt32LE(field.lateral,44)
  const arrays=[header,voxels.subarray(0,m),drops.subarray(0,n)]
  if(labels){
    header.write('ID32',48)
    header.write('AGE1',52)
    arrays.push(labels.subarray(0,n/8))
  }
  atomic(join(out,String(f).padStart(5,'0')+'.wwa'),arrays)
  return Array.from(counts)
}
for(let f=begin;f<=last;f++){
  const field=pilot(rawFrame(join(input,f+'.raw')),f)
  const stats=spray.advance(field,f)
  const counts=f>=first?exportFrame(f,field):[]
  if(f%8===0||f===last){
    const header=Buffer.alloc(16)
    header.write('WWS2');header.writeUInt32LE(f,4)
    header.writeUInt32LE(spray.state,8);header.writeUInt32LE(stats.count,12)
    atomic(checkpoint,[header,...pilot.history,spray.particles,...(spray.ids?[spray.ids.subarray(0,stats.count)]:[])])
  }
  console.log(f,stats.count,stats.born,stats.expired,...counts,process.uptime().toFixed(2),process.resourceUsage().maxRSS)
}
