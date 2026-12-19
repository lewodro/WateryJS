import test from 'node:test'
import assert from 'node:assert/strict'
import { createBeach } from '../src/swash/beach.js'
import { createWaveTrain } from '../src/swash/waves.js'
import { createSwash } from '../src/swash/solver.js'

const swash = () => createSwash({ beach: createBeach({ seed: 6138 }), waves: createWaveTrain({ seed: 6138, anchor: 6, depth: .4 }) })

// The edge the shader draws: a quadratic spline over the root of the depth.
test('a run-up front moves evenly between the cells', () => {
  const s = swash(), { nx, nz, cell, minX } = s, speeds = []
  const weights = f => [.5 * (1 - f) ** 2, .5 + f - f * f, .5 * f * f]
  const i = Math.round((-.3 - minX) / cell - .5)
  const root = j => Math.sqrt(s.depth[j * nx + i] * s.fraction + s.previousDepth[j * nx + i] * (1 - s.fraction))
  const film = g => { const c = Math.floor(g), w = weights(g - c); return w[0] * root(c - 1) + w[1] * root(c) + w[2] * root(c + 1) }
  let last
  for (let f = 0; f <= 9.2 * 60; f++) {
    s.advance(f / 60)
    if (f < 8 * 60) continue
    let g = nz - 2
    while (g > 2 && film(g) < Math.sqrt(.001)) g -= .02
    if (last !== undefined) speeds.push((g - last) * cell * 60)
    last = g
  }
  const mean = speeds.reduce((a, b) => a + b) / speeds.length
  const spread = Math.sqrt(speeds.reduce((a, v) => a + (v - mean) ** 2, 0) / speeds.length)
  assert.ok(mean > .3, `front speed ${mean}`)
  assert.ok(spread < .5 * mean, `uneven front: ${spread} at ${mean} m/s`)
})

test('foam material continues across the front and sand wets gradually', () => {
  const s = swash(), { nx, nz } = s
  s.advance(9)
  let edges = 0, jump = 0, partly = 0
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i
    if (s.wet[k] > .05 && s.wet[k] < .95 && s.depth[k] > 6e-4) partly++
    if (s.depth[k] > 1e-4 || s.depth[k - nx] < .01 || s.depth[k - 1] > 1e-4 || s.depth[k + 1] > 1e-4 || s.depth[k + nx] > 1e-4) continue
    edges++
    jump = Math.max(jump, Math.abs(s.offset[2 * k + 1] - s.offset[2 * (k - nx) + 1]))
  }
  assert.ok(edges > 3, `${edges} front cells`)
  assert.ok(jump < .03, `material jumps ${jump} m at the front`)
  assert.ok(partly > 0)
})
