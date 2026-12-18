import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createSea, createHullDynamics, createHullContact, createContactField, createSpray,
  oceanShaders, toGLSL, toWGSL, lit, gridAxis, breakingSlope, gravity
} from '../src/offshore/index.js'
import { createOffshoreSim, TICK } from '../demo/offshore/sim.js'
import { boatForm } from '../demo/offshore/form.js'

// R01: open sea, work boat, contact and spray. Metres, seconds, Y up.
const flow = [2.6, 0]
const calmSea = (f = [0, 0]) => createSea({ seed: 1, flow: f, swell: { height: 0 }, wind: { height: 0 } })

test('the sea is seeded, Doppler shifted and keeps the requested significant height', () => {
  const a = createSea({ seed: 6138, flow }), b = createSea({ seed: 6138, flow }), c = createSea({ seed: 7, flow })
  assert.deepEqual(Array.from(a.table.phase), Array.from(b.table.phase))
  assert.notDeepEqual(Array.from(a.table.phase), Array.from(c.table.phase))
  const s = a.stats()
  const target = Math.hypot(1.75, 1.45)
  assert.ok(s.significantHeight > 0.8 * target && s.significantHeight < 1.05 * target, `Hs ${s.significantHeight}`)
  assert.equal(a.table.count, 76)
  assert.equal(a.table.geometric, 50)
  for (let i = 0; i < a.table.count; i++) {
    const { k, w, W, kx, kz } = a.table
    assert.ok(Math.abs(w[i] ** 2 - gravity * k[i]) < 1e-9, 'deep-water dispersion')
    assert.ok(Math.abs(W[i] - (w[i] + kx[i] * flow[0] + kz[i] * flow[1])) < 1e-12, 'encounter frequency')
  }
  // Swell periods are long, the crossing chop is short.
  const periods = g => Array.from(a.table.w).filter((_, i) => a.table.group[i] === g).map(w => 2 * Math.PI / w)
  assert.ok(Math.min(...periods(0)) > 4.5 && Math.max(...periods(2)) < 2.6)
  assert.ok(a.chopScale > 0 && a.chopScale <= 1)
})

test('an Eulerian sample inverts the trochoidal displacement and never folds', () => {
  const sea = createSea({ seed: 6138, flow })
  let worst = 0, minJ = Infinity, maxJ = -Infinity
  for (let i = 0; i < 200; i++) {
    const x0 = -40 + (i * 37.1) % 80, z0 = -30 + (i * 13.7) % 60, t = (i * 0.731) % 9
    const d = sea.displace(x0, z0, t, {})
    const s = sea.sample(x0 + d.dx, z0 + d.dz, t, {}, { iterations: 8 })
    worst = Math.max(worst, Math.hypot(s.x0 - x0, s.z0 - z0), Math.abs(s.y - d.y))
    minJ = Math.min(minJ, s.jacobian); maxJ = Math.max(maxJ, s.jacobian)
    assert.ok(s.ny > 0.3)
  }
  assert.ok(worst < 2e-3, `inversion error ${worst} m`)
  assert.ok(minJ > 0 && minJ < 0.9 && maxJ > 1, `Jacobian ${minJ}..${maxJ}`)
})

test('whitecaps start only on steep wave groups', () => {
  const sea = createSea({ seed: 6138, flow })
  const T = sea.table, sigma = breakingSlope(sea)
  let caps = 0, n = 0, steepCaps = 0, steepAll = 0
  for (let j = 0; j < 60; j++) for (let i = 0; i < 60; i++) {
    const x = i * 1.7, z = j * 1.3, t = 3.8
    let zr = 0, zi = 0, slope = 0
    for (let q = 0; q < T.count; q++) {
      const th = T.kx[q] * x + T.kz[q] * z - T.W[q] * t + T.phase[q]
      if (T.group[q] === 1 || T.group[q] === 2) { zr += T.a[q] * T.k[q] * Math.cos(th); zi += T.a[q] * T.k[q] * Math.sin(th) }
      if (T.group[q] < 3) slope += T.a[q] * T.k[q] * Math.sin(th)
    }
    const breaking = Math.hypot(zr, zi) > 2.05 * sigma
    n++; steepAll += Math.abs(slope)
    if (breaking) { caps++; steepCaps += Math.abs(slope) }
  }
  const fraction = caps / n
  assert.ok(fraction > 0.01 && fraction < 0.25, `breaking fraction ${fraction}`)
  assert.ok(steepCaps / caps > 1.25 * steepAll / n, 'breaking groups are steeper than average')
})

test('the shared shader dialect yields matching WGSL and GLSL', () => {
  const src = 'fn f(a: vec3f, TEX(t)) -> vec4f {\n  let b: f32 = a.x * 2.0;\n  var c: vec2f = vec2f(b, atan2(b, 1.0));\n' +
    '  for (var i: i32 = 0; i < 2; i++) { c = c + vec2f(f32(i)); }\n  return SAMPLE(t, c * (1.0 + b), 0.0);\n}'
  const g = toGLSL(src), w = toWGSL(src)
  assert.match(g, /vec4 f\(vec3 a, sampler2D t\) \{/)
  assert.match(g, /float b = a\.x \* 2\.0;/)
  assert.match(g, /vec2 c = vec2\(b, atan\(b, 1\.0\)\);/)
  assert.match(g, /for \(int i = 0; i < 2; i\+\+\)/)
  assert.match(g, /textureLod\(t, c \* \(1\.0 \+ b\), 0\.0\)/)
  assert.match(w, /t: texture_2d<f32>, t_s: sampler/)
  assert.match(w, /textureSampleLevel\(t, t_s, c \* \(1\.0 \+ b\), 0\.0\)/)
  assert.throws(() => toGLSL('fn g() -> f32 { let x = 1.0; return x; }'))
  assert.equal(lit(-0.5), '(-0.5000000)')
  assert.equal(lit(2), '2.000000')
  assert.match(lit(1e-9), /^1\.000000e-9$/)
})

test('the water pass evaluates every component per pixel and the displaced ones per vertex', () => {
  const sea = createSea({ seed: 6138, flow })
  const sh = oceanShaders(sea)
  const count = s => s.split(' * x0.x + ').length - 1
  assert.equal(count(sh.vertex.wgsl), sea.table.geometric)
  assert.equal(count(sh.fragment.wgsl), sea.table.count)
  assert.equal(count(sh.fragment.glsl), sea.table.count)
  for (const p of Object.values(sh)) {
    assert.ok(p.wgsl.trimStart().startsWith('fn '), 'wgslFn entry first')
    assert.doesNotMatch(p.glsl, /\b(let|var)\b|vec[234]f|\bf32\b|texture_2d/)
  }
  assert.ok(sh.fragment.glsl.indexOf('vec3 seaSky(') < sh.fragment.glsl.indexOf('vec4 seaShade('))
  assert.match(sh.fragment.wgsl, /discard;/)
  // A world-anchored grid: fine core, growing spacing, symmetric.
  const { axis, spacing } = gridAxis()
  assert.equal(axis[0], -axis[axis.length - 1])
  assert.ok(Math.abs(spacing[Math.floor(axis.length / 2)] - 0.3) < 1e-9 && Math.max(...spacing) > 100)
})

test('a hull floats level in calm water and its roll decays with a ship-like period', () => {
  const form = boatForm()
  const sea = calmSea()
  const hull = createHullDynamics({ sea, plan: form.plan, keel: form.keel, deck: form.deck })
  assert.ok(Math.abs(hull.mass - 1025 * hull.volume) < 1e-6)
  assert.ok(hull.volume > 700 && hull.volume < 1000, `displacement ${hull.volume} m3`)
  for (let i = 0; i < 600; i++) hull.step(TICK)
  assert.ok(Math.abs(hull.state.y) < 0.01 && Math.abs(hull.state.roll) < 1e-6 && Math.abs(hull.state.pitch) < 1e-3)
  hull.state.roll = 0.12
  const peaks = []
  let prev = hull.state.roll, rising = false
  for (let i = 0; i < 60 * 40; i++) {
    hull.step(TICK)
    const r = hull.state.roll
    if (r < prev && rising) peaks.push({ t: i * TICK, r: prev })
    rising = r > prev
    prev = r
  }
  assert.ok(peaks.length >= 3)
  for (let i = 1; i < peaks.length; i++) assert.ok(peaks[i].r < peaks[i - 1].r, 'damped')
  const period = peaks[1].t - peaks[0].t
  assert.ok(period > 6 && period < 13, `roll period ${period} s`)
})

test('the waterline flux vanishes in calm water and follows the waves', () => {
  const form = boatForm()
  for (const [sea, calm] of [[calmSea(flow), true], [createSea({ seed: 6138, flow }), false]]) {
    const hull = createHullDynamics({ sea, plan: form.plan, keel: form.keel, deck: form.deck, heading: Math.PI })
    const contact = createHullContact({ sea, hull, ring: form.plan.ring(64), flare: form.flare })
    const values = []
    for (let i = 0; i < 240; i++) { hull.step(TICK); values.push(contact.evaluate(hull.time).flux) }
    if (calm) {
      assert.ok(Math.max(...values) < 1e-9, 'no immersion without waves')
      // Steady passage: inflow at the stem, outflow at the transom.
      const d = contact.data
      const stem = d.inflow.reduce((m, v, i) => form.plan.ring(64)[i].bow > 0.9 ? Math.max(m, v) : m, 0)
      assert.ok(stem > 1.2 && Math.min(...d.inflow) < -2, `stem ${stem}`)
    } else {
      assert.ok(Math.min(...values) > 0 && new Set(values.map(v => v.toFixed(4))).size > 100)
    }
  }
})

test('the contact field carries foam with the water and lets it decay', () => {
  const f = createContactField({ minX: -10, minZ: -10, width: 40, depth: 20, cell: 0.5, flow: [2, 0], foamLife: 3, diffusion: 0 })
  assert.equal(f.bytes, f.columns * f.rows * 4)
  assert.ok(f.splat(0.25, 0.25, 0, 1, 0))
  const centroid = () => {
    const r = f.rect()
    let m = 0, x = 0
    for (let j = 0; j < f.rows; j++) for (let i = 0; i < f.columns; i++) {
      const v = f.foam[j * f.columns + i]
      m += v; x += v * (r[0] + (i + 0.5) * f.cell)
    }
    return { m, x: x / m }
  }
  const a = centroid()
  for (let i = 0; i < 180; i++) f.advance(1 / 60)
  const b = centroid()
  assert.ok(Math.abs(b.x - a.x - 6) < 0.05, `drift ${b.x - a.x} m`)
  assert.ok(Math.abs(b.m / a.m - Math.exp(-1)) < 1e-3, 'exponential decay over one life')
  // A pulse radiates and is absorbed; the solid hull stays dry.
  const g = createContactField({ minX: -20, minZ: -20, width: 40, depth: 40, cell: 0.5, flow: [0, 0] })
  g.splat(0.25, 0.25, 0.8, 0, 0)
  const e0 = g.totals().waveEnergy
  let peak = 0
  for (let i = 0; i < 600; i++) {
    g.advance(1 / 30)
    for (const v of g.h) assert.ok(Number.isFinite(v))
    if (i === 30) peak = g.totals().waveEnergy
  }
  assert.ok(peak < e0 * 1.01 && g.totals().waveEnergy < 0.05 * e0)
  g.setSolid((x, z) => Math.abs(x) < 3 && Math.abs(z) < 1, -4, -2, 4, 2)
  g.splat(0, 0, 1, 1, 1)
  assert.equal(g.sample(0, 0).h, 0)
})

test('a waterline distributes its displaced volume continuously across cell boundaries', () => {
  const f=createContactField({minX:-10,minZ:-10,width:20,depth:20,cell:.5})
  const total=a=>a.reduce((s,n)=>s+n,0)
  for(const phase of [.05,.26,.49]){
    f.reset()
    f.setSolid((x,z)=>z<.45,-10,-10,10,.5)
    for(let i=0;i<8;i++) f.line(-4.2+1.2*i+phase,.73,0,1,1.2,.3,.2,.1,0,1)
    assert.ok(Math.abs(total(f.h)-2.4)<1e-5)
    assert.ok(Math.abs(total(f.foam)-1.6)<1e-5)
    const h=[]
    for(let x=-3;x<=3;x+=.25)h.push(f.sample(x,.75).h)
    assert.ok(Math.max(...h)-Math.min(...h)<.002,'no row of isolated peaks on a straight wall')
    assert.equal(f.sample(0,-.25).h,0)
  }
})

test('a moving parcel diffuses two cells and clears abandoned spans',()=>{
  const f=createContactField({minX:0,minZ:0,width:16,depth:12,cell:.5,diffusion:.06})
  const k=5*f.columns+9
  f.splat(4.75,2.75,0,1,.6,0,4)
  f.advance(.05)
  assert.ok(f.foam[k+2*f.columns]>0&&f.air[k+2*f.columns]>0)
  assert.equal(f.foam[k+3*f.columns],0)
  f.foam.fill(0); f.air.fill(0)
  f.foam[k]=1e-8
  f.splat(13.75,8.75,0,.4,.7,-3,0)
  f.advance(.05)
  assert.equal(f.foam[k],0)
  assert.equal(f.air[k+2*f.columns],0)
  assert.ok(f.foam[17*f.columns+25]>0)
})

test('a waterline impulse carries foam outward, damps and replays after reset', () => {
  const f=createContactField({minX:-8,minZ:-8,width:16,depth:16,cell:.5,diffusion:0,flow:[0,0],foamLife:5})
  const run=()=>{
    f.splat(.25,.25,0,1,.5,0,2.4)
    const result=[]
    for(let i=1;i<=180;i++){
      f.advance(1/60)
      if(i%60===0){
        let moment=0,mass=0
        for(let k=0;k<f.foam.length;k++){
          mass+=f.foam[k]; moment+=f.foam[k]*(f.minZ+(Math.floor(k/f.columns)+.5)*f.cell)
        }
        result.push(moment/mass)
        assert.ok(Math.abs(mass-Math.exp(-i/300))<.002)
      }
    }
    return result
  }
  const z=run()
  assert.ok(z[0]>1.35 && z[2]-z[1]<z[1]-z[0] && z[2]>z[1])
  f.reset()
  assert.deepEqual(run(),z)
})

test('spray sheets are ballistic, bounded and end on the sea', () => {
  const s = createSpray({ budget: 16, seed: 3, wind: [0, 0] })
  assert.equal(s.emit({ x: 0, y: 0, z: 0, nx: 1, nz: 0, speed: 5, count: 40, spread: 0, mist: 0 }), 40)
  assert.equal(s.live, 16)
  let top = 0, landed = 0
  const vy0 = Math.max(...Array.from(s.vy))
  for (let i = 0; i < 300; i++) {
    const prev = Array.from(s.vy)
    landed += s.step(1 / 60, () => -1).length
    for (let k = 0; k < 16; k++) if (s.alive[k] && prev[k] > 0) assert.ok(s.vy[k] - prev[k] <= -gravity / 60 * 0.999, 'gravity and drag only decelerate the rise')
    top = Math.max(top, ...Array.from(s.py))
  }
  assert.ok(top <= vy0 * vy0 / (2 * gravity) + 1e-6)
  assert.equal(s.live, 0)
  assert.ok(landed > 0)
  const quiet = createSpray({ budget: 8 })
  for (let i = 0; i < 60; i++) quiet.step(1 / 60, () => 0)
  assert.equal(quiet.live, 0)
})

test('the study timeline is deterministic, rewinds and measures immersion', () => {
  const times = [0, 1.3, 2.1, 3.8, 5.6, 7.2]
  const a = createOffshoreSim({ seed: 6138 }), b = createOffshoreSim({ seed: 6138 })
  const values = []
  for (const t of times) {
    a.advance(t)
    assert.equal(a.hull.time,a.time)
    const f=a.field, rect=f.rect(), sample={}, origin=a.hull.point(0,0,0)
    let previous, before, roughness=0, samples=0
    for(let x=-19;x<4;x+=.25){
      const y=f.sample(x+origin[0],origin[2]+a.plan.halfBreadth(-x)+.54,sample).h
      if(before!=null){roughness+=Math.abs(y+before-2*previous);samples++}
      before=previous; previous=y
    }
    assert.ok(roughness/samples<.022,'station spacing imprinted on hull-side wave')
    for(let i=0;i<f.columns;i++){
      const x=rect[0]+(i+.5)*f.cell
      if(Math.abs(x-origin[0])>a.plan.half+.01)assert.equal(f.solid[(f.rows>>1)*f.columns+i],0,'no extension beyond the stem')
    }
    const p = a.proof()
    assert.equal(p.study, 'offshore')
    assert.ok(Number.isFinite(p.value) && p.value > 0 && p.value < 200, `flux ${p.value}`)
    assert.ok(Math.abs(p.roll) < 20 && Math.abs(p.pitch) < 8 && Math.abs(p.heave) < 3)
    assert.ok(p.spray <= a.spray.budget)
    assert.ok(a.wetLine.every((h,i)=>h+1e-5 >= a.contact.data.immersion[i]))
    assert.ok(a.wetLine.some((h,i)=>h-a.contact.data.immersion[i]>.25))
    values.push(p.value)
  }
  assert.ok(new Set(values).size >= 5, 'the measurement changes over time')
  b.advance(7.2)
  assert.deepEqual(b.proof(), a.proof())
  a.advance(2.1)
  const fresh = createOffshoreSim({ seed: 6138 })
  fresh.advance(2.1)
  assert.deepEqual(a.proof(), fresh.proof())
  assert.ok(a.field.totals().foamArea > 5, 'the hull leaves foam')
})

test('a long run stays bounded: motion, impacts, field height and spray', () => {
  const a = createOffshoreSim({ seed: 6138 })
  let maxRoll = 0, maxPitch = 0, maxHeave = 0, maxImpact = 0, moving = 0
  a.onTick(() => {
    maxRoll = Math.max(maxRoll, Math.abs(a.hull.state.roll)); maxPitch = Math.max(maxPitch, Math.abs(a.hull.state.pitch))
    maxHeave = Math.max(maxHeave, Math.abs(a.hull.state.y)); maxImpact = Math.max(maxImpact, a.contact.data.peak)
    moving = Math.max(moving, a.spray.live)
  })
  a.advance(20)
  const deg = 180 / Math.PI
  assert.ok(maxRoll * deg > 1.5 && maxRoll * deg < 14, `roll ${maxRoll * deg}`)
  assert.ok(maxPitch * deg > 0.8 && maxPitch * deg < 8, `pitch ${maxPitch * deg}`)
  assert.ok(maxHeave > 0.15 && maxHeave < 1.6, `heave ${maxHeave}`)
  assert.ok(maxImpact > 1.35 && maxImpact < 8, `impact ${maxImpact}`)
  assert.ok(moving > 0 && moving <= a.spray.budget)
  assert.ok(a.spray.launched < 26 * 400, 'spray is launched in sheets, not continuously')
  let hmax = 0
  for (const v of a.field.h) { assert.ok(Number.isFinite(v)); hmax = Math.max(hmax, Math.abs(v)) }
  assert.ok(hmax < a.field.range * 0.8, `field height ${hmax}`)
  assert.ok(breakingSlope(a.sea) > 0.05)
})

test('contact field checkpoint restores state repeatedly with monotonic revision', () => {
  const f = createContactField({ minX: -8, minZ: -8, width: 16, depth: 16, cell: 0.5, flow: [2.2, -1.1] })
  f.setSolid((x, z) => Math.abs(x) < 1.2 && Math.abs(z) < 0.8, -2, -2, 2, 2)
  f.splat(2.1, 1.3, 0.5, 0.9, 0.6, 1.4, -0.8)
  for (let i = 0; i < 20; i++) f.advance(1 / 60)
  const { h, foam, solid } = f
  const steps0 = f.steps
  const restore = f.checkpoint()
  const branch = () => {
    f.splat(-1.8, 2.2, 0.3, 0.7, 0.4, -0.9, 1.1)
    for (let i = 0; i < 25; i++) f.advance(1 / 60)
    return { bytes: f.pack(new Uint8Array(f.bytes)), rect: f.rect(), steps: f.steps }
  }
  const first = branch()
  const revAfterFirst = f.revision
  restore()
  assert.equal(f.h, h); assert.equal(f.foam, foam); assert.equal(f.solid, solid)
  assert.equal(f.steps, steps0)
  assert.ok(f.revision > revAfterFirst)
  assert.deepEqual(branch(), first)
  const revAfterSecond = f.revision
  restore()
  assert.ok(f.revision > revAfterSecond)
  assert.deepEqual(branch(), first)
})

test('spray checkpoint restores particles, counters and RNG sequence repeatedly', () => {
  const s = createSpray({ budget: 32, seed: 17, wind: [1.5, -0.8] })
  s.emit({ x: 0, y: 0.4, z: 0, nx: 1, nz: 0.2, speed: 5, count: 10, spread: 0.4, mist: 0.5, width: 0.6 })
  for (let i = 0; i < 12; i++) s.step(1 / 60, () => 0)
  const { px, alive } = s
  const restore = s.checkpoint()
  const branch = () => {
    s.emit({ x: 1, y: 0.3, z: -0.5, nx: 0.4, nz: 1, speed: 4.5, count: 8, spread: 0.3, mist: 0.4, width: 0.5 })
    const landed = []
    for (let i = 0; i < 40; i++) landed.push(...s.step(1 / 60, () => 0))
    const a = new Float32Array(s.budget * 4), b = new Float32Array(s.budget * 4)
    const n = s.pack(a, b, [0, 2, 10], [0, 0, -1])
    return { n, live: s.live, launched: s.launched, landed, a: Array.from(a.subarray(0, n * 4)), b: Array.from(b.subarray(0, n * 4)) }
  }
  const first = branch()
  restore()
  assert.equal(s.px, px); assert.equal(s.alive, alive)
  assert.deepEqual(branch(), first)
  restore()
  assert.deepEqual(branch(), first)
})

test('ship checkpoint replays pressure, field, impulse history and hull observers from a nonzero tick', () => {
  const sim=createOffshoreSim({seed:63})
  sim.advance(.23)
  const pose=sim.hull.state, line=sim.wetLine
  const restore=sim.checkpoint(), at=sim.time
  const branch=()=>{
    sim.advance(.82)
    return {state:{...pose}, buoyancy:sim.hull.buoyancy, line:line.slice(),
      impulse:sim.memory.impact.slice(),positions:sim.memory.pos.slice(),hook:structuredClone(sim.pendulum),
      bytes:sim.field.pack(new Uint8Array(sim.field.bytes)),report:sim.proof()}
  }
  const first=branch()
  sim.reset()
  let ticks=0
  sim.onTick(()=>ticks++)
  restore()
  assert.equal(ticks,0)
  assert.equal(sim.time,at)
  assert.equal(sim.hull.state,pose)
  assert.equal(sim.wetLine,line)
  assert.deepEqual(branch(),first)
  restore()
  assert.deepEqual(branch(),first)
})
