import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_IMPACTS,
  IMPACT_RIPPLE_GLSL,
  SHORE_WETNESS_GLSL,
  createImpactRing,
  createSplashPool,
  computeShoreWetness,
  WATER_VERTEX_GLSL,
  WATER_FRAGMENT_GLSL,
  createWaterUniforms,
} from '../src/index.js'

test('createImpactRing: zero-alloc Float32Array, addImpact, addWake, wrap-around, clear', () => {
  assert.equal(MAX_IMPACTS, 16)
  const ring = createImpactRing({ maxImpacts: 4, decaySeconds: 3.5 })
  const bufRef = ring.data

  assert.ok(bufRef instanceof Float32Array)
  assert.equal(bufRef.length, 4 * 4)
  assert.equal(ring.count, 0)

  ring.addImpact(1, 2, 10.0, 0.8)
  ring.addImpact(3, 4, 10.5, 1.2)
  ring.addWake(5, 6, 4.0, 11.0) // strength = 1.0
  ring.addImpact(7, 8, 11.5, 0.5)

  assert.equal(ring.count, 4)
  assert.equal(ring.data, bufRef) // zero-alloc same reference
  assert.equal(ring.data[0], 1)
  assert.equal(ring.data[1], 2)
  assert.equal(ring.data[2], 10.0)
  assert.ok(Math.abs(ring.data[3] - 0.8) < 1e-5)

  // Wake slot (index 2)
  assert.equal(ring.data[8], 5)
  assert.equal(ring.data[9], 6)
  assert.equal(ring.data[10], 11.0)
  assert.ok(Math.abs(ring.data[11] - 1.0) < 1e-5)

  // Wrap-around overwrites slot 0
  ring.addImpact(99, -42, 12.0, 1.5)
  assert.equal(ring.count, 4)
  assert.equal(ring.data, bufRef)
  assert.equal(ring.data[0], 99)
  assert.equal(ring.data[1], -42)
  assert.equal(ring.data[2], 12.0)
  assert.equal(ring.data[3], 1.5)

  ring.clear()
  assert.equal(ring.count, 0)
  assert.equal(ring.data, bufRef)
  assert.equal(ring.data[0], 0)
})

test('createSplashPool: emitSplash, emitWaveSpray, step(dt) gravity + alpha fade + expiration', () => {
  const pool = createSplashPool({ maxParticles: 64, gravity: -9.81 })
  assert.equal(pool.activeCount, 0)
  assert.ok(pool.positions instanceof Float32Array)
  assert.equal(pool.positions.length, 64 * 3)
  assert.ok(pool.velocities instanceof Float32Array)
  assert.equal(pool.velocities.length, 64 * 3)
  assert.equal(pool.ages.length, 64)
  assert.equal(pool.lifetimes.length, 64)
  assert.equal(pool.scales.length, 64)
  assert.equal(pool.alphas.length, 64)

  const emittedSplash = pool.emitSplash(2, 0.5, -3, 1.0, 16)
  assert.equal(emittedSplash, 16)
  assert.equal(pool.activeCount, 16)

  const emittedSpray = pool.emitWaveSpray(10, 1.0, 4, 1, 0, 1.2, 12)
  assert.equal(emittedSpray, 12)
  assert.equal(pool.activeCount, 28)

  // Record initial vy of particle 0 and step forward
  const vy0 = pool.velocities[1]
  const y0 = pool.positions[1]
  assert.ok(vy0 > 0, 'splash should have upward initial velocity')

  pool.step(0.1)
  assert.ok(pool.velocities[1] < vy0, 'gravity + drag should reduce upward velocity')
  assert.ok(pool.positions[1] > y0, 'particle should rise initially')
  assert.ok(pool.alphas[0] < 1.0 && pool.alphas[0] > 0, 'alpha should fade over lifetime')

  // Step long enough for all particles to expire via O(1) swap-remove
  for (let i = 0; i < 40; i++) {
    pool.step(0.1)
  }
  assert.equal(pool.activeCount, 0, 'all particles should expire after lifetime')

  // Test clear()
  pool.emitSplash(0, 0, 0, 1.0, 10)
  assert.equal(pool.activeCount, 10)
  pool.clear()
  assert.equal(pool.activeCount, 0)
})

test('computeShoreWetness: bounds and smooth monotonic transition', () => {
  assert.equal(computeShoreWetness(-1.0, 0.0, 0.25, 0.6), 1)
  assert.equal(computeShoreWetness(0.0, 0.0, 0.25, 0.6), 1)
  assert.equal(computeShoreWetness(0.85, 0.0, 0.25, 0.6), 0)
  assert.equal(computeShoreWetness(2.5, 0.0, 0.25, 0.6), 0)

  const low = computeShoreWetness(0.2, 0.0, 0.25, 0.6)
  const mid = computeShoreWetness(0.425, 0.0, 0.25, 0.6)
  const high = computeShoreWetness(0.7, 0.0, 0.25, 0.6)

  assert.ok(low > mid && mid > high, 'wetness should decrease monotonically with height')
  assert.ok(Math.abs(mid - 0.5) < 1e-6, 'midpoint wetness should be 0.5')
})

test('uImpacts and IMPACT_RIPPLE_GLSL wired into WATER_FRAGMENT_GLSL and createWaterUniforms', () => {
  assert.ok(IMPACT_RIPPLE_GLSL.includes('uniform vec4 uImpacts[16];'))
  assert.ok(SHORE_WETNESS_GLSL.includes('computeShoreWetness'))
  assert.ok(WATER_FRAGMENT_GLSL.includes('uniform vec4 uImpacts[16];'))
  assert.ok(WATER_FRAGMENT_GLSL.includes('sampleImpactRipples'))
  assert.ok(!WATER_VERTEX_GLSL.includes('uImpacts'))

  const uniforms = createWaterUniforms()
  assert.ok(uniforms.uImpacts.value instanceof Float32Array)
  assert.equal(uniforms.uImpacts.value.length, MAX_IMPACTS * 4)

  const ring = createImpactRing()
  const customUniforms = createWaterUniforms({ impacts: ring.data })
  assert.equal(customUniforms.uImpacts.value, ring.data)
})
