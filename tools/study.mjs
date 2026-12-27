// Local evidence for WateryJS. Single-run, localhost only, no install or publishing.
import {execFile,spawnSync} from 'node:child_process'
import {promisify} from 'node:util'
import {mkdirSync,writeFileSync,readdirSync,readFileSync,existsSync,mkdtempSync,copyFileSync,rmSync,realpathSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,join,dirname,basename} from 'node:path'
import {strict as assert} from 'node:assert'

export const cases={
  W01:['creek','contact',[0,1,2.5,4,7,11],'eddy'],
  W02:['creek','bank',[0,2,4,7,9,12],'near'],
  W03:['lake','optics',[0,1.5,2.1,3.8,6,9],'transit'],
  W04:['falls','plunge',[0,.76,1.2,1.95,2.3,3.65],['long','long','long','side','behind','pool']],
  W05:['lake','gust',[0,2,4,7,10,14]],
  W06:['ice','freeze',[.48,1.32,1.68,2.1,4.2,5.6],['step','step','step','edge','top','crystal']],
  W07:['ocean','swell',[0,1.2,2.5,4,6,9],['sea','low','wind','high','wide','under']],
  W08:['shore','barrel',[.48,1.68,2.64,3.07,4.08,4.8],['front','curl','curl','tube','low','front']],
  W09:['shore','impact',[1.65,2.46,2.89,3.1,3.8,5.6],['crash','front','crash','aerial','low','foam']],
  W10:['creek','wade',[0,1.2,2.5,3.98,5.6,8],['plan','ford','ford','bottom','ford','plan']],
  W11:['world','connected',[0,1,2.5,4,6,9],['plan','above','fall','lower','dive','fall']],
  W12:['world','connected',[0,1,2.5,4,6,9]],
  R01:['offshore','offshore',[0,1.4,2.1,3.8,5.6,7.2],['beam','bow','water','beam','beam','beam']],
  R02:['skiff','skiff',[0,2.2,4.4,7,12,18],['high','top','stern','chase','chase','top']],
  R03:['swash','swash',[.5,1.8,2.6,3.6,4.7,5.9],['cove','cove','macro','cove','macro','profile']],
  R04:['lagoon','lagoon',[0,2.1,3.5,4.1,5,7],['reef','cross','cross','cross','up','reef']]
}
const cwd=fileURLToPath(new URL('../',import.meta.url))
const output='test-results/watery'
const fixture=process.env.WATERY_PHASE||'W00'
const execute=promisify(execFile)
// Vite serves requests on this event loop while Playwright runs in its own process.
async function browserRun(script,...args){
  try{
    const r=await execute(process.execPath,[script,...args.map(String)],{cwd,encoding:'utf8',timeout:420000,windowsHide:true,maxBuffer:12000000})
    console.log(r.stdout.trim())
    if(r.stderr)console.warn(r.stderr.trim().slice(-800))
  }catch(error){
    throw new Error('Failed '+script+'\n'+[error.stdout,error.stderr,error.message].join('\n').slice(-6500))
  }
}
function run(file,...args){
  const r=spawnSync(process.execPath,[file,...args],{cwd,encoding:'utf8',timeout:420000,windowsHide:true,maxBuffer:12000000})
  const log=r.stdout+'\n'+r.stderr
  if(r.error||r.status!==0)throw new Error((r.error||'Failed '+file)+'\n'+log.slice(-6000))
  console.log(log.trim().slice(-1500))
  return r.stdout
}
export async function check(){
  run('tools/shader.mjs','--check')
  const tests=readdirSync('test').filter(x=>x.endsWith('.test.mjs')).map(x=>join('test',x))
  assert.ok(tests.length>0)
  // Keep the CPU warm-up measurements out of contention on many-core hosts.
  run('--test','--test-concurrency=2',...tests)
  const {build}=await import('vite')
  await build({root:cwd,logLevel:'error',base:'./'})
  console.log('Build and shader check passed.')
}
async function capture(url,id,api,baseCase=false){
  const {chromium}=await import('playwright')
  const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--enable-unsafe-webgpu']})
  try{
    const page=await browser.newPage({viewport:{width:864,height:486},deviceScaleFactor:1,reducedMotion:'reduce'})
    const errors=[]
    await page.route('**/*',route=>{
      const target=new URL(route.request().url())
      return target.origin===new URL(url).origin||['data:','blob:'].includes(target.protocol)?route.continue():route.abort()
    })
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/GPUValidationError|INVALID_OPERATION|CONTEXT_LOST/i.test(m.text()))errors.push(m.text().slice(0,320))})
    const [scene,study,times,view]=baseCase?['creek','baseline',[0,1,2,3,4,5]]:cases[id]
    const views=Array.isArray(view)?view:null, first=views?.[0]??view
    const path='?scene='+scene+(baseCase?'':'&study='+study)+(first?'&view='+first:'')
    await page.goto(url+path+'&frame=0&dpr=1&seed=6138&'+api+(api==='gl'?'&bake=cpu':''))
    await page.waitForFunction(()=>window.failure||window.ready,null,{timeout:150000})
    assert.equal(await page.evaluate(()=>window.failure),undefined)
    const coverIndex={R01:4,R02:3,R03:1,R04:0,W01:3,W02:2,W03:3,W08:3,W04:2}[id]??2
    const result=await page.evaluate(async({times,baseCase,study,api,views,coverIndex})=>{
      const host=window.study, draw=window.renderAt
      if(!host||!draw)throw Error('Missing frame mode')
      if(host.water.stats.renderer!==(api==='gpu'?'webgpu':'webgl2'))throw Error('Unexpected renderer')
      const canvas=document.createElement('canvas')
      canvas.width=1440;canvas.height=2*303
      const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
      const metrics=[]
      const baseViews=['creek','lake','rapids','falls','rain','shore']
      const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      let tick=-1,cover
      for(let j=0;j<times.length;j++){
        const t=times[j],x=j%3*480,y=Math.floor(j/3)*303
        if(baseCase){
          await host.choose(baseViews[j]);host.water.clear()
          await nextFrame()
          draw(2.1)
        }else{
          if(views)(host.chooseView??host.choose)(views[j])
          const end=Math.round(t*60)
          while(tick<end){
            tick++
            // Three caches a shadow map per camera and animation frame.
            // End a batch on a fresh frame so its casters match this time.
            if(tick===end)await nextFrame()
            draw(tick/60)
            if(tick!==end&&tick%30===0)await nextFrame()
          }
        }
        ctx.drawImage(host.r.domElement,x,y,480,270)
        if(api==='gpu'&&j===coverIndex){
          const still=document.createElement('canvas')
          still.width=host.r.domElement.width;still.height=host.r.domElement.height
          still.getContext('2d').drawImage(host.r.domElement,0,0)
          cover=still.toDataURL('image/jpeg',.97).split(',')[1]
        }
        ctx.fillStyle='#10231e';ctx.fillRect(x,y+270,480,33)
        ctx.fillStyle='#ecfff6';ctx.font='500 16px system-ui'
        ctx.fillText((baseCase?baseViews[j]:(views?.[j]||study)+'   '+t.toFixed(2)+' s')+'     '+api,x+12,y+292)
        const pixels=ctx.getImageData(x,y,480,270).data
        let min=255,max=0,sum=0,hash=1
        for(let i=0;i<pixels.length;i+=16){
          const l=(pixels[i]+2*pixels[i+1]+pixels[i+2])/4
          min=Math.min(l,min);max=Math.max(l,max);sum+=l
          hash=Math.imul(hash^Math.round(l),16777619)>>>0
        }
        if(max-min<6||!Number.isFinite(sum))throw Error('Blank or invalid frame '+t)
        const proof=baseCase?null:await host.proof?.()
        if(!baseCase&&(proof?.study!==study||!Number.isFinite(proof?.value)))
          throw Error('Expected study.proof() with study='+study+' and finite physical value')
        metrics.push({t,hash,min,max,view:views?.[j],value:proof?.value,unit:proof?.unit})
      }
      const photo=canvas.toDataURL('image/jpeg',.94).split(',')[1]
      let crossing,replay
      if(study==='offshore'||study==='skiff'){
        const first=ctx.getImageData(0,0,480,270).data
        host.choose(views[0])
        await nextFrame()
        const start=performance.now()
        host.reset()
        const submitMs=performance.now()-start
        ctx.drawImage(host.r.domElement,0,0,480,270)
        const again=ctx.getImageData(0,0,480,270).data
        let diff=0,peak=0
        for(let i=0;i<again.length;i+=4)for(let k=0;k<3;k++){
          const d=Math.abs(again[i+k]-first[i+k])
          diff+=d;peak=Math.max(peak,d)
        }
        const proof=await host.proof()
        replay={submitMs,mean:diff/(480*270*3),peak,value:proof.value}
        if(proof.value!==metrics[0].value||replay.mean>.1)throw Error('Replay mismatch '+JSON.stringify(replay))
      }
      if(study==='barrel'||study==='plunge'||study==='impact'){
        // A 2 ms step catches both faces of the moving lip at the lens.
        // At the falls walk the lens through the free jet, then the pool.
        // Compare actual pixels against independent world-space water columns.
        const curl=study==='barrel',swash=study==='impact'
        const film=host.site.settings?.sheet?.runout
        if(film&&(film.probing||film.backend!==(api==='gpu'?'webgpu':'cpu')))
          throw Error('Unexpected shoreline solver or CPU replay during playback')
        if(curl)host.chooseView('tube')
        host.water.set({debug:'waterline'})
        const {camera,site,r}=host,source=r.domElement,{width:w,height:h}=source
        canvas.width=w;canvas.height=h
        const point=camera.position.clone(),hit={}
        crossing={samples:0,errors:0,mixed:0,maxMiss:0,wet:0,dry:0}
        for(let frame=0;frame<=(curl?80:swash?151:135);frame++){
          const t=curl?3.1+frame*.002:swash?4.12:1.8
          if(curl)draw(t)
          else if(swash){
            // Both the full shallow domain and its blend with the breaker.
            const z=frame<76?-.42:-1.17
            host.look([.45,.285-.0046*(frame%76),z],[.82,.05,z-1],t)
          }
          else if(frame<=90)host.look([.51,.42,-1.34+.005*frame],[.64,.34,.01],t)
          else host.look([.45,.09-.004*(frame-91),.22],[.56,.075,-1.1],t)
          ctx.drawImage(source,0,0)
          const pix=ctx.getImageData(0,0,w,h).data,p=camera.projectionMatrix.elements
          let wet=0,miss=0,count=0
          for(let j=13;j<h;j+=27)for(let i=13;i<w;i+=27){
            point.set((2*(i+.5)/w-1+p[8])/p[0],(1-2*(j+.5)/h+p[9])/p[5],-1)
              .multiplyScalar(camera.near).applyMatrix4(camera.matrixWorld)
            const water=site.settings.sheet.columnAt(point.x,point.y,point.z,t,hit).wet
            const seen=pix[(j*w+i)*4+1]>160
            count++;wet+=seen;miss+=water!==seen
          }
          crossing.samples+=count;crossing.errors+=miss
          crossing.maxMiss=Math.max(crossing.maxMiss,miss/count)
          if(!wet)crossing.dry++
          else if(wet===count)crossing.wet++
          else crossing.mixed++
        }
      }
      return {metrics,renderer:host.water.stats.renderer,photo,cover,crossing,replay}
    },{baseCase,times,study,api,views,coverIndex})
    const name=output+'/'+id+'-'+api
    writeFileSync(name+'.jpg',Buffer.from(result.photo,'base64'))
    const report={id,path,renderer:result.renderer,metrics:result.metrics,crossing:result.crossing,replay:result.replay,errors}
    writeFileSync(name+'.json',JSON.stringify(report,null,2))
    assert.deepEqual(errors,[])
    if(result.crossing){
      const {samples,errors,mixed,maxMiss,wet,dry}=result.crossing
      assert.ok(dry&&wet&&mixed>=2&&errors<.01*samples&&maxMiss<.06,JSON.stringify(result.crossing))
    }
    assert.ok(new Set(result.metrics.map(x=>x.hash)).size>=3,'Study has no visible motion')
    if(!baseCase)assert.ok(new Set(result.metrics.map(x=>x.value)).size>1,'Expected a changing physical measurement')
    if(result.cover)writeFileSync(output+'/'+id+'-cover.jpg',Buffer.from(result.cover,'base64'))
    console.log(name+'.jpg',JSON.stringify(report))
  }finally{await browser.close()}
}
export async function lab(action,id=fixture){
  assert.equal(resolve('.').toLowerCase(),resolve(cwd).toLowerCase())
  assert.ok(id==='W00'||Object.hasOwn(cases,id),'Unknown study')
  mkdirSync(output,{recursive:true})
  if(action==='shader')return run('tools/shader.mjs')
  if(action==='check')return check()
  if(!['proof','gl','legacy','bench','pack'].includes(action))throw Error('Use shader, check, proof, gl, legacy, bench or pack')
  if(action==='pack'){
    const npm=process.env.WATERY_NPM||join(process.execPath,'../node_modules/npm/bin/npm-cli.js')
    assert.ok(npm&&existsSync(npm)&&npm.endsWith('npm-cli.js'),'Local npm required')
    const rawPacked=JSON.parse(run(npm,'pack','--offline','--ignore-scripts','--pack-destination',output,'--json'))
    const pkg=Array.isArray(rawPacked)?rawPacked[0]:(rawPacked.files?rawPacked:Object.values(rawPacked)[0])
    assert.ok(/^wateryjs-[\d.a-z-]+\.tgz$/.test(pkg.filename))
    for(const {path} of pkg.files){
      assert.ok(!path.includes('..')&&/^(src\/|docs\/[^/]+\.md$|package.json$|LICENSE$|README.md$)/.test(path),'Unexpected package entry '+path)
    }
    const parent=realpathSync(output),root=mkdtempSync(join(parent,'consumer-'))
    let browser,server
    try{
      const dest=join(root,'node_modules','wateryjs')
      mkdirSync(dest,{recursive:true})
      const unpack=spawnSync('tar',['-xf',join(output,pkg.filename),'--strip-components','1','-C',dest],{windowsHide:true})
      assert.equal(unpack.status,0,'Could not unpack local package')
      for(const {path} of pkg.files)assert.ok(readFileSync(path).equals(readFileSync(join(dest,path))),path)
      const info=JSON.parse(readFileSync(join(dest,'package.json'),'utf8'))
      writeFileSync(join(root,'package.json'),JSON.stringify({name:'standalone-water-host',private:true,type:'module'}))
      const verify=Object.keys(info.exports).map(id=>{
        const key=JSON.stringify('wateryjs'+id.slice(1))
        return "if(!Object.keys(await import("+key+")).length)throw Error("+key+");"
      }).join('\n')
      writeFileSync(join(root,'verify.mjs'),verify+'\nexport * from "wateryjs"')
      const api=await import(pathToFileURL(join(root,'verify.mjs')))
      for(const key of ['createWater','createBreaker','stoneCurrent','shoreField','createWaterSound','createWaterNetwork',
        'createOceanSpectrum','createCoastalForcing','createShipSimulation','createOceanProbes','createOpenSea'])
        assert.equal(typeof api[key],'function',key)
      console.log('Verified package and subpath exports',pkg.filename,pkg.files.length,Object.keys(info.exports).length)
      for(const name of ['package-host.js','verify-audio.mjs','sea-check.js'])copyFileSync(join('tools',name),join(root,name))
      writeFileSync(join(root,'index.html'),'<!doctype html><link rel="icon" href="data:,"><script type="module" src="./package-host.js"></script>')
      const {build,preview}=await import('vite')
      const built=await build({configFile:false,root,logLevel:'error',base:'./'})
      const paths=built.output.flatMap(x=>Object.keys(x.modules??{})).map(s=>s.replaceAll('\\','/'))
      assert.ok(paths.some(p=>p.includes('/node_modules/wateryjs/src/water.js')),'Build omitted installed package')
      assert.ok(!paths.some(p=>p.startsWith(resolve('src').replaceAll('\\','/')+'/')),'Imported source checkout')
      server=await preview({configFile:false,root,logLevel:'error',preview:{host:'127.0.0.1',port:0}})
      const {chromium}=await import('playwright')
      browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--enable-unsafe-webgpu']})
      for(const api of ['gpu','gl']){
        const page=await browser.newPage({viewport:{width:384,height:216}})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        page.on('console',m=>{if(m.type()==='error'||/GPUValidationError|INVALID_OPERATION|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(0,480))})
        await page.goto(server.resolvedUrls.local[0]+'?'+api)
        // A cold WebGL shader compile can block the first animation frame.
        await page.waitForFunction(()=>window.hostResult?.then!=null,null,{polling:100,timeout:120000})
        const result=await page.evaluate(()=>Promise.race([window.hostResult,
          new Promise(resolve=>setTimeout(()=>resolve({error:'Host timeout'}),210000))]))
        await page.close()
        assert.deepEqual(errors,[])
        assert.ok(!result.error,result.error)
        console.log('Consumer',JSON.stringify(result.data))
      }
    }finally{
      await browser?.close()
      await server?.close()
      if(dirname(realpathSync(root))===parent&&/^consumer-[\w-]{6}$/.test(basename(root)))rmSync(root,{recursive:true,force:true,maxRetries:3})
    }
    return
  }
  const {createServer}=await import('vite')
  const server=await createServer({configFile:false,root:cwd,logLevel:'error',server:{host:'127.0.0.1',port:5426,hmr:false,fs:{strict:true,allow:[cwd]}}})
  try{
    await server.listen()
    const base=server.resolvedUrls.local[0]
    if(action==='legacy'){
      const suite={W01:['foam-motion'],W02:['foam-motion','surface-motion'],W03:['immersion','temporal'],W04:['host'],W05:['surface-motion','temporal'],W06:['immersion'],W11:['network-host','host'],W12:['foam-motion','immersion','surface-motion','temporal','network-host','host']}
      for(const name of suite[id]||['host'])await browserRun('tools/'+name+'.mjs',base)
    }else if(action==='bench'){
      const scene=cases[id]?.[0]||'creek'
      const view=cases[id]?.[3]
      await browserRun('tools/bench.mjs',base,100,scene,Array.isArray(view)?view[0]:(view||''),cases[id]?.[1]||'')
    }else await capture(base,id,action==='gl'?'gl':'gpu',id==='W00')
  }finally{await server.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await lab(process.argv[2]||'proof',process.argv[3]||fixture)
