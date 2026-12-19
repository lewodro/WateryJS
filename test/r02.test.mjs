import test from 'node:test'
import {skiffShape} from '../src/skiff/surface.js'
import assert from 'node:assert/strict'
import {
  bindingOrder, createCraft, createHullForm, createVoyage, createWake, createWaves, selfWave, toGLSL, toWGSL,
  waterSource, waterTextures, waterUniforms
} from '../src/skiff/index.js'
import { createSimulation } from '../demo/skiff/sim.js'
import { ground } from '../demo/skiff/terrain.js'

const times = [0, 1.6, 3, 4.7, 6.6, 9.5]
const finite = o => Object.values(o).filter(v => typeof v === 'number').every(Number.isFinite)

test('a launch between two helm ticks stays attached to its original moving source',()=>{
  const sim=createSimulation(),t=3.012
  sim.voyage.advance(t)
  const launch=sim.pose(t)
  assert.ok(launch&&finite(launch)&&launch.speed>0)
  assert.notDeepEqual(launch,sim.pose(3))
  sim.voyage.advance(t+.3)
  assert.deepEqual(sim.pose(t),launch)
  sim.voyage.reset()
  assert.equal(sim.pose(t),null)
})

for (const calm of [false, true]) test('dialect emits matching WGSL and GLSL for the real water pass, calm ' + calm, () => {
  const waves = createWaves({ seed: 6138, wind: [-0.26, 0.966] }), hull = createHullForm(), wake = createWake({ cells: 64 })
  const spec = { uniforms: waterUniforms, textures: waterTextures, entry: 'shadeWater',
    source: waterSource({ waves, hull, calm, trail: wake.trail, interval: wake.interval, life: wake.life }) }
  const wgsl = toWGSL(spec), glsl = toGLSL(spec)
  const shape = skiffShape({waves,hull,calm,trail:wake.trail,interval:wake.interval,life:wake.life})
  assert.ok(wgsl.startsWith('fn shadeWater(world: vec3f, wakeData: vec3f, p_uCamPos: vec4f'))
  assert.match(wgsl, /tDepth: texture_depth_2d/)
  assert.match(toWGSL(shape), /tTrail: texture_2d<f32>/)
  assert.doesNotMatch(wgsl, /tTrail/)
  assert.match(wgsl, /tColour_s: sampler/)
  assert.match(wgsl, /var<private> uBoat: vec4f;/)
  for (const leftover of [/\bfloat\s+\w+\s*=/, /\bvec[234]\(/, /texelFetch|texLod\(|texRT\(|texMap\(|texDepth\(|texFetch\(/, /\buniform\b/])
    assert.doesNotMatch(wgsl, leftover)
  assert.equal(wgsl.split('{').length, wgsl.split('}').length)
  assert.equal((wgsl.match(/^fn /gm) || []).length, (spec.source.match(/^(float|vec2|vec3|vec4|void) \w+\(/gm) || []).length)
  assert.match(glsl, /uniform vec4 uCamPos;/)
  assert.match(toGLSL(shape), /texelFetch\(tTrail, ivec2\(i, 0\), 0\)/)
  assert.equal(bindingOrder(spec).length, waterUniforms.length + 6 + 5)
  assert.match(wgsl, /textureSampleLevel\(tGrain, tGrain_s,/)
  assert.match(glsl, /textureLod\(tGrain,/)
})

test('wind waves are deterministic, sheltered in the channel and match the requested slope', () => {
  const a = createWaves({ seed: 7, wind: [0, 1], slope: 0.12, shelter: { origin: [0, 0], axis: [0, -1], from: 0, to: 30, calm: 0.3 } })
  const b = createWaves({ seed: 7, wind: [0, 1], slope: 0.12, shelter: { origin: [0, 0], axis: [0, -1], from: 0, to: 30, calm: 0.3 } })
  assert.deepEqual(a.components, b.components)
  assert.ok(Math.abs(a.rmsSlope - 0.12) < 1e-9)
  assert.ok(a.components.every(c => c.omega > 0 && c.lambda > 0.05 && c.lambda < 12 && c.amplitude < 0.08 && c.steep < 0.12))
  let calm = 0, open = 0
  for (let i = 0; i < 400; i++) {
    calm += a.heightAt(i * 0.37, 10, i * 0.05) ** 2
    open += a.heightAt(i * 0.37, -60, i * 0.05) ** 2
  }
  assert.ok(calm < open * 0.3, 'channel calmer than lake')
  assert.ok(Number.isFinite(a.slopeAt(3, 4, 5).x))
})

test('hull form floats on its design waterline with a bounded mask', () => {
  const hull = createHullForm()
  assert.ok(hull.volume > 0.25 && hull.volume < 0.9, 'displacement m³ ' + hull.volume)
  assert.ok(Math.abs(hull.centre) < 0.6)
  for (let s = -hull.half; s <= hull.half; s += 0.1)
    for (const y of [-0.1, 0, 0.2]) assert.ok(hull.halfWidthAt(s, y) <= hull.breadth(s) + 1e-9)
  const craft = createCraft({ hull, water: () => 0 })
  for (let i = 0; i < 720; i++) craft.step(1 / 240, i / 240, { throttle: 0, steer: 0 })
  assert.ok(Math.abs(craft.state.y) < 0.012, 'heave ' + craft.state.y)
  assert.ok(Math.abs(craft.state.pitch) < 0.01 && Math.abs(craft.state.roll) < 1e-6)
})

test('thrust, hump trim, banked turn and yaw after-effect', () => {
  const hull = createHullForm(), craft = createCraft({ hull, water: () => 0 }), s = craft.state
  let t = 0, hump = 0
  const run = (seconds, control) => { for (let i = 0; i < seconds * 240; i++) { t += 1 / 240; craft.step(1 / 240, t, control); if (s.u > 2.5 && s.u < 4) hump = Math.max(hump, s.pitch) } }
  run(9, { throttle: 0.84, steer: 0 })
  assert.ok(s.u > 5 && s.u < 7.5, 'cruise ' + s.u)
  assert.ok(hump > 0.015, 'bow rises at hump speed ' + hump)
  assert.ok(Math.abs(s.heading) < 1e-6)
  const h0 = s.heading
  run(2.5, { throttle: 0.84, steer: 1 })
  assert.ok(s.r > 0.2 && s.heading > h0 + 0.5, 'left turn')
  assert.ok(s.roll < -0.01, 'banks into the turn ' + s.roll)
  const r0 = s.r
  run(0.3, { throttle: 0.84, steer: 0 })
  assert.ok(s.r > 0.25 * r0, 'yaw carries on after release')
  run(4, { throttle: 0.84, steer: 0 })
  assert.ok(Math.abs(s.r) < 0.05, 'and settles')
  assert.ok(Math.abs(selfWave(hull, hull.half * 0.66, 0, 3.3)) > 0.05)
})

test('full rudder holds a turn of a few boat lengths instead of a spin', () => {
  const craft = createCraft({ hull: createHullForm(), water: () => 0 }), s = craft.state
  for (let i = 0; i < 24 * 240; i++) {
    craft.step(1 / 240, i / 240, { throttle: 0.84, steer: i < 1920 ? 0 : 1 })
    if (i < 2400 || i % 240) continue
    const U = Math.hypot(s.u, s.v), radius = U / s.r
    assert.ok(radius > 6 && radius < 14, 'radius ' + radius)
    assert.ok(s.u > 3 && s.v / s.u < 0.3, 'keeps way on, slip ' + s.v / s.u)
  }
})

test('demo timeline: idle, set-off, strong wake by 5 s, cruise; proof is the foam left behind', () => {
  const sim = createSimulation({ seed: 6138 })
  const rows = []
  let maxTurn = 0, jump = 0, last = null
  for (let n = 0; n <= 570; n++) {
    sim.voyage.advance(n / 60)
    const c = sim.voyage.craft.state
    if (last) jump = Math.max(jump, Math.hypot(c.x - last[0], c.z - last[1]))
    last = [c.x, c.z]
    maxTurn = Math.max(maxTurn, Math.abs(c.heading))
    if (times.some(x => Math.abs(x * 60 - n) < 1e-6)) rows.push(sim.proof())
  }
  for (const p of rows) { assert.equal(p.study, 'skiff'); assert.ok(finite(p)) }
  const [p0, p16, p3, p47, p66, p95] = rows
  assert.equal(p0.value, 0)
  assert.ok(p0.speed < 0.05 && p16.speed < 0.6, 'idle until the start')
  assert.ok(p16.value < 0.1)
  assert.ok(p47.speed > 3.5 && p95.speed > 5 && p95.speed < 8, 'speeds ' + [p47.speed, p95.speed])
  assert.ok(p47.value > 0.5 && p66.value > p47.value && p95.value > p66.value, 'foam left behind grows ' + rows.map(p => p.value))
  assert.ok(p3.trim > 0.3 && p3.trim < 9, 'trim at 3 s ' + p3.trim)
  assert.ok(maxTurn > 0.03 && maxTurn < 0.8, 'gentle bend ' + maxTurn)
  assert.ok(jump < 0.2, 'no teleport ' + jump)
  assert.ok(new Set(rows.map(p => p.value)).size >= 4)
  // Rewind replays the same history.
  sim.voyage.advance(4.7)
  assert.equal(sim.proof().value, p47.value)
  const other = createSimulation({ seed: 6138 })
  other.voyage.advance(9.5)
  assert.equal(other.proof().value, p95.value)
})

test('foam stays where it was made, tears and decays; braking and controlled restart', () => {
  const sim = createSimulation({ seed: 6138 }), { voyage, wake, helm } = sim
  voyage.advance(5.5)
  const c = voyage.craft.state, fx = -Math.sin(c.heading), fz = -Math.cos(c.heading)
  const spot = [c.x - fx * 3.5, c.z - fz * 3.5]
  voyage.advance(9.5)
  const at = () => { const s = wake.sample(spot[0], spot[1]); return s.foam + s.air }
  const a = at()
  assert.ok(a > 0.05, 'foam remains at its former place ' + a)
  const bytes = wake.bytes
  // Brake with S from 9.5 s, then hands off: the helmsman ramps back up.
  helm.held.add('KeyS'); helm.state.keysAfter = voyage.time
  voyage.advance(13.5)
  const stopped = Math.hypot(voyage.craft.state.u, voyage.craft.state.v)
  assert.ok(stopped < 1.2, 'braked to ' + stopped)
  assert.ok(helm.state.manual)
  const stopSpot = [voyage.craft.state.x, voyage.craft.state.z]
  helm.held.clear()
  voyage.advance(14)
  const b = at()
  voyage.advance(17.5)
  const d = at()
  assert.ok(b < a && d < b && d >= 0, 'decays in place: ' + [a, b, d])
  assert.ok(helm.state.manual, 'still in hand until 4.5 s without keys')
  voyage.advance(18.2)
  assert.equal(helm.state.manual, false, 'handed back after 4.5 s')
  let jump = 0, prev = [voyage.craft.state.x, voyage.craft.state.z]
  for (let n = Math.round(18.2 * 60) + 1; n <= 27 * 60; n++) {
    voyage.advance(n / 60)
    const s = voyage.craft.state
    jump = Math.max(jump, Math.hypot(s.x - prev[0], s.z - prev[1]))
    prev = [s.x, s.z]
  }
  const again = Math.hypot(voyage.craft.state.u, voyage.craft.state.v)
  assert.ok(again > 4, 'restarted to ' + again)
  assert.ok(jump < 0.2, 'no reset in the visible cycle')
  const near = wake.sample(stopSpot[0], stopSpot[1])
  assert.ok(Math.hypot(prev[0] - stopSpot[0], prev[1] - stopSpot[1]) > 15 && near.foam + near.air > 0, 'stop foam left at the stopping place')
  voyage.advance(46)
  assert.equal(wake.bytes, bytes, 'finite memory')
  const m = wake.measure(voyage.craft.state.x, voyage.craft.state.z)
  assert.ok(m.particles <= 1400 && m.peak < 6 && Number.isFinite(m.cover))
})

test('wave trail: rings spread from where they were made and stay bounded', () => {
  const wake = createWake({ cells: 64 })
  const craft = { state: { x: 0, z: 0, u: 6, v: 0, r: 0, heading: 0, thrust: 1000, motor: 0, accel: 0 },
    axes(o) { o.fx = 0; o.fz = -1; o.rx = 1; o.rz = 0; return o } }
  const hull = createHullForm()
  for (let n = 0; n < 300; n++) {
    const t = n / 60
    craft.state.z = -6 * t
    wake.emit(craft, hull, 1 / 60, t)
    wake.step(1 / 60)
  }
  const t = 5, bow = -30
  let inside = 0, outside = 0
  for (let k = 0; k < 40; k++) {
    const back = 6 + k * 0.5, z = bow + back
    inside = Math.max(inside, Math.abs(wake.heightAt(back * 0.3, z, t)))
    outside = Math.max(outside, Math.abs(wake.heightAt(back * 0.9 + 6, z, t)))
  }
  assert.ok(inside > 0.01 && inside < 0.4, 'wedge crest ' + inside)
  assert.ok(outside < inside * 0.25, 'quiet outside the wedge')
  assert.ok(Number.isFinite(ground(0, 0)) && ground(0.8, 22) < -1, 'start in open water')
})

test('wake packing survives skipped uploads, wrapped tiles, recentering and reset on the same tick',()=>{
  const options={seed:42,cells:57,cell:.13},live=createWake(options),delayed=createWake(options)
  const empty=live.pack().slice(),first=live.foamRevision
  for(let i=0;i<130;i++){
    const x=1.6*Math.sin(.28*i),z=2.2*Math.cos(.14*i)
    for(const w of [live,delayed]){
      w.recenter(x,z)
      w.deposit(x+.4,z-.37,.21,.03,.08,i*.04)
      w.step(1/60)
    }
    live.pack()
    if(i===48||i===129)assert.deepEqual(delayed.pack(),live.packed)
  }
  assert.notDeepEqual(live.packed,empty)
  const before=live.foamRevision
  assert.ok(before>first)
  live.recenter(152,-44)
  assert.ok(live.foamRevision>before)
  assert.deepEqual(live.pack(),empty)
  const neutral=live.foamRevision
  for(let i=0;i<90;i++)live.step(1/60)
  assert.equal(live.foamRevision,neutral)
  const rings=delayed.ringRevision
  delayed.reset()
  assert.ok(delayed.ringRevision>rings)
  assert.deepEqual(delayed.pack(),empty)
  delayed.deposit(-.25,0,.2,.3,.2,0)
  const dirty=delayed.foamRevision
  assert.notDeepEqual(delayed.pack(),empty)
  delayed.reset()
  assert.ok(delayed.foamRevision>dirty&&delayed.version===0)
  assert.deepEqual(delayed.pack(),empty)
})

test('A stationary wake spreads equally along both axes, including fine cells and air alone', () => {
  for (const cell of [.42, .17, .1]) {
    const field = createWake({ seed: 6138, cells: 96, cell })
    const p = .5 * cell
    field.deposit(p, p, .75 * cell, .6, .3, 0)
    const start = field.measure()
    for (let i = 0; i < 240; i++) field.step(1 / 60)
    const end = field.measure()
    assert.ok(end.air > 0 && end.air < start.air)
    assert.ok(end.peak > 0 && end.peak < start.peak)
    for (let i = 1; i <= 4; i++) {
      const alongX = field.sample(p + cell * i, p)
      const alongZ = field.sample(p, p + cell * i)
      for (const tracer of ['foam', 'air']) {
        assert.ok(alongX[tracer] > 0)
        assert.ok(Math.abs(alongX[tracer] - alongZ[tracer]) < 1e-5)
      }
    }
    const before = field.sample(p, p)
    field.step(0)
    assert.deepEqual(field.sample(p, p), before)
    field.reset()
    field.deposit(p, p, .75 * cell, 0, .35, 0)
    for (let i = 0; i < 60; i++) field.step(1 / 60)
    assert.ok(field.sample(p + 3 * cell, p).air > 0)
    assert.ok(field.sample(p, p + 3 * cell).foam > 0)
  }
})

test('createVoyage bounds fixed-step work, validates options, and rejects without mutating state', () => {
  const waves = createWaves({ seed: 7 }), hull = createHullForm(), wake = createWake({ cells: 32 })
  const base = { hull, waves, wake, helm: () => ({ throttle: 0.4, steer: 0 }) }
  for (const bad of [
    { rate: 0 }, { rate: -10 }, { rate: NaN }, { rate: Infinity },
    { substeps: 0 }, { substeps: 1.5 }, { substeps: NaN }, { substeps: 257 },
    { maxSteps: 0 }, { maxSteps: -1 }, { maxSteps: 2.5 }, { maxSteps: Infinity },
    { ownWake: -0.1 }, { ownWake: NaN }, { ownWake: Infinity },
    { start: null }, { start: { x: NaN, z: 0, heading: 0 } }, { start: { x: 0, z: Infinity, heading: 0 } }, { start: { x: 0, z: 0, heading: NaN } }
  ]) {
    assert.throws(() => createVoyage({ ...base, ...bad }), RangeError)
  }

  // Slow-rate physics is accepted.
  const slow = createVoyage({ ...base, rate: 10, maxSteps: 5 })
  assert.deepEqual(slow.advance(0.4), { ran: 4, rewound: false })
  assert.equal(slow.tick, 4)

  // Long-running session via successive updates beyond maxSteps.
  let helmCalls = 0
  const voyage = createVoyage({ hull, waves, wake, maxSteps: 10, helm: () => { helmCalls++; return { throttle: 0.4, steer: 0 } } })
  assert.deepEqual(voyage.advance(8 / 60), { ran: 8, rewound: false })
  assert.deepEqual(voyage.advance(16 / 60), { ran: 8, rewound: false })
  assert.deepEqual(voyage.advance(24 / 60), { ran: 8, rewound: false })
  assert.equal(voyage.tick, 24)
  assert.equal(helmCalls, 24)

  const snapTick = voyage.tick, snapTime = voyage.time, snapState = { ...voyage.craft.state }, version = wake.version
  for (const badTime of [-0.1, NaN, Infinity, -Infinity, 1e20, Number.MAX_SAFE_INTEGER, 35 / 60, 15 / 60]) {
    assert.throws(() => voyage.advance(badTime), RangeError)
    assert.equal(voyage.tick, snapTick)
    assert.equal(voyage.time, snapTime)
    assert.equal(wake.version, version)
    assert.deepEqual(voyage.craft.state, snapState)
    assert.equal(helmCalls, 24)
  }

  // Rewind within maxSteps still replays cleanly.
  assert.deepEqual(voyage.advance(5 / 60), { ran: 5, rewound: true })
  assert.equal(voyage.tick, 5)
  assert.equal(helmCalls, 29)
})

test('the motor leg keeps its plate and propeller under water, also in the stern hollow of a hard turn', () => {
  for (const key of [null, 'KeyA', 'KeyD']) {
    const { voyage, helm, hull, waves } = createSimulation({ seed: 6138 })
    if (key) helm.held.add('KeyW')
    helm.state.keysAfter = key ? 2 : Infinity
    let least = Infinity
    for (let n = 0; n <= 720; n++) {
      if (key && n === 480) helm.held.add(key)
      voyage.advance(n / 60)
      const c = voyage.craft.state, s = -hull.half - 0.2 - hull.centre
      const x = c.x - Math.sin(c.heading) * s, z = c.z - Math.cos(c.heading) * s
      // Cavitation plate, 0.66 m below the top of the transom (demo/skiff/boat.js).
      const y = c.y + (hull.sheer(-hull.half) - 0.66) * Math.cos(c.pitch) * Math.cos(c.roll) + s * Math.sin(c.pitch)
      least = Math.min(least, waves.heightAt(x, z, n / 60) - y)
      assert.ok(Math.abs(c.roll) < 0.42, 'heel ' + c.roll)
    }
    assert.ok(least > 0.1, key + ' plate depth ' + least)
  }
})
