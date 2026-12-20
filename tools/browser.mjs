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
  const snapshot = () => page.screenshot({ timeout: 45000 })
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
    const name = /\/(lagoon|reef)(?:-[^/]+)?\.bin(?:\?|$)/.exec(r.url())?.[1]
    if (name) packs.push(r.ok() ? name : r.status())
  })
  await page.goto(url + '?study=lagoon&view=reef&frame=0&dpr=1&' + (gpu ? 'gpu' : 'gl'),
    { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => window.failure || window.ready, null, { timeout: 60000 })
  assert.equal(await page.evaluate(() => window.failure), undefined)
  assert.deepEqual(packs, [])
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
  assert.ok(sand.equals(await snapshot()), 'Leaving the meadow must restore the bare sand')
  await page.evaluate(() => { study.choose('meadow'); renderAt(0) })
  assert.ok(grass.equals(await snapshot()), 'Switching back must restore the canopy at the same time')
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
  assert.ok(grass.equals(await snapshot()), 'A second layout must leave the seagrass intact')
  await page.evaluate(() => renderAt(2.4))
  assert.ok(!grass.equals(await snapshot()))
  assert.deepEqual(packs, ['lagoon', 'reef'])
  assert.deepEqual(errors, [])
  console.log(stats.renderer, 'lagoon gardens, replay and lazy loading passed')

  packs.length = 0
  await page.goto(url + '?study=swash&view=cove&frame=0&dpr=1&' + (gpu ? 'gpu' : 'gl'),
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
