import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'

// The boxes cover the reflected trunks at a grazing angle and the ripples
// downstream of the two rocks. The cameras do not move during a measurement.
const base=process.argv[2]??'http://127.0.0.1:4173/'
const label=process.argv[3]??'current'
const samples=Number(process.argv[4]??481)
assert.ok(Number.isInteger(samples)&&samples>2,'At least three frames are needed to measure acceleration')
const api=process.argv[5]??'gpu'
const settings=JSON.parse(process.argv[6]??'{}')
const series=(process.argv[7]??'final').split(',')
const fps=Number(process.argv[8]??60)
assert.ok(fps===60||fps===30,'Choose a demo frame rate of 60 or 30')
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL??'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu','--ignore-gpu-blocklist']})
try {
  const page=await browser.newPage({viewport:{width:896,height:630}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GPUValidationError|INVALID_OPERATION|CONTEXT_LOST/i.test(m.text()))errors.push(m.text().slice(0,460))})
  await page.goto(base+'?scene=lake&frame=2.1&dpr=1&'+api)
  await page.waitForFunction(()=>window.ready||window.failure,null,{timeout:60000})
  assert.equal(await page.evaluate(()=>window.failure),undefined)
  assert.equal(await page.evaluate(()=>window.ready.renderer),api.startsWith('gl')?'webgl2':'webgpu')
  for(const name of ['lake','creek']){
    for(const debug of series){
      const result=await page.evaluate(({name,settings,debug,samples,fps})=>{
        const {water}=study
        study.choose(name)
        water.set({...settings,debug})
        water.clear()
        const lake=name==='lake'
        const [eye,target]=lake?[[2.54,.04,2.35],[3.1,-.04,1.52]]:[[.23,1.08,2.1],[.06,-.04,-.38]]
        const [x,y,w,h]=lake?[90,336,695,108]:[323,168,190,104]
        const canvas=document.createElement('canvas')
        canvas.width=w;canvas.height=h
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        const count=w*h,step=1/fps
        const t0=2.1
        study.look(eye,target,t0-.23)
        for(let i=fps/5;i>0;i--)renderAt(t0-step*i)
        let prev,older,first,total=0,total2=0,delta=0,jerk=0,edge=0,large=0,travel=0,short=0
        const hist=new Uint32Array(256)
        for(let i=0;i<samples;i++){
          renderAt(t0+step*i)
          ctx.drawImage(study.r.domElement,-x,-y)
          const rgba=ctx.getImageData(0,0,w,h).data
          const a=new Uint8Array(count)
          if(!i)first=a
          for(let k=0;k<count;k++){
            const l=a[k]=(54*rgba[k*4]+183*rgba[k*4+1]+19*rgba[k*4+2])>>8
            total+=l;total2+=l*l
            if(k>=w)edge+=Math.abs(l-a[k-w])
            if(prev){const d=Math.abs(l-prev[k]);hist[d]++;delta+=d;if(d>24)large++}
            if(older)jerk+=Math.abs(l-2*prev[k]+older[k])
            if(i===samples-1)travel+=Math.abs(l-first[k])
            if(i===Math.min(Math.round(fps/4),samples-1))short+=Math.abs(l-first[k])
          }
          older=prev;prev=a
        }
        const fmt=v=>Math.round(v*1000)/1000
        const n=count*(samples-1),mean=total/(count*samples)
        const q=f=>{let v=0;for(let i=0;i<256;i++){v+=hist[i];if(v>=f*n)return i}}
        return {mean:fmt(mean),contrast:fmt(Math.sqrt(total2/(count*samples)-mean*mean)),
          motion:fmt(delta/n),p95:q(.95),p99:q(.99),jumpPercent:fmt(large*100/n),
          acceleration:fmt(jerk/(count*(samples-2))),vertical:fmt(edge/((count-w)*samples)),
          quarterSecond:fmt(short/count),travel:fmt(travel/count)}
      },{name,settings,debug,samples,fps})
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({name,label,debug,samples,fps,...result}))
      if(debug==='final'){
        await page.evaluate(()=>renderAt(2.1))
        await page.screenshot({path:'test-results/'+label+'-'+name+'.jpg',quality:96})
        assert.ok(result.contrast>8&&result.motion>0,'Expected visible moving water')
        if(label==='current' && (samples===fps*8+1 || samples===fps*2+1) && !Object.keys(settings).length){
          // Bound flashes while requiring both contrast and actual motion.
          const stable=fps===60 ? result.p99<32&&result.jumpPercent<2 : result.p99<55&&result.jumpPercent<5
          assert.ok(stable,name+' has unstable reflections')
          assert.ok(result.quarterSecond>7&&result.contrast>15, name+' lost motion or contrast')
        }
      }
    }
  }
}finally{await browser.close()}
