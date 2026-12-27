import {readBed} from './bed.mjs'
import {launch} from './browser.mjs'
import {createServer} from 'node:http'
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync,createReadStream,appendFileSync,statSync} from 'node:fs'
import {simulation} from './flip.mjs'
import {prepare} from './device.mjs'

const [directory,resolution='3',seed='6138',last='80',crest='16']=process.argv.slice(2).filter(arg=>arg!=='--software')
const r=+resolution,width=+crest,end=+last
const software=process.argv.includes('--software')
if(!directory||![r,width,end,+seed].every(Number.isInteger)||r<2||r>24||width<3||width>16||end<0||end>80)
  throw Error('Usage: node tools/barrel/gpu.mjs directory cellsPerMetre seed lastFrame width [--software]')
if(r**3*width>52000)throw Error('Shorten the crest to keep the particle binding below 1 GiB')
const bed=readBed()
const config=JSON.stringify({bed,r,seed:+seed,width,version:2,solver:'gpu2'})
mkdirSync(directory,{recursive:true})
const manifest=directory+'/config.json'
if(existsSync(manifest)&&readFileSync(manifest,'utf8')!==config)throw Error('Different bake in directory')
writeFileSync(manifest,config)
const checkpoint=directory+'/gpu.json'
const state=existsSync(checkpoint)?JSON.parse(readFileSync(checkpoint)):{frame:0,peak:0}
const {nx,ny,nz,particles,bottom}=simulation(r,+seed,false,{width,initialOnly:true,bed})
const np=particles.length/6
const capacity=Math.min(nx*ny*nz+1,Math.ceil(np/8*(1.85+5/r))+1024)
const temp=directory+'/output.part'
if(state.frame&&statSync(directory+'/'+state.frame+'.raw').size!==particles.byteLength)
  throw Error('Invalid GPU checkpoint length')
let writing=false
const server=createServer((req,res)=>{
  if(req.headers.host!=='127.0.0.1:'+server.address().port){res.writeHead(403).end();return}
  if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<link rel="icon" href="data:,">');return}
  if(req.url==='/bed'){res.end(Buffer.from(bottom.buffer));return}
  if(req.url==='/particles'){
    if(state.frame)createReadStream(directory+'/'+state.frame+'.raw').pipe(res)
    else res.end(Buffer.from(particles.buffer))
    return
  }
  if(req.url==='/output'&&writing&&req.method==='POST'&&req.headers.origin===origin){
    req.on('data',data=>appendFileSync(temp,data))
    req.on('end',()=>res.end())
    return
  }
  res.writeHead(404).end()
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const origin='http://127.0.0.1:'+server.address().port
let browser
try{
  browser=await launch(software)
  const page=await browser.newPage()
  page.on('console',m=>console.log(m.text().slice(0,500)))
  await page.goto(origin)
  const source=readFileSync(new URL('./compute.wgsl',import.meta.url),'utf8')
  console.log(await page.evaluate(prepare,{nx,ny,nz,np,capacity,r,source,software}))
  for(let f=state.frame+1;f<=end;f++){
    const result=await page.evaluate(peak=>window.advance(peak),state.peak)
    state.peak=result.peak
    console.log(f,process.uptime().toFixed(2),JSON.stringify(result))
    if(f>=24||f===end||f%8===0){
      writing=true
      writeFileSync(temp,'')
      await page.evaluate(()=>window.download())
      writing=false
      if(statSync(temp).size!==particles.byteLength)throw Error('Partial GPU output')
      renameSync(temp,directory+'/'+f+'.raw')
      state.frame=f
      writeFileSync(checkpoint+'.part',JSON.stringify(state))
      renameSync(checkpoint+'.part',checkpoint)
    }
  }
}finally{
  await browser?.close()
  server.close()
}
