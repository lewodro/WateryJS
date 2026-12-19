import test from 'node:test'
import assert from 'node:assert/strict'
import { currentMap, createRapids, obstacleHead, shoreField, stoneCurrent, stoneHead } from '../src/index.js'
import { headFor, sampleHead } from '../src/stone-head.js'

const box = { minX: -1.5, maxX: 1.5, minZ: -2, maxZ: 2 }
const stream = v => currentMap({ ...box, width: 64, height: 64, sample(x, z, out) { out.z = v; out.depth = .4 } })
const circle = (x, z, radius) => {
  const ring = Array.from({ length: 40 }, (_, i) => [z + radius * Math.sin(i * Math.PI / 20), x + radius * Math.cos(i * Math.PI / 20)])
  return { s: z, y: x, radius, contours: [ring] }
}

test('Water piles up at the bow, falls along the flanks and stays low in the lee', () => {
  for (const [v, low, high] of [[.3, .002, .006], [1.1, .03, .08]]) {
    const { sample } = obstacleHead({ field: stream(v), obstacles: [circle(0, 0, .3)] })
    const at = (x, z) => sample(x, z).head
    assert.ok(at(0, -.31) > low && at(0, -.31) < high, 'bow ' + at(0, -.31))
    assert.ok(at(.31, 0) < 0 && at(0, .31) < 0)
    assert.ok(at(0, .6) < 0, 'the lee does not recover at once')
    assert.ok(Math.abs(at(0, -.6)) < at(0, -.31))
    assert.equal(at(0, -1.9), 0)
    assert.ok(Math.abs(at(.25, -.2) - at(-.25, -.2)) < 1e-3)
  }
  assert.ok(Math.abs(obstacleHead({ field: stream(0), obstacles: [circle(0, 0, .3)] }).sample(0, -.31).head) === 0)
})

test('The level drops through the gap between two neighbours', () => {
  const field = stream(.5)
  const pair = obstacleHead({ field, obstacles: [circle(-.4, 0, .3), circle(.4, 0, .3)] })
  const single = obstacleHead({ field, obstacles: [circle(-.4, 0, .3)] })
  assert.ok(pair.sample(0, 0).head < 1.4 * single.sample(0, 0).head)
  assert.ok(pair.sample(0, -.45).head > pair.sample(0, 0).head)
})

test('Foam is not a closed ring, and shallow margins do not drain', () => {
  const { sample } = obstacleHead({ field: stream(.5), obstacles: [{ s: 0, y: 0, radius: .3 }], depthAt: () => .004 })
  const share = []
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, r = sample(.31 * Math.cos(a), .31 * Math.sin(a), {})
    share.push(Math.max(r.bow, r.shear, r.lee))
    assert.ok(r.head >= -.0016001)
  }
  assert.ok(Math.min(...share) < .15 && Math.max(...share) > .8)
})

test('The baked page is deterministic, matches the bank grid and the analytic head', () => {
  const field = stream(.4), obstacles = [circle(0, 0, .3)]
  const bank = shoreField({ ...box, width: 151, height: 201, bed: () => -.4, obstacles })
  const head = stoneHead({ field, bank, obstacles })
  assert.deepEqual(head.data, stoneHead({ field, bank, obstacles }).data)
  const exact = obstacleHead({ field, obstacles }).sample(0, -.4).head
  let mean = 0
  for (let i = 0; i < 100; i++) mean += sampleHead(head, 0, -.4, i) / 100
  assert.ok(Math.abs(mean - exact) < .12 * exact)
  assert.notEqual(sampleHead(head, 0, -.4, 1), sampleHead(head, 0, -.4, 2))
  assert.ok(Math.abs(sampleHead(head, 0, -.4, 3) - sampleHead(head, 0, -.4, 103)) < 1e-9)
  // `breath` scales the swing around the same mean level.
  assert.equal(sampleHead({ ...head, breath: 1 }, 0, -.4, 2), sampleHead(head, 0, -.4, 2))
  assert.equal(sampleHead({ ...head, breath: 0 }, 0, -.4, 1), sampleHead({ ...head, breath: 0 }, 0, -.4, 2))
  const surface = stoneCurrent({ field, bank, obstacles })
  assert.equal(headFor(surface, bank), surface.head)
  assert.equal(headFor(surface, { ...bank, width: 2 }), null)
  assert.equal(headFor(surface, { ...bank, select() {} }), null)
  assert.equal(stoneCurrent({ field, bank, obstacles, head: 0 }).head, undefined)
  assert.throws(() => stoneCurrent({ field, bank, obstacles, head: -1 }), RangeError)
})

test('Rapids carry the cushion in the height that floaters query', () => {
  const options = { field: stream(1), bed: () => -.4, width: 3, columns: 90, rows: 120, skirt: 0 }
  const calm = createRapids(options), rough = createRapids({ ...options, obstacles: [circle(0, 0, .35)] })
  const lift = (x, z) => {
    let sum = 0
    for (let i = 0; i < 40; i++) sum += rough.columnAt(x, 0, z, i * .37).height - calm.columnAt(x, 0, z, i * .37).height
    return sum / 40
  }
  assert.ok(lift(0, -.38) > .02 && lift(0, .4) < -.01)
  assert.ok(Math.abs(lift(0, -1.8)) < 1e-6)
})

test('A slope limit spreads a step and keeps the gentle cushion', () => {
  const field = stream(.5), obstacles = [circle(-.17, 0, .15), circle(.17, .12, .15)]
  const bank = shoreField({ minX: -1, maxX: 1, minZ: -1, maxZ: 1, width: 100, height: 100, bed: () => -.4, obstacles })
  const raw = stoneHead({ field, bank, obstacles }), soft = stoneHead({ field, bank, obstacles, steep: .05 })
  assert.ok(raw.slope > .09 && soft.slope < .07, [raw.slope, soft.slope].join())
  assert.ok(soft.peak > .6 * raw.peak)
  assert.throws(() => stoneHead({ field, bank, obstacles, steep: 0 }), RangeError)
})

test('Rapids do not pile up a dome between a stone and the bank', () => {
  // The stream slows ahead of a stone while the bed climbs to a bank beside it.
  const field = currentMap({ minX: -2, maxX: 2, minZ: -3, maxZ: 3, width: 96, height: 144,
    sample(x, z, v) { v.z = Math.abs(x) < .4 && z > -.5 && z < .3 ? .1 : 2; v.foam = .5 } })
  const bed = x => Math.max(-.35, -.35 + .6 * Math.max(0, -x - .3))
  const sheet = createRapids({ field, bed, width: 3, columns: 110, rows: 190, skirt: 0, obstacles: [circle(0, 0, .4)], calm: .85, bow: 1.1 })
  let top = 0, steep = 0
  for (let x = -.6; x <= .6; x += .04) for (let z = -1.2; z < -.42; z += .04) {
    if (Math.hypot(x, z) < .42) continue
    const mean = (x, z) => { let s = 0; for (let i = 0; i < 12; i++) s += sheet.columnAt(x, 0, z, i * .37).height; return s / 12 }
    const h = mean(x, z)
    top = Math.max(top, h); steep = Math.max(steep, Math.abs(mean(x, z + .04) - h) / .04)
  }
  assert.ok(top > .03 && top < .1, top)
  assert.ok(steep < .6, steep)
  sheet.dispose()
})
