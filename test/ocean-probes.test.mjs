import test from 'node:test'
import assert from 'node:assert/strict'
import { createOceanSpectrum } from '../src/offshore/spectrum.js'
import { createOceanProbes } from '../src/offshore/probes.js'
import { hullPlan, createHullDynamics, createHullContact } from '../src/offshore/hull.js'

// Analytic sum over band 0 of createOceanSpectrum for exact parity checks.
function analyticBand0(spectrum, x, z, t, windGain = 1, swellGain = 1) {
  const { n, modes, flow, stats } = spectrum
  const compression = stats.compression
  const N2 = n * n
  let h = 0, dx = 0, dz = 0, hx = 0, hz = 0, xx = 0, zz = 0, xz = 0, vx = 0, vy = 0, vz = 0
  for (let i = 0; i < N2; i++) {
    const p = i * 8, k = modes[p + 7]
    if (!(k > 0)) continue
    const u = modes[p + 5], v = modes[p + 6]
    const a = modes[p] * swellGain + modes[p + 2] * windGain
    const b = modes[p + 1] * swellGain + modes[p + 3] * windGain
    const theta = k * (x * u + z * v) - modes[p + 4] * t
    const s = Math.sin(theta), c = Math.cos(theta)
    const re = 2 * (a * c - b * s), im = 2 * (a * s + b * c)
    const D = -im * compression, dd = -re * k * compression
    const w = modes[p + 4] - k * (flow[0] * u + flow[1] * v)
    h += re; dx += D * u; dz += D * v
    hx -= im * k * u; hz -= im * k * v
    xx += dd * u * u; zz += dd * v * v; xz += dd * u * v
    vx += w * re * u * compression; vy += w * im; vz += w * re * v * compression
  }
  const nx = hz * xz - hx * (1 + zz), ny = (1 + xx) * (1 + zz) - xz * xz, nz = hx * xz - hz * (1 + xx)
  const len = Math.hypot(nx, ny, nz) || 1
  return {
    dx, dz, height: h, y: h, hx, hz, xx, zz, xz, jacobian: ny,
    nx: nx / len, ny: ny / len, nz: nz / len,
    vx: vx + flow[0], vy, vz: vz + flow[1]
  }
}

test('exact lattice parity at n = spectrum.n for displacement, intrinsic velocity and normals', () => {
  const spectrum = createOceanSpectrum({ n: 32, seed: 1234, flow: [0.45, -0.3] })
  const probes = createOceanProbes(spectrum, { n: 32 })
  const cell = spectrum.lengths[0] / 32
  const out = {}, sOut = {}

  for (const t of [0, 3.7, 19.25]) {
    for (const [i, j] of [[0, 0], [5, 11], [17, 29], [31, 14]]) {
      const x = i * cell, z = j * cell
      const ref = analyticBand0(spectrum, x, z, t)
      probes.displace(x, z, t, out)
      for (const key of ['dx', 'dz', 'y', 'height', 'vx', 'vy', 'vz', 'hx', 'hz', 'xx', 'zz', 'xz', 'jacobian', 'nx', 'ny', 'nz']) {
        assert.ok(Math.abs(out[key] - ref[key]) < 1e-11, `mismatch in ${key} at t=${t} (${i},${j}): ${out[key]} vs ${ref[key]}`)
      }
      // Eulerian sample at the displaced world point should invert back to the lattice node.
      probes.sample(x + ref.dx, z + ref.dz, t, sOut, { iterations: 8 })
      assert.ok(sOut.residual < 1e-10, `residual too large: ${sOut.residual}`)
      for (const key of ['y', 'height', 'vx', 'vy', 'vz', 'nx', 'ny', 'nz']) {
        assert.ok(Math.abs(sOut[key] - ref[key]) < 1e-9, `sample mismatch in ${key}: ${sOut[key]} vs ${ref[key]}`)
      }
    }
  }

  const st = probes.stats()
  assert.equal(st.omittedBand0Rms, 0)
  assert.ok(st.omittedRms > 0)
  const keptVar = (st.significantHeight / 4) ** 2
  const totalVar = keptVar + st.omittedRms ** 2
  assert.ok(Math.abs(totalVar - spectrum.stats.variance) < 1e-11)
})

test('cropped n = 64 off-grid interpolation does not renormalize and tracks omitted RMS', () => {
  const spectrum = createOceanSpectrum({ n: 128, seed: 6138 })
  const probes64 = createOceanProbes(spectrum, { n: 64 })
  const probes128 = createOceanProbes(spectrum, { n: 128 })

  const st64 = probes64.stats()
  const st128 = probes128.stats()
  assert.ok(st64.kept < st128.kept)
  assert.ok(st64.significantHeight < st128.significantHeight)
  assert.ok(st64.omittedBand0Rms > 0)
  assert.ok(Math.abs((st64.significantHeight / 4) ** 2 + st64.omittedRms ** 2 - spectrum.stats.variance) < 1e-11)

  const t = 4.2
  const a = {}, b = {}
  let err2 = 0, count = 0
  for (let gx = 0; gx < 10; gx++) {
    for (let gz = 0; gz < 10; gz++) {
      const x = (gx + 0.37) * 19.3
      const z = (gz + 0.61) * 21.7
      probes64.sample(x, z, t, a)
      probes128.sample(x, z, t, b)
      assert.ok(a.residual < 1e-9)
      assert.ok(Math.hypot(a.x - x, a.z - z) < 1e-9)
      assert.equal(a.y, a.height)
      assert.equal(probes64.heightAt(x, z, t), a.y)
      err2 += (a.y - b.y) ** 2
      count++
    }
  }
  const rmsDiff = Math.sqrt(err2 / count)
  assert.ok(rmsDiff < 3 * st64.omittedBand0Rms + 0.03, `off-grid RMS diff too large: ${rmsDiff} vs omittedBand0Rms ${st64.omittedBand0Rms}`)
})

test('wind and swell gain changes via set() update surface and omitted RMS', () => {
  const spectrum = createOceanSpectrum({ n: 32, seed: 99, flow: [0.2, 0.1] })
  const probes = createOceanProbes(spectrum, { n: 32 })
  const cell = spectrum.lengths[0] / 32
  const x = 9 * cell, z = 13 * cell, t = 6.5
  const out = {}

  probes.set({ wind: 0, swell: 1 })
  let ref = analyticBand0(spectrum, x, z, t, 0, 1)
  probes.displace(x, z, t, out)
  assert.ok(Math.abs(out.y - ref.y) < 1e-11)
  assert.ok(Math.abs(out.vx - ref.vx) < 1e-11)

  const ticksBefore = probes.stats().ticks
  probes.set({ wind: 0, swell: 1 }) // no-op gain change should not invalidate cache
  probes.displace(x, z, t, out)
  assert.equal(probes.stats().ticks, ticksBefore)

  probes.set({ wind: 1.7, swell: 0.35 })
  ref = analyticBand0(spectrum, x, z, t, 1.7, 0.35)
  probes.displace(x, z, t, out)
  assert.ok(Math.abs(out.y - ref.y) < 1e-11)
  assert.ok(Math.abs(out.vy - ref.vy) < 1e-11)
  assert.equal(probes.stats().ticks, ticksBefore + 1)

  probes.set({ wind: 0, swell: 0 })
  probes.sample(12.3, -45.6, t, out)
  assert.equal(out.y, 0)
  assert.equal(out.dx, 0)
  assert.equal(out.dz, 0)
  assert.equal(out.vx, spectrum.flow[0])
  assert.equal(out.vy, 0)
  assert.equal(out.vz, spectrum.flow[1])
  assert.equal(out.nx, 0)
  assert.equal(out.ny, 1)
  assert.equal(out.nz, 0)
  assert.equal(probes.stats().omittedRms, 0)
})

test('deterministic replay across time jumps and independent instances', () => {
  const spectrum = createOceanSpectrum({ n: 64, seed: 42 })
  const a = createOceanProbes(spectrum, { n: 64 })
  const b = createOceanProbes(spectrum, { n: 64 })

  const s1 = a.sample(31.4, -18.9, 2.5, {})
  a.sample(31.4, -18.9, 14.0, {})
  const s2 = a.sample(31.4, -18.9, 2.5, {})
  const s3 = b.sample(31.4, -18.9, 2.5, {})

  assert.deepEqual(s2, s1)
  assert.deepEqual(s3, s1)
})

test('world origin >> tile and negative coordinates preserve periodicity and precision', () => {
  const spectrum = createOceanSpectrum({ n: 64, seed: 777 })
  const probes = createOceanProbes(spectrum, { n: 64 })
  const L = spectrum.lengths[0]
  const t = 5.1
  for (const [u,v] of [[17.35,42.8],[17.375,42.8125]])
  for (const [ox, oz] of [[100000 * L, -100000 * L], [-3 * L, 7 * L], [-500000 * L, -250000 * L]]) {
    const x = u + ox, z = v + oz
    // Compare the same representable input, including a non-binary decimal
    // whose low bits are already rounded by the caller at 132,000 km.
    const base = probes.sample(x - ox, z - oz, t, {})
    assert.ok(Math.abs(base.y-probes.heightAt(u,v,t))<1e-8)
    const far = probes.sample(x, z, t, {})
    assert.ok(far.residual < 1e-10)
    assert.ok(Math.abs(far.x - x) < 1e-6)
    assert.ok(Math.abs(far.z - z) < 1e-6)
    assert.ok(Math.abs(far.x0 - x) < 10)
    assert.ok(Math.abs(far.z0 - z) < 10)
    for (const key of ['y', 'height', 'dx', 'dz', 'vx', 'vy', 'vz', 'nx', 'ny', 'nz', 'jacobian']) {
      assert.ok(Math.abs(far[key] - base[key]) < 1e-11, `origin drift in ${key}: ${far[key]} vs ${base[key]}`)
    }
  }
})

test('clamping, attenuation and input validation', () => {
  const spectrum = createOceanSpectrum({ n: 64, seed: 314 })
  const probes = createOceanProbes(spectrum, { n: 64 })

  // Negative depth clamps to 0 (unit weights).
  const wNeg = probes.attenuation(-5)
  const wZero = probes.attenuation(0)
  const wDeep = probes.attenuation(4.0)
  assert.deepEqual(wNeg, wZero)
  assert.ok(wZero.every(v => v === 1))
  assert.ok(wDeep.every(v => v > 0 && v < 1))

  // Deep attenuation lowers RMS wave height.
  let sSurf = 0, sDeep = 0
  const out = {}
  for (let i = 0; i < 40; i++) {
    const x = i * 6.1, z = i * 4.3
    sSurf += probes.sample(x, z, 3.0, out).y ** 2
    sDeep += probes.sample(x, z, 3.0, out, { weights: wDeep }).y ** 2
  }
  assert.ok(sDeep < sSurf)

  // Extreme gains (folding crests) stay finite via safeguarded Newton step clamping.
  probes.set({ wind: 4, swell: 4 })
  for (let i = 0; i < 30; i++) {
    probes.sample(i * 7.7, -i * 5.3, 2.0, out)
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'nx', 'ny', 'nz', 'residual']) {
      assert.ok(Number.isFinite(out[key]), `non-finite ${key} under extreme steepness`)
    }
  }

  assert.throws(() => createOceanProbes(null), TypeError)
  assert.throws(() => createOceanProbes(spectrum, { n: 48 }), RangeError)
  assert.throws(() => createOceanProbes(spectrum, { n: 128 }), RangeError)
  assert.throws(() => probes.set({ wind: -1 }), RangeError)
  assert.throws(() => probes.set({ swell: NaN }), RangeError)
  assert.throws(() => probes.attenuation(NaN), RangeError)
  assert.throws(() => probes.sample(NaN, 0, 0), RangeError)
  assert.throws(() => probes.sample(0, 0, 0, {}, { weights: new Float64Array(3) }), RangeError)
})

test('normals are unit length and match Eulerian surface slope off-grid', () => {
  const spectrum = createOceanSpectrum({ n: 64, seed: 2026 })
  const probes = createOceanProbes(spectrum, { n: 64 })
  const eps = 1e-3, t = 7.3
  const out = {}

  for (const [x, z] of [[11.2, 23.7], [-41.8, 19.4], [105.6, -77.1], [210.3, 144.9]]) {
    probes.sample(x, z, t, out)
    assert.ok(Math.abs(Math.hypot(out.nx, out.ny, out.nz) - 1) < 1e-12)
    assert.ok(out.ny > 0)
    const dydx = (probes.heightAt(x + eps, z, t) - probes.heightAt(x - eps, z, t)) / (2 * eps)
    const dydz = (probes.heightAt(x, z + eps, t) - probes.heightAt(x, z - eps, t)) / (2 * eps)
    const len = Math.hypot(-dydx, 1, -dydz)
    const dot = (-dydx * out.nx + out.ny - dydz * out.nz) / len
    assert.ok(dot > 0.99, `normal misaligned with surface slope: dot=${dot}`)
  }

  // On long swell waves, bicubic surface slope and spectral normal align tightly.
  probes.set({ wind: 0, swell: 1 })
  for (const [x, z] of [[11.2, 23.7], [-41.8, 19.4]]) {
    probes.sample(x, z, t, out)
    const dydx = (probes.heightAt(x + eps, z, t) - probes.heightAt(x - eps, z, t)) / (2 * eps)
    const dydz = (probes.heightAt(x, z + eps, t) - probes.heightAt(x, z - eps, t)) / (2 * eps)
    const len = Math.hypot(-dydx, 1, -dydz)
    const dot = (-dydx * out.nx + out.ny - dydz * out.nz) / len
    assert.ok(dot > 0.9995, `swell normal misaligned with surface slope: dot=${dot}`)
  }
})

test('allocation-free two-slot cache transforms once per tick/weight, not per point', () => {
  const spectrum = createOceanSpectrum({ n: 64, seed: 555 })
  const probes = createOceanProbes(spectrum, { n: 64 })
  const weights = probes.attenuation(1.3)
  const out = {}

  for (let i = 0; i < 200; i++) {
    const ret = probes.sample(i * 1.7, -i * 2.3, 1.0, out)
    assert.equal(ret, out)
  }
  assert.equal(probes.stats().ticks, 1)
  const perTick = probes.stats().transforms
  assert.ok(perTick > 0)

  // Interleave surface and attenuated queries at the same time: both stay cached.
  for (let i = 0; i < 150; i++) {
    probes.sample(i * 2.1, i * 1.3, 1.0, out, { weights })
    probes.sample(i * 2.1, i * 1.3, 1.0, out)
  }
  assert.equal(probes.stats().ticks, 2)
  assert.equal(probes.stats().transforms, 2 * perTick)

  // Next tick updates only the requested grid.
  probes.sample(0, 0, 1.1, out)
  assert.equal(probes.stats().ticks, 3)
  assert.equal(probes.stats().transforms, 3 * perTick)
})

test('works seamlessly with createHullDynamics and createHullContact', () => {
  const spectrum = createOceanSpectrum({ n: 64, seed: 6138 })
  const probes = createOceanProbes(spectrum, { n: 64 })
  const plan = hullPlan()
  const hull = createHullDynamics({
    sea: probes,
    plan,
    keel: () => -2.6,
    deck: () => 2.4
  })
  const contact = createHullContact({ sea: probes, hull })

  const steps = 30
  let maxHeave = 0, maxFlux = 0
  for (let i = 0; i < steps; i++) {
    hull.step(1 / 30)
    const data = contact.evaluate(hull.time)
    assert.ok(Number.isFinite(hull.state.y) && Number.isFinite(hull.state.roll) && Number.isFinite(hull.state.pitch))
    assert.ok(Number.isFinite(data.flux) && Number.isFinite(data.impactFlux) && Number.isFinite(data.peak))
    maxHeave = Math.max(maxHeave, Math.abs(hull.state.y))
    maxFlux = Math.max(maxFlux, data.flux)
  }
  assert.ok(maxHeave > 1e-4, 'hull did not respond to waves')
  assert.ok(maxFlux > 0, 'waterline contact flux should be positive')
  // hull.step samples attenuated at t = 0..(steps-1)/30; contact evaluates surface at t = 1/30..steps/30.
  assert.equal(probes.stats().ticks, steps * 2)
  assert.equal(probes.stats().transforms, steps * 5, '2 heave and 3 contact grids per hull step')
})

test('reading slopes later promotes only the requested depth slot',()=>{
  const spectrum=createOceanSpectrum({n:64,seed:6138})
  const sea=createOceanProbes(spectrum),reference=createOceanProbes(spectrum)
  const weights=sea.attenuation(1.7)
  const positions=[[.3,1.9],[-2.81,.1],[4.1,-.28]]
  for(const time of [2.4,2.4+1/60,-3,2.4]){
    const start=sea.stats().transforms
    for(const [x,z] of positions){
      const {y,vy}=reference.sample(x,z,time,{},{weights})
      assert.deepEqual(sea.sample(x,z,time,{},{weights,channels:'heave'}),{y,vy})
      const p=reference.sample(x,z,time)
      assert.deepEqual(sea.sample(x,z,time,{},{channels:'motion'}),{y:p.y,vy:p.vy,vx:p.vx,vz:p.vz})
    }
    assert.equal(sea.stats().transforms-start,5)
    for(const [x,z] of positions){
      assert.deepEqual(sea.sample(x,z,time,{},{weights}),reference.sample(x,z,time,{},{weights}))
      assert.deepEqual(sea.sample(x,z,time),reference.sample(x,z,time))
    }
    assert.equal(sea.stats().transforms-start,12)
  }
})
