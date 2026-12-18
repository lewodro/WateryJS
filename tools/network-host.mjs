import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const base=process.argv[2]??'http://127.0.0.1:5173/'
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--enable-unsafe-webgpu']})
try{
  for(const api of ['gpu','gl']){
    const page=await browser.newPage({viewport:{width:640,height:360}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/GPUValidationError|INVALID_OPERATION|CONTEXT_LOST/i.test(m.text()))errors.push(m.text().slice(0,480))})
    await page.goto(base+'?scene=world&study=connected&view=fall&frame=2&'+api+(api==='gl'?'&bake=cpu':''))
    await page.waitForFunction(()=>window.ready||window.failure,null,{timeout:100000})
    assert.equal(await page.evaluate(()=>window.failure),undefined)
    const result=await page.evaluate(async()=>{
      const {createWater,createWaterNetwork}=await import('/src/index.js')
      const T=await import('/node_modules/three/build/three.module.js')
      const {water,r,scene,lab,camera}=study
      const {network,sheet,weatherField}=lab
      const ok=(b,msg)=>{if(!b)throw Error(msg)}
      const eq=(a,b)=>Math.abs(a-b)<1e-6
      const column=y=>water.columnAt(0,y,-2.62)
      ok(column(.3).medium==='air'&&column(.3).layers===2,'Air gap')
      ok(column(-.1).bodyId==='lake'&&column(-.1).wet,'Lower interval')
      ok(column(1.12).bodyId==='reach'&&column(1.12).wet,'Upper interval')
      // The inlet overhangs its reservoir by 29 cm. Between the two
      // grids there must still be a lower lake, air, then a short chord.
      const gap=water.columnAt(0,.3,-1.69),lower=water.columnAt(0,-.1,-1.69)
      const ledge=water.query(0,-1.69),upper=water.columnAt(0,ledge.surface-.005,-1.69)
      ok(gap.medium==='air'&&Math.abs(gap.ceiling-.935)<1e-5&&gap.layers===2,'False water under projecting inlet')
      ok(lower.bodyId==='lake'&&lower.wet&&lower.layers===2&&lower.ceiling<.2,'Lost pool below bridge')
      ok(upper.bodyId==='sheet'&&upper.wet&&ledge.layers===2&&eq(upper.floor,ledge.floor)&&ledge.depth<.6,'Projecting inlet')
      ok(eq(water.heightAt(0,-2.62),network.level('reach'))&&eq(water.sample(0,-2.62).z,network.state('reach').vz),'Inlet ownership')
      ok(!water.query(-2.45,.49).valid&&!water.query(6.7,-5).valid,'Dry island or empty basin')
      ok(water.query(0,-2.62).vz>0&&water.stats.localWeather,'Flow or weather missing')
      // The transmitted ray and bottom edge cross in the same step
      // here. Missing the final bracket leaves a stripe across the flume.
      study.choose('above')
      const canvas=document.createElement('canvas')
      const width=canvas.width=r.domElement.width>>1,height=canvas.height=r.domElement.height
      const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
      const edge={}
      for(const debug of ['final','receiver']){
        water.set({debug})
        await new Promise(resolve=>requestAnimationFrame(resolve))
        renderAt(1)
        ctx.drawImage(r.domElement,-width/2,0)
        const pixels=ctx.getImageData(0,0,width,height).data
        let peak=0
        for(let j=Math.floor(.75*height);j<height-1;j++){
          let sum=0
          for(let i=0,k=j*width*4+1;i<width;i++,k+=4)sum+=Math.abs(pixels[k+4*width]-pixels[k])
          peak=Math.max(peak,sum/width)
        }
        edge[debug]=peak
      }
      ok(edge.receiver>5&&edge.receiver<45&&edge.final<2.6,'Abrupt edge at the flume '+JSON.stringify(edge))
      water.set({debug:'final'})
      study.choose('fall')
      renderAt(2)
      const Target=r.isWebGPURenderer?T.RenderTarget:T.WebGLRenderTarget
      const source=new Target(384,216,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(384,216)})
      const one=new Target(384,216),two=one.clone(),prior=new Target(40,40)
      prior.scissor.set(4,4,32,32);prior.scissorTest=true;prior.viewport.set(4,4,32,32)
      camera.setViewOffset(640,360,61,24,528,297)
      const alt=camera.clone()
      alt.position.set(.13,-.15,-3.3);alt.lookAt(0,.15,-1.05);alt.updateMatrixWorld()
      r.autoClear=false;r.setRenderTarget(prior)
      const restored=()=>ok(r.getRenderTarget()===prior&&!r.autoClear&&prior.scissorTest&&prior.viewport.z===32&&camera.view.offsetX===61,'Host renderer leaked')
      water.advance(2.5);restored()
      const version=network.revision,forcing=weatherField.version
      water.render(scene,camera,2.5,one);restored()
      const visible=water.stats.network.visible
      water.render(scene,alt,2.5,two);restored()
      ok(network.revision===version&&forcing===weatherField.version,'Repeated camera advanced simulation')
      ok(water.stats.network.visible[0]==='lake','Underwater lens priority')
      r.setRenderTarget(source);r.autoClear=true;r.render(scene,camera)
      r.setRenderTarget(prior);r.autoClear=false
      water.compose(camera,source,2.5,two);restored()
      ok(network.revision===version,'Compose advanced simulation')
      const pixels=target=>r.readRenderTargetPixelsAsync(target,0,0,384,216,r.isWebGPURenderer?0:new Uint8Array(384*216*4))
      const A=await pixels(one),B=await pixels(two)
      let error=0,max=0,lo=255,hi=0
      for(let i=0;i<A.length;i+=4){
        hi=Math.max(hi,A[i]);lo=Math.min(lo,A[i])
        for(let j=0;j<3;j++){const e=Math.abs(A[i+j]-B[i+j]);error+=e;max=Math.max(e,max)}
      }
      error/=384*216*3
      ok(hi-lo>10&&error<.5,'Compositor mismatch '+JSON.stringify({error,max,hi,lo}))
      const draw=scene.onBeforeRender
      let failed=false
      scene.onBeforeRender=()=>{throw Error('opaque capture failed')}
      try{water.render(scene,camera,2.5,one)}catch(e){failed=e.message==='opaque capture failed'}
      scene.onBeforeRender=draw
      ok(failed,'Host exception lost');restored()
      const x=2**31,z=-(2**30)
      const far=createWaterNetwork({bodies:[{id:'far',minX:x-6,maxX:x+6,minZ:z-8,maxZ:z+7,level:0,floor:-2,slope:[.012,.002]}]})
      for(let i=0;i<20;i++){
        const change=i%2===0
        water.set(change?{network:far,sheet:null,weatherField:null,originXZ:[x,z],resolution:.625}
          :{network,sheet,weatherField,originXZ:[0,0],resolution:1})
        water.render(scene,change?alt:camera,2.5,one);restored()
        const q=water.query(0,-2.62)
        if(change)ok(q.bodyId==='far'&&eq(q.surface,(-2.62+.5)*.002)&&Number.isFinite(q.nz),'Rebased sample '+JSON.stringify(q))
        else ok(q.bodyId==='reach'&&q.vz>0&&eq(q.surface,network.level('reach')),'Network rebind')
      }
      for(const size of [320,588,144]){
        one.setSize(size,size*.5)
        water.render(scene,camera,2.5,one);restored()
        ok(water.stats.width===size&&water.stats.height===size*.5,'Offscreen resize')
      }
      const ctrl=new AbortController()
      ctrl.abort()
      let aborted=false
      try{await createWater({renderer:r,signal:ctrl.signal})}catch(e){aborted=e.name==='AbortError'}
      ok(aborted,'Initialisation ignored abort')
      water.dispose();water.dispose()
      ok(!weatherField.disposed&&network.state('reach').volume>0,'Host ownership')
      const next=await createWater({renderer:r,network,sheet,weatherField})
      next.render(scene,alt,3,one);restored()
      ok(next.stats.frame===1,'Renderer reuse')
      next.dispose()
      r.setRenderTarget(null);r.autoClear=true
      for(const t of [one,two,source,prior])t.dispose()
      return {visible,mean:error,max,edge,frames:water.stats.frame,residual:network.stats.residual,revision:network.revision}
    })
    await page.close()
    assert.deepEqual(errors,[])
    console.log(api,JSON.stringify(result))
  }
}finally{await browser.close()}
