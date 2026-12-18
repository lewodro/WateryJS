// Run against npm run dev or a production preview. These timings exclude
// compilation and presentation. Readback is deliberately outside CPU time.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
const base = process.argv[2] ?? 'http://127.0.0.1:5173/'
const count = Number(process.argv[3] ?? 100)
const scene=process.argv[4] ?? 'creek'
const view=process.argv[5] ?? ''
const studyName=process.argv[6] ?? ''
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL ?? 'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu']})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error' || /GPUValidationError/.test(m.text())) errors.push(m.text()) })
  const launched=Date.now()
  await page.goto(base+'?frame=1&gpu&bench&dpr=1&scene='+scene+(view?'&view='+view:'')+(studyName?'&study='+studyName:''))
  await page.waitForFunction(()=>window.ready || window.failure,null,{timeout:100000})
  assert.equal(await page.evaluate(()=>window.failure),undefined)
  const readyMs=Date.now()-launched
  const standalone=await page.evaluate(()=>Boolean(study.lab))
  for (const [width,height] of [[1600,900],[1920,1080]]) {
    await page.setViewportSize({width,height})
    await page.waitForFunction(w=>study.r.domElement.width === w,width)
    for (const tier of (standalone?['scene']:['dry','screen','mirror'])) {
      const result = await page.evaluate(async ({tier,count})=>{
        const {r,water} = study
        r.info.autoReset = false
        const device = r.backend.device
        const pool = r.backend.timestampQueryPool.render
        if (!device.features.has('timestamp-query') || !pool?.timestamps) throw Error('GPU timestamps unavailable')
        if(tier!=='scene')water.set({mirror:tier === 'mirror' ? 0.46 : 0})
        const MAX_COMPUTE_PASSES = 256
        const canComputeTS = device.features.has('timestamp-query') &&
          typeof GPUCommandEncoder !== 'undefined' &&
          typeof GPUCommandEncoder.prototype.beginComputePass === 'function' &&
          typeof device.createQuerySet === 'function'
        let querySet, resolveBuf, readBuf
        if (canComputeTS) {
          const maxQueries = MAX_COMPUTE_PASSES * 2
          querySet = device.createQuerySet({type:'timestamp',count:maxQueries})
          resolveBuf = device.createBuffer({size:maxQueries*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})
          readBuf = device.createBuffer({size:maxQueries*8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
        }
        const resolveComputeTimestamps = async passCount => {
          if (!passCount) return 0
          const queryCount = passCount * 2
          const byteSize = queryCount * 8
          const enc = device.createCommandEncoder()
          enc.resolveQuerySet(querySet,0,queryCount,resolveBuf,0)
          enc.copyBufferToBuffer(resolveBuf,0,readBuf,0,byteSize)
          device.queue.submit([enc.finish()])
          await readBuf.mapAsync(GPUMapMode.READ,0,byteSize)
          try {
            const data = new BigUint64Array(readBuf.getMappedRange(0,byteSize))
            let totalNs = 0n
            for (let p=0; p<passCount; p++) {
              const start = data[p*2], end = data[p*2+1]
              if (end >= start) totalNs += end - start
            }
            return Number(totalNs) / 1e6
          } finally {
            readBuf.unmap()
          }
        }
        const cpu = [], gpu = [], renderGpu = [], computeGpu = []
        let calls, triangles, passes, computePasses,firstCPU
        const peak={geometries:0,textures:0}
        const summarize = a => {
          a.sort((a,b)=>a-b)
          const avg = a.reduce((a,b)=>a+b)/a.length
          return [avg,a[Math.ceil(a.length*.95)-1]].map(n=>Number(n.toFixed(3)))
        }
        try {
          await r.resolveTimestampsAsync()
          const origBeginComputePass = canComputeTS ? GPUCommandEncoder.prototype.beginComputePass : null
          for (let i=-24; i<count; i++) {
            // Isolate each draw in a real frame. Otherwise Three can skip
            // moving shadows on fast GPUs. Exclude the wait from CPU cost.
            await new Promise(resolve=>requestAnimationFrame(resolve))
            pool.timestamps.clear()
            r.info.reset()
            let frameComputePasses = 0
            const t = 2.1 + i/60
            // Instrument raw compute passes only around renderAt so engine code stays untouched.
            if (canComputeTS) {
              GPUCommandEncoder.prototype.beginComputePass = function(descriptor) {
                if (descriptor?.timestampWrites) throw Error('Compute pass timestampWrites collision')
                if (frameComputePasses >= MAX_COMPUTE_PASSES) throw Error(`Exceeded max compute passes (${MAX_COMPUTE_PASSES})`)
                const idx = frameComputePasses++ * 2
                const desc = descriptor ? {...descriptor} : {}
                desc.timestampWrites = {querySet,beginningOfPassWriteIndex:idx,endOfPassWriteIndex:idx+1}
                return origBeginComputePass.call(this,desc)
              }
            }
            const begin = performance.now()
            try {
              renderAt(t,tier==='dry')
            } finally {
              if (canComputeTS) GPUCommandEncoder.prototype.beginComputePass = origBeginComputePass
            }
            const elapsed = performance.now()-begin
            if(i===-24)firstCPU=Number(elapsed.toFixed(3))
            peak.geometries=Math.max(peak.geometries,r.info.memory.geometries??0)
            peak.textures=Math.max(peak.textures,r.info.memory.textures??0)
            // The renderer's return value only covers its last render().
            // Sum each recorded pass once, including final output conversion.
            const [,computeMs] = await Promise.all([
              r.resolveTimestampsAsync(),
              canComputeTS ? resolveComputeTimestamps(frameComputePasses) : 0,
            ])
            const times = Array.from(pool.timestamps.values())
            if (!times.length) throw Error('No recorded timestamps')
            if (i>=0) {
              const renderMs = times.reduce((a,b)=>a+b,0)
              cpu.push(elapsed)
              gpu.push(renderMs + computeMs)
              if (canComputeTS) {
                renderGpu.push(renderMs)
                computeGpu.push(computeMs)
                computePasses = frameComputePasses
              }
              passes=times.length
              calls=r.info.render.drawCalls
              triangles=r.info.render.triangles
            }
          }
          const report = {adapter:device.adapterInfo.architecture,tier,count,cpu:summarize(cpu),gpu:summarize(gpu),passes,calls,triangles,firstCPU,peak}
          if (canComputeTS) Object.assign(report,{renderGPU:summarize(renderGpu),computeGPU:summarize(computeGpu),computePasses})
          return report
        } finally {
          querySet?.destroy()
          resolveBuf?.destroy()
          readBuf?.destroy()
        }
      },{tier,count})
      console.log(JSON.stringify({scene,study:studyName||undefined,view:view||'hero',width,height,readyMs,...result}))
      assert.deepEqual(errors,[])
    }
  }
} finally { await browser.close() }
