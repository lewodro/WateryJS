import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'

const base=process.argv[2]??'http://127.0.0.1:4173/'
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL??'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu']})
try {
  const page=await browser.newPage({viewport:{width:640,height:360},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GPUValidationError|INVALID_OPERATION|CONTEXT_LOST/i.test(m.text()))errors.push(m.text().slice(0,460))})
  const open=async query=>{
    await page.goto(base+'?'+query)
    await page.waitForFunction(()=>window.ready||window.failure,null,{timeout:60000})
    assert.equal(await page.evaluate(()=>window.failure),undefined)
  }
  const image=name=>page.screenshot({path:'test-results/'+name+'.jpg',quality:94})
  const reference=new Map()
  for(const api of ['gpu','gl','gpu&reversed','gl&reversed']){
    await open('frame=2.1&dpr=1&bake=cpu&'+api)
    assert.equal(await page.evaluate(()=>ready.renderer),api.startsWith('gpu')?'webgpu':'webgl2')
    for(const name of ['creek','lake']){
      const result=await page.evaluate(name=>{
        study.choose(name)
        const {water}=study
        const lake=name==='lake',x=lake?2.54:.08,z=lake?2.35:1.04
        const canvas=document.createElement('canvas'), w=canvas.width=640, h=canvas.height=360
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        const frame=()=>{
          ctx.drawImage(study.r.domElement,0,0,w,h)
          return ctx.getImageData(0,0,w,h).data
        }
        // Calibrate in display space so that the test also covers ACES.
        water.set({debug:'waterline'})
        const rows=[]
        for(let i=0;i<=40;i++) {
          const y=.07-.0035*i
          study.look([x,y,z],[x,y,z-1])
          const pixels=frame()
          let green=0
          for(let k=1;k<pixels.length;k+=4)green+=pixels[k]
          rows.push(green/(w*h))
        }
        const range=rows.at(-1)-rows[0]
        const wet=rows.map(v=>(v-rows[0])/range)
        study.look([x,0,z],[x,0,z-1])
        const image=frame(), f=study.camera.projectionMatrix.elements
        const port=water.stats.crossing
        let error=0
        for(let i=12;i<w;i+=16){
          let sum=0
          for(let j=0;j<h;j++)sum+=image[(j*w+i)*4+1]
          const y=((sum/h-rows[0])/range-.5)*port*2/f[5]
          const estimate=water.heightAt(x+(((i+.5)/w)*2-1)*port/f[0],z-port,2.1)
          error=Math.max(error,Math.abs(y-estimate))
        }
        water.set({debug:'final'})
        study.look([x,0,z],[x,0,z-1])
        const split=frame()
        const mean=(data,i,n)=>{
          let sum=0
          for(let j=i;j<i+n;j++)sum+=data[4*j+1]
          return sum/n
        }
        return {wet,range,error,air:mean(split,0,w*h*.25),bed:mean(split,w*h*.75,w*h*.25),
          crossing:water.stats.crossing,lightField:water.stats.lightField}
      },name)
      assert.deepEqual(errors,[])
      assert.ok(result.range>60&&result.air>10&&result.bed>10,'Empty colour or waterline mask')
      assert.equal(result.crossing,.105)
      assert.ok(result.error<.00075,'Surface sampler error '+result.error)
      const delta=result.wet.slice(1).map((v,i)=>v-result.wet[i])
      assert.ok(Math.max(...delta)<.055&&Math.min(...delta)>=-.0002,'The interface must cross continuously')
      assert.ok(result.wet[20]>.15&&result.wet[20]<.85,'The lens needs to see air and water')
      if(!reference.has(name))reference.set(name,result)
      const match=reference.get(name)
      const deviation=Math.max(...result.wet.map((v,i)=>Math.abs(v-match.wet[i])))
      assert.ok(deviation<.013,'Lens mismatch between renderers')
      assert.ok(Math.abs(match.bed-result.bed)<12&&Math.abs(match.air-result.air)<12,'Unexpected colour or depth mismatch')
      console.log(api,name,'max step',Math.max(...delta).toFixed(4),'mask difference',deviation.toFixed(5),'sampler (mm)',(1000*result.error).toFixed(3))
      await image(name+'-line-'+api.replace('&','-'))
    }
  }

  await page.setViewportSize({width:1152,height:648})
  await open('scene=creek&gpu&swim=surface')
  const output=page.locator('#dive output')
  const button=n=>page.locator('[data-dive='+n+']')
  const at=cm=>page.waitForFunction(x=>parseInt(document.querySelector('#dive output').textContent)===x,cm)
  await at(0)
  await image('controls')
  await page.mouse.move(521,301)
  await page.mouse.wheel(0,170)
  await page.waitForFunction(()=>document.querySelector('#dive output').textContent.startsWith('-'))
  await page.keyboard.press('x')
  await at(0)
  await button('dive').click()
  await at(-20)
  await page.waitForTimeout(600)
  const before=await page.screenshot()
  await page.waitForTimeout(320)
  assert.ok(before.equals(await page.screenshot()),'Paused rendering drifted')
  await page.mouse.move(531,230)
  await page.mouse.down()
  await page.mouse.move(411,465,{steps:10})
  await page.mouse.up()
  await page.waitForTimeout(500)
  assert.ok(!before.equals(await page.screenshot()),'Could not look around')
  await button('eddy').click()
  await at(109)
  await page.waitForTimeout(540)
  await image('controls-eddy')
  await button('bank').click()
  await at(22)
  await page.waitForTimeout(330)
  await image('controls-bank')
  for(const size of [620,458,390,320]){
    await page.setViewportSize({width:size,height:780})
    await page.waitForTimeout(260)
    const clipped=await page.evaluate(()=>[...document.querySelectorAll('button,input,output')].filter(e=>{
      const r=e.getBoundingClientRect()
      return r.left<0||r.right>innerWidth||r.bottom>innerHeight
    }).map(e=>e.textContent))
    assert.deepEqual(clipped,[])
    await image('controls-'+size)
  }
  await page.locator('#area').selectOption('lake')
  await page.waitForFunction(()=>new URLSearchParams(location.search).get('scene')==='lake')
  assert.equal(await button('eddy').isVisible(),false)
  await button('sky').click()
  await at(-48)
  await page.waitForTimeout(370)
  await image('lake-sky-mobile')
  await page.keyboard.press('d')
  await at(82)
  await page.locator('#reset').click()
  await page.locator('#area').selectOption('falls')
  await page.waitForFunction(()=>new URLSearchParams(location.search).get('scene')==='falls')
  assert.equal(await output.isVisible(),false)
  await page.setViewportSize({width:1118,height:790})
  await open('scene=lake&gpu&height=.04&yaw=.594&pitch=-.08')
  await at(4)
  await image('grazing-lake')
  await page.mouse.move(510,328)
  await page.mouse.wheel(0,320)
  await page.waitForFunction(()=>parseInt(document.querySelector('#dive output').textContent)<4)
  await page.locator('#area').selectOption('creek')
  await page.waitForFunction(()=>new URLSearchParams(location.search).get('scene')==='creek')
  assert.ok(!new URL(page.url()).searchParams.has('height'))
  await page.waitForFunction(()=>parseInt(document.querySelector('#dive output').textContent)>90)
  assert.deepEqual(errors,[])
  console.log('Dive controls, touch layout, wheel, keyboard, reset and idle passed')
}finally{await browser.close()}
