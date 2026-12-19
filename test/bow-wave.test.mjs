import test from 'node:test'
import assert from 'node:assert/strict'
import { createBowWave } from '../src/offshore/index.js'
import { createOffshoreSim } from '../demo/offshore/sim.js'

// The sheet only needs shared uniforms and a surface height from the ocean.
const ocean = { uniforms: {}, heightAt: () => 0 }
const shot = wave => {
  const g = wave.object.geometry, n = g.drawRange.count ? g.attributes.position.updateRanges[0].count : 0
  return [g.drawRange.count, ...g.attributes.position.array.slice(0, n)]
}

test('bow wave comes in separate gestures, stays finite and repeats after a seek', async () => {
  const sim = createOffshoreSim({ seed: 6138, scale: 1.115, look: { sheets: 0 } })
  const wave = await createBowWave({ renderer: {}, ocean, sim })
  sim.advance(0)
  const restore = sim.checkpoint(), restoreWave = wave.checkpoint()
  let busy = 0, calm = 0, at = 0, kept
  for (let t = 0; t < 20; t += .1) {
    sim.advance(t)
    if (wave.update(t)) { busy++; const s = shot(wave); assert.ok(s.every(Number.isFinite)); if (!kept) { kept = s; at = t } } else calm++
  }
  assert.ok(busy > 20 && calm > 10, `gestures and pauses: ${busy} / ${calm}`)
  restore(); restoreWave()
  sim.advance(at); wave.update(at)
  assert.deepEqual(shot(wave), kept)
  const other = createOffshoreSim({ seed: 6138, scale: 1.115, look: { sheets: 0 } }), direct = await createBowWave({ renderer: {}, ocean, sim: other })
  other.advance(at); direct.update(at)
  assert.deepEqual(shot(direct), kept)
  wave.dispose(); direct.dispose()
})
