import test from 'node:test'
import assert from 'node:assert/strict'
import { createContacts, contactGLSL, contactLimit, contactUniforms, fieldBody } from '../src/contact.js'
import { stepBody } from '../src/dynamics.js'
import { contact as contactWGSL } from '../src/surface-wgsl.js'

// W01: moving contacts. Units are metres, seconds and m/s throughout.
const dt = 1 / 60
const uniform = (x = 0, z = 0) => (px, pz, out) => { out.x = x; out.z = z; return out }
const tick = k => k / 60

// JS mirror of the GLSL footprint (ctFoot/dsFoot) for quadrature tests.
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const foot = (dx, dz, radius, depth) => depth * (1 - smoothstep(.42, 1.18, Math.hypot(dx, dz) / Math.max(.001, radius)))
// One solver tick of the kinematic source at p, as dsSource evaluates it.
function source(c, i, x, z, ux = 0, uz = 0) {
  const k = 4 * i
  if (c.move[k + 3] <= 0) return 0
  const R = c.body[k + 2]
  return foot(x - c.body[k], z - c.body[k + 1], R, c.body[k + 3]) -
    foot(x - ux * dt - c.past[k], z - uz * dt - c.past[k + 1], R, c.past[k + 2])
}

test('GLSL footprint constants match the quadrature mirror and every pass gates on wet cells', () => {
  const glsl = contactGLSL('t')
  assert.match(glsl, /body\.w\*\(1\.-smoothstep\(\.42,1\.18,r\)\)/)
  assert.match(glsl, /if\(pace\.w<=\.0\)return \.0;/)
  // Dry cells never receive volume, momentum or air.
  assert.match(fieldBody, /if\(depth<=0\.\|\|ctTouch\.y<\.5\)return vec4\(0\.\);/)
  assert.match(stepBody, /if\(depth<=0\.\)return vec4\(0\.\);/)
  assert.match(stepBody, /foam\*=1\.-hull;/)
  // The generated WGSL is current.
  assert.match(contactWGSL, /fn ctStep\(/)
  assert.match(contactWGSL, /fn ctAround\(/)
  assert.deepEqual(contactUniforms('x'), ['xTouch', 'xBody0', 'xMove0', 'xBody1', 'xMove1', 'xBody2', 'xMove2', 'xBody3', 'xMove3'])
})

test('a full passage is volume neutral at every point in still water', () => {
  const c = createContacts(uniform())
  const step = .02, xs = [], zs = []
  for (let x = -.6; x <= .6 + 1e-9; x += step) xs.push(x)
  for (let z = -.24; z <= .24 + 1e-9; z += step) zs.push(z)
  const sum = new Float64Array(xs.length * zs.length)
  let peak = 0
  for (let k = 0; k <= 90; k++) {
    const t = tick(k)
    if (k <= 60) c.set('hull', { x: -.3 + .6 * t, z: 0, radius: .1, depth: .05 }, t)
    if (k === 60) c.set('hull', null, t)
    c.advance(t)
    let n = 0
    for (const z of zs) for (const x of xs) { sum[n] += source(c, 0, x, z); peak = Math.max(peak, Math.abs(sum[n])); n++ }
  }
  // The body was there (the running sum peaks at the full immersed depth)…
  assert.ok(peak > .045 && peak <= .0501, 'peak ' + peak)
  // …and every column returns to the undisturbed level after it lifted out.
  for (const s of sum) assert.ok(Math.abs(s) < 2e-6, 'residual ' + s)
  assert.equal(c.ids().length, 0)
  assert.equal(c.stats.lifted, 1)
})

test('in a current each tick adds no net volume while depth is constant', () => {
  const ux = .35, c = createContacts(uniform(ux, 0)), h = .005
  const volume = (R, d) => { let v = 0; for (let x = -2 * R; x <= 2 * R; x += h) for (let z = -2 * R; z <= 2 * R; z += h) v += foot(x, z, R, d) * h * h; return v }
  const full = volume(.1, .05)
  assert.ok(full > 5e-4 && full < 1.6e-3, 'footprint volume ' + full)
  for (let k = 0; k <= 40; k++) c.set('hull', { x: .1 * tick(k), z: .02, radius: .1, depth: .05 }, tick(k))
  c.state(tick(40))
  let net = 0, push = 0, relief = 0
  for (let x = -.4; x <= .4; x += h) for (let z = -.3; z <= .3; z += h) {
    const s = source(c, 0, x, z, ux, 0) * h * h
    net += s
    if (s > 0) push += s; else relief -= s
  }
  // Water is pushed against the current at the bow (the hull moves -0.25 m/s
  // relative to the water) and relieved behind; the two balance exactly.
  assert.ok(push > 1e-6, 'push ' + push)
  assert.ok(Math.abs(net) < 1e-3 * push, 'net ' + net + ' push ' + push)
  assert.ok(Math.abs(push - relief) < 1e-3 * push)
  let bow = 0, stern = 0
  const bx = c.body[0]
  for (let z = -.05; z <= .05; z += h) { bow += source(c, 0, bx - .08, z + .02, ux, 0); stern += source(c, 0, bx + .08, z + .02, ux, 0) }
  assert.ok(bow > 0 && stern < 0, 'bow ' + bow + ' stern ' + stern)
})

test('entry ramps in, standstill in still water has no impulse, exit ramps out and frees', () => {
  const c = createContacts(uniform())
  c.set('a', { x: 1, z: 2, radius: .08, depth: .04 }, 1)
  assert.equal(c.state(1), 0, 'no body at the instant of entry')
  assert.equal(c.state(.5), 0, 'no body before entry')
  c.state(1 + .09)
  assert.ok(c.body[3] > .005 && c.body[3] < .035, 'half way through the entry ramp ' + c.body[3])
  for (let k = 0; k <= 60; k++) c.set('a', { x: 1, z: 2, radius: .08, depth: .04 }, 1 + tick(k))
  assert.equal(c.state(2), 1)
  assert.deepEqual([...c.body.slice(0, 4)].map(v => +v.toFixed(5)), [1, 2, .08, .04])
  assert.deepEqual([c.move[0], c.move[1], c.move[2]], [0, 0, 0])
  assert.equal(c.stats.flux, 0)
  for (const [x, z] of [[1.1, 2], [1, 2.12], [.9, 2]]) {
    const v = c.perturb(x, z, 2, { x: 0, z: 0 })
    assert.equal(v.x, 0); assert.equal(v.z, 0); assert.equal(v.foam, 0)
    assert.equal(c.height(x, z), 0)
  }
  // Release: depth fades over 0.3 s, then the slot is freed.
  c.set('a', null, 2)
  c.state(2.15)
  assert.ok(c.body[3] > .01 && c.body[3] < .03, 'lifting ' + c.body[3])
  assert.ok(c.move[2] < 0, 'depth decreases while lifting')
  for (let k = 120; k <= 140; k++) c.advance(1 + tick(k))
  assert.equal(c.live, false)
  assert.equal(c.state(3), 0)
  assert.ok([...c.move].every(v => v === 0))
})

test('a body held in a current dams the flow: water frame velocity and flux in L/s', () => {
  const c = createContacts(uniform(-.4, 0))
  for (let k = 0; k <= 30; k++) c.set('hull', { x: 0, z: 0, radius: .1, depth: .05 }, tick(k))
  c.state(tick(30))
  assert.ok(Math.abs(c.move[0] - .4) < 1e-6 && c.move[1] === 0)
  // Frontal section 2 R d times the relative speed: 2·0.1·0.05·0.4 = 4 L/s.
  assert.ok(Math.abs(c.stats.flux * 1000 - 4) < 1e-4, 'flux ' + c.stats.flux)
  const bow = c.perturb(.15, 0, .5, { x: 0, z: 0 }), left = c.perturb(0, .15, .5, { x: 0, z: 0 }), right = c.perturb(0, -.15, .5, { x: 0, z: 0 })
  assert.ok(bow.x > .05 && Math.abs(bow.z) < 1e-9, 'stagnation slows the current ahead ' + bow.x)
  assert.ok(left.x < -.02, 'flow accelerates past the flanks ' + left.x)
  assert.ok(Math.abs(left.x - right.x) < 1e-9 && Math.abs(left.z + right.z) < 1e-9, 'mirror symmetric')
  const inside = c.perturb(0, 0, .5, { x: 0, z: 0 })
  assert.ok(Math.abs(inside.x - .4) < 1e-6, 'water under the hull moves with it')
  const far = c.perturb(.6, 0, .5, { x: 0, z: 0 })
  assert.ok(Math.abs(far.x) + Math.abs(far.z) + far.foam < 1e-12, 'local: nothing beyond five radii')
  // Bernoulli head: bow bulge, flank drawdown, lee base suction.
  const front = c.height(.1, 0), flank = c.height(0, .1), lee = c.height(-.1, 0)
  assert.ok(Math.abs(front - .051 * .16) < 2e-4, 'bow head U²/2g ' + front)
  assert.ok(flank < -.006 && Math.abs(flank - c.height(0, -.1)) < 1e-12, 'flank ' + flank)
  assert.ok(lee < 0 && lee > flank, 'lee ' + lee)
  assert.equal(c.height(0, 0), 0, 'no head singularity under the hull')
  assert.equal(c.height(.6, 0), 0)
})

test('long host segments are interpolated per tick and the trail is subdivided at half a radius', () => {
  const c = createContacts(uniform())
  c.set('fast', { x: 0, z: 0, radius: .02, depth: .02 }, 0)
  c.set('fast', { x: .5, z: 0, radius: .02, depth: .02 }, .5)
  c.state(.25)
  assert.ok(Math.abs(c.body[0] - .25) < 1e-6, 'midpoint of a sparse host segment')
  assert.ok(Math.abs(c.move[0] - 1) < 1e-4, '1 m/s between samples')
  const d = createContacts(uniform())
  let travel = 0
  for (let k = 0; k <= 25; k++) {
    d.set('fast', { x: 1.2 * tick(k), z: 0, radius: .02, depth: .02 }, tick(k))
    d.advance(tick(k))
    if (d.move[3] > 0) travel += Math.hypot(d.move[0], d.move[1]) * dt
  }
  const marks = Math.floor(travel / .01 + 1e-9)
  assert.ok(marks > 40, 'travel ' + travel)
  assert.ok(Math.abs(d.stats.trail - marks) <= 1, 'trail ' + d.stats.trail + ' expected ' + marks)
  // The trail carries momentum downstream of the hull, not ahead of it.
  const behind = d.perturb(.25, 0, tick(25) + .2, { x: 0, z: 0 })
  assert.ok(behind.x > 0 && behind.foam > 0, 'wake drift ' + behind.x)
  const ahead = d.perturb(.7, 0, tick(25) + .2, { x: 0, z: 0 })
  assert.ok(Math.abs(ahead.x) < 1e-6 && ahead.foam < 1e-6, 'nothing ahead ' + ahead.x)
})

test('two crossing sources stay independent and never count as jumps', () => {
  const c = createContacts(uniform())
  for (let k = 0; k <= 60; k++) {
    const t = tick(k)
    c.set('a', { x: -.3 + .6 * t, z: 0, radius: .06, depth: .03 }, t)
    c.set('b', { x: 0, z: -.3 + .6 * t, radius: .06, depth: .03 }, t)
    c.advance(t)
  }
  // They met at the origin at 0.5 s without being taken for a teleport.
  assert.equal(c.stats.jumps, 0)
  assert.equal(c.state(1), 2)
  assert.deepEqual(c.ids(), ['a', 'b'])
  const flux = c.stats.flux
  assert.ok(Math.abs(flux - 2 * (2 * .06 * .03 * .6)) < 1e-6, 'two equal hulls ' + flux)
  // Superposition: the second hull adds its own disturbance.
  const both = c.perturb(.15, .15, 1, { x: 0, z: 0 })
  const solo = createContacts(uniform())
  for (let k = 0; k <= 60; k++) { solo.set('a', { x: -.3 + .6 * tick(k), z: 0, radius: .06, depth: .03 }, tick(k)); solo.advance(tick(k)) }
  solo.state(1)
  const one = solo.perturb(.15, .15, 1, { x: 0, z: 0 })
  assert.ok(Math.hypot(both.x - one.x, both.z - one.z) > 3e-3, 'second hull ' + Math.hypot(both.x - one.x, both.z - one.z))
})

test('teleports and rewinds restart a source with a fresh entry ramp', () => {
  const c = createContacts(uniform())
  for (let k = 0; k <= 30; k++) c.set('h', { x: 0, z: 0, radius: .1, depth: .05 }, tick(k))
  c.state(.5)
  assert.ok(c.body[3] > .049)
  c.set('h', { x: 2, z: 0, radius: .1, depth: .05 }, .5 + dt)
  assert.equal(c.stats.jumps, 1)
  assert.equal(c.state(.5 + dt), 0, 'no sweep through the space in between')
  c.state(.5 + 2 * dt)
  assert.equal(c.move[0], 0, 'no velocity from the jump')
  c.set('h', { x: 2, z: 0, radius: .1, depth: .05 }, .2)
  assert.equal(c.stats.jumps, 2, 'time rewind')
  c.set('h', { x: 2.1, z: 0, radius: .1, depth: .05 }, .2)
  assert.equal(c.stats.jumps, 3, 'same-time move beyond 5 cm')
  c.set('h', { x: 2.6, z: 0, radius: .1, depth: .05 }, .25)
  assert.equal(c.stats.jumps, 4, 'faster than 8 m/s')
  c.set('h', { x: 2.62, z: 0, radius: .1, depth: .05 }, .25 + dt)
  assert.equal(c.stats.jumps, 4, 'ordinary motion')
})

test('limits, validation and clear', () => {
  const c = createContacts(uniform())
  for (let i = 0; i < contactLimit; i++) c.set(i, { x: i, z: 0 }, 0)
  assert.throws(() => c.set(9, { x: 0, z: 0 }, 0), RangeError)
  c.set(0, null, 0)
  assert.throws(() => c.set(9, { x: 0, z: 0 }, 0), RangeError, 'a lifting source keeps its slot')
  assert.throws(() => c.set('x', { x: 0, z: 0, speed: 1 }, 0), TypeError)
  assert.throws(() => c.set(1, { x: 0, z: 0, radius: 0 }, 0), RangeError)
  assert.throws(() => c.set(1, { x: NaN, z: 0 }, 0), RangeError)
  assert.throws(() => c.set(1, { x: 0, z: 0, depth: -1 }, 0), RangeError)
  assert.throws(() => c.set(1, { x: 0, z: 0 }, Infinity), RangeError)
  assert.throws(() => c.set({}, { x: 0, z: 0 }, 0), TypeError)
  c.set(1, { x: 1, z: 0 }, .5)
  c.advance(.5)
  c.clear()
  assert.equal(c.live, false)
  assert.equal(c.stats.sources, 0)
  assert.equal(c.stats.trail, 0)
  assert.ok([...c.body, ...c.move, ...c.past].every(v => v === 0))
  c.set('new', { x: 0, z: 0 }, 0)
  assert.deepEqual(c.ids(), ['new'])
})

// Counter-check without sources (the browser foam-motion run cannot load
// while tools/study.mjs blocks its own server in spawnSync). The idle
// registry must leave the v0.5 current, height and foam bit-identical.
test('without sources the v0.5 state passes through unchanged', async () => {
  const c = createContacts((x, z, out) => { out.x = .3 * Math.sin(z * 2); out.z = -.1 * x; return out })
  const base = { x: .1234567, z: -.7654321, foam: .25 }
  for (let k = 0; k <= 600; k++) {
    const t = tick(k)
    assert.equal(c.advance(t), 0)
    for (const [x, z] of [[.84, -1.06], [.37, -.75], [-.2, .4], [0, 0]]) {
      const v = c.perturb(x, z, t, { ...base })
      assert.equal(v.x, base.x); assert.equal(v.z, base.z); assert.equal(v.foam, base.foam)
      assert.equal(c.height(x, z), 0)
    }
  }
  assert.equal(c.live, false)
  assert.ok([...c.body, ...c.move, ...c.past].every(v => v === 0))
  assert.deepEqual({ ...c.stats }, { sources: 0, limit: contactLimit, flux: 0, jumps: 0, lifted: 0, trail: 0 })
  // After a passage the trail decays to nothing within its 3.2 s life:
  // no lasting impulse in the resting state.
  for (let k = 0; k <= 30; k++) { c.set('h', { x: .02 * k, z: 0, radius: .06, depth: .03 }, tick(k)); c.advance(tick(k)) }
  c.set('h', null, tick(30))
  for (let k = 31; k <= 60 * 4 + 31; k++) c.advance(tick(k))
  const rest = c.perturb(.4, 0, tick(60 * 4 + 31), { x: 0, z: 0 })
  assert.equal(c.live, false)
  assert.equal(rest.x, 0); assert.equal(rest.z, 0); assert.equal(rest.foam, 0)
  assert.equal(c.stats.trail, 0)
  // The host only uploads a live touch flag, a contact field and the CPU
  // perturbation while sources exist; otherwise the base field is used.
  const { readFile } = await import('node:fs/promises')
  const water = await readFile(new URL('../src/water.js', import.meta.url), 'utf8')
  assert.match(water, /const live = flowing && contacts\.live \? contacts\.state\(seconds\) : 0/)
  assert.match(water, /if \(!live\) hullMove\[i\]\.w = 0/)
  assert.match(water, /\}else u\.waField\.value=baseField/)
  assert.match(water, /return contacts\.live \? h\+cfg\.waves\*contacts\.height\(x,z\) : h/)
})

test('replaying the same inputs is bit-identical', () => {
  const run = () => {
    const c = createContacts((x, z, out) => { out.x = .2 + .1 * Math.sin(z * 3); out.z = .05 * x; return out })
    const trace = []
    for (let k = 0; k <= 200; k++) {
      const t = tick(k)
      if (k < 150) c.set('h', { x: .4 * Math.cos(t), z: .3 * Math.sin(1.3 * t), radius: .09, depth: .04 + .01 * Math.sin(t) }, t)
      if (k === 150) c.set('h', null, t)
      c.advance(t)
      if (k % 10 === 0) trace.push(...c.body, ...c.move, c.stats.flux, c.height(.1, .05), c.perturb(.05, -.1, t, { x: 0, z: 0 }).x)
    }
    return trace
  }
  const a = run(), b = run()
  assert.ok(a.every(Number.isFinite))
  assert.deepEqual(a, b)
})
