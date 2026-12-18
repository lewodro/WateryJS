import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_SWE_IMPULSES,
  KELVIN_HALF_ANGLE_RAD,
  KELVIN_TAN_ANGLE,
  SWE_STEP_GLSL,
  createSWERippleField,
  KELVIN_WAKE_GLSL,
  sampleKelvinWake,
  createWetnessTracker,
  createWaterAudioBus,
} from '../src/index.js'

test('SWE_STEP_GLSL is GLSL 300 es with obstacle reflection and flow advection', () => {
  assert.match(SWE_STEP_GLSL, /#version 300 es/)
  assert.match(SWE_STEP_GLSL, /uniform sampler2D uPrevField;/)
  assert.match(SWE_STEP_GLSL, /uniform sampler2D uObstacleMap;/)
  assert.match(SWE_STEP_GLSL, /uniform vec2 uFlowDir;/)
  assert.match(SWE_STEP_GLSL, /uniform vec2 uShiftUV;/)
  assert.match(SWE_STEP_GLSL, /uObstacleMap.*> 0\.5 \? hC/)
})

test('createSWERippleField snaps toroidal origin to texel grid with zero allocations and queues impulses', () => {
  const field = createSWERippleField({ size: 128, worldExtent: 48, damping: 0.985, waveSpeed: 0.35 })
  const st0 = field.stats()
  assert.equal(st0.size, 128)
  assert.equal(st0.texelCount, 16384)
  assert.equal(st0.format, 'RG16F')
  assert.equal(st0.texelWorldSize, 48 / 128)

  // Move camera by less than half a texel -> no shift
  const r1 = field.updateCenter(0.1, -0.1)
  assert.equal(r1.dx, 0)
  assert.equal(r1.dz, 0)
  assert.equal(r1.originX, 0)
  assert.equal(r1.originZ, 0)

  // Move camera by 10 texels in X and -4 texels in Z
  const texel = 48 / 128
  const r2 = field.updateCenter(10 * texel + 0.01, -4 * texel - 0.01)
  assert.equal(r2, r1, 'updateCenter must reuse scratch result object (zero-alloc)')
  assert.equal(r2.dx, 10)
  assert.equal(r2.dz, -4)
  assert.ok(Math.abs(r2.shiftU - 10 / 128) < 1e-9)
  assert.ok(Math.abs(r2.shiftV - -4 / 128) < 1e-9)

  // Impulse inside bounds queues cleanly; outside bounds is rejected
  assert.equal(field.addImpulse(r2.originX, r2.originZ, 0.8, 1.0), true)
  assert.equal(field.addImpulse(r2.originX + 100, r2.originZ, 0.8, 1.0), false)

  const buf1 = field.getImpulseBuffer()
  assert.equal(buf1.count, 1)
  assert.ok(Math.abs(buf1.data[0] - 0.5) < 1e-6)
  assert.ok(Math.abs(buf1.data[1] - 0.5) < 1e-6)
  assert.ok(Math.abs(buf1.data[2] - 0.8) < 1e-6)

  // Fill up to MAX_SWE_IMPULSES
  for (let i = 1; i < MAX_SWE_IMPULSES; i++) {
    assert.equal(field.addImpulse(r2.originX + i * 0.5, r2.originZ, 0.4, 0.5), true)
  }
  assert.equal(field.addImpulse(r2.originX, r2.originZ, 0.4, 0.5), false)
  assert.equal(field.consumeImpulses(), MAX_SWE_IMPULSES)
  assert.equal(field.getImpulseBuffer().count, 0)
})

test('KELVIN_WAKE_GLSL and sampleKelvinWake produce zero wake ahead of bow and non-zero 19.47° V-wake behind stern', () => {
  assert.match(KELVIN_WAKE_GLSL, /vec2 sampleKelvinWake\(/)
  assert.match(KELVIN_WAKE_GLSL, /KELVIN_TAN/)
  assert.ok(Math.abs((KELVIN_HALF_ANGLE_RAD * 180) / Math.PI - 19.47122) < 1e-3)
  assert.ok(Math.abs(KELVIN_TAN_ANGLE - 1 / Math.sqrt(8)) < 1e-9)

  // Craft at (0, 0) moving +Z at 6 m/s
  const ahead = sampleKelvinWake(0, 5, 0, 0, 0, 6, 2.0)
  assert.equal(ahead.height, 0)
  assert.equal(ahead.foam, 0)

  // Stationary craft -> zero wake
  const still = sampleKelvinWake(0, -5, 0, 0, 0, 0.05, 2.0)
  assert.equal(still, ahead, 'sampleKelvinWake must reuse scratch object by default (zero-alloc)')
  assert.equal(still.height, 0)
  assert.equal(still.foam, 0)

  // Point on the 19.47° Kelvin cusp 10m behind stern: z = -10, x = 10 * tan(19.47°)
  const cuspX = 10 * KELVIN_TAN_ANGLE
  const wake = sampleKelvinWake(cuspX, -10, 0, 0, 0, 6, 2.0)
  assert.ok(wake.foam > 0.2, `expected visible foam on Kelvin cusp, got ${wake.foam}`)
  assert.ok(Math.abs(wake.height) > 0.01 || wake.foam > 0.2)

  // Far outside the 19.47° cone -> zero wake
  const outside = sampleKelvinWake(20, -10, 0, 0, 0, 6, 2.0)
  assert.equal(outside.height, 0)
  assert.equal(outside.foam, 0)
})

test('createWetnessTracker jumps instantly to 1.0 on contact and dries smoothly at dryRate', () => {
  const tracker = createWetnessTracker({ dryRate: 0.08 })
  assert.equal(tracker.getWetness(), 0)

  tracker.wet()
  assert.equal(tracker.getWetness(), 1.0)

  // Dry for 5 seconds -> 1.0 - 0.08 * 5 = 0.6
  tracker.update(5)
  assert.ok(Math.abs(tracker.getWetness() - 0.6) < 1e-9)

  // Submerged holds at 1.0
  tracker.update(1, true)
  assert.equal(tracker.getWetness(), 1.0)

  // Dry completely
  tracker.update(20, false)
  assert.equal(tracker.getWetness(), 0)
})

test('createWaterAudioBus delivers zero-alloc scratch events across splash, waveSlap, and submerge', () => {
  const bus = createWaterAudioBus()
  const refs = []
  const log = []

  const unsubSplash = bus.on('splash', (ev) => {
    refs.push(ev)
    log.push(`${ev.type}:${ev.x},${ev.y},${ev.z}:${ev.impulse}:${ev.size}`)
  })
  bus.on('waveSlap', (ev) => {
    refs.push(ev)
    log.push(`${ev.type}:${ev.impulse}`)
  })
  bus.on('submerge', (ev) => {
    refs.push(ev)
    log.push(`${ev.type}:${ev.size}`)
  })

  assert.equal(bus.emit('splash', 1, 2, 3, 0.9, 1.5), 1)
  assert.equal(bus.emit('waveSlap', 4, 0, 5, 0.4, 0.8), 1)
  assert.equal(bus.emit('submerge', 0, -1, 0, 1.2, 2.0), 1)

  assert.equal(refs.length, 3)
  assert.equal(refs[0], refs[1], 'must reuse single scratch event object (0 GC)')
  assert.equal(refs[1], refs[2], 'must reuse single scratch event object (0 GC)')
  assert.deepEqual(log, [
    'splash:1,2,3:0.9:1.5',
    'waveSlap:0.4',
    'submerge:2',
  ])

  unsubSplash()
  assert.equal(bus.emit('splash', 0, 0, 0, 1, 1), 0)
})
