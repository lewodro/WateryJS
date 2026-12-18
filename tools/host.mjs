import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
const base = process.argv[2] ?? 'http://127.0.0.1:5173/'
await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL ?? 'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu']})
try {
  const page=await browser.newPage({viewport:{width:864,height:486}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/GPUValidationError/i.test(m.text())){errors.push(m.text());console.error(m.text().slice(0,400))}})
  for(const api of ['gpu','gl']) {
    await page.goto(base+'?frame=1&'+api+'&reversed&bake=cpu')
    await page.waitForFunction(()=>window.ready || window.failure,null,{timeout:100000})
    assert.equal(await page.evaluate(()=>window.failure),undefined)
    const result=await page.evaluate(async ()=>{
      const {r,camera,scene,water,site}=study
      const ok=(v,m)=>{if(!v)throw Error(m)}
      const mustFail=(fn,m)=>{try {fn()} catch {return}throw Error(m)}
      const baseline=water.heightAt(.16,-.02)
      water.set({surfaceSpeed:0})
      ok(Math.abs(water.heightAt(.16,-.02)-baseline)<1e-10,'Rate change popped a floater')
      water.set({surfaceSpeed:site.settings.surfaceSpeed})
      const source=site.settings.survey.target.clone()
      source.setSize(480,270)
      const output=source.clone()
      camera.setViewOffset(1024,576,54,30,864,486)
      r.setRenderTarget(source)
      r.render(scene,camera)
      r.setRenderTarget(null)
      r.autoClear=false
      const settings={bodies:[{minX:-2,maxX:-.12,minZ:-4,maxZ:2,shape:'ellipse'},
        {minX:.12,maxX:2,minZ:-4,maxZ:2,offset:.06,slope:[0,-.02]}]}
      ok(water.stats.shedding,'Creek must use a moving wake field')
      water.set(settings)
      ok(water.levelAt(0,0)===-Infinity,'Dry gap')
      ok(Math.abs(water.levelAt(1,-1)-.06)<1e-6,'Slope')
      water.set({level:.04})
      ok(Math.abs(water.levelAt(1,-1)-.1)<1e-6,'Level')
      water.set({level:0})
      water.weather({wind:.31,rain:.14,sun:{x:.13,y:.76,z:-.57},sunlight:1,
        tint:{r:1,g:.92,b:.8},horizon:{r:.83,g:1,b:1.13}})
      water.wade(.36,-.87,1)
      water.wade(.36,-.24,1.016)
      water.compose(camera,source,1.033,output)
      ok(r.getRenderTarget()===null && !r.autoClear,'Restored pass')
      mustFail(()=>water.compose(camera,source,2,source),'Feedback')
      mustFail(()=>water.set({field:{}}),'Bad field')
      mustFail(()=>water.set({dynamics:2}),'Bad grid')
      mustFail(()=>water.set({rain:2}),'Bad weather')
      mustFail(()=>water.set({crossing:-1}),'Negative lens offset')
      mustFail(()=>water.set({lightField:39}),'Invalid light field')
      for(const value of [-1,2.1,NaN])mustFail(()=>water.set({surfaceSpeed:value}),'Invalid wave clock')
      for(const value of [-1,1.5,4097])mustFail(()=>water.set({foamDrift:value}),'Invalid foam budget')
      mustFail(()=>water.set({causticSpeed:-1}),'Invalid solar clock')
      mustFail(()=>water.set({bank:{}}),'Bad shoreline')
      mustFail(()=>water.set({airProbe:{}}),'Bad probe')
      ok(!water.stats.shedding,'Bounded patches must not retain unbounded wakes')
      ok(water.stats.foamDrift===0,'Bounded patches must not alias the drift atlas')
      ok(water.stats.crossing===0,'Unsupported coverage must not draw an unbounded crossing')
      ok(water.heightAt(0,0)===-Infinity,'Floating objects must respect dry gaps')
      water.compose(camera,source,1.05)
      ok(water.stats.dynamics.steps>1,'Simulation')
      const result={offset:camera.view.offsetX,reversed:camera.reversedDepth,stats:water.stats}
      source.dispose();output.dispose()
      return result
    })
    await page.screenshot({path:'test-results/bodies-'+api+'.jpg'})
    console.log(api,JSON.stringify(result))
    await page.evaluate(async()=>{
      const {createWater}=await import('/src/index.js')
      const {r,camera,scene,water}=study
      camera.clearViewOffset()
      const draw=scene.onBeforeRender
      scene.onBeforeRender=()=>{throw Error('interrupted')}
      try{water.render(scene,camera,2)}catch(e){if(e.message!=='interrupted')throw e}
      scene.onBeforeRender=draw
      if(r.getRenderTarget()!==null || r.autoClear) throw Error('Restore after failure')
      r.autoClear=true
      water.set({bodies:null})
      const obsolete=study.choose('shore')
      await study.choose('creek')
      if(await obsolete||study.scene!==scene)throw Error('Cancelled shore replaced the active site')
      await study.choose('shore')
      renderAt(1.84)
      if(water.stats.runout!==(r.isWebGPURenderer?'webgpu':'cpu'))throw Error('Hot swap lost runout backend')
      await study.choose('lake')
      renderAt(1.9)
      if(water.stats.runout!==null)throw Error('Detached shore is still bound')
      water.dispose();water.dispose()
      let rejected=false
      try{water.render(scene,camera,3)}catch{rejected=true}
      if(!rejected)throw Error('Reuse after dispose')
      const another=await createWater({renderer:r,backend:'cpu'})
      another.render(study.scene,camera,1)
      another.dispose()
    })
    await page.screenshot({path:'test-results/reinit-'+api+'.jpg'})
    assert.deepEqual(errors,[])
  }
  await page.goto('about:blank')
  await page.setViewportSize({width:390,height:844})
  await page.goto(base+'?gpu&fps=30')
  await page.waitForFunction(()=>window.ready || window.failure)
  await page.locator('#play').click()
  const capture=()=>page.screenshot({type:'png'})
  const a=await capture()
  await page.waitForTimeout(300)
  assert.ok(a.equals(await capture()),'Pausing must stop all wave and camera updates')
  await page.locator('#play').click()
  await page.locator('#sound').click()
  await page.waitForFunction(()=>document.querySelector('#sound').getAttribute('aria-pressed')==='true')
  await page.locator('#sound').click()
  for (const mode of ['rapids','falls','shore','rain','lake','creek']) {
    await page.locator('[data-scene='+mode+']').click()
    await page.waitForFunction(m=>document.querySelector('[data-scene='+m+']').getAttribute('aria-pressed')==='true',mode)
    await page.mouse.click(180,476)
    await page.waitForTimeout(180)
    await page.screenshot({path:'test-results/mobile-'+mode+'.jpg'})
    assert.deepEqual(errors,[])
  }
  await page.setViewportSize({width:1152,height:648})
  await page.mouse.move(580,400)
  await page.mouse.down()
  await page.mouse.move(678,368,{steps:10})
  await page.mouse.up()
  await page.mouse.wheel(0,-150)
  await page.screenshot({path:'test-results/orbit.jpg'})
  await page.locator('#reset').click()
  await page.screenshot({path:'test-results/desktop.jpg'})
  assert.deepEqual(errors,[])
  console.log('Host, resize, audio, pause, orbit and scene changes passed')
}finally{await browser.close()}
