import test from 'node:test'
import assert from 'node:assert/strict'
import { createBowWave } from '../src/offshore/index.js'
import { createOffshoreSim } from '../demo/offshore/sim.js'

const make = () => {
  const sim = createOffshoreSim({ seed: 6138, scale: 1.115, look: { sheets: 0, field: { range: 3 } } })
  return { sim, wave: createBowWave({ sim }) }
}
const shot = ({ sim }) => sim.field.pack(new Uint8Array(sim.field.bytes))

test('bow wave comes in separate surges, joins the sea and repeats after a seek', () => {
  const a = make(), { lift, foam } = a.sim.field.overlay()
  a.sim.advance(0)
  const restore = a.sim.checkpoint(), restoreWave = a.wave.checkpoint()
  let busy = 0, calm = 0, at = 0, kept, top = 0
  for (let t = 0; t < 20; t += .1) {
    a.sim.advance(t)
    const before = a.sim.field.h.slice(), n = a.wave.update(t)
    assert.deepEqual(a.sim.field.h, before, 'the overlay never enters the simulation')
    const peak = [0, 0]
    lift.forEach((x, i) => { assert.ok(x >= 0 && x < 3); const q = i < lift.length / 2 ? 0 : 1; peak[q] = Math.max(peak[q], x) })
    top = Math.max(top, ...peak)
    assert.ok(foam.every(Number.isFinite))
    for (const p of peak) p > .8 ? busy++ : p < .25 && calm++
    if (n && !kept && t > 4) { kept = shot(a); at = t }
  }
  assert.ok(busy > 40 && calm > 60 && top > 1, `${busy} / ${calm} / ${top}`)
  restore(); restoreWave()
  a.sim.advance(at); a.wave.update(at)
  assert.deepEqual(shot(a), kept)
  const b = make()
  b.sim.advance(at); b.wave.update(at)
  assert.deepEqual(shot(b), kept)
  a.wave.dispose(); b.wave.dispose()
})
