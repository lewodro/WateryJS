// Optional asset rebuild with Node 24 and a local checkout of WeedsJS
// 402008b3d6c0963514a0c50bf97635c78f50a1da. No renderer or npm dependency
// on the vegetation system at runtime.
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { writeFile, copyFile } from 'node:fs/promises'
import { species } from '../demo/plants.js'
const root=resolve(process.argv[2])
const three=import.meta.resolve('three')
registerHooks({resolve(id,ctx,next) {
  if (id==='three') return {shortCircuit:true,url:three}
  return next(id,ctx)
}})
const {getPlantData}=await import(pathToFileURL(resolve(root,'src/geometry.js')))
const chunks=[]
for (const [name,lod] of Object.entries(species)) {
  const {attributes:a,index}=getPlantData(name,{seed:319,lod,maturity:0.61,growth:1,wetness:0.21})
  const count=a.position.length/3
  if (count>65535 || !count) throw Error(name)
  const p=new Int16Array(count*3), n=new Int8Array(count*3), c=new Uint8Array(count*3)
  for(let i=0;i<p.length;i++){
    p[i]=Math.round(a.position[i]*16000)
    n[i]=Math.round(a.normal[i]*127)
    c[i]=Math.round(Math.sqrt(Math.min(1,Math.max(0,a.color[i])))*255)
  }
  console.log(name,count,index.length/3)
  for(const a of [new Uint32Array([count,index.length]),p,n,c,new Uint16Array(index)])
    chunks.push(Buffer.from(a.buffer))
}
await writeFile('demo/land/plants.bin',Buffer.concat(chunks))
await copyFile(resolve(root,'LICENSE'),'demo/land/WeedsJS.txt')
