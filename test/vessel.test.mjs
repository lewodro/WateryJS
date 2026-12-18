import test from 'node:test'
import assert from 'node:assert/strict'
import { createShipSimulation, TICK } from '../src/offshore/vessel.js'
import { hullPlan } from '../src/offshore/hull.js'
import { createSea } from '../src/offshore/sea.js'

function smallForm() {
  const plan = hullPlan({ length: 18, beam: 6.2, entrance: 0.35, fullness: 2.1, stern: 1.5 })
  const draft = 1.6
  const keel = () => -draft
  const deck = () => 1.8
  const sheer = () => 2.2
  const flare = x => 0.15 + 0.5 * Math.max(0, (x - plan.startX) / (plan.half - plan.startX))
  const rake = x => 1.2 * Math.max(0, (x - plan.startX) / (plan.half - plan.startX)) ** 2
  const breadth = (x, y) => {
    const b = plan.halfBreadth(x)
    if (y <= 0) return b * Math.max(0, 1 - Math.min(1, Math.max(0, y / -draft)) ** 3) ** (1 / 3)
    return b + flare(x) * (y / sheer(x)) ** 1.4
  }
  return { plan, draft, keel, deck, sheer, flare, rake, breadth }
}

test('validates mandatory form and finite inputs and omits demo-only fields', () => {
  assert.throws(() => createShipSimulation(), TypeError)
  assert.throws(() => createShipSimulation({ form: {} }), TypeError)

  const form = smallForm()
  assert.throws(() => createShipSimulation({ form, seed: NaN }), RangeError)
  assert.throws(() => createShipSimulation({ form, scale: -0.1 }), RangeError)
  assert.throws(() => createShipSimulation({ form, scale: 2.5 }), RangeError)
  assert.throws(() => createShipSimulation({ form, speed: -1 }), RangeError)
  assert.throws(() => createShipSimulation({ form, wind: Infinity }), RangeError)
  assert.throws(() => createShipSimulation({ form, heading: NaN }), RangeError)
  assert.throws(() => createShipSimulation({ form, spin: -1 }), RangeError)
  assert.throws(() => createShipSimulation({ form, maxSteps: 0 }), RangeError)

  const sim = createShipSimulation({ form, spin: 0.5, hull: { kg: 1.8 } })
  assert.equal('pendulum' in sim, false)
  assert.equal('proof' in sim, false)
  assert.equal(sim.form, form)
  assert.equal(sim.plan, form.plan)
})

test('computes frame-relative current from heading and respects external sea', () => {
  const form = smallForm()
  const opts = { form, spin: 0, hull: { kg: 1.8 } }

  const west = createShipSimulation({ ...opts, heading: Math.PI, speed: 2.6 })
  assert.deepEqual(west.flow, [2.6, 0])

  const east = createShipSimulation({ ...opts, heading: 0, speed: 3 })
  assert.deepEqual(east.flow, [-3, 0])

  const north = createShipSimulation({ ...opts, heading: Math.PI / 2, speed: 2 })
  assert.deepEqual(north.flow, [0, 2])

  const south = createShipSimulation({ ...opts, heading: -Math.PI / 2, speed: 2 })
  assert.deepEqual(south.flow, [0, -2])

  const externalSea = createSea({ seed: 42, flow: [1.2, -0.8] })
  const withSea = createShipSimulation({ ...opts, sea: externalSea })
  assert.equal(withSea.sea, externalSea)
  assert.deepEqual(withSea.flow, [1.2, -0.8])
})

test('runs deterministic simulation and preserves exact replay on rewind', () => {
  const form = smallForm()
  const sim = createShipSimulation({ form, seed: 1234, spin: 1, hull: { kg: 1.8 } })

  const steps1 = sim.advance(0.5)
  assert.equal(steps1, 90)
  assert.equal(sim.tick, 30)
  assert.ok(Math.abs(sim.time - 0.5) < 1e-9)
  assert.ok(Number.isFinite(sim.hull.state.y))
  assert.ok(sim.contact.data.flux > 0)

  const snapshot = {
    time: sim.time,
    tick: sim.tick,
    y: sim.hull.state.y,
    roll: sim.hull.state.roll,
    pitch: sim.hull.state.pitch,
    flux: sim.contact.data.flux,
    totals: sim.field.totals(),
    sprayLive: sim.spray.live,
    wet0: sim.wetLine[0]
  }

  sim.advance(1.2)
  assert.equal(sim.tick, 72)

  // Rewind to t = 0.5 must replay identically from spin-up.
  const replaySteps = sim.advance(0.5)
  assert.equal(replaySteps, 90)
  assert.equal(sim.tick, snapshot.tick)
  assert.equal(sim.time, snapshot.time)
  assert.equal(sim.hull.state.y, snapshot.y)
  assert.equal(sim.hull.state.roll, snapshot.roll)
  assert.equal(sim.hull.state.pitch, snapshot.pitch)
  assert.equal(sim.contact.data.flux, snapshot.flux)
  assert.deepEqual(sim.field.totals(), snapshot.totals)
  assert.equal(sim.spray.live, snapshot.sprayLive)
  assert.equal(sim.wetLine[0], snapshot.wet0)
})

test('omits artificial propwash at zero speed while preserving wave impacts', () => {
  const form = smallForm()
  // Calm water: compare astern wake at speed = 0 vs speed = 2.6.
  const stoppedCalm = createShipSimulation({ form, speed: 0, scale: 0, spin: 0.5, hull: { kg: 1.8 } })
  const movingCalm = createShipSimulation({ form, speed: 2.6, scale: 0, spin: 0.5, hull: { kg: 1.8 } })
  stoppedCalm.advance(0.5)
  movingCalm.advance(0.5)

  const asternStopped = stoppedCalm.field.sample(form.plan.half + 5, 0)
  const asternMoving = movingCalm.field.sample(form.plan.half + 5, 0)
  assert.equal(asternStopped.foam, 0)
  assert.equal(asternStopped.air, 0)
  assert.ok(asternMoving.foam > 0)
  assert.ok(asternMoving.air > 0)

  // In waves at zero speed: wave impacts and foam/air still occur.
  const stoppedWaves = createShipSimulation({ form, speed: 0, scale: 1, spin: 1, hull: { kg: 1.8 } })
  stoppedWaves.advance(1)
  assert.deepEqual(stoppedWaves.flow, [0, 0])
  assert.ok(stoppedWaves.contact.data.flux > 0)
  assert.ok(stoppedWaves.contact.data.impactFlux > 0)
  assert.ok(stoppedWaves.contact.data.peak > 0)
  const totals = stoppedWaves.field.totals()
  assert.ok(totals.foamArea > 0)
  assert.ok(totals.airArea > 0)
})

test('rejects pathological time jumps and rewinds before mutating state', () => {
  const form = smallForm()
  const sim = createShipSimulation({ form, spin: 1, maxSteps: 90, hull: { kg: 1.8 } })
  const events = []
  sim.onTick(ev => events.push(ev))

  assert.equal(sim.advance(0.4), 84) // 60 spin + 24 forward = 84 <= 90
  assert.equal(sim.advance(0.8), 24) // 24 forward <= 90
  const savedTick = sim.tick
  const savedTime = sim.time
  const savedY = sim.hull.state.y
  events.length = 0

  // Non-finite time rejected without mutation.
  assert.throws(() => sim.advance(NaN), RangeError)
  assert.throws(() => sim.advance(Infinity), RangeError)
  assert.throws(() => sim.advance(1e24), RangeError)

  // Forward jump exceeding maxSteps rejected without mutation.
  assert.throws(() => sim.advance(10), RangeError)

  // Rewind requiring 60 + 36 = 96 > 90 steps rejected before reset().
  assert.throws(() => sim.advance(0.6), RangeError)

  assert.equal(sim.tick, savedTick)
  assert.equal(sim.time, savedTime)
  assert.equal(sim.hull.state.y, savedY)
  assert.equal(events.length, 0)
})

test('supports onTick subscribe and unsubscribe including self-unsubscribe', () => {
  const form = smallForm()
  const sim = createShipSimulation({ form, spin: 0, hull: { kg: 1.8 } })

  const seenA = []
  const seenB = []
  let unsubA
  unsubA = sim.onTick(ev => {
    seenA.push(ev)
    if (seenA.length === 1) unsubA()
  })
  const unsubB = sim.onTick(ev => seenB.push(ev))

  sim.advance(3 * TICK)
  assert.deepEqual(seenA, ['tick'])
  assert.deepEqual(seenB, ['tick', 'tick', 'tick'])

  // Unsubscribing twice is a safe no-op.
  unsubA()
  unsubB()
  unsubB()

  sim.reset()
  sim.advance(TICK)
  assert.equal(seenB.length, 3)
})
