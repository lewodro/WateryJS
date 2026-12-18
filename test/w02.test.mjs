import test from 'node:test'
import assert from 'node:assert/strict'
import { currentMap, sampleCurrent, shoreField, shoreStages, stoneCurrent, createShoreMemory, filmLife, swashReach } from '../src/index.js'
import { memoryBins, memoryRate } from '../src/shore-memory.js'
import { createShoreGrid } from '../src/shore-grid.js'
import { ShaderMaterial } from 'three'
import { shoreline, shorePonds } from '../src/shore-light.js'
import { inputs } from '../src/pass.js'
import { wakePeriod, wakeSchedule } from '../src/shedding.js'
import { foamPaths, pathCycles } from '../src/foam-paths.js'
import wgsl from '../src/surface-wgsl.js'
import { bankLevel, bankStream, bankHigh, bankLow } from '../demo/bank.js'

// W02: shore, level and slow memory. Metres, seconds, Y up.

const plane = (x) => -.1 + .125 * x
// Every stage keeps its contour inside the grid (distance saturates at 1 m).
const strip = { minX: 0, maxX: 1.6, minZ: -.2, maxZ: .2, width: 81, height: 11, bed: plane }
test('a failed shoreline draw retries the same level once and then reuses it',()=>{
  const field=shoreStages({...strip,levels:[0,.05]})
  const grid=createShoreGrid(field,{gridPass:()=>new ShaderMaterial()},4096)
  let calls=0
  const renderer={setRenderTarget(){},render(){if(++calls===2)throw Error('interrupted')}}
  try{
    grid.update(renderer)
    field.select(.035,true)
    assert.throws(()=>grid.update(renderer),/interrupted/)
    assert.equal(grid.draws,1)
    grid.update(renderer)
    grid.update(renderer)
    assert.equal(grid.draws,2)
    assert.equal(calls,3)
  }finally{grid.dispose()}
})

// Zero crossing of the signed distance along z=0, metres.
function contour(field) {
  let last = field.distance(0, 0)
  for (let x = .005; x <= 1.2; x += .005) {
    const d = field.distance(x, 0)
    if (last > 0 && d <= 0) return x - .005 * d / (d - last)
    last = d
  }
  return NaN
}

test('interval shore maps keep the level-0 bake bit-identical and cut stones per level', () => {
  const seen = []
  const stone = { contours: [[[-.05, .35], [.05, .35], [.05, .45], [-.05, .45]]] }
  const staged = shoreStages({ ...strip, levels: [-.05, 0, .05], level: 0,
    obstacles: level => { seen.push(level); return level === 0 ? [stone] : [] } })
  const reference = shoreField({ ...strip, level: 0, obstacles: [stone] })
  assert.deepEqual(seen, [-.05, 0, .05])
  assert.deepEqual(staged.data, reference.data)
  assert.equal(staged.lower, 1)
  assert.equal(staged.weight, 0)
  assert.throws(() => shoreStages({ ...strip, levels: [0, 0] }), RangeError)
  assert.throws(() => staged.select(NaN), RangeError)
})

test('all four shore channels reproduce the rounded byte blend at every stage weight',()=>{
  const b=shoreStages({...strip,levels:[0,.05]})
  const [a,c]=b.stages
  for(let i=0;i<a.length;i++){a[i]=(i*5+13)&255;c[i]=(i*97+203)&255}
  for(let n=32;n>=0;n--){
    b.select(.05*n/32)
    for(let i=0;i<a.length;i++)assert.equal(b.data[i],Math.round((a[i]*(32-n)+c[i]*n)/32))
  }
})

test('deferred stage selection leaves the prior upload intact and answers distances without repacking',()=>{
  const b=shoreStages({...strip,levels:[-.05,0,.05]})
  const live=b.data,old=live.slice()
  assert.ok(b.select(.026,true))
  const edge=contour(b)
  assert.ok(Math.abs(edge-1.008)<.02)
  assert.deepEqual(live,old)
  assert.equal(b.data,live)
  assert.notDeepEqual(live,old)
  assert.equal(edge,contour(b))
})

test('the contour moves continuously with the level, without a jump at a stage switch', () => {
  const staged = shoreStages({ ...strip, levels: [-.05, 0, .05] })
  let previous = NaN, uploads = 0, before = staged.version
  for (let i = 0; i <= 90; i++) {
    const level = -.05 + .001 * i
    if (staged.select(level)) uploads++
    const x = contour(staged), exact = (level + .1) / .125
    assert.ok(Math.abs(x - exact) < .02, `contour ${x.toFixed(4)} m vs ${exact.toFixed(4)} m at ${level}`)
    if (i) assert.ok(x - previous > -.002 && x - previous < .03, 'monotone and small steps')
    previous = x
  }
  assert.equal(staged.version - before, uploads)
  // Only a changed 1/32 blend step is uploaded.
  assert.ok(uploads <= 2 * 32 + 1 && uploads > 32)
  assert.equal(staged.select(.05), true)
  assert.equal(staged.select(.0499), false, 'same blend step, no upload')
})

test('two independent levels can share one shore survey', () => {
  let bedCalls = 0, obstacleCalls = 0
  const levels = [-.05, 0, .05]
  const orig = shoreStages({ ...strip, levels, level: -.02,
    bed: (x, z) => { bedCalls++; return plane(x, z) },
    obstacles: () => { obstacleCalls++; return [] } })
  const bakedBed = bedCalls, bakedObs = obstacleCalls
  const fork = orig.fork()
  const high = orig.fork(.04)
  assert.equal(bedCalls, bakedBed, 'fork does not resample the bed')
  assert.equal(obstacleCalls, bakedObs, 'fork does not re-evaluate obstacles')
  assert.equal(fork.stack, orig.stack)
  assert.equal(fork.stages, orig.stages)
  assert.notEqual(fork.data, orig.data)
  assert.equal(fork.level, -.02)
  assert.equal(high.level, .04)
  assert.deepEqual(fork.data, orig.data)
  assert.throws(() => orig.fork(NaN), RangeError)

  // Mutating the input array or one cursor's levels does not affect the other or select().
  levels[1] = 99
  orig.levels[0] = -99
  assert.deepEqual(fork.levels, [-.05, 0, .05])
  assert.deepEqual(high.levels, [-.05, 0, .05])

  // Interleaved selections and deferred .distance / .data reference lifetimes.
  const origBuf = orig.data, origBefore = origBuf.slice()
  const forkBuf = fork.data, forkBefore = forkBuf.slice()
  assert.ok(orig.select(.03, true))
  assert.ok(fork.select(-.04, true))
  const origEdge = contour(orig), forkEdge = contour(fork)
  assert.ok(Math.abs(origEdge - (.03 + .1) / .125) < .02)
  assert.ok(Math.abs(forkEdge - (-.04 + .1) / .125) < .02)
  assert.deepEqual(origBuf, origBefore, 'deferred original buffer stays intact')
  assert.deepEqual(forkBuf, forkBefore, 'deferred fork buffer stays intact')

  // Reading one buffer leaves the other deferred.
  assert.equal(fork.data, forkBuf)
  assert.notDeepEqual(forkBuf, forkBefore)
  assert.deepEqual(origBuf, origBefore)
  assert.equal(orig.version, 2)
  assert.equal(fork.version, 2)
  assert.equal(orig.data, origBuf)
  assert.notDeepEqual(origBuf, origBefore)
  assert.equal(contour(orig), origEdge)
  assert.equal(contour(fork), forkEdge)
  assert.ok(Math.abs(contour(high)-1.12)<.02)
})

// A gravel slope with one Gaussian hollow (rim about 4.5 cm below 0).
const hollow = (x, z) => -.1 + .125 * x - .06 * Math.exp(-1.7 * (((x - .7) / .2) ** 2 + (z / .16) ** 2))
const tile = () => createShoreMemory({ minX: 0, maxX: 1.6, minZ: -.4, maxZ: .4, cell: .02, ground: hollow,
  low: -.06, high: .06, swash: .01, drying: 3, seep: .0006, seed: 7 })
const fall = t => t < 1 ? .06 : t < 5 ? .06 - .12 * (t - 1) / 4 : t < 12 ? -.06 : t < 14 ? -.06 + .12 * (t - 12) / 2 : .06

test('a hollow keeps water above the stream, loses it by seepage and merges again', () => {
  const m = tile()
  assert.equal(m.advance(.5, fall).volume, 0)
  const low = { ...m.advance(7, fall) }
  assert.ok(low.volume > .15, `retained ${low.volume} L`)
  assert.equal(low.hollows, 1)
  const pond = { ...m.hollows[0] }
  const centre = Math.round(.4 / .02) * m.columns + Math.round(.7 / .02)
  assert.ok(pond.surface <= m.spill[centre] + 1e-9 && pond.surface > -.06, 'the pond is held by its rim')
  // The pond sits downslope of the hollow centre, where the bed is lowest.
  assert.ok(pond.cx > .55 && pond.cx < .75 && Math.abs(pond.cz) < .04)
  const later = { ...m.advance(11, fall) }
  // Seepage only: the surface drops by about 0.6 mm/s × 4 s.
  assert.ok(later.volume < low.volume && later.volume > .3 * low.volume)
  assert.ok(Math.abs(m.hollows[0].surface - (pond.surface - .0024)) < .0008)
  assert.equal(m.advance(16, fall).volume, 0, 'the stream reconnects the hollow')
})

test('nothing is wetted above the highest run-up and the film dries unevenly from the top', () => {
  const m = tile()
  const s = m.advance(9, fall)
  assert.ok(Math.abs(s.reach - (.06 + .01)) < 1e-9)
  for (let k = 0; k < m.height.length; k++) if (m.flooded[k] > -1e8) assert.ok(m.height[k] <= s.reach + 1e-9)
  // Cells above the run-up never get a film.
  assert.ok(hollow(1.55, .35) > s.reach)
  assert.equal(m.film(1.55, .35), 0)
  const band = (lo, hi) => {
    const f = []
    for (let x = 0; x <= 1.6; x += .02) for (let z = -.4; z <= .4; z += .02) {
      const h = hollow(x, z)
      if (h >= lo && h < hi && Math.hypot((x - .7) / .2, z / .16) > 2.2) f.push(m.film(x, z))
    }
    return f
  }
  const upper = band(.02, .04), lower = band(-.05, -.03)
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length
  assert.ok(upper.length > 20 && lower.length > 20)
  assert.ok(mean(lower) > mean(upper) + .1, 'later exposure and capillary support keep the low band wet')
  // Porosity breaks a single exposure age into patches.
  const spread = Math.max(...lower) - Math.min(...lower)
  assert.ok(spread > .2, `film spread ${spread}`)
  // The shader receives the same exposure ages per height bin.
  assert.equal(m.bins.ages.length, memoryBins)
  const exposed = h => { for (let t = 9; t >= 0; t -= 1 / memoryRate) if (fall(t) + .01 >= h) return t; return -Infinity }
  for (const h of [-.03, 0, .03]) assert.ok(Math.abs(m.age(h) - (9 - exposed(h))) < .2)
  assert.ok(Math.abs(filmLife(3, 1, 0) - 10.5) < 1e-12)
})

test('a rewind replays the same history, independent of call order and frame rate', () => {
  const a = tile(), b = tile()
  a.advance(8, fall)
  a.advance(2.5, fall)
  for (let t = 0; t <= 8; t += 1 / 37) a.advance(t, fall)
  a.advance(8, fall)
  const x = { ...a.summary() }, y = { ...b.advance(8, fall) }
  for (const key of ['volume', 'wetArea', 'filmArea', 'coverArea', 'reach', 'level']) assert.equal(x[key], y[key], key)
  assert.deepEqual(Array.from(a.flooded), Array.from(b.flooded))
  assert.throws(() => tile().advance(1, NaN), RangeError)
})

test('shader film, run-up cap and ponds use the CPU constants and are generated for WebGPU', () => {
  assert.match(shoreline, /float porosity=\.55\+\.55\*speck\+\.35\*grain;/)
  assert.match(shoreline, /waShoreRange\.w\*porosity\*\(1\.\+2\.5\*exp\(-max\(\.0,p\.y-waEye\.w\)\/waShoreState\.y\)\)/)
  assert.match(shoreline, /if\(waShoreState\.x<\.5\|\|p\.y>waShoreRange\.z\+\.006\)return vec2\(\.0\);/)
  assert.match(shorePonds, /if\(water\.z<\.5\|\|base\.y>=water\.x/)
  for (const k of ['waShore0', 'waShore3', 'waShoreRange', 'waShoreState', 'waHollow3', 'waHollowLevel3']) assert.equal(inputs[k], 'vec4')
  assert.match(wgsl, /fn waPonds\(/)
  assert.match(wgsl, /fn waMemoryFilm\(/)
  assert.equal(swashReach(.19, .81), (.005 + .019 * .19) * .81)
})

// Vortex window: the 20 s loop stays the reference profile, 60 s staggers.
const grid = { minX: -1.3, maxX: 1.3, minZ: -1.2, maxZ: 2.3, width: 131, height: 176 }
const pier = { s: 0, y: 0, radius: .28 }
const pierBed = (x, z) => Math.hypot(x, z) < pier.radius ? .15 : -.35
const pierBank = shoreField({ ...grid, bed: pierBed })
const reach = currentMap({ ...grid, range: 1, sample(x, z, f) { f.depth = -pierBed(x, z); f.x = 0; f.z = .4 } })
const field = stoneCurrent({ field: reach, bank: pierBank, obstacles: [pier], shedding: true })
const options = { field, bank: pierBank, flow: .91, current: [0, 0], seed: 276 }

test('a 60 s vortex window does not repeat after 20 s and the reference window is unchanged', () => {
  const short = wakeSchedule(options), same = wakeSchedule({ ...options, period: 20 }), long = wakeSchedule({ ...options, period: 60 })
  assert.equal(short.period, wakePeriod)
  assert.deepEqual(same.events, short.events)
  assert.equal(long.period, 60)
  assert.ok(long.events.length >= 2.5 * short.events.length)
  assert.throws(() => wakeSchedule({ ...options, period: 30 }), RangeError)
  const v = (wake, x, z, t) => { const a = sampleCurrent(field, x, z); a.x *= .91; a.z *= .91; return wake.perturb(x, z, t, a) }
  let differs = 0, repeats = 0
  for (const t of [2.3, 7.9, 13.1]) for (const z of [.54, .94, 1.42]) for (const x of [-.24, 0, .24]) {
    const a = v(long, x, z, t), b = v(long, x, z, t + 20), c = v(long, x, z, t + 60)
    differs = Math.max(differs, Math.hypot(a.x - b.x, a.z - b.z))
    repeats = Math.max(repeats, Math.hypot(a.x - c.x, a.z - c.z))
    const s = v(short, x, z, t), r = v(short, x, z, t + 20)
    assert.ok(Math.hypot(s.x - r.x, s.z - r.z) < 1e-6)
  }
  assert.ok(differs > .02, `20 s offset differs by ${differs} m/s`)
  assert.ok(repeats < 1e-6)
  const paths = foamPaths({ ...options, wake: long, count: 64 })
  assert.equal(paths.cycles, pathCycles * 3)
})

test('the bank study drives a 12 cm level hub and switches the stream off and on', () => {
  assert.equal(bankLevel(0), bankHigh)
  assert.ok(Math.abs(bankLevel(7) - bankLow) < 1e-12)
  assert.ok(Math.abs(bankHigh - bankLow - .12) < 1e-12)
  assert.ok(bankLevel(2) < bankHigh && bankLevel(2) > bankLow)
  assert.ok(bankLevel(12) > bankLevel(9))
  assert.equal(bankStream(2), 1)
  assert.equal(bankStream(7.5), 0)
  assert.equal(bankStream(12), 1)
  for (let t = 0; t < 40; t += .05) {
    assert.ok(Math.abs(bankLevel(t + .05) - bankLevel(t)) < .003, 'no level jump')
    assert.ok(bankStream(t) >= 0 && bankStream(t) <= 1)
  }
})
