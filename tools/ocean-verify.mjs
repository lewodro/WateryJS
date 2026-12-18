import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({configFile:false,optimizeDeps:{include:['three','three/webgpu','three/tsl']},server:{port:0,host:'127.0.0.1',hmr:false}})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--enable-unsafe-webgpu']})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GPUValidationError/i.test(m.text()))errors.push(m.text())})
  const url=server.resolvedUrls.local[0]+'fft-test.html'
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}))
  await page.goto(url)
  const result=await page.evaluate(async()=>{
    const {createOceanTransform}=await import('/src/offshore/transform.js')
    const {createOceanSpectrum,createOceanReference}=await import('/src/offshore/spectrum.js')
    const {DataUtils}=await import('/node_modules/three/build/three.module.js')
    const adapter=await navigator.gpu.requestAdapter()
    const timing=adapter.features.has('timestamp-query')
    const device=await adapter.requestDevice({requiredFeatures:timing?['timestamp-query']:[]})
    device.addEventListener('uncapturederror',e=>console.error(e.error.message))
    const result={arch:adapter.info.architecture,tests:[]}
    const make=n=>device.createTexture({size:[n,n,9],format:'rgba16float',mipLevelCount:1+Math.log2(n),
      usage:GPUTextureUsage.COPY_SRC|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING})
    async function read(texture,mipLevel){
      const layers=texture.depthOrArrayLayers,size=texture.width>>mipLevel,bytesPerRow=Math.ceil(size/32)*256
      const copy=device.createBuffer({size:bytesPerRow*size*layers,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
      const enc=device.createCommandEncoder()
      enc.copyTextureToBuffer({texture,mipLevel},{buffer:copy,bytesPerRow,rowsPerImage:size},[size,size,layers])
      device.queue.submit([enc.finish()])
      await copy.mapAsync(GPUMapMode.READ)
      const words=new Uint16Array(copy.getMappedRange())
      const data=new Float32Array(size*size*4*layers)
      for(let j=0;j<size*layers;j++)for(let i=0;i<4*size;i++)
        data[j*size*4+i]=DataUtils.fromHalfFloat(words[j*bytesPerRow/2+i])
      copy.unmap();copy.destroy()
      return data
    }
    async function measure(run){
        const count=120
        const queries=device.createQuerySet({type:'timestamp',count:count*2})
        const buffer=device.createBuffer({size:count*16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})
        const copy=device.createBuffer({size:count*16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
        for(let i=0;i<count;i++)run(2+i/60,{querySet:queries,beginningOfPassWriteIndex:i*2,endOfPassWriteIndex:i*2+1})
        const enc=device.createCommandEncoder()
        enc.resolveQuerySet(queries,0,count*2,buffer,0);enc.copyBufferToBuffer(buffer,0,copy,0,count*16)
        device.queue.submit([enc.finish()])
        await copy.mapAsync(GPUMapMode.READ)
        const values=new BigUint64Array(copy.getMappedRange())
        const ms=[]
        for(let i=20;i<count;i++)ms.push(Number(values[i*2+1]-values[i*2])/1e6)
        ms.sort((a,b)=>a-b)
        const metrics={mean:ms.reduce((a,b)=>a+b)/ms.length,p95:ms[94]}
        copy.unmap();queries.destroy();buffer.destroy();copy.destroy()
        return metrics
    }
    try{
      for(const n of [32,64,256]){
        const s=createOceanSpectrum({n,depth:13.6})
        const texture=make(n)
        const cpu=createOceanReference(s),gpu=await createOceanTransform(device,s,texture)
        const runs=n===256?[.125]:[1.375,1.375+1/60,1.625,247928.21,1.375]
        let worst=0,rmse=0,mipError=0
        for(const t of runs){
          gpu.update(t,.82,1.06);gpu.update(t,.82,1.06)
          const ref=cpu.update(t,.82,1.06)
          const data=await read(texture,0),mip=await read(texture,Math.log2(n))
          let sum=0
          for(let i=0;i<ref.length;i++){
            const diff=Math.abs(data[i]-ref[i])
            if(!Number.isFinite(diff))throw Error('Nonfinite GPU field')
            worst=Math.max(worst,diff)
            sum+=diff*diff
          }
          rmse=Math.max(rmse,Math.sqrt(sum/data.length))
          for(let i=0;i<36;i++){
            const start=(i>>2)*n*n*4+(i&3)
            let sum=0
            for(let j=0;j<n*n;j++)sum+=ref[start+j*4]
            mipError=Math.max(mipError,Math.abs(sum/n/n-mip[i]))
          }
        }
        if(gpu.version!==runs.length)throw Error('Duplicate tick')
        result.tests.push({n,worst,rmse,mipError,bytes:gpu.bytes})
        if(timing&&n===256)result.computeMs=await measure((t,q)=>gpu.update(t,1,1,q))
        gpu.dispose();texture.destroy()
      }
      const {createLagoonTransform}=await import('/src/lagoon/transform.js')
      const {createSea}=await import('/src/lagoon/sea.js')
      const sea=createSea({seed:6138,swell:{scale:.85},ripple:{length:4.12,scale:.82,shortest:.13,longest:1.85}})
      const bands=[sea.swell,sea.ripple]
      const fields=bands.map(b=>b.encode())
      const targets=bands.map(({size:n})=>device.createTexture({size:[n,n],format:'rgba16float',
        usage:GPUTextureUsage.COPY_SRC|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING}))
      async function reject(fn,type){
        try{await fn()}catch(err){if(err.name===type)return;throw err}
        throw Error('Expected '+type)
      }
      await reject(()=>createLagoonTransform(device,fields,[targets[0],targets[0]]),'TypeError')
      await reject(()=>createLagoonTransform(device,fields,targets,{signal:AbortSignal.abort()}),'AbortError')
      const transform=await createLagoonTransform(device,fields,targets)
      await reject(()=>transform.update(NaN),'RangeError')
      const times=[0,1.375,1.375+1/60,-.1,47.78,247928.21,0]
      let height=0,slope=0,bound=0,rms=0
      for(const t of times){
        const clock=t-sea.period*Math.floor(t/sea.period)
        if(!transform.update(clock)||transform.update(clock))throw Error('Lagoon clock')
        sea.update(t,true)
        for(let i=0;i<2;++i){
          const b=bands[i],data=await read(targets[i],0)
          if(b.ready)throw Error('Unexpected CPU evaluation')
          const h=b.height,sx=b.slopeX,sz=b.slopeZ
          if(!b.ready)throw Error('Stale CPU grid')
          bound=Math.max(bound,Math.abs(b.bound-data[3]))
          let sum=0
          for(let j=0;j<h.length;j++){
            const dh=Math.abs(data[4*j]-h[j])
            height=Math.max(height,dh)
            slope=Math.max(slope,Math.abs(data[4*j+1]-sx[j]),Math.abs(data[4*j+2]-sz[j]))
            sum+=dh*dh
          }
          rms=Math.max(rms,Math.sqrt(sum/h.length))
        }
      }
      if(transform.version!==times.length)throw Error('Duplicate lagoon tick')
      result.lagoon={height,slope,bound,rms,bytes:transform.bytes}
      if(timing)result.lagoon.computeMs=await measure((t,q)=>transform.update(t,q))
      transform.dispose();transform.dispose()
      await reject(()=>transform.update(0),'Error')
      for(const t of targets)t.destroy()
      const {verifySwash}=await import('/tools/grid-verify.mjs')
      result.swash=await verifySwash(device,timing?measure:null)
    }finally{device.destroy()}
    const {verifyCascade}=await import('/tools/grid-verify.mjs')
    result.cascade=[await verifyCascade(true),await verifyCascade(false)]
    return result
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[])
  for(const g of result.cascade){
    assert.ok(g.position<.00002&&g.margin<.00001&&g.chart<.00001&&g.holes===0&&g.foamRms<.00001,JSON.stringify(g))
    if(g.api==='webgpu')assert.equal(g.bankBytes,65*128*61*4,'Missing shore stage coverage')
    const b=g.surf
    // The breaker samples a filtered byte lattice and a half-float
    // shoreline texture. Compare physical distances in metres.
    assert.ok(b.count===270336&&b.position<.0015&&b.rms<.00018&&b.foam<.012&&b.chart<.00005,JSON.stringify(b))
  }
  const s=result.swash
  assert.ok(s.depthRms<.002&&s.foam<.02&&s.wet<.005&&s.front<.035&&s.area<.25&&s.volume<.003,JSON.stringify(s))
  const l=result.lagoon
  assert.ok(l.height<.0001&&l.slope<.0008&&l.bound<.0001&&l.rms<.00002,JSON.stringify(l))
  for(const t of result.tests){
    assert.ok(t.worst<.006&&t.rmse<.0005&&t.mipError<.007,JSON.stringify(t))
  }
}finally{await browser?.close();await server.close()}
