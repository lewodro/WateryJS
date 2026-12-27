import {readBed} from './bed.mjs'
import {Worker,isMainThread,workerData} from 'node:worker_threads'
import {mkdirSync,writeFileSync,readFileSync,renameSync,existsSync} from 'node:fs'
import {simulation} from './flip.mjs'

const [directory,resolution='3',seed='6138',end='80']=process.argv.slice(2)
function atomic(path,data){
  writeFileSync(path+'.part',data)
  renameSync(path+'.part',path)
}
if(isMainThread){
  const r=Number(resolution)
  if(!directory||!Number.isInteger(r)||r<2||r>12||!Number.isInteger(+seed)||!Number.isInteger(+end)||+end<0)
    throw Error('Usage: node tools/barrel/bake.mjs directory cellsPerMetre seed lastFrame')
  mkdirSync(directory,{recursive:true})
  const config={r,seed:+seed,version:2,bed:readBed()}
  const manifest=directory+'/config.json'
  if(existsSync(manifest)&&readFileSync(manifest,'utf8')!==JSON.stringify(config))throw Error('Use a new directory for changed parameters')
  atomic(manifest,JSON.stringify(config))
  new Worker(new URL(import.meta.url),{workerData:{...config,directory,end:+end}})
}else{
  const {directory,r,seed,end}=workerData
  const sim=simulation(r,seed,false,{bed:workerData.bed})
  const {particles,pressure,stats}=sim
  const checkpoint=directory+'/state'
  let start=0
  if(existsSync(checkpoint)){
    const b=readFileSync(checkpoint)
    if(b.length!==12+particles.byteLength+pressure.byteLength)throw Error("Invalid checkpoint size")
    start=b.readUInt32LE(0)+1
    stats.peak=b.readDoubleLE(4)
    Buffer.from(particles.buffer).set(b.subarray(12,12+particles.byteLength))
    Buffer.from(pressure.buffer).set(b.subarray(12+particles.byteLength))
  }
  for(let f=start;f<=end;f++){
    if(f)sim.frame()
    if(f>=24)atomic(directory+'/'+f+'.raw',Buffer.from(particles.buffer))
    if(f%8===0||f===end){
      const header=Buffer.alloc(12)
      header.writeUInt32LE(f)
      header.writeDoubleLE(stats.peak,4)
      atomic(checkpoint,Buffer.concat([header,Buffer.from(particles.buffer),Buffer.from(pressure.buffer)]))
      console.log(f,process.uptime().toFixed(2),process.memoryUsage().rss,f?stats:{particles:particles.length/6})
    }
  }
}
