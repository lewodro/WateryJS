import { chromium } from 'playwright'
import { createServer } from 'vite'
import { spawnSync } from 'node:child_process'
import { copyFile, mkdir, rm } from 'node:fs/promises'

// Films promo/WateryJS-Launch.mp4 again from the running lab. The soundtrack
// is taken from the film that is already there, so every cut keeps its frame.
// node tools/trailer.mjs [draft]   needs ffmpeg on the path.
const draft=process.argv.includes('draft')
const film='promo/WateryJS-Launch.mp4', work='test-results/trailer'
const total=900, every=draft?10:1, [width,height]=draft?[640,360]:[1920,1080]
// query, first second, frames at 60 fps, camera move over the shot.
const shots=[
  ['examples/lab.html?capture&opening',.6,102],
  ['?scene=rapids&env=original',3.2,60,m=>[53,[.015-.42*m,.385+.32*m,1.52-1.04*m],[.04,-.075,-.48-.65*m]]],
  ['?study=offshore&view=bow',9.15,99],
  ['?scene=shore&study=barrel&view=ride',1.95,59],
  ['?study=freeze&view=step',1.35,70],
  ['?scene=falls&study=plunge&view=long&env=original',.9,60],
  ['examples/lab.html?capture',7.55,55],
  ['?scene=lake&view=snell&env=original',2.05,395],
]
const title=724
if(shots.reduce((n,s)=>n+s[2],0)!==total)throw new Error('The shots must fill the soundtrack')

const card=f=>{
  let node=document.querySelector('#card')
  if(!node){
    node=document.body.appendChild(document.createElement('div'))
    node.id='card'
    const u=innerHeight/1080
    node.innerHTML=`<div style="position:fixed;inset:0;background:radial-gradient(circle at 50% 47%,#120a2e99,#120a2e4d 60%,#120a2e33)"></div>
      <div style="position:fixed;inset:0;display:grid;place-content:center;justify-items:center;text-align:center;color:#fffcf6;font-family:'Segoe UI',system-ui,sans-serif;text-shadow:0 ${5*u}px ${22*u}px #0004">
      <svg style="width:${130*u}px;height:${74*u}px;margin-bottom:${14*u}px;stroke:#b9fff0;stroke-width:7" viewBox="-65 -34 130 74" fill="none" stroke="#b9fff0" stroke-width="7">${[0,1,2].map(j=>{const s=-62+j*4,y=-11+j*16;return `<path d="M${s} ${y}C${s+20} ${y+18} ${s+29} ${y+14} 0 ${y-1}S40 ${y-19} ${62-j*4} ${y-4}"/>`}).join('')}</svg>
      <b style="font-size:${167*u}px;line-height:1.15;font-weight:650;letter-spacing:${-9*u}px">WateryJS</b>
      <span id="link" style="font-size:${40*u}px;margin-top:${10*u}px;color:#b9fff0">github.com/<b style="color:#fffcf6;font-weight:600">maxliebscher/WateryJS</b></span></div>`
  }
  const ease=(a,b)=>{const x=Math.max(0,Math.min(1,(f-a)/(b-a)));return x*x*(3-2*x)}
  node.style.opacity=ease(0,33)
  node.querySelector('#link').style.opacity=ease(26,56)
}

await rm(work,{recursive:true,force:true})
await mkdir(work,{recursive:true})
const server=await createServer({logLevel:'error',cacheDir:work+'/.vite',server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL??'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu']})
let frame=0
for(const [query,start,count,move] of shots){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.on('pageerror',e=>console.error(query,e.message))
  await page.goto(server.resolvedUrls.local[0]+query+'&gpu&frame=0&dpr=1')
  await page.waitForFunction(()=>window.ready||window.failure,null,{timeout:180000})
  const failure=await page.evaluate(()=>window.failure&&String(window.failure))
  if(failure)throw new Error(query+' '+failure)
  await page.addStyleTag({content:'body *:not(canvas):not(:has(canvas)):not(#card,#card *){visibility:hidden!important}'})
  // Run every step up to the first frame, or the water starts from rest.
  const first=Math.round(start*60)
  let step=0
  for(let k=0;k<count;k++,frame++){
    if(frame%every)continue
    const pose=move?.(k/Math.max(1,count-1))
    await page.evaluate(async([from,last,pose])=>{
      for(let i=from;i<=last;i++){if(i%20===0)await new Promise(requestAnimationFrame);window.renderAt(i/60)}
      if(pose){const {camera}=window.study;camera.fov=pose[0];camera.updateProjectionMatrix();window.study.look(pose[1],pose[2],last/60)}
    },[step,first+k,pose])
    step=first+k+1
    if(frame>=title)await page.evaluate(card,frame-title)
    await page.screenshot({path:`${work}/${String(Math.floor(frame/every)).padStart(4,'0')}.png`})
  }
  await page.close()
  console.log(query,count)
}
await browser.close()
await server.close()
const out=draft?work+'/draft.mp4':work+'/film.mp4'
const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate',String(60/every),'-i',work+'/%04d.png','-i',film,
  '-map','0:v','-map','1:a','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=t=out:st=14.6:d=0.4',
  '-c:v','libx264','-preset','slow','-crf','19','-maxrate','20M','-bufsize','36M','-r','60','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-c:a','copy','-movflags','+faststart','-metadata','title=WateryJS',out],{stdio:'inherit'})
if(r.status)throw new Error('ffmpeg failed')
if(!draft)await copyFile(out,film)
