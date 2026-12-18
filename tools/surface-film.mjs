import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { renderWaterSound } from '../src/sound.js'
import assert from 'node:assert/strict'

// Both builds receive the same seed, host seconds, optics and camera pose.
// Each pair is captured before advancing either clock. No video retiming.
const hosts=process.argv.slice(2)
assert.equal(hosts.length,2,'Supply the original and the current preview URLs')
const width=960,height=720,frames=720
await mkdir('media',{recursive:true})
await mkdir('test-results',{recursive:true})
const [left,right]=renderWaterSound({seed:6138,gain:.81,current:.46,wind:.19,duration:12,sampleRate:48000,
  events:[{time:7,current:.36,wind:.18,gain:.76},{time:11.85,gain:0}]})
const pcm=new Float32Array(2*left.length)
for(let i=0;i<left.length;i++){
  const envelope=Math.min(1,i/1200,(left.length-i)/2400)
  pcm[i*2]=left[i]*envelope
  pcm[i*2+1]=right[i]*envelope
}
await writeFile('test-results/compare.f32',new Uint8Array(pcm.buffer))
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL??'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu','--disable-background-timer-throttling']})
const errors=[]
const monitor=(page)=>{
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GPUValidationError/i.test(m.text()))errors.push(m.text().slice(0,460))})
}
try {
  const tabs=await Promise.all(hosts.map(async host=>{
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    monitor(page)
    await page.goto(host+'?scene=creek&gpu&frame=2.1&dpr=1&seed=6138')
    await page.waitForFunction(()=>window.ready||window.failure,null,{timeout:60000})
    assert.equal(await page.evaluate(()=>window.ready?.renderer),'webgpu')
    return page
  }))
  const ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','120','-vcodec','mjpeg','-i','pipe:0',
    '-f','f32le','-ar','48000','-ac','2','-i','test-results/compare.f32',
    '-vf','tile=2x1:nb_frames=2,scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-color_range','tv',
    '-c:v','libx264','-preset','medium','-crf','17','-maxrate','25M','-bufsize','32M','-movflags','+faststart',
    '-c:a','aac','-b:a','192k','media/WateryJS.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=once(ff,'close')
  const hashes=[new Set(),new Set()]
  try{
    for(let i=0;i<frames;i++){
      const parts=await Promise.all(tabs.map((page,side)=>page.evaluate(({i,side})=>{
        const wake=i<420
        const local=wake?i:i-420,t0=wake?1.05:.82
        if(local===0){
          study.water.clear()
          const eye=wake?[.364,.674,-.02]:[-.134,.779,.226]
          const target=wake?[.754,-.027,-.985]:[-.936,-.028,-.149]
          study.look(eye,target,t0-.23)
          for(let j=12;j>0;j--)renderAt(t0-j/60)
          const canvas=document.createElement('canvas')
          canvas.width=innerWidth
          canvas.height=innerHeight
          window.copy=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
        }
        renderAt(t0+local/60)
        const ctx=window.copy
        ctx.drawImage(study.r.domElement,0,0)
        ctx.fillStyle='rgba(6,23,23,.74)'
        ctx.beginPath();ctx.roundRect(24,22,170,41,20);ctx.fill()
        ctx.font='600 17px system-ui'
        ctx.fillStyle='white'
        ctx.textBaseline='middle'
        ctx.fillText('WateryJS',41,42)
        ctx.fillStyle=side?'#aaf4db':'#e6ebea'
        ctx.fillText(side?'0.5.0':'0.4.0',132,42)
        if(side){ctx.fillStyle='#e7eadd';ctx.fillRect(0,0,1,innerHeight)}
        return ctx.canvas.toDataURL('image/jpeg',.992).split(',')[1]
      },{i,side})))
      assert.deepEqual(errors,[])
      for(let j=0;j<2;j++){
        const frame=Buffer.from(parts[j],'base64')
        hashes[j].add(createHash('sha256').update(frame).digest('hex'))
        if(!ff.stdin.write(frame))await once(ff.stdin,'drain')
      }
      if(i%150===0)console.log(i)
    }
    for(const set of hashes)assert.equal(set.size,frames)
    console.log(frames,'unique synchronized pairs')
  }finally{ff.stdin.end();assert.equal((await done)[0],0)}
}finally{await browser.close()}
const poster=spawn('ffmpeg',['-v','error','-ss','2.1','-i','media/WateryJS.mp4','-frames:v','1','-q:v','2','-y','media/creek.jpg'],
  {stdio:'inherit',windowsHide:true})
assert.equal((await once(poster,'close'))[0],0)
