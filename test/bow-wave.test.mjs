import test from 'node:test'
import assert from 'node:assert/strict'
import { createBowWave } from '../src/offshore/index.js'
import { createOffshoreSim } from '../demo/offshore/sim.js'

const make = (scale = 1.115) => {
  const sim = createOffshoreSim({ seed: 6138, scale, look: { sheets: 0, field: { range: 3 } } })
  return { sim, wave: createBowWave({ sim }) }
}
const shot = ({ sim }) => sim.field.pack(new Uint8Array(sim.field.bytes))

// Highest lift around the stem, port and starboard together.
const atStem = ({ sim }) => {
  const { lift } = sim.field.overlay(), f = sim.field, r = f.rect(), p = sim.hull.point(sim.plan.half, 0, 0, [0, 0, 0])
  let top = 0
  lift.forEach((h, k) => { if (Math.hypot(r[0] + (k % f.columns + .5) * f.cell - p[0], r[1] + ((k / f.columns | 0) + .5) * f.cell - p[2]) < 4) top = Math.max(top, h) })
  return top
}

test('bow wave pulses at the stem, joins the sea and repeats after a seek', () => {
  const a = make(), { lift, foam } = a.sim.field.overlay()
  a.sim.advance(0)
  const restore = a.sim.checkpoint(), restoreWave = a.wave.checkpoint()
  let busy = 0, calm = 0, at = 0, kept, top = 0
  for (let t = 0; t < 20; t += .1) {
    a.sim.advance(t)
    const before = a.sim.field.h.slice()
    a.wave.update(t)
    assert.deepEqual(a.sim.field.h, before, 'the overlay never enters the simulation')
    const film = a.sim.field.foam
    assert.ok(lift.every(x => x >= 0 && x < 3))
    assert.ok(foam.every((x, k) => Number.isFinite(x) && x + film[k] >= -1e-6), 'the face never takes away more foam than there is')
    const peak = atStem(a)
    top = Math.max(top, peak); peak > .8 ? busy++ : peak < .35 && calm++
    if (!kept && t > 9) { kept = shot(a); at = t }
  }
  assert.ok(busy > 30 && calm > 40 && top > 1.2, `${busy} / ${calm} / ${top}`)
  restore(); restoreWave()
  a.sim.advance(at); a.wave.update(at)
  assert.deepEqual(shot(a), kept)
  const b = make()
  b.sim.advance(at); b.wave.update(at)
  assert.deepEqual(shot(b), kept)
  a.wave.dispose(); b.wave.dispose()
})

test('slams are rare, differ in strength and come back the same', () => {
  const run = () => {
    const { sim, wave } = make(.7), seen = new Map()
    for (let t = 0; t < 30; t += .25) {
      sim.advance(t)
      for (const e of wave.events) if (e.count === e.line.length / 7) seen.set(e.start, [e.side, e.strength, [...e.line]])
    }
    return [...seen].sort((a, b) => a[0] - b[0])
  }
  const slams = run(), power = slams.map(([, e]) => e[1])
  assert.deepEqual(run(), slams)
  assert.ok(slams.length > 3 && slams.length < 16, `${slams.length} slams`)
  assert.ok(Math.max(...power) - Math.min(...power) > .25, `${power}`)
  for (const side of [0, 1]) slams.filter(([, e]) => e[0] === side).forEach(([t], i, all) => assert.ok(!i || t - all[i - 1][0] > 2.6))
})
