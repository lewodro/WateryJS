import test from 'node:test'
import assert from 'node:assert/strict'
import { hullPlan, createHullDynamics } from '../src/offshore/hull.js'

function calmSea() {
  return {
    flow: [0, 0],
    attenuation: () => null,
    sample(_x, _z, _t, out) {
      out.y = 0
      out.vx = 0
      out.vy = 0
      out.vz = 0
      return out
    }
  }
}

function makeHull(overrides = {}) {
  return createHullDynamics({
    sea: calmSea(),
    plan: hullPlan(),
    // A flat-bottom barge needs its own centre of gravity. Disable
    // radiation damping so the comparison isolates the bilge drag.
    kg: 2.4, damping: 0,
    keel: () => -3.4,
    deck: () => 2.6,
    ...overrides
  })
}

function measureQuarterPeriod(hull, initialRoll, dt = 0.02, maxSteps = 2000) {
  hull.state.roll = initialRoll
  hull.state.vroll = 0
  let prev = hull.state.roll
  for (let i = 1; i <= maxSteps; i++) {
    hull.step(dt)
    if (prev > 0 && hull.state.roll <= 0) {
      const frac = prev / (prev - hull.state.roll)
      return (i - 1 + frac) * dt
    }
    prev = hull.state.roll
  }
  return NaN
}

test('quadratic roll damping dissipates large-amplitude roll energy and preserves calm equilibrium', () => {
  // Calm equilibrium stays undisturbed at zero roll.
  const calm = makeHull()
  for (let i = 0; i < 100; i++) calm.step(0.02)
  assert.ok(Math.abs(calm.state.roll) < 1e-12)
  assert.ok(Math.abs(calm.state.vroll) < 1e-12)

  // Large-amplitude roll decays faster with default rollDrag than with rollDrag: 0.
  const damped = makeHull({ rollDamping: 0 })
  const undamped = makeHull({ rollDamping: 0, rollDrag: 0 })
  damped.state.vroll = 0.45
  undamped.state.vroll = 0.45

  let peakDamped = 0
  let peakUndamped = 0
  for (let i = 0; i < 600; i++) {
    damped.step(0.02)
    undamped.step(0.02)
    if (i > 300) {
      peakDamped = Math.max(peakDamped, Math.abs(damped.state.roll))
      peakUndamped = Math.max(peakUndamped, Math.abs(undamped.state.roll))
    }
  }
  assert.ok(peakDamped < peakUndamped * 0.6, `expected damped peak (${peakDamped}) << undamped (${peakUndamped})`)

  // Low-amplitude natural frequency is preserved.
  const tDamped = measureQuarterPeriod(makeHull({ rollDamping: 0 }), 0.02)
  const tUndamped = measureQuarterPeriod(makeHull({ rollDamping: 0, rollDrag: 0 }), 0.02)
  assert.ok(Number.isFinite(tDamped) && Number.isFinite(tUndamped))
  assert.ok(Math.abs(tDamped - tUndamped) / tUndamped < 0.02)
})

test('rollDrag: 0 disables quadratic roll damping', () => {
  const withDefault = makeHull({ rollDamping: 0 })
  const disabled = makeHull({ rollDamping: 0, rollDrag: 0 })
  withDefault.state.vroll = 0.5
  disabled.state.vroll = 0.5
  withDefault.step(0.02)
  disabled.step(0.02)
  // On the first tick from roll = 0, hydrostatic restoring torque is 0, so only quadratic drag slows vroll.
  assert.ok(withDefault.state.vroll < disabled.state.vroll)
  assert.ok(Math.abs(disabled.state.vroll - 0.5) < 1e-3)
})

test('rejects malformed or unstable hull inputs before allocating', () => {
  assert.throws(() => hullPlan({ length: Infinity }), RangeError)
  assert.throws(() => hullPlan({ beam: NaN }), RangeError)
  assert.throws(() => makeHull({ columns: [1e6, 1e6] }), RangeError)
  assert.throws(() => makeHull({ columns: [NaN, 4] }), RangeError)
  assert.throws(() => makeHull({ columns: [0, 4] }), RangeError)
  assert.throws(() => makeHull({ columns: [12.5, 4] }), RangeError)
  assert.throws(() => makeHull({ rollDrag: -0.1 }), RangeError)
  assert.throws(() => makeHull({ rollDrag: NaN }), RangeError)
  assert.throws(() => makeHull({ kg: NaN }), RangeError)
  assert.throws(() => makeHull({ density: 0 }), RangeError)
  assert.throws(() => makeHull({ gyration: [0, 0.26] }), RangeError)
  assert.throws(() => makeHull({ added: { heave: -1, roll: 0.2, pitch: 0.9 } }), RangeError)
  assert.throws(() => makeHull({ keel: () => NaN }), RangeError)
  assert.throws(() => makeHull({ keel: () => -1, deck: () => -2 }), RangeError)
})
