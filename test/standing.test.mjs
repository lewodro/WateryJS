import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { PerspectiveCamera } from 'three'
import { createCascade, createDropletCloud, createSpillway, createWaterSpray } from '../src/index.js'

const make = flow => createCascade({ spill: createSpillway({ flow }), bed: () => -.5, columns: 49, rows: 41, poolRows: 43 })
const tables = f => f.scene.children.map(m => Float32Array.from(m.material.uniforms.profileMap.value.image.data))

test('a fall stands while its clock stands, and time t does not depend on the way there', () => {
  for (const flow of ['normal', 'cycle']) {
    const a = make(flow), b = make(flow), t = 4.3
    a.update(t)
    const still = tables(a), versions = a.scene.children.map(m => m.material.uniforms.profileMap.value.version)
    const air = Float32Array.from(a.plume.mist)
    a.plume.update(t)
    const mist = Float32Array.from(a.plume.mist)
    for (let i = 0; i < 30; i++) { a.update(t); a.plume.update(t) }
    assert.deepEqual(a.scene.children.map(m => m.material.uniforms.profileMap.value.version), versions)
    for (let i = 0; i <= 258; i++) { b.update(i / 60); b.plume.update(i / 60) }
    b.update(t); b.plume.update(t)
    assert.deepEqual(tables(b), still)
    assert.deepEqual(Float32Array.from(b.plume.mist), mist)
    assert.ok(air.length === mist.length)
    // A clock at one hundredth speed moves every point smoothly.
    let last = still[0], most = 0
    for (let i = 1; i <= 24; i++) {
      a.update(t + i / 6000)
      const now = tables(a)[0]
      for (let k = 1; k < now.length; k += 8) most = Math.max(most, Math.abs(now[k] - last[k]))
      last = now
    }
    assert.ok(most > 0 && most < .004, 'no jump within a slow step: ' + most)
    a.dispose(); b.dispose()
  }
})

test('spray of a standing fall keeps its drops wherever the camera goes', () => {
  const f = make('normal'), spray = createWaterSpray({ emitters: f.emitters, track: f.track, budget: 300, seed: 5, families: true })
  const camera = new PerspectiveCamera(46, 1.6, .03, 100)
  camera.position.set(.2, .6, 1.6); camera.updateMatrixWorld()
  spray.update(6.2, camera)
  const n = spray.object.count, a = spray.object.instanceMatrix.array.slice(0, 16 * n)
  camera.position.set(1.4, .3, .2); spray.update(6.2, camera); spray.update(1.1, camera)
  camera.position.set(.2, .6, 1.6); spray.update(6.2, camera)
  assert.equal(spray.object.count, n)
  assert.deepEqual(spray.object.instanceMatrix.array.slice(0, 16 * n), a)
  spray.dispose(); f.dispose()
})

test('a droplet cloud checks its input, follows the host clock and stays bounded', async () => {
  const cascade = make('normal'), renderer = { isWebGLRenderer: true }
  assert.throws(() => createDropletCloud({ cascade }), TypeError)
  assert.throws(() => createDropletCloud({ renderer }), TypeError)
  for (const bad of [{ count: 0 }, { count: 300001 }, { count: 1.5 }, { size: 0 }, { seed: NaN }, { sun: [0, 0, 0] }])
    assert.throws(() => createDropletCloud({ renderer, cascade, ...bad }), RangeError)
  const cloud = createDropletCloud({ renderer, cascade, count: 5000 }), camera = new PerspectiveCamera(46, 1.6, .03, 100)
  const object = await cloud.prepare(null)
  assert.equal(object.castShadow, false)
  camera.updateMatrixWorld()
  const version = object.geometry.attributes.dropId.version
  cloud.frame(camera, 2.5, null, null, 900)
  assert.equal(cloud.refs.drClock.value.x, 2.5)
  assert.equal(object.geometry.attributes.dropId.version, version, 'no upload per frame')
  cloud.count = 0; cloud.frame(camera, 2.5, null, null, 900)
  assert.equal(object.visible, false)
  assert.throws(() => { cloud.count = 5001 }, RangeError)
  assert.throws(() => cloud.frame(camera, NaN, null, null, 900), RangeError)
  cloud.dispose(); cloud.dispose(); cascade.dispose()
  assert.throws(() => cloud.frame(camera, 1, null, null, 900))
})

test('the drop program names nothing that GLSL reserves', async () => {
  const cascade = make('normal')
  const cloud = createDropletCloud({ renderer: { isWebGLRenderer: true }, cascade, count: 100 })
  const { material } = await cloud.prepare(null)
  for (const code of [material.vertexShader, material.fragmentShader])
    assert.doesNotMatch(code, /\b(?:float|int|vec[234]|mat4)\s+(?:out|in|inout|half|filter|active|input|output|sample|common|patch|fixed|using)\b\s*[=;,)]/)
  cloud.dispose(); cascade.dispose()
})

test('a droplet cloud prepares once and stays gone when it is disposed on the way', async () => {
  const cascade = make('normal'), options = { renderer: { isWebGLRenderer: true }, cascade, count: 100 }
  const cloud = createDropletCloud(options)
  const [a, b] = await Promise.all([cloud.prepare(null), cloud.prepare(null)])
  assert.ok(a && a === b && a === cloud.object && a === await cloud.prepare(null))
  let freed = 0
  a.material.addEventListener('dispose', () => freed++)
  cloud.dispose(); cloud.dispose()
  assert.equal(freed, 1)
  const early = createDropletCloud(options), job = early.prepare(null)
  early.dispose()
  assert.equal(await job, null)
  assert.equal(early.object, null)
  assert.equal(await early.prepare(null), null)
  cascade.dispose()
})
