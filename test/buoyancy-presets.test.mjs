import test from 'node:test'
import assert from 'node:assert/strict'
import {
  sampleWaveHeight,
  createBuoyancySolver,
  WATER_PRESETS,
  getWaterPreset,
  WATER_FRAGMENT_GLSL,
  createWaterUniforms,
} from '../src/index.js'

test('sampleWaveHeight returns finite height, unit normal with ny > 0, and supports zero-alloc out reuse', () => {
  const res = sampleWaveHeight(3.5, -2.1, 1.25, { windSpeed: 3.0, windDir: [1, 0.5], waterLevel: 2.0 })
  assert.ok(Number.isFinite(res.height))
  assert.ok(Number.isFinite(res.nx) && Number.isFinite(res.ny) && Number.isFinite(res.nz))
  assert.ok(res.ny > 0, `expected upward normal ny > 0, got ${res.ny}`)

  const len = Math.hypot(res.nx, res.ny, res.nz)
  assert.ok(Math.abs(len - 1.0) < 1e-6, `expected unit normal, got length ${len}`)

  // Zero-allocation out reuse
  const out = { height: 0, nx: 0, ny: 0, nz: 0 }
  const ret = sampleWaveHeight(3.5, -2.1, 1.25, { windSpeed: 3.0, windDir: [1, 0.5], waterLevel: 2.0 }, out)
  assert.equal(ret, out)
  assert.equal(out.height, res.height)
  assert.equal(out.ny, res.ny)
})

test('sampleWaveHeight wave amplitude scales with windSpeed', () => {
  const calm = []
  const stormy = []
  for (let i = 0; i < 40; i++) {
    const t = i * 0.25
    calm.push(Math.abs(sampleWaveHeight(i * 0.7, i * 0.4, t, { windSpeed: 0.2, waterLevel: 0 }).height))
    stormy.push(Math.abs(sampleWaveHeight(i * 0.7, i * 0.4, t, { windSpeed: 10.0, waterLevel: 0 }).height))
  }
  const maxCalm = Math.max(...calm)
  const maxStormy = Math.max(...stormy)
  assert.ok(maxStormy > maxCalm * 2, `expected stormy max (${maxStormy}) > 2 * calm max (${maxCalm})`)
})

test('createBuoyancySolver settles a floating body near waterLevel and heaves with waves', () => {
  const solver = createBuoyancySolver({ waterLevel: 5.0, windSpeed: 3.5, windDir: [1, 0], damping: 0.92 })
  const body = {
    x: 2.0,
    z: 1.0,
    y: 8.5, // dropped from above the water
    vy: 0,
    pitch: 0,
    roll: 0,
    points: [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ],
  }

  let t = 0
  const dt = 1 / 60
  for (let i = 0; i < 300; i++) {
    t += dt
    solver.stepBody(body, dt, t)
  }

  // Should have settled near waterLevel = 5.0
  assert.ok(Math.abs(body.y - 5.0) < 1.0, `expected body.y near 5.0, got ${body.y}`)
  assert.ok(Number.isFinite(body.pitch) && Number.isFinite(body.roll))

  // Continue stepping and verify heave motion tracks waves
  let minY = body.y
  let maxY = body.y
  for (let i = 0; i < 180; i++) {
    t += dt
    solver.stepBody(body, dt, t)
    if (body.y < minY) minY = body.y
    if (body.y > maxY) maxY = body.y
  }
  assert.ok(maxY - minY > 0.01, `expected body to heave with waves, got range ${maxY - minY}`)
})

test('WATER_PRESETS and getWaterPreset provide physically tuned presets and throw on unknown names', () => {
  const expectedNames = ['lagoon', 'river', 'pond', 'ocean', 'moor', 'glacier']
  for (const name of expectedNames) {
    assert.ok(name in WATER_PRESETS, `missing preset ${name}`)
    const copy1 = getWaterPreset(name)
    const copy2 = getWaterPreset(name)
    assert.notEqual(copy1, copy2, 'getWaterPreset should return a fresh copy')
    assert.deepEqual(copy1, copy2)

    for (const key of [
      'shallowColor',
      'deepColor',
      'clarity',
      'foamStrength',
      'causticsStrength',
      'waterDepth',
      'shoreFade',
      'ior',
      'shaftStrength',
    ]) {
      assert.ok(Number.isFinite(copy1[key]), `preset ${name}.${key} should be finite`)
    }
  }

  assert.throws(() => getWaterPreset('lava'), RangeError)
  assert.throws(() => getWaterPreset(''), RangeError)
})

test('WATER_FRAGMENT_GLSL includes uShaftStrength and createWaterUniforms supports preset and uShaftStrength', () => {
  assert.match(WATER_FRAGMENT_GLSL, /uniform\s+float\s+uShaftStrength\s*;/)
  assert.match(WATER_FRAGMENT_GLSL, /!gl_FrontFacing[\s\S]*uShaftStrength/)

  const defaults = createWaterUniforms()
  assert.equal(defaults.uShaftStrength.value, 0.45)

  const lagoonUniforms = createWaterUniforms({ preset: 'lagoon' })
  assert.equal(lagoonUniforms.uClarity.value, WATER_PRESETS.lagoon.clarity)
  assert.equal(lagoonUniforms.uShaftStrength.value, WATER_PRESETS.lagoon.shaftStrength)

  const overridden = createWaterUniforms({ preset: 'moor', shaftStrength: 0.9 })
  assert.equal(overridden.uClarity.value, WATER_PRESETS.moor.clarity)
  assert.equal(overridden.uShaftStrength.value, 0.9)
})
