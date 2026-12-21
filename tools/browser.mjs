import { chromium } from 'playwright'
import { createServer, preview } from 'vite'
import { strict as assert } from 'node:assert'

const option = key => process.argv.includes('--' + key)
const gpu = option('webgpu')
const args = ['--enable-unsafe-webgpu']
if (option('software') && gpu && process.platform==='win32') {
  // Keep the native compositor. Forcing Vulkan here can remove the adapter.
  args.push('--enable-gpu','--ignore-gpu-blocklist','--use-webgpu-adapter=swiftshader')
} else if (option('software')) args.push('--enable-features=Vulkan', '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader', '--use-vulkan=swiftshader', '--disable-vulkan-surface', '--use-webgpu-adapter=swiftshader')
const config = { host: '127.0.0.1', port: 5247, strictPort: false }
const build = option('preview')
const server = build ? await preview({ preview: config }) : await createServer({ server: config })
let browser
try {
  if (!build) await server.listen()
  const url = server.resolvedUrls.local[0]
  browser = await chromium.launch({ args, channel: process.env.PLAYWRIGHT_CHANNEL ?? (process.platform==='win32' ? 'chromium' : undefined) })
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  const errors = []
  page.on('pageerror', e => { errors.push(String(e)); console.error(e) })
  page.on('console', m => { if (m.type() === 'error' || /GPUValidationError/.test(m.text())) { errors.push(m.text()); console.error(m.text()) } })
  await page.goto(url + '?frame=2.1&bake=cpu' + (gpu ? '&gpu' : '&gl'),
    { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => window.failure || window.ready?.frame > 0, null, { timeout: 60000 })
  const failure = await page.evaluate(() => window.failure)
  if (failure) throw new Error(failure)
  const stats = await page.evaluate(() => window.ready)
  assert.equal(stats.renderer, gpu ? 'webgpu' : 'webgl2')
  if (gpu && option('software')) {
    const software=await page.evaluate(()=>study.r.backend.device.adapterInfo.isFallbackAdapter)
    assert.equal(software,true,'Expected a software adapter')
  }
  assert.equal(await page.inputValue('#quality'),gpu&&!option('software')?'2':'1')
  async function quality(level){
    await page.selectOption('#quality',String(level),{force:true})
    await page.evaluate(()=>renderAt(0))
  }
  async function snapshot() {
    // Present the fixed frame before reading it back. Switching materials
    // can otherwise capture the previous composition on a busy GPU.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    return page.screenshot({ timeout: 45000 })
  }
  const a = await snapshot()
  await page.evaluate(() => window.renderAt(2.4))
  const b = await snapshot()
  assert.deepEqual(errors, [])
  assert.ok(a.length > 20000 && b.length > 20000)
  assert.ok(!a.equals(b), 'Two different times must produce distinct frames')
  console.log(stats.renderer, 'creek smoke check passed')

  // Starting on the sandbar must leave the optional canopy unloaded.
  const packs = []
  page.on('response', r => {
    const name = /\/(lagoon|reef|garden|corals)(?:-[^/]+)?\.bin(?:\?|$)/.exec(r.url())?.[1]
    if (name) packs.push(r.ok() ? name : r.status())
  })
  await page.goto(url + '?study=lagoon&view=reef&frame=0&q=1&dpr=1&' + (gpu ? 'gpu' : 'gl'),
    { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => window.failure || window.ready, null, { timeout: 60000 })
  assert.equal(await page.evaluate(() => window.failure), undefined)
  assert.deepEqual(packs, [])
  // ANGLE can round a few final channels differently after switching
  // shader programs. Keep the WebGPU check exact. On GL, limit a mismatch
  // to a single quantization step in fewer than 1 in 10,000 channels.
  async function sameLagoonFrame(frame) {
    const next = await snapshot()
    if (frame.equals(next)) return true
    if (gpu) return false
    const difference = await page.evaluate(async frames => {
      const [a, b] = await Promise.all(frames.map(async base64 => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + base64
        await image.decode()
        const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
        ctx.drawImage(image, 0, 0)
        return ctx.getImageData(0, 0, image.width, image.height).data
      }))
      let changed = 0
      for (let i=0; i<a.length; i++) {
        if (a[i] === b[i]) continue
        if (Math.abs(a[i]-b[i]) > 1 || ++changed*10000 >= a.length) return -1
      }
      return a.length === b.length ? changed : -1
    }, [frame.toString('base64'), next.toString('base64')])
    if (difference > 0) console.log('WebGL replay: one-step rounding in', difference, 'channels')
    return difference >= 0
  }

  const sand = await snapshot()
  await page.evaluate(() => { study.choose('meadow'); renderAt(0) })
  await page.waitForFunction(() => !!study.lab.meadow)
  const before = await page.evaluate(() => {
    renderAt(0)
    return { ...study.lab.meadow.stats, visible: study.lab.meadow.group.visible }
  })
  assert.ok(before.visible && before.draws > 0 && before.draws <= 18)
  const grass = await snapshot()
  // Keep the photon map fixed. Re-accumulating half floats at the
  // same timestamp can change the last bit on a parallel GPU.
  const clear = await page.evaluate(() => {
    study.choose('reef')
    renderAt(0)
    return !study.lab.meadow.group.visible && study.water.uniforms.lgBedInfo.value.z === 0
  })
  assert.ok(clear)
  assert.ok(await sameLagoonFrame(sand), 'Leaving the meadow must restore the bare sand')
  await page.evaluate(() => { study.choose('meadow'); renderAt(0) })
  assert.ok(await sameLagoonFrame(grass), 'Switching back must restore the canopy at the same time')
  assert.deepEqual(packs, ['lagoon'])
  await page.evaluate(() => { study.choose('coral'); renderAt(0) })
  await page.waitForFunction(() => !!study.lab.reef)
  const garden = await page.evaluate(() => {
    renderAt(0)
    return study.lab.reef.group.visible && !study.lab.meadow.group.visible
  })
  assert.ok(garden)
  const flowers = await snapshot()
  assert.ok(!grass.equals(flowers))
  const dive = await page.evaluate(() => {
    study.choose('glide')
    renderAt(0)
    return study.camera.position.y > 0 && study.lab.reef.group.visible
  })
  assert.ok(dive)
  await page.evaluate(() => { study.choose('meadow'); renderAt(0) })
  assert.ok(await sameLagoonFrame(grass), 'A second layout must leave the seagrass intact')
  assert.deepEqual(packs, ['lagoon', 'reef'])
  await page.evaluate(() => { study.choose('garden'); renderAt(0) })
  await page.waitForFunction(() => !!study.lab.garden)
  const animals = await page.evaluate(() => {
    renderAt(0)
    return study.lab.garden.group.visible && !study.lab.reef.group.visible &&
      !study.lab.meadow.group.visible && study.lab.garden.stats.triangles > 40000
  })
  assert.ok(animals)
  const corals = await snapshot()
  assert.deepEqual(packs, ['lagoon','reef','garden'])
  await quality(2)
  await page.waitForFunction(()=>study.lab.garden.group.children.some(m=>m.name.endsWith('Macro')))
  await page.evaluate(()=>renderAt(0))
  assert.ok(await page.evaluate(()=>study.lab.garden.stats.triangles>200000))
  assert.ok(!corals.equals(await snapshot()))
  await quality(1)
  assert.ok(await sameLagoonFrame(corals),'High must restore both the shells and the original sand')
  assert.ok(!flowers.equals(corals))
  await page.evaluate(() => { study.choose('meadow'); renderAt(0) })
  assert.ok(await sameLagoonFrame(grass), 'The coral garden must release the shaded sand')
  await page.evaluate(() => { study.choose('garden'); renderAt(0) })
  assert.ok(await sameLagoonFrame(corals), 'Revisiting the coral garden must reuse the bed')
  await page.evaluate(() => renderAt(2.4))
  assert.ok(!corals.equals(await snapshot()))
  await page.evaluate(() => { study.choose('meadow'); renderAt(2.4) })
  assert.ok(!grass.equals(await snapshot()))
  assert.deepEqual(packs, ['lagoon', 'reef', 'garden', 'corals'])
  assert.deepEqual(errors, [])
  console.log(stats.renderer, 'lagoon gardens, replay and lazy loading passed')

  packs.length = 0
  await page.goto(url + '?study=swash&view=cove&frame=0&q=1&dpr=1&' + (gpu ? 'gpu' : 'gl'),
    { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForFunction(() => window.failure || window.ready, null, { timeout: 90000 })
  assert.equal(await page.evaluate(() => window.failure), undefined)
  assert.deepEqual(packs, [])
  const cove = await snapshot()
  await page.evaluate(() => { study.choose('reef'); renderAt(0) })
  await page.waitForFunction(() => !!study.lab.reef, null, { timeout: 60000 })
  const low = await page.evaluate(() => {
    renderAt(0)
    return study.lab.reef.group.visible && study.lab.reef.stats.draws === 3 &&
      study.lab.reef.stats.triangles < 40000
  })
  assert.ok(low)
  const coast = await snapshot()
  await quality(2)
  const full=await page.evaluate(()=>study.lab.reef.stats)
  assert.ok(full.draws===3&&full.triangles>140000&&full.triangles<1200000)
  assert.ok(!coast.equals(await snapshot()))
  await quality(1)
  assert.ok(coast.equals(await snapshot()),'The compact shore must restore the original planting')
  assert.ok(!coast.equals(cove))
  await page.evaluate(() => { study.choose('cove'); renderAt(0) })
  assert.ok(cove.equals(await snapshot()), 'Leaving the reef must restore the cove lighting and sand')
  await page.evaluate(() => { study.choose('reef'); renderAt(0) })
  assert.ok(coast.equals(await snapshot()), 'The shallow reef is reusable')
  assert.deepEqual(packs, ['reef'])
  assert.deepEqual(errors, [])
  console.log(stats.renderer, 'coastal reef and cove restoration passed')
} finally {
  await browser?.close()
  await server.close()
}
