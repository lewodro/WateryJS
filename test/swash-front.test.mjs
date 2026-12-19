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
  const root = j => Math.sqrt(s.view[4 * (j * nx + i) + 1] * s.fraction + s.previousView[4 * (j * nx + i) + 1] * (1 - s.fraction))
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

// The bore as drawn: packed height, smoothed like the shader.
test('an approaching bore neither waits at a cell nor skips to the next', () => {
  for (const rate of [60]) {
    const s = swash(), { nx, nz, cell, minX } = s, n = nx * nz, i = Math.round((-1 - minX) / cell - .5)
    const maps = [0, 1, 2].map(() => new Float32Array(4 * n)), calm = new Float32Array(nz), at = []
    const lift = g => {
      const c = Math.floor(g), f = g - c, d = j => maps[0][4 * (j * nx + i)] - Math.max(calm[j], s.bed[j * nx + i])
      return .5 * (1 - f) ** 2 * d(c - 1) + (.5 + f - f * f) * d(c) + .5 * f * f * d(c + 1)
    }
    for (let f = Math.round(12 * rate); f <= 14 * rate; f++) {
      s.advance(f / rate); s.pack(...maps)
      if (!at.length && f === Math.round(12 * rate)) for (let j = 0; j < nz; j++) calm[j] = maps[0][4 * (j * nx + i)]
      let g = nz - 3
      while (g > 2 && lift(g) < .02) g -= .02
      if (f > 12.4 * rate) at.push(g * cell)
    }
    const v = at.slice(1).map((z, k) => (z - at[k]) * rate), w = Math.round(.08 * rate)
    const jumps = [], speeds = []
    for (let k = w; k < v.length - w; k++) {
      const around = v.slice(k - w, k + w + 1), mean = around.reduce((a, b) => a + b) / around.length
      if (mean < .4) continue
      jumps.push((v[k] - mean) ** 2); speeds.push(mean)
    }
    const mean = speeds.reduce((a, b) => a + b) / speeds.length, jitter = Math.sqrt(jumps.reduce((a, b) => a + b) / jumps.length) / mean
    assert.ok(speeds.length > .5 * rate, `${speeds.length} moving frames`)
    assert.ok(jitter < .25, `front speed jitters by ${jitter.toFixed(2)} at ${rate} fps`)
  }
})

test('the even front still climbs the beach as far as a wave should', () => {
  const s = swash()
  let reach = 0
  for (let t = 2; t < 4; t += .1) { s.advance(t); reach = Math.max(reach, s.measure().front) }
  assert.ok(reach > 1.55 && reach < 1.8, `run-up ${reach.toFixed(2)} m`)
})
