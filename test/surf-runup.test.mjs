import test from 'node:test'
import assert from 'node:assert/strict'
import { createSurfZone } from '../src/surf-zone.js'

const zone = createSurfZone({ seed: 3 })

test('the analytic run-up rises faster than it drains', () => {
  for (const x of [-4, 0, 5]) {
    const line = zone.transect(x), start = zone.arrivalAt(line, 3), state = {}
    let peak = 0, at = 0, end = 0
    for (let t = 0; t < zone.period; t += 1 / 240) {
      const { uprush, run } = zone.prepare(line, start + t + 1e-6, state)
      if (uprush > peak) { peak = uprush; at = t }
      if (run < 1) end = t
    }
    assert.ok(peak > .1)
    assert.ok(at / end > .33 && at / end < .43, `crest at ${at / end}`)
  }
})

test('the swash flow matches the motion of the shoreline', () => {
  const line = zone.transect(0), start = zone.arrivalAt(line, 3), state = {}
  const read = t => zone.prepare(line, start + t, state).uprush
  // Stop before the cycle blend, which fades the height separately.
  for (let t = .1; t < 2.9; t += .1) {
    const edge = (read(t + .001) - read(t - .001)) / .002 / line.slope
    zone.prepare(line, start + t, state)
    if (state.run < 1) assert.ok(Math.abs(state.wash - edge) < .02, `${t}: ${state.wash} / ${edge}`)
  }
  for (const t of [0, 1e-9, 1e-4, 4.7]) {
    zone.prepare(line, start + t, state)
    assert.ok(Number.isFinite(state.wash) && Math.abs(state.wash) < 4)
  }
})
