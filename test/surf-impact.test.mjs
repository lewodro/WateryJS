import test from 'node:test'
import assert from 'node:assert/strict'
import { createBreaker, createSurfSplash, createSurfZone } from '../src/index.js'

const zone = createSurfZone({ seed: 6138 })

// Lowest surface of a vertical probe, so the roof does not hide the trough.
const pool = (x, z, t) => zone.intersections(x, z, t)[0]

test('the lip dents the trough and lifts a second, lower swell shoreward', () => {
  for (const x of [-4, -1.5, 0, 2, 4.5]) {
    const line = zone.transect(x), hit = zone.impact(line, 2), t = hit.time + .12
    const drift = line.speed * .12, dent = pool(x, hit.z + drift, t), swell = pool(x, hit.z + drift + .64 * hit.height, t)
    const still = pool(x, hit.z, hit.time - .02)
    assert.ok(still - dent > .05 * hit.height, `dent ${still - dent}`)
    assert.ok(swell - still > .12 * hit.height && swell - still < .75 * hit.height, `swell ${swell - still}`)
    assert.ok(dent > zone.bottom(x, hit.z + drift), 'dent stays above the bed')
  }
})

test('the impact peels along the crest and returns after a seek', () => {
  const read = (x, t) => { const a = zone.prepare(zone.transect(x), t, {}); return [a.dent, a.roller, a.salt, a.tear] }
  const a = zone.impact(zone.transect(-2), 2), b = zone.impact(zone.transect(3), 2), t = Math.min(a.time, b.time) + .05
  assert.ok(Math.abs(a.time - b.time) > .1)
  assert.ok((read(-2, t)[0] > 0) !== (read(3, t)[0] > 0), 'both stations struck at once')
  const first = read(1, a.time + .3)
  read(1, 40)
  assert.deepEqual(read(1, a.time + .3), first)
})

test('foam is dense at the impact and opens into holes behind the front', () => {
  const spread = (age, behind) => {
    const values = []
    for (let x = -5; x <= 5; x += .1) {
      const line = zone.transect(x), t = zone.arrivalAt(line, 2) + age, { roller } = zone.prepare(line, t, {})
      values.push(zone.columnAt(x, Infinity, roller - behind, t).foam)
    }
    return values.sort((p, q) => p - q)
  }
  const early = spread(.16, 0), late = spread(.75, .9)
  assert.ok(early[10] > .5, `early ${early[10]}`)
  assert.ok(late[10] < .4 && late[90] > .7, `late ${late[10]} ${late[90]}`)
})

test('surface queries follow the drawn mesh through the impact', () => {
  const sheet = createBreaker({ seed: 6138, columns: 41, rows: 160, accelerate: false })
  const hit = sheet.zone.impact(sheet.zone.transect(0), 1)
  for (const age of [.05, .15, .4, .9]) for (const z of [-.4, .3, .9]) {
    const out = {}, t = hit.time + age, hits = sheet.intersections(0, hit.z + z, t)
    sheet.columnAt(0, hits[0] - .01, hit.z + z, t, out)
    assert.ok(out.wet && Number.isFinite(out.foam) && out.foam >= 0 && out.foam <= 1)
  }
  sheet.dispose()
})

test('an impact throws a few unequal plumes and clears the view again', () => {
  for (const id of [0, 1, 2]) {
    const gains = Array.from({ length: 79 }, (_, i) => zone.plume(i * .1, id).gain)
    const tops = gains.filter((g, i) => g > .3 && g > (gains[i - 1] ?? 0) && g >= (gains[i + 1] ?? 0)).sort((a, b) => a - b)
    assert.ok(tops.length >= 2 && tops.length <= 4, `plumes ${tops}`)
    assert.ok(tops.at(-1) > 1.4 * tops[0], `unequal ${tops}`)
    assert.ok(gains.filter(g => g < .25).length > 12, 'open gaps')
  }
  const source = createSurfSplash(zone, { stations: 1, width: 1 })
  let calls = 0, late = 0
  const hit = zone.impact(zone.transect(0), 2), random = () => .5
  for (let t = hit.time - .1; t < hit.time + .6; t += 1 / source.rate) source.step(t, (kind, x, y, z, vx, vy, vz, size, life) => {
    calls++; late = Math.max(late, t + life - hit.time)
  }, random)
  assert.ok(calls > 0 && late < .8, `last flight ends at ${late}`)
})
