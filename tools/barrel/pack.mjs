import {fineSurface,previewVolume} from './surface.mjs'
import {readFileSync,writeFileSync,appendFileSync,renameSync} from 'node:fs'
import {availableParallelism} from 'node:os'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {gzipSync} from 'node:zlib'
import {rawFrame} from './raw.mjs'
import {reconstruction} from './reconstruct.mjs'

if(!isMainThread){
  const {r,width,preview}=workerData
  const refine=fineSurface(r,width)
  parentPort.on('message',({path,bytes,spray,origin,lateral,mass})=>{
    const volume=refine(rawFrame(path),bytes,mass,origin,lateral)
    const chunk=preview?
      gzipSync(Buffer.concat([previewVolume(volume,r,bytes),spray.subarray(0,7200)]),{level:9}):
      gzipSync(Buffer.concat([volume,spray]),{level:2})
    parentPort.postMessage(chunk,[chunk.buffer])
  })
}else{
  const [directory,file,first='30',last='78']=process.argv.slice(2)
  if(!file||!Number.isInteger(+first)||!Number.isInteger(+last)||+first<24||+last<+first)
    throw Error('Usage: node tools/barrel/pack.mjs directory output.wbc firstFrame lastFrame')
  const {r,seed,version,width=16}=JSON.parse(readFileSync(directory+'/config.json'))
  if(version!==2)throw Error('Incompatible checkpoint version')
  const preview=process.argv.includes('--preview'),scale=preview?1:2
  const reconstruct=reconstruction(r,seed,width)
  const temp=file+'.part'
  const header=Buffer.alloc(16)
  header.write('WBC1')
  header.writeUInt32LE(scale*r,4)
  header.writeUInt32LE(+first,8)
  header.writeUInt32LE(+last-first+1,12)
  writeFileSync(temp,header)
  const limit=r>20?1:r>16?2:4
  const threads=Number(process.env.WATERY_WORKERS??Math.min(limit,Math.max(1,availableParallelism()-1)))
  if(!Number.isInteger(threads)||threads<1||threads>16)throw Error('Invalid WATERY_WORKERS')
  const workers=Array.from({length:Math.min(threads,last-first+1)},()=>
    new Worker(new URL(import.meta.url),{workerData:{r,width,preview}}))
  const pending=[]
  // One outstanding frame per worker. Write in time order even when a
  // later frame compresses first. Preserve the secondary state on main.
  async function flush(){
    const {result,f,active,origin,lateral}=pending.shift()
    const {chunk,error}=await result
    if(error)throw error
    const info=Buffer.alloc(8)
    info.writeUInt32LE(chunk.length)
    info.writeInt16LE(scale*origin,4)
    info.writeInt16LE(scale*lateral,6)
    appendFileSync(temp,info)
    appendFileSync(temp,chunk)
    if(f%4===0)console.log(f,active,chunk.length)
  }
  try{
    for(let f=24;f<=+last;f++){
      const path=directory+'/'+f+'.raw'
      const {bytes,spray,origin,lateral,active,mass}=reconstruct(rawFrame(path),f)
      if(f<+first)continue
      if(pending.length===workers.length)await flush()
      const worker=workers[(f-first)%workers.length]
      const result=new Promise(resolve=>{
        const fail=error=>resolve({error})
        worker.once('error',fail)
        worker.once('message',chunk=>{
          worker.off('error',fail)
          resolve({chunk})
        })
        worker.postMessage({path,bytes,spray,origin,lateral,mass})
      })
      pending.push({result,f,active,origin,lateral})
    }
    while(pending.length)await flush()
    renameSync(temp,file)
  }finally{await Promise.all(workers.map(w=>w.terminate()))}
}
