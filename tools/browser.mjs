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
  await page.goto(url + '?frame=2.1&bake=cpu' + (gpu ? '&gpu' : '&gl'))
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
} finally {
  await browser?.close()
  await server.close()
}
