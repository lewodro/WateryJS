import test from 'node:test'
import assert from 'node:assert/strict'
import { createSurfZone } from '../src/surf-zone.js'

const mix = (a, b, t) => a + (b - a) * t

// Independent slow reference scan evaluating full zone.point() at every step.
function slowIntersections(zone, x, z, t, obliquity = 0.18) {
  const line = zone.transect(x)
  const a = zone.prepare(line, t)
  const h = Math.max(0.02, a.height)
  const out = []
  const surface = { vx: 0, vz: 0, foam: 0 }
  // With no horizontal displacement the exact root is the probe itself.
  // Iterating the safeguarded solver there moves a grid-aligned probe.
  if (a.gain === 0 || Math.abs(z - a.front) >= 3.61 * h) {
    const p = zone.point(a, z)
    surface.vz = p.velocity
    surface.vx = -p.velocity * obliquity
    surface.foam = p.foam
    out.push(p.y)
    return { crossings: out, surface }
  }
  const s0 = a.front - 3.61 * h
  const hi = a.front + 3.61 * h
  let p = zone.point(a, s0)
  let z0 = p.z
  let prev = s0
  let highest = -Infinity
  for (let i = 1; i <= 128; i++) {
    const s = mix(s0, hi, i / 128)
    p = zone.point(a, s)
    const end = p.z
    if ((z0 <= z && z < end) || (end <= z && z < z0)) {
      let l = prev, r = s, left = z0, right = end
      let cur = p
      for (let j = 0; j < 4; j++) {
        const d = mix(l, r, Math.min(0.94, Math.max(0.06, (z - left) / (right - left))))
        cur = zone.point(a, d)
        if (Math.abs(cur.z - z) < 0.00001) break
        if ((left <= z) === (cur.z <= z)) { l = d; left = cur.z }
        else { r = d; right = cur.z }
      }
      out.push(cur.y)
      if (cur.y > highest) {
        highest = cur.y
        surface.vz = cur.velocity
        surface.vx = -cur.velocity * obliquity
        surface.foam = cur.foam
      }
    }
    prev = s
    z0 = end
  }
  out.sort((u, v) => u - v)
  return { crossings: out, surface }
}

test('intersections matches slow reference scan across t, x, z including tube', () => {
  const obliquity = 0.18
  const zone = createSurfZone({ seed: 7, slope: 0.16, height: 0.9, obliquity })
  const xs = [-4, 0, 5.5]
  const ts = [0.2, 2.55, 2.85, 3.0, 3.25, 4.4]
  let sawMultiLayer = false

  for (const x of xs) {
    const line = zone.transect(x)
    for (const t of ts) {
      const a = zone.prepare(line, t)
      const h = Math.max(0.02, a.height)
      const offsets = [-4.2, -2.5, -0.8, 0, 0.35, 0.75, 1.15, 2.4, 4.2]
      for (const off of offsets) {
        const z = a.front + off * h
        const surf = { vx: 0, vz: 0, foam: 0 }
        const got = zone.intersections(x, z, t, [], surf)
        const ref = slowIntersections(zone, x, z, t, obliquity)
        assert.equal(got.length, ref.crossings.length, `layer count mismatch at x=${x} t=${t} z=${z}`)
        if (got.length >= 3) sawMultiLayer = true
        for (let i = 0; i < got.length; i++) {
          assert.ok(Math.abs(got[i] - ref.crossings[i]) < 1e-12, `y[${i}] drift at x=${x} t=${t} z=${z}`)
        }
        assert.ok(Math.abs(surf.vx - ref.surface.vx) < 1e-12, 'vx drift')
        assert.ok(Math.abs(surf.vz - ref.surface.vz) < 1e-12, 'vz drift')
        assert.ok(Math.abs(surf.foam - ref.surface.foam) < 1e-12, 'foam drift')
      }
    }
  }
  assert.ok(sawMultiLayer, 'expected at least one overturning multi-layer tube probe')
})

test('exact boundary z === hi and z === s0 return a crossing and dry sky in columnAt', () => {
  const zone = createSurfZone({ seed: 3, slope: 0.16, height: 0.8 })
  const x = 1.2
  const t = 2.85
  const line = zone.transect(x)
  const a = zone.prepare(line, t)
  const h = Math.max(0.02, a.height)
  const s0 = a.front - 3.61 * h
  const hi = a.front + 3.61 * h

  for (const z of [s0, hi]) {
    const crossings = zone.intersections(x, z, t)
    const expected = zone.point(a, z)
    assert.equal(crossings.length, 1, `expected 1 crossing at boundary z=${z}`)
    assert.ok(Math.abs(crossings[0] - expected.y) < 1e-12)

    const sky = zone.columnAt(x, zone.level + 5, z, t)
    assert.equal(sky.wet, false, 'sky probe must not be wet at boundary')
    assert.equal(sky.layers, 1)

    const deep = zone.columnAt(x, Math.min(expected.y - 0.1, sky.floor + 0.05), z, t)
    if (deep.floor <= expected.y - 0.1) {
      assert.equal(deep.wet, true)
    }
  }
})

test('zero-gain / degenerate wave still returns a valid surface crossing', () => {
  const zone = createSurfZone({ seed: 1, exposure: () => 0 })
  const x = 0, z = -3, t = 2.8
  const crossings = zone.intersections(x, z, t)
  assert.equal(crossings.length, 1)
  const sky = zone.columnAt(x, zone.level + 4, z, t)
  assert.equal(sky.wet, false)
  assert.equal(sky.layers, 1)
})
