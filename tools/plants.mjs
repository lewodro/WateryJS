// Optional asset rebuild with Node 24 and a local checkout of WeedsJS
// 402008b3 for the banks, getLagoonPlan for --lagoon and the reef forms below for --reef.
// No renderer or npm dependency on the vegetation system at runtime.
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { writeFile, copyFile } from 'node:fs/promises'
import { species } from '../demo/plants.js'
import { createSite } from '../demo/lagoon/site.js'
import { reefForms } from '../demo/lagoon/bed.js'
const root=resolve(process.argv[2])
const three=import.meta.resolve('three')
registerHooks({resolve(id,ctx,next) {
  if (id==='three') return {shortCircuit:true,url:three}
  return next(id,ctx)
}})
const {getPlantData,getLagoonPlan,plantCatalog}=await import(pathToFileURL(resolve(root,'src/geometry.js')))
const chunks=[]
function pack(name,lod,options) {
  const {attributes:a,index}=getPlantData(name,{lod,...options})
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
  return a.uv
}
const reef=process.argv.includes('--reef')
if(reef||process.argv.includes('--lagoon')){
  // Local coordinates survive different wave seeds. Runtime placement
  // evaluates the actual bed again before accepting a root.
  const site=createSite()
  const plan=getLagoonPlan(reef?{
    biome:'reef',seed:236,extent:6.8,center:[0,-4],density:1.55,
    channelAt:(x,z)=>Math.abs(x-.84*Math.sin(z*1.14)-.21*Math.sin(z*2.7+.3)+.18*Math.cos(2.4*x+z))-.062,
    flowAt:(x,z)=>.25+.23*Math.sin(x*1.21+z*.63),
    densityAt:(x,z)=>Math.min(1,(6.8-Math.hypot(x,.93*(z+4.1)))*.91)
  }:{
    seed:236,extent:7,center:[0,-4],density:1.13,heightAt:site.height,
    channelAt:(x,z)=>Math.abs(x+.38-.47*Math.sin(z*1.52)-.21*Math.cos(z*2.35)-z*.055)-.117,
    flowAt:(x,z)=>.4+.22*Math.sin(x*1.21+z*.63),
    densityAt:(x,z)=>Math.min(1,7-Math.max(Math.abs(x),Math.abs(z+4)))
  })
  if(reef&&(!plantCatalog.antlerAlga||!plantCatalog.cushionSponge)){
    throw Error('The reef requires a WeedsJS checkout with antlerAlga and cushionSponge')
  }
  const beds=Object.entries(plan.roots)
  chunks.push(Buffer.from([reef?2:1,beds.length]))
  for(const [kind,roots] of beds){
    // Retain the colony positions while changing the low red silhouette.
    const name=reef?({reefRose:'antlerAlga',scrollAlga:'cushionSponge'}[kind]??kind):kind
    const header=Buffer.alloc(10)
    const {height,flex}=plantCatalog[name].profile
    header.writeUInt16LE(roots.length);header.writeFloatLE(height,2);header.writeFloatLE(flex,6)
    chunks.push(header)
    const options={seed:0,maturity:reef?.36:.48}
    pack(name,'near',options)
    pack(name,'mid',options)
    const uv=pack(name,'stand',options)
    if(reef){
      const form=Math.max(0,reefForms.indexOf(name))
      chunks.push(Buffer.from([form,0]))
      if(form)chunks.push(Buffer.from(Uint8Array.from(uv,v=>Math.round(v*255))))
    }
    const data=Buffer.alloc(8*roots.length)
    let offset=0
    for(const {x,z,scale,yaw,vigor,exposure} of roots){
      data.writeInt16LE(Math.round(x*1024),offset)
      data.writeInt16LE(Math.round(z*1024),offset+2)
      data[offset+4]=Math.min(255,Math.round(scale*128))
      data[offset+5]=Math.round(yaw*128/Math.PI)&255
      data[offset+6]=Math.round(vigor*255)
      data[offset+7]=Math.round(exposure*255)
      offset+=8
    }
    chunks.push(data)
  }
  const bytes=Buffer.concat(chunks)
  await writeFile(reef?'demo/land/reef.bin':'demo/land/lagoon.bin',bytes)
  console.log(reef?'Reef':'Lagoon',bytes.length,'bytes')
}else{
  for(const [name,lod] of Object.entries(species))pack(name,lod,{seed:319,maturity:.61,growth:1,wetness:.21})
  await writeFile('demo/land/plants.bin',Buffer.concat(chunks))
}
await copyFile(resolve(root,'LICENSE'),'demo/land/WeedsJS.txt')
