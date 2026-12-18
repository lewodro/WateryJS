import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
const base=process.argv[2]??'http://127.0.0.1:5173/'
const count=Number(process.argv[3]??121)
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL??'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu']})
try {
  const page=await browser.newPage({viewport:{width:768,height:432}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GPUValidationError/i.test(m.text()))errors.push(m.text())})
  await page.goto(base+'?frame=1.5&gpu&dpr=1&'+(process.argv[4]??''))
  await page.waitForFunction(()=>window.ready||window.failure)
  assert.equal(await page.evaluate(()=>window.failure),undefined)
  for(const name of ['lake','creek']){
    const result=await page.evaluate(({name,count})=>{
      const {water}=study
      study.choose(name)
      const lake=name==='lake', x=lake?2.54:.08, y=lake?-.48:-.205, z=lake?2.35:1.04
      const canvas=document.createElement('canvas'), w=canvas.width=768, h=canvas.height=216
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const sample=()=>{
        ctx.drawImage(study.r.domElement,0,-216)
        const rgba=ctx.getImageData(0,0,w,h).data
        const v=new Uint8Array(w*h)
        for(let i=0;i<v.length;i++)v[i]=(rgba[4*i]*54+rgba[4*i+1]*183+rgba[4*i+2]*19)>>8
        return v
      }
      const series=[]
      for(const debug of ['final','caustics']){
        water.set({debug})
        water.clear()
        study.look([x,y,z],[x,y-(lake?.19:.104),z-1],1.5)
        for(let i=-23;i<0;i++)renderAt(1.9+i/60)
        let prev,older,first,diff=0,rough=0,drift=0,light=0,square=0
        const hist=new Uint32Array(256)
        for(let i=0;i<count;i++){
          renderAt(1.9+i/60)
          const data=sample()
          if(!i)first=data
          for(let k=0;k<data.length;k++){
            const l=data[k]
            if(prev){const d=Math.abs(l-prev[k]);hist[d]++;diff+=d}
            if(older)rough+=Math.abs(l-2*prev[k]+older[k])
            if(i===count-1)drift+=Math.abs(l-first[k])
            light+=l
            square+=l*l
          }
          older=prev
          prev=data
        }
        const total=w*h, denom=total*(count-1), mean=light/(total*count)
        const q=f=>{let samples=0;for(let i=0;i<256;i++){samples+=hist[i];if(samples>=denom*f)return i}}
        const fmt=x=>+x.toFixed(3)
        series.push({debug,mean:fmt(mean),sd:fmt(Math.sqrt(square/(total*count)-mean*mean)),
          motion:fmt(diff/denom),p95:q(.95),p99:q(.99),p999:q(.999),
          changeOfMotion:fmt(rough/(total*(count-2))),travel:fmt(drift/total)})
      }
      return series
    },{name,count})
    console.log(JSON.stringify({name,count,result}))
    assert.deepEqual(errors,[])
    for(const entry of result)assert.ok(entry.motion>0&&entry.sd>4,'Expected visible animated light')
    if(!process.argv[4] && count===121){
      const final=result[0]
      assert.ok(final.travel>7,'The light pattern should travel across the bed')
      assert.ok(final.p99<12 && final.changeOfMotion<1.6,'Abrupt changes on the stationary bed')
    }
  }
}finally{await browser.close()}
