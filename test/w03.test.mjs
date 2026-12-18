import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { airToWater, packShades, shadeCover, sunEntry, sunFocus, sunBend, sunOpen, sunRadius, waterExtinction,
  waterIndex, waterReflectance, waterRefract } from '../src/index.js'
import { lightBend, shadeLimit } from '../src/transit.js'
import { waveEncoding } from '../src/spectrum.js'
import { inputs, fragmentShader } from '../src/pass.js'
import { immersion } from '../src/immersion.js'
import wgsl from '../src/surface-wgsl.js'
import { opticsKeys, opticsPeriod, opticsPose, opticsClearing } from '../demo/optics.js'

// W03: from the air to the bed. Metres, radians, Y up, linear radiance.

const near = (a, b, e, message) => assert.ok(Math.abs(a - b) <= e, `${message ?? ''} ${a} vs ${b} (±${e})`)
const degrees = Math.PI / 180

// waFresnel() in pass.js, transcribed term by term.
function shaderFresnel(c) {
  const t = Math.sqrt(1 - (1 - c * c) * .56278136)
  const a = (c - 1.333 * t) / (c + 1.333 * t), b = (1.333 * c - t) / (1.333 * c + t)
  return .5 * (a * a + b * b)
}

test('Fresnel reflectance matches the shader, the normal value and total internal reflection', () => {
  near(airToWater, 1 / waterIndex, 1e-7, 'air-to-water ratio')
  near(waterReflectance(1), ((waterIndex - 1) / (waterIndex + 1)) ** 2, 1e-12, 'normal incidence')
  near(waterReflectance(1), .0204, 1e-4)
  for (let c = .05; c <= 1; c += .05) near(waterReflectance(c), shaderFresnel(c), 2e-7, `cos ${c.toFixed(2)}`)
  // Grazing light is reflected almost completely; reflectance rises monotonically.
  assert.ok(waterReflectance(.001) > .99)
  let last = 1
  for (let c = .01; c <= 1; c += .01) { const r = waterReflectance(c); assert.ok(r <= last + 1e-12); last = r }
  // From below: critical angle asin(1/1.333) = 48.6 degrees.
  const critical = Math.asin(1 / waterIndex)
  assert.ok(waterReflectance(Math.cos(critical - .01), waterIndex, 1) < 1)
  assert.equal(waterReflectance(Math.cos(critical + .01), waterIndex, 1), 1)
  // Reciprocity of transmission at matching angles on both sides.
  const inside = Math.asin(Math.sin(40 * degrees) / waterIndex)
  near(waterReflectance(Math.cos(40 * degrees)), waterReflectance(Math.cos(inside), waterIndex, 1), 1e-12, 'reciprocity')
})

test('refraction follows Snell and reports total internal reflection', () => {
  const out = {}
  for (const a of [0, 10, 30, 50, 70, 85]) {
    const t = a * degrees
    assert.equal(waterRefract(Math.sin(t), -Math.cos(t), 0, 0, 1, 0, airToWater, out), true)
    near(Math.hypot(out.x, out.y, out.z), 1, 1e-12, 'unit')
    near(out.x, Math.sin(t) / waterIndex, 1e-6, `sin at ${a}`)
    assert.ok(out.y < 0)
  }
  // Water to air beyond the critical angle.
  const t = 60 * degrees
  assert.equal(waterRefract(Math.sin(t), Math.cos(t), 0, 0, -1, 0, waterIndex, out), false)
  assert.equal(waterRefract(Math.sin(40 * degrees), Math.cos(40 * degrees), 0, 0, -1, 0, waterIndex, out), true)
})

test('the refracted sun bend on flat water is the horizontal travel per metre of depth', () => {
  for (const elevation of [20, 35, 60, 85]) {
    const e = elevation * degrees, sun = [Math.cos(e), Math.sin(e), 0]
    const b = sunBend(sun)
    const inside = Math.asin(Math.cos(e) / waterIndex)
    near(b.bx, -Math.tan(inside), 1e-6, `elevation ${elevation}`)
    near(b.bz, 0, 1e-12)
  }
})

// Synthetic ray fields: B(e) = constant + a smooth lens, or a fold.
const flat = (bx, bz) => (x, z, out) => { out.bx = bx; out.bz = bz; return out }
const lens = (A, k) => (x, z, out) => { out.bx = -.4 + A * Math.sin(k * x); out.bz = .1 + A * Math.cos(k * z); return out }

test('the sun entry of a receiver is solved on the true refracted path', () => {
  const out = {}
  sunEntry(1, -.5, 2, 0, flat(-.4, .1), out)
  assert.equal(out.converged, true)
  near(out.x, 1 + .4 * .5, 1e-12); near(out.z, 2 - .1 * .5, 1e-12)
  near(out.leg, Math.hypot(.2, .5, .05), 1e-12)
  near(out.det, 1, 1e-9)
  assert.ok(out.iterations <= 1)
  // A smooth lens: Newton recovers the entry whose ray reaches r.
  const A = .05, k = 6, d = .5, bend = lens(A, k), b = {}
  for (const [ex, ez] of [[0, 0], [.3, -.2], [1.7, .9], [-2.2, 3.1]]) {
    bend(ex, ez, b)
    const rx = ex + d * b.bx, rz = ez + d * b.bz
    sunEntry(rx, -d, rz, 0, bend, out)
    assert.equal(out.converged, true)
    assert.ok(out.residual < 1e-5)
    near(out.x, ex, 1e-5, 'entry x'); near(out.z, ez, 1e-5, 'entry z')
    const det = (1 + d * A * k * Math.cos(k * ex)) * (1 - d * A * k * Math.sin(k * ez))
    near(out.det, det, 2e-3, 'areal magnification')
    assert.ok(out.iterations <= 4)
  }
  // Dry receivers have no leg.
  sunEntry(1, .2, 2, 0, bend, out)
  assert.equal(out.depth, 0); assert.equal(out.leg, 0); assert.equal(out.converged, true)
})

test('a fold of the ray field stops the entry search instead of extrapolating', () => {
  // B(e) = -e/d collapses every entry onto one point: the Jacobian vanishes.
  const d = .8, fold = (x, z, out) => { out.bx = -x / d; out.bz = -z / d; return out }
  const out = sunEntry(.3, -d, -.2, 0, fold, {})
  assert.equal(out.conditioned, false)
  assert.equal(out.converged, false)
  assert.ok(Math.abs(out.det) < .05)
  assert.ok(Number.isFinite(out.x) && Number.isFinite(out.z))
})

test('focus is regularised by the finite source and bounded', () => {
  near(sunFocus(1), 1 / Math.sqrt(1.09), 1e-12)
  near(sunFocus(-1), sunFocus(1), 1e-12)
  near(sunFocus(0), 1 / .3, 1e-12)
  assert.equal(sunFocus(0, 0), 4.5)
  let last = Infinity
  for (let det = 0; det <= 4; det += .1) { const f = sunFocus(det); assert.ok(f <= last); last = f }
})

test('a declared occluder casts a penumbra that widens with distance', () => {
  // A 1 m board, horizontal, h metres above the receiver plane; sun overhead.
  const board = h => packShades([{ centre: [0, h, 0], u: [.5, 0, 0], v: [0, 0, .5] }])[0]
  const up = [0, 1, 0]
  near(shadeCover(0, 0, 0, ...up, board(1)), 1, 1e-12, 'umbra')
  near(shadeCover(1, 0, 0, ...up, board(1)), 0, 1e-12, 'lit')
  near(shadeCover(.5, 0, 0, ...up, board(1)), .5, 1e-12, 'edge')
  const w = sunRadius * 1 + .0002
  near(shadeCover(.5 + w * 1.01, 0, 0, ...up, board(1)), 0, 1e-12, 'outside the penumbra at 1 m')
  const offset = .003
  const close = shadeCover(.5 + offset, 0, 0, ...up, board(1)), far = shadeCover(.5 + offset, 0, 0, ...up, board(10))
  assert.ok(close < far && far < .5, `penumbra ${close} at 1 m, ${far} at 10 m`)
  // Behind the receiver or beyond the segment there is no shadow.
  near(shadeCover(0, 2, 0, ...up, board(1)), 0, 1e-12)
  near(shadeCover(0, 0, 0, ...up, board(1), .0005, .9), 0, 1e-12)
  // Two occluders multiply their open fractions.
  const two = packShades([{ centre: [0, 1, 0], u: [.5, 0, 0], v: [0, 0, .5] }, { centre: [.6, 2, 0], u: [.1, 0, 0], v: [0, 0, .1] }])
  near(sunOpen(.5, 0, 0, ...up, two), (1 - .5) * (1 - .5), 1e-12, 'two edges')
  near(sunOpen(.3, 0, 0, 0, -1, 0, two), 1, 1e-12, 'facing away')
})

test('occluders are validated and packed for the shader', () => {
  assert.equal(packShades(null), null)
  assert.equal(packShades([]), null)
  assert.equal(shadeLimit, 2)
  const s = { centre: [0, 1, 0], u: [.3, 0, 0], v: [0, .1, .1] }
  assert.throws(() => packShades([s, s, s]), TypeError)
  assert.throws(() => packShades([{ centre: [0, 1], u: [1, 0, 0], v: [0, 0, 1] }]), TypeError)
  assert.throws(() => packShades([{ centre: [0, 1, 0], u: [1, 0, 0], v: [2, 0, 0] }]), RangeError)
  assert.throws(() => packShades([{ centre: [0, NaN, 0], u: [1, 0, 0], v: [0, 0, 1] }]), TypeError)
  const [p] = packShades([s])
  assert.ok(Object.isFrozen(p))
  near(Math.hypot(...p.n), 1, 1e-12)
  near(p.lu, .3, 1e-12); near(p.lv, Math.hypot(.1, .1), 1e-12)
  s.centre[1] = 5
  assert.equal(p.c[1], 1, 'the pack owns its vectors')
})

test('extinction and the light-leg terms are shared with the shaders', () => {
  assert.deepEqual(waterExtinction(0), [.32, .107, .079])
  const e = waterExtinction(1.15)
  near(e[0], .32 + .82 * 1.15, 1e-12); near(e[1], .107 + .5 * 1.15, 1e-12); near(e[2], .079 + .49 * 1.15, 1e-12)
  assert.ok(immersion.includes('vec3(.32,.107,.079)+vec3(.82,.5,.49)*waTone.w'))
  assert.ok(fragmentShader.includes('float t=sqrt(1.-(1.-incident*incident)*.56278136);'))
  // Caustics modulate only the direct share; Fresnel transmission and the
  // refracted leg attenuate it, the diffuse share follows the depth.
  assert.ok(immersion.includes('return exp(-loss*(d*1.2))*(1.-k)+exp(-loss*leg)*gain*(k*waTransit.y*open);'))
})

// A synthetic periodic atlas: two bands of 3 frames with a constant slope.
function atlas(slope = [0, 0]) {
  const n = 8, frames = 3, layers = 2 * frames, data = new Uint8Array(4 * n * n * layers).fill(128)
  const raw = slope.map(s => Math.round(128 + s * waveEncoding.slope))
  for (let p = 0; p < n * n * frames; p++) { data[4 * p] = raw[0]; data[4 * p + 1] = raw[1] }
  const band = { n, frames, period: 1, length: 1 }
  return { data, bands: [band, band], layout: { starts: [0, frames] }, applied: raw.map(r => (r - 128) / waveEncoding.slope) }
}

test('the CPU light bend refracts through the same wave slopes as waBend', () => {
  const sun = [.6, .8, 0]
  const still = sunBend(sun)
  const calm = lightBend(atlas(), { sun, wind: .4, light: .3 })
  const out = {}
  for (const [x, z] of [[0, 0], [.37, .81], [-3.2, 7.4]]) {
    calm(x, z, out)
    near(out.bx, still.bx, 1e-12); near(out.bz, still.bz, 1e-12); near(out.ny, 1, 1e-12)
  }
  // Constant swell slope g in band 0 tilts the normal by -g (.26 + .57 wind).
  // Only the first band (layers 0-2) carries the slope; the ripples are calm.
  const tilted = atlas([.1, 0]), wind = .4
  lightBend(tilted, { sun, wind, light: .3 })(.2, .4, out)
  const g = tilted.applied[0] * (.26 + .57 * wind), l = Math.hypot(g, 1)
  near(out.nx, -g / l, 1e-9); near(out.ny, 1 / l, 1e-9)
  const expected = sunBend(sun, -g / l, 1 / l, 0)
  near(out.bx, expected.bx, 1e-12)
  // waves = 0 flattens the surface.
  lightBend(tilted, { sun, wind, waves: 0 })(.2, .4, out)
  near(out.bx, still.bx, 1e-12)
})

test('the transit composite exposes metric receivers, confidence and optical panels', async () => {
  for (const k of ['waOccC0', 'waOccU0', 'waOccV0', 'waOccC1', 'waOccU1', 'waOccV1', 'waTransit', 'waInspect'])
    assert.equal(inputs[k], 'vec4', k)
  for (const name of ['waRefract', 'waBlock', 'waSunOpen', 'waPanel', 'waShadeView']) {
    assert.ok(fragmentShader.includes(name + '('), 'GLSL ' + name)
    assert.ok(wgsl.includes('fn ' + name + '('), 'WGSL ' + name)
  }
  for (const name of ['waEntry', 'waSunReachAt', 'waIrradianceAt', 'waLightLeg']) {
    assert.ok(immersion.includes(name + '('), 'GLSL ' + name)
    assert.ok(wgsl.includes('fn ' + name + '('), 'WGSL ' + name)
  }
  // The refined search keeps the best bracketed point (Illinois regula falsi).
  assert.ok(/for\(int k=0;k<5;k\+\+\)/.test(fragmentShader))
  // Survey suppression follows the refracted ray, not a disc around a hull.
  assert.ok(fragmentShader.includes('wcCover(at.xz,down)'))
  const water = await readFile(new URL('../src/water.js', import.meta.url), 'utf8')
  for (const name of ['confidence', 'path', 'receiverId']) assert.ok(water.includes(`'${name}'`), name)
  assert.ok(water.includes("history:'none'") || water.includes("history: 'none'"), 'no unreprojected history')
})

test('the optics study pose is periodic, continuous and passes the surface', () => {
  const pose = [0, 0, 0, 0]
  for (const [t, ...key] of opticsKeys) {
    opticsPose(t, pose)
    for (let k = 0; k < 4; k++) near(pose[k], key[k], 1e-12, `key ${t}`)
  }
  assert.equal(opticsKeys[0][0], 0); assert.equal(opticsKeys.at(-1)[0], opticsPeriod)
  for (const t of [0, 1.5, 2.1, 3.8, 6, 9]) assert.ok(opticsKeys.some(k => k[0] === t), 'capture key ' + t)
  const a = opticsPose(-1, []), b = opticsPose(opticsPeriod - 1, [])
  for (let k = 0; k < 4; k++) near(a[k], b[k], 1e-12, 'rewind')
  // Dry, split at the waterline, submerged and looking up.
  assert.ok(opticsPose(0, [])[0] > .2)
  assert.ok(Math.abs(opticsPose(2.1, [])[0]) < .02 && Math.abs(opticsPose(2.1, [])[3]) > .1, 'rolled split view')
  assert.ok(opticsPose(3.8, [])[0] < 0 && opticsPose(6, [])[0] < 0)
  assert.ok(opticsPose(9, [])[2] > 1, 'looking up into the window')
  // Smooth at 60 Hz, with one fast pan (yaw rate above 1 rad/s).
  let previous = opticsPose(0, []), pan = 0
  for (let i = 1; i <= 60 * opticsPeriod; i++) {
    const p = opticsPose(i / 60, [])
    assert.ok(Math.abs(p[0] - previous[0]) < .02 && Math.abs(p[2] - previous[2]) < .06, 'step at ' + i)
    pan = Math.max(pan, Math.abs(p[1] - previous[1]) * 60)
    previous = p
  }
  assert.ok(pan > 1, 'fast pan ' + pan)
  for (const r of Object.values(opticsClearing)) assert.ok(r.maxX > r.minX && r.maxZ > r.minZ)
})
