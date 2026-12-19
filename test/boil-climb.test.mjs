import test from 'node:test'
import assert from 'node:assert/strict'
import { createCascade, createSpillway } from '../src/index.js'

test('the boils throw their foam unevenly, each on its own clock, the same after a seek', () => {
  const drop = .89, make = () => createCascade({ spill: createSpillway(), bed: () => -.8 })
  const a = make(), b = make(), seen = [[], [], []]
  for (let t = 4; t < 16; t += .5) {
    a.plume.update(t)
    a.plume.surge.slice(0, 3).forEach((h, n) => seen[n].push(h))
  }
  for (const heights of seen) {
    assert.ok(Math.min(...heights) > 0 && Math.max(...heights) < .52 * drop)
    assert.ok(Math.max(...heights) > 1.2 * Math.min(...heights))
  }
  const mean = v => v.reduce((s, x) => s + x) / v.length
  assert.ok(mean(seen[0]) > 1.3 * mean(seen[1]))
  b.plume.update(9); b.plume.update(4.5)
  a.plume.update(4.5)
  assert.deepEqual(a.plume.surge, b.plume.surge)
  a.dispose(); b.dispose()
})
