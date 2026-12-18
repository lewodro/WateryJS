import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, DepthTexture } from 'three'
import { createSplash, createSurfSplash, createShoreSplash, splashTexture } from '../src/splash.js'
import { createSurfZone } from '../src/surf-zone.js'
import { createSwash, createWaveTrain } from '../src/swash/index.js'
import { createBeach } from '../src/swash/beach.js'

const renderer = { isWebGLRenderer: true }
const seed = 6138
const shore = () => createShoreSplash(createSwash({ beach: createBeach({ seed }), waves: createWaveTrain({ seed, anchor: 6, depth: .4 }), cell: .14, rate: 60 }))
const surf = () => createSurfSplash(createSurfZone({ seed }))

// Flights in the air at t, independent of their slot in the pool.
function airborne(splash, t) {
  const out = []
  for (let k = 0; k < splash.pool.length; k += splash.stride) {
    const age = t - splash.pool[k]
    if (age >= 0 && age < splash.pool[k + 8]) out.push([...splash.pool.slice(k, k + splash.stride)].join())
  }
  return out.sort()
}

for (const [name, make, t] of [['surf', surf, 3.2], ['shore', shore, 6]]) {
  test(name + ' splash does not depend on the frame rate and survives a seek', async () => {
    const a = await createSplash({ renderer, source: make(), budget: 8192 }), b = await createSplash({ renderer, source: make(), budget: 8192 })
    for (let i = 0; i <= t * 60; i++) a.update(i / 60)
    a.update(t)
    for (let i = 0; i < 40; i++) b.update(t * i / 40 + .4 * t / 40 * (i % 2))
    b.update(t)
    const first = airborne(a, t)
    assert.ok(first.length > 40, 'nothing in the air: ' + first.length)
    assert.deepEqual(airborne(b, t), first)
    a.update(t + 3)
    a.update(t)
    assert.deepEqual(airborne(a, t), first)
    a.dispose(); b.dispose()
  })
}

test('splashes are tied to the impact and silent between waves', () => {
  const zone = createSurfZone({ seed }), source = createSurfSplash(zone, { wind: 0 })
  const hit = zone.impact(zone.transect(0), 0)
  const near = t => { let n = 0; source.step(t, (kind, x) => { if (Math.abs(x) < .3) n++ }, () => .5); return n }
  assert.ok(near(hit.time + .05) > 0)
  assert.equal(near(hit.time - .1), 0)
  assert.equal(near(hit.time + .6), 0)
})

test('shore splashes start at wet cells against rock and point away from it', () => {
  const source = shore()
  assert.ok(source.walls.length > 30)
  for (const w of source.walls) assert.ok(Math.abs(Math.hypot(w.x, w.z) - 1) < 1e-9)
  source.reset()
  let peak = 0
  for (let i = 0; i < 480; i++) source.step(i / 60, (kind, x, y, z, vx, vy) => {
    assert.ok([x, y, z, vx, vy].every(Number.isFinite))
    assert.ok(vy > 0)
    peak = Math.max(peak, vy * vy / 19.62)
  }, Math.random)
  assert.ok(peak > .15 && peak < 1.5, 'peak height ' + peak)
})

test('splash projection stays bounded and clears behind the lens', async () => {
  const splash = await createSplash({ renderer, source: surf(), budget: 500 }), depth = new DepthTexture(1, 1)
  const object = await splash.prepare(depth)
  const camera = new PerspectiveCamera(50, 1.6, .05, 100)
  camera.position.set(0, .8, 1); camera.lookAt(0, .2, -3); camera.updateMatrixWorld()
  splash.frame(camera, 3.3, depth, null, 540)
  assert.ok(splash.count > 0 && splash.count <= 500)
  assert.equal(object.visible, true)
  camera.lookAt(0, .2, 30); camera.updateMatrixWorld()
  splash.frame(camera, 3.3, depth, null, 540)
  assert.equal(splash.count, 0)
  assert.equal(object.visible, false)
  splash.dispose()
  assert.throws(() => splash.frame(camera, 1, depth, null, 540), /disposed/)
})

test('splash tile keeps a clear border and fills all four kinds', () => {
  const n = 256, tile = splashTexture(1, n), sum = [0, 0, 0, 0]
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) {
    const v = tile[4 * (j * n + i) + c]
    sum[c] += v / 255 / n / n
    if (!i || !j || i === n - 1 || j === n - 1) assert.ok(v < 6, 'edge ' + c + ' ' + v)
  }
  for (const v of sum) assert.ok(v > .004 && v < .7, sum.join())
})
