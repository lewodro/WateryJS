// Optional asset rebuild with Node 24 and a local checkout of WeedsJS
// 402008b3 for the banks. Use getLagoonPlan for --lagoon, --reef
// and --garden. Only the reef is shared with the beach scene.
// No renderer or npm dependency on the vegetation system at runtime.
import { Vector3 } from 'three'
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
const {getPlantData,getPlantMap,getLagoonPlan,plantCatalog}=await import(pathToFileURL(resolve(root,'src/geometry.js')))
// Round the foreground bulbs once at export. Only edges with both ends
// above the stalks are split. Adjacent faces reuse the same tangent-aware
// midpoint, including the triangles across the cutoff.
function roundTips({attributes:a,index}){
  const p=Array.from(a.position),n=Array.from(a.normal),c=Array.from(a.color)
  const edges=new Map(),out=[]
  const high=i=>p[3*i+1]>.076
  function middle(i,j){
    const key=Math.min(i,j)*65536+Math.max(i,j)
    if(edges.has(key))return edges.get(key)
    const k=p.length/3,ia=i*3,ib=j*3
    const u=new Vector3().fromArray(p,ia),v=new Vector3().fromArray(p,ib)
    const x=new Vector3().fromArray(n,ia),y=new Vector3().fromArray(n,ib)
    const edge=v.clone().sub(u)
    u.lerp(v,.5).addScaledVector(x,-.125*edge.dot(x)).addScaledVector(y,.125*edge.dot(y)).toArray(p,3*k)
    x.add(y).normalize().toArray(n,3*k)
    for(let d=0;d<3;d++)c.push((c[ia+d]+c[ib+d])*.5)
    edges.set(key,k)
    return k
  }
  for(let t=0;t<index.length;t+=3){
    let i=index[t],j=index[t+1],k=index[t+2]
    const count=Number(high(i))+Number(high(j))+Number(high(k))
    if(count<2)out.push(i,j,k)
    else if(count===2){
      if(!high(i))[i,j,k]=[j,k,i]
      else if(!high(j))[i,j,k]=[k,i,j]
      const x=middle(i,j)
      out.push(i,x,k,x,j,k)
    }else{
      const x=middle(i,j),y=middle(j,k),z=middle(k,i)
      out.push(i,x,z,x,j,y,z,y,k,x,y,z)
    }
  }
  return {attributes:{position:p,normal:n,color:c},index:out}
}
const chunks=[]
function pack(name,lod,options,target=chunks) {
  const shape=getPlantData(name,{lod,...options})
  const {attributes:a,index}=name==='seaAnemone'&&lod==='near'?roundTips(shape):shape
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
    target.push(Buffer.from(a.buffer))
  return a.uv
}
const reef=process.argv.includes('--reef'), garden=process.argv.includes('--garden')
if(garden&&(!plantCatalog.seaStar||!plantCatalog.seaCucumber||!plantCatalog.seaAnemone))
  throw Error('The coral garden needs a WeedsJS checkout with reef animals')
if(garden||reef||process.argv.includes('--lagoon')){
  // Local coordinates survive different wave seeds. Runtime placement
  // evaluates the actual bed again before accepting a root.
  const site=createSite()
  const plan=getLagoonPlan(garden?{
    biome:'coralGarden',seed:7893,extent:6.8,center:[0,-4],density:1.55,
    channelAt:(x,z)=>Math.abs(x-.36*Math.sin(z*1.9)-.13*Math.cos(z*2.9)+.09*z)-.067,
    flowAt:(x,z)=>.39+.22*Math.sin(x*1.21+z*.63),
    densityAt:(x,z)=>Math.min(1,(6.8-Math.hypot(x,.93*(z+4.1)))*.91)
  }:reef?{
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
  // Fit the entire channel to the terrace west of the survey stone.
  // Keep the relative positions of all the colonies intact.
  const offsetX=garden?-.92:0
  const beds=Object.entries(plan.roots)
  const shells=[]
  let mask=0
  chunks.push(Buffer.from([reef?2:1,beds.length]))
  for(const [i,[kind,roots]] of beds.entries()){
    // Retain the colony positions while changing the low red silhouette.
    const name=reef?({reefRose:'antlerAlga',scrollAlga:'cushionSponge'}[kind]??kind):kind
    const header=Buffer.alloc(10)
    const {height,flex}=plantCatalog[name].profile
    header.writeUInt16LE(roots.length);header.writeFloatLE(height,2);header.writeFloatLE(flex,6)
    chunks.push(header)
    const options={seed:0,maturity:reef?.36:.48}
    if(garden){
      options.variant=name==='seaAnemone'?1:name==='seaStar'?2:0
      options.maturity=name==='seaStar'?.09:name==='seaAnemone'?.19:.44
      if(plantCatalog[name].lods.includes('macro')){
        if(i>=16)throw Error('Too many garden beds')
        mask|=1<<i
        pack(name,'macro',options,shells)
      }
    }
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
      data.writeInt16LE(Math.round((x+offsetX)*1024),offset)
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
  const id=garden?'garden':reef?'reef':'lagoon'
  await writeFile('demo/land/'+id+'.bin',bytes)
  console.log(id,bytes.length,'bytes')
  if(garden){
    // A bit per bed. The close-ups reuse the normal pack's roots and colours.
    const map=getPlantMap('reefSkin')
    const header=Buffer.from(new Uint16Array([1,mask,map.width,map.height]).buffer)
    const detail=Buffer.concat([header,...shells,Buffer.from(map.data)])
    await writeFile('demo/land/corals.bin',detail)
    console.log('corals',detail.length,'bytes')
  }
}else if(process.argv.includes('--banks-close')){
  for(const [name,lod] of Object.entries(species))if(lod<2)pack(name,'near',{seed:319,maturity:.61,growth:1,wetness:.21})
  await writeFile('demo/land/banks.bin',Buffer.concat(chunks))
}else{
  for(const [name,lod] of Object.entries(species))pack(name,lod,{seed:319,maturity:.61,growth:1,wetness:.21})
  await writeFile('demo/land/plants.bin',Buffer.concat(chunks))
}
await copyFile(resolve(root,'LICENSE'),'demo/land/WeedsJS.txt')
