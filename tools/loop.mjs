import { chromium } from 'playwright'
import { createServer } from 'vite'
import { spawnSync } from 'node:child_process'
import { mkdir, rm } from 'node:fs/promises'

// Films the README loop and its still gallery from the running lab.
// node tools/loop.mjs [draft]   needs ffmpeg with libwebp on the path.
const draft=process.argv.includes('draft')
const fps=15, work='test-results/loop'
const loop=[
  ['examples/lab.html?capture&water=lagoon&orbit=.5',4,1.7],
  ['?scene=rapids&env=original',3.2,1.6],
  ['?scene=shore&study=barrel&view=ride',1,1.6],
  ['?study=offshore&view=bow',8.9,1.8],
  ['?scene=falls&study=plunge&view=long&env=original',3,1.5],
  ['?study=freeze&view=step',2,1.5],
  ['?study=swash&view=cove',11.6,1.8],
  ['?scene=lake&env=original',3,3.2,'title'],
]
const stills=[
  ['rapids','?scene=rapids&env=original',3.6],
  ['eddy','?scene=creek&view=eddy&env=original',4],
  ['falls','?scene=falls&study=plunge&view=long&env=original',3.4],
  ['snell','?scene=lake&view=snell&env=original',4],
  ['breaker','?scene=shore&study=barrel&view=ride',2],
  ['ice','?study=freeze&view=step',3.3],
]
await rm(work,{recursive:true,force:true})
await mkdir(work,{recursive:true})
const server=await createServer({logLevel:'error',cacheDir:work+'/.vite',server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL??'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu']})

async function open(query,width,height){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.on('pageerror',e=>console.error(query,e.message))
  await page.goto(server.resolvedUrls.local[0]+query+'&gpu&frame=0&dpr=1')
  await page.waitForFunction(()=>window.ready||window.failure,null,{timeout:180000})
  const failure=await page.evaluate(()=>window.failure&&String(window.failure))
  if(failure)throw new Error(query+' '+failure)
  // Only the picture stays; the canvas keeps its own size.
  await page.addStyleTag({content:'body *:not(canvas):not(:has(canvas)):not(#card,#card *){visibility:hidden!important}'})
  let step=0
  const to=t=>page.evaluate(async([from,last])=>{
    for(let i=from;i<=last;i++){if(i%20===0)await new Promise(requestAnimationFrame);window.renderAt(i/60)}
  },[step,step=Math.round(t*60)]).then(()=>{step++})
  return {page,to}
}
const card=opacity=>{
  let node=document.querySelector('#card')
  if(!node){
    node=document.body.appendChild(document.createElement('div'))
    node.id='card'
    node.style.cssText='position:fixed;inset:0;z-index:99;display:grid;place-content:center;text-align:center;color:#fff;background:#1c0d3344;font:700 62px "Segoe UI",system-ui,sans-serif;letter-spacing:-1px'
    node.innerHTML='WateryJS<div style="font-size:20px;font-weight:600;letter-spacing:0;margin-top:6px">github.com/maxliebscher/WateryJS</div>'
  }
  node.style.opacity=opacity
}
let frame=0
for(const [query,start,seconds,title] of loop){
  const {page,to}=await open(query,832,468)
  const count=Math.round(seconds*(draft?3:fps))
  for(let k=0;k<count;k++){
    const t=k/count*seconds
    await to(start+t)
    if(title)await page.evaluate(card,Math.min(1,Math.max(0,(t-1.1)/.5)))
    await page.screenshot({path:`${work}/${String(frame++).padStart(4,'0')}.png`})
  }
  await page.close()
  console.log(query,count)
}
for(const [name,query,t] of stills){
  const {page,to}=await open(query,1728,972)
  await to(t)
  await page.screenshot({path:`${work}/${name}.png`})
  await page.close()
}
await browser.close()
await server.close()
if(!draft){
  const ff=(...args)=>{const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});if(r.status)throw new Error('ffmpeg failed')}
  ff('-framerate',String(fps),'-i',work+'/%04d.png','-c:v','libwebp_anim','-quality','72','-compression_level','6','-loop','0','docs/media/launch.webp')
  ff('-i',work+'/0012.png','-q:v','3','docs/media/launch.jpg')
  for(const [name] of stills)ff('-i',`${work}/${name}.png`,'-vf','scale=864:486:flags=lanczos','-quality','84','docs/media/'+name+'.webp')
}
