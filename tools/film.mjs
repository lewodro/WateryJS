import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { renderWaterSound } from '../src/sound.js'
import assert from 'node:assert/strict'

const base=process.argv[2] ?? 'http://127.0.0.1:4173/'
// One move down through the creek, a cut under the surface, then a rise
// through the evening lake. Use exactly the live camera and composite.
function ease(a,b,x) {
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return u*u*(3-2*u)
}
const cut=218
function shot(i){
  const lake=i>=cut, s=lake?(i-cut)/(419-cut):i/(cut-1)
  const scene=lake?'lake':'creek'
  const t=(lake?1.09:.48)+(lake?i-cut:i)/60
  const x=lake?2.45+.145*s:-.40+.536*ease(.035,.76,s)
  const z=lake?2.32+.31*s:.14+.93*ease(.0,.82,s)
  const y=lake?-.39*(1-ease(.07,.55,s))-.045+.095*ease(.31,.82,s)+.31*ease(.71,1.1,s):
    .222*(1-ease(.065,.61,s))+.025-.056*ease(.39,.816,s)-.165*ease(.72,1.045,s)
  const pitch=lake?.917*(1-ease(.068,.58,s))+.011-.154*ease(.685,1.03,s):
    -.31*(1-ease(.093,.583,s))+.009-.152*ease(.712,.988,s)
  const yaw=lake?-.133+.144*s+.147*ease(.68,1.1,s):-.808*(1-ease(.045,.65,s))+.047*s
  return {scene,t,eye:[x,y,z],target:[x+Math.sin(yaw)*Math.cos(pitch),y+Math.sin(pitch),z-Math.cos(yaw)*Math.cos(pitch)]}
}
const events=[{time:cut/60,current:.075,wind:.56,gain:.81},{time:6.86,gain:0}]
for(let i=0;i<420;i++)events.push({time:i/60,submerged:ease(-.045,.056,-shot(i).eye[1])})
const [l,r]=renderWaterSound({seed:6138,gain:.72,current:.42,wind:.18,duration:7,sampleRate:48000,events})
const pcm=new Float32Array(2*l.length)
for(let i=0;i<l.length;i++){
  const fade=Math.min(1,i/1200,(l.length-i)/2400)
  pcm[i*2]=l[i]*fade
  pcm[i*2+1]=r[i]*fade
}
await mkdir('test-results',{recursive:true})
await mkdir('media',{recursive:true})
await writeFile('test-results/water.f32',new Uint8Array(pcm.buffer))
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL ?? 'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu']})
const ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','60','-vcodec','png','-i','pipe:0',
  '-f','f32le','-ar','48000','-ac','2','-i','test-results/water.f32',
  '-vf','format=gbrp,zscale=primariesin=709:transferin=iec61966-2-1:matrixin=gbr:rangein=full:primaries=709:transfer=709:matrix=709:range=limited,format=yuv420p',
  '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-color_range','tv',
  '-c:v','libx264','-preset','medium','-crf','19','-maxrate','24M','-bufsize','30M','-movflags','+faststart','-c:a','aac','-b:a','192k',
  'media/WateryJS.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
const done=once(ff,'close')
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  const errors=[], hashes=new Set()
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/GPUValidationError/.test(m.text())){errors.push(m.text());console.error(m.text().slice(0,440))}})
  await page.goto(base+'?frame=0&gpu&dpr=1')
  await page.waitForFunction(()=>window.ready || window.failure)
  assert.equal(await page.evaluate(()=>window.ready?.renderer),'webgpu')
  for(let i=0;i<420;i++){
    const path=shot(i)
    if(i===0||i===cut){
      console.log(i,path.scene)
      await page.evaluate(async({scene,eye,target,t})=>{
        await study.choose(scene)
        study.water.clear()
        for(let j=12;j>0;j--)study.look(eye,target,t-j/60)
      },path)
    }
    await page.evaluate(({eye,target,t})=>study.look(eye,target,t),path)
    const frame=await page.screenshot({type:'png'})
    assert.deepEqual(errors,[])
    hashes.add(createHash('sha256').update(frame).digest('hex'))
    if(i===131)await page.screenshot({type:'jpeg',quality:94,path:'media/creek.jpg'})
    if(!ff.stdin.write(frame))await once(ff.stdin,'drain')
  }
  assert.equal(hashes.size,420)
  console.log('420 unique WebGPU frames')
} finally {
  ff.stdin.end()
  await browser.close()
  assert.equal((await done)[0],0)
}
