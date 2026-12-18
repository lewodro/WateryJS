import test from 'node:test'
import assert from 'node:assert/strict'
import { createOceanSpectrum, oceanFrequency } from '../src/offshore/spectrum.js'
import { createCoastalForcing } from '../src/offshore/forcing.js'
import { createSurfZone } from '../src/surf-zone.js'
import { surfBoundary } from '../src/runout.js'

function makeSyntheticSpectrum({ modesList, depth = 40, flow = [0, 0], significantHeight = 1.0 }) {
  const n = 8
  const modes = new Float64Array(3 * n * n * 8)
  modesList.forEach((m, idx) => {
    const p = idx * 8
    const len = Math.hypot(m.u, m.v)
    const u = m.u / len
    const v = m.v / len
    const w = oceanFrequency(m.k, depth) + flow[0] * m.k * u + flow[1] * m.k * v
    modes[p] = m.re ?? 0
    modes[p + 1] = m.im ?? 0
    modes[p + 2] = 0
    modes[p + 3] = 0
    modes[p + 4] = w
    modes[p + 5] = u
    modes[p + 6] = v
    modes[p + 7] = m.k
  })
  return { n, modes, flow, depth, stats: { significantHeight } }
}

test('deterministic out-of-order replay across cache evictions', () => {
  const spectrum = createOceanSpectrum({
    n: 32,
    seed: 42,
    depth: 50,
    swell: { height: 1.8, period: 9.6, heading: [0.25, 1], spread: 14 },
    wind: { height: 1.1, period: 5.2, heading: [-0.2, 1], spread: 6 },
  })
  const period = 4.8
  const a = createCoastalForcing({ spectrum, boundaryZ: -40, direction: [0, 1], period })
  // Small cache forces frequent evictions to verify cache-independence.
  const b = createCoastalForcing({ spectrum, boundaryZ: -40, direction: [0, 1], period, cacheSize: 32 })

  const queries = []
  for (let id = -2; id <= 6; id++) {
    for (let x = -60; x <= 60; x += 7.5) {
      queries.push([x, id * period + 0.13 * x, id])
    }
  }

  const forwardInc = queries.map(([x, t, id]) => a.incident(x, t, id))
  const forwardPhi = queries.map(([x, t, id]) => a.phaseOffset(x, t, id))

  // Replay in reverse order on the eviction-heavy instance.
  for (let i = queries.length - 1; i >= 0; i--) {
    const [x, t, id] = queries[i]
    assert.equal(b.incident(x, t, id), forwardInc[i])
    assert.equal(b.phaseOffset(x, t, id), forwardPhi[i])
  }

  // Pollute cache on `a` with distant stations, then re-verify original queries.
  for (let x = 5000; x < 5400; x += 3) {
    a.incident(x, 1200 + x * 0.1, 250)
  }
  for (let i = 0; i < queries.length; i++) {
    const [x, t, id] = queries[i]
    assert.equal(a.incident(x, t, id), forwardInc[i])
    assert.equal(a.phaseOffset(x, t, id), forwardPhi[i])
  }
})

test('bounds, validation, and createSurfZone compatibility', () => {
  const spectrum = createOceanSpectrum({
    n: 32,
    seed: 101,
    swell: { height: 1.9, period: 9.2, heading: [0.15, 1], spread: 12 },
    wind: { height: 1.2, period: 5.0, heading: [-0.1, 1], spread: 6 },
  })
  const period = 4.8
  const maxOffset = 0.1 * period
  const forcing = createCoastalForcing({ spectrum, boundaryZ: -35, direction: [0, 1], period })

  for (let id = -3; id <= 8; id++) {
    for (let x = -80; x <= 80; x += 6.25) {
      const t = id * period + 0.08 * x
      const amp = forcing.incident(x, t, id)
      const off = forcing.phaseOffset(x, t, id)
      assert.ok(Number.isFinite(amp) && amp >= 0 && amp <= 1.3)
      assert.ok(Number.isFinite(off) && Math.abs(off) <= maxOffset + 1e-12)
    }
  }

  const surf = createSurfZone({ period, incident: forcing.incident })
  const events = []
  surf.events(0, 0, 40, e => events.push(e))
  assert.ok(events.length > 0)
  for (const e of events) {
    assert.ok(Number.isFinite(e.height) && e.height > 0)
    assert.ok(Number.isFinite(e.energy) && e.energy > 0)
  }

  assert.throws(() => createCoastalForcing({}), RangeError)
  assert.throws(() => createCoastalForcing({ spectrum, direction: [0, 0] }), RangeError)
  assert.throws(() => forcing.incident(NaN, 0, 0), RangeError)
  assert.throws(() => forcing.phaseOffset(0, Infinity, 0), RangeError)
  assert.throws(() => forcing.incident(0, 0, 1.5), RangeError)
})

test('time response and wind/swell gain scaling', () => {
  const spectrum = createOceanSpectrum({
    n: 32,
    seed: 77,
    swell: { height: 1.8, period: 9.6, heading: [0.2, 1], spread: 12 },
    wind: { height: 1.1, period: 5.2, heading: [-0.2, 1], spread: 6 },
  })
  const period = 4.8
  const full = createCoastalForcing({ spectrum, boundaryZ: -30, direction: [0, 1], period })
  const half = createCoastalForcing({
    spectrum,
    boundaryZ: -30,
    direction: [0, 1],
    period,
    windGain: 0.5,
    swellGain: 0.5,
  })

  let minInc = Infinity, maxInc = -Infinity
  let minPhi = Infinity, maxPhi = -Infinity
  let sumFull = 0, sumHalf = 0

  for (let i = 0; i <= 60; i++) {
    const t = i
    const id = Math.round(t / period)
    const vFull = full.incident(0, t, id)
    const vHalf = half.incident(0, t, id)
    const phi = full.phaseOffset(0, t, id)
    minInc = Math.min(minInc, vFull)
    maxInc = Math.max(maxInc, vFull)
    minPhi = Math.min(minPhi, phi)
    maxPhi = Math.max(maxPhi, phi)
    sumFull += vFull
    sumHalf += vHalf
  }

  assert.ok(maxInc - minInc > 0.1, `expected group modulation, got spread ${maxInc - minInc}`)
  assert.ok(maxPhi - minPhi > 0.05, `expected phase variation, got spread ${maxPhi - minPhi}`)
  assert.ok(Math.abs(half.stats.incomingHeight - 0.5 * full.stats.incomingHeight) < 1e-9)
  assert.ok(sumHalf < sumFull * 0.65)
})

test('direction cutoff, obliquity projection, and spectrum.js sign convention', () => {
  // Synthetic single-mode check for exact spectrum.js direction and phase signs.
  const plusZ = makeSyntheticSpectrum({
    modesList: [{ k: 0.08, u: 0, v: 1, re: 0, im: 0.25 }],
  })
  const plusCoast = createCoastalForcing({ spectrum: plusZ, direction: [0, 1], period: 5 })
  const minusCoast = createCoastalForcing({ spectrum: plusZ, direction: [0, -1], period: 5 })

  assert.ok(plusCoast.incident(0, 0, 0) > 0.5)
  assert.ok(plusCoast.phaseOffset(0, 0, 0) > 0, 'positive +Im(E) delays arrival (+phaseOffset)')
  assert.equal(minusCoast.incident(0, 0, 0), 0)
  assert.equal(minusCoast.phaseOffset(0, 0, 0), 0)

  const negPhase = makeSyntheticSpectrum({
    modesList: [{ k: 0.08, u: 0, v: 1, re: 0, im: -0.25 }],
  })
  const negForcing = createCoastalForcing({ spectrum: negPhase, direction: [0, 1], period: 5 })
  assert.ok(negForcing.phaseOffset(0, 0, 0) < 0, 'negative -Im(E) advances arrival (-phaseOffset)')

  // Realistic directional spectrum: head-on vs oblique vs offshore-only.
  const headOnSpec = createOceanSpectrum({
    n: 32,
    seed: 19,
    swell: { height: 1.8, period: 9.6, heading: [0, 1], spread: 20 },
    wind: { height: 0 },
  })
  const obliqueSpec = createOceanSpectrum({
    n: 32,
    seed: 19,
    swell: { height: 1.8, period: 9.6, heading: [1, 1], spread: 20 },
    wind: { height: 0 },
  })
  const headOn = createCoastalForcing({ spectrum: headOnSpec, direction: [0, 1] })
  const oblique = createCoastalForcing({ spectrum: obliqueSpec, direction: [0, 1] })
  const offshore = createCoastalForcing({ spectrum: headOnSpec, direction: [0, -1] })

  assert.ok(headOn.stats.incomingHeight > oblique.stats.incomingHeight)
  assert.ok(oblique.stats.incomingHeight > 0.5)
  assert.ok(headOn.stats.groupSpeed > oblique.stats.groupSpeed)

  assert.equal(offshore.stats.incomingModes, 0)
  assert.equal(offshore.stats.incomingHeight, 0)
  for (let x = -20; x <= 20; x += 5) {
    assert.equal(offshore.incident(x, 10, 2), 0)
    assert.equal(offshore.phaseOffset(x, 10, 2), 0)
  }
})

test('calm sea returns true zero and emits no surf-zone events', () => {
  const calmSpec = createOceanSpectrum({
    n: 32,
    seed: 5,
    swell: { height: 0 },
    wind: { height: 0 },
  })
  const calm = createCoastalForcing({ spectrum: calmSpec, boundaryZ: -30, direction: [0, 1] })
  assert.equal(calm.stats.incomingModes, 0)
  assert.equal(calm.stats.incomingHeight, 0)

  for (let x = -30; x <= 30; x += 10) {
    for (let t = 0; t <= 20; t += 4) {
      assert.equal(calm.incident(x, t, Math.round(t / 4.8)), 0)
      assert.equal(calm.phaseOffset(x, t, Math.round(t / 4.8)), 0)
    }
  }

  const activeSpec = createOceanSpectrum({
    n: 32,
    seed: 5,
    swell: { height: 1.8, heading: [0, 1] },
    wind: { height: 1.2, heading: [0, 1] },
  })
  const muted = createCoastalForcing({ spectrum: activeSpec, windGain: 0, swellGain: 0 })
  assert.equal(muted.incident(0, 5, 1), 0)
  assert.equal(muted.phaseOffset(0, 5, 1), 0)

  const surf = createSurfZone({ incident: calm.incident })
  const events = []
  surf.events(0, 0, 30, e => events.push(e))
  assert.equal(events.length, 0)
})

test('spatial and temporal continuity without modulo seams', () => {
  const spectrum = createOceanSpectrum({
    n: 32,
    seed: 314,
    swell: { height: 1.8, period: 9.6, heading: [0.55, 1], spread: 14 },
    wind: { height: 1.0, period: 5.4, heading: [-0.35, 1], spread: 6 },
  })
  const period = 4.8
  const forcing = createCoastalForcing({ spectrum, boundaryZ: -40, direction: [0, 1], period })

  // Alongshore continuity over 120 m at 0.25 m resolution.
  const dx = 0.25
  let prevPhi = forcing.phaseOffset(-60, 14.4, 3)
  let prevInc = forcing.incident(-60, 14.4, 3)
  let maxPhiJump = 0
  let maxIncJump = 0

  for (let x = -60 + dx; x <= 60; x += dx) {
    const phi = forcing.phaseOffset(x, 14.4, 3)
    const inc = forcing.incident(x, 14.4, 3)
    maxPhiJump = Math.max(maxPhiJump, Math.abs(phi - prevPhi))
    maxIncJump = Math.max(maxIncJump, Math.abs(inc - prevInc))
    prevPhi = phi
    prevInc = inc
  }

  assert.ok(maxPhiJump < 0.05 * period, `detected phase discontinuity: ${maxPhiJump}s`)
  assert.ok(maxIncJump < 0.15, `detected incident discontinuity: ${maxIncJump}`)

  // Temporal continuity over 20 s at 0.1 s resolution.
  let prevTPhi = forcing.phaseOffset(12.3, 0, 0)
  let prevTInc = forcing.incident(12.3, 0, 0)
  let maxTPhiJump = 0
  let maxTIncJump = 0
  for (let i = 1; i <= 200; i++) {
    const t = i * 0.1
    const id = Math.round(t / period)
    const phi = forcing.phaseOffset(12.3, t, id)
    const inc = forcing.incident(12.3, t, id)
    maxTPhiJump = Math.max(maxTPhiJump, Math.abs(phi - prevTPhi))
    maxTIncJump = Math.max(maxTIncJump, Math.abs(inc - prevTInc))
    prevTPhi = phi
    prevTInc = inc
  }
  assert.ok(maxTPhiJump < 0.05 * period, `detected temporal phase jump: ${maxTPhiJump}s`)
  assert.ok(maxTIncJump < 0.15, `detected temporal incident jump: ${maxTIncJump}`)
})

test('finite-depth group speed and offshore-to-shore travel delay', () => {
  const common = {
    n: 32,
    seed: 99,
    flow: [0, 0],
    swell: { height: 1.8, period: 9.6, heading: [0, 1], spread: 20 },
    wind: { height: 0 },
  }
  const deepSpec = createOceanSpectrum({ ...common, depth: 80 })
  const shallowSpec = createOceanSpectrum({ ...common, depth: 2.5 })

  const deep = createCoastalForcing({ spectrum: deepSpec, boundaryZ: -60, shoreZ: 0, direction: [0, 1] })
  const shallow = createCoastalForcing({ spectrum: shallowSpec, boundaryZ: -60, shoreZ: 0, direction: [0, 1] })

  const shallowLimit = Math.sqrt(9.81 * 2.5)
  assert.ok(shallow.stats.groupSpeed > 3.5 && shallow.stats.groupSpeed <= shallowLimit + 0.05)
  assert.ok(shallow.stats.groupSpeed < deep.stats.groupSpeed)
  assert.ok(shallow.stats.travelTime > deep.stats.travelTime)

  // Verify the finite-depth group arrival changes the time series at the shore.
  let maxDiff = 0
  for (let t = 0; t <= 40; t += 2) {
    const id = Math.round(t / 4.8)
    maxDiff = Math.max(maxDiff, Math.abs(deep.incident(0, t, id) - shallow.incident(0, t, id)))
  }
  assert.ok(maxDiff > 0.05)
})

test('hot-path 50000 calls per tick across 200 stations', () => {
  const spectrum = createOceanSpectrum({
    n: 32,
    seed: 12,
    swell: { height: 1.7, period: 9.4, heading: [0.2, 1], spread: 12 },
    wind: { height: 1.1, period: 5.1, heading: [-0.15, 1], spread: 6 },
  })
  const period = 4.8
  const forcing = createCoastalForcing({ spectrum, boundaryZ: -40, direction: [0, 1], period })

  const stations = 200
  const repeats = 250
  let sum = 0
  for (let r = 0; r < repeats; r++) {
    for (let i = 0; i < stations; i++) {
      const x = (i - 100) * 0.75
      const t = 2 * period + 0.09 * x
      sum += forcing.incident(x, t, 2) + forcing.phaseOffset(x, t, 2)
    }
  }
  assert.ok(Number.isFinite(sum))
})

test('surf clock safety, precision, signed time, and (from, to] events', () => {
  const surf = createSurfZone({ period: 4.8 })
  const line = surf.transect(0)

  for (const id of [-100, -5, -1, 0, 1, 7, 1000]) {
    const t = surf.arrivalAt(line, id)
    assert.equal(surf.previousAt(line, t), id)
    assert.equal(surf.previousAt(line, t - 1e-6), id - 1)
    assert.equal(surf.impact(line, id).time, t)
  }
  const ids = []
  surf.events(0, surf.arrivalAt(line, -3), surf.arrivalAt(line, 2), e => ids.push(e.id))
  assert.deepEqual(ids, [-2, -1, 0, 1, 2])
  const tiny = createSurfZone({period: 1e-6})
  const boundary = surfBoundary(surf,{warm:4.8})
  assert.ok(Number.isFinite(boundary.elevation(0,-25)))
  for(const t of [NaN, Infinity, -Infinity, 1e20, -1e20]){
    assert.throws(() => surf.impact(line,t), RangeError)
    assert.throws(() => surf.previousAt(line,t), RangeError)
    assert.throws(() => boundary.elevation(0,t), RangeError)
  }
  assert.throws(() => surf.impact(line,1.5), RangeError)
  assert.throws(() => surf.events(0, -1e12, 1e12, assert.fail), RangeError)
  assert.throws(() => tiny.events(0, 0, 1, assert.fail), RangeError)
  assert.throws(() => surfBoundary(tiny).elevation(0,1), RangeError)
})
