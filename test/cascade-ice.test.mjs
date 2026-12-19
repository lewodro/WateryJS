import test from 'node:test'
import assert from 'node:assert/strict'
import { createCascade, createSpillway, createCascadeIce } from '../src/index.js'
import { cascadeIceGeometry } from '../src/ice/cascade.js'

const fall = () => createCascade({ spill: createSpillway(), bed: x => -.5 + .2 * x * x, accelerate: false })
const small = { columns: 96, rows: 48, pool: [48, 40] }
const grids = c => c.scene.children.map(m => m.material.uniforms.profileMap.value.image.data.slice())

test('freeze is a pure state: there and back leaves the liquid untouched', () => {
  const a = fall(), b = fall()
  a.update(3.1); b.update(3.1)
  b.setFreeze(.6); b.update(3.1)
  assert.notDeepEqual(grids(b), grids(a))
  const half = grids(b)
  b.setFreeze(1); b.update(9); b.setFreeze(.6); b.update(3.1)
  assert.deepEqual(grids(b), half)
  b.setFreeze(0); b.update(3.1)
  assert.deepEqual(grids(b), grids(a))
  a.dispose(); b.dispose()
})

test('running water only shrinks as the fall freezes and is gone at the end', () => {
  const c = fall(); c.update(3.1)
  let last = Infinity
  for (const f of [0, .2, .4, .6, .8, 1]) {
    c.setFreeze(f); c.update(3.1)
    const g = grids(c)[0]
    let wet = 0
    for (let k = 5; k < g.length; k += 8) wet += g[k] >= 0
    assert.ok(wet <= last, `${f}: ${wet} after ${last}`)
    last = wet
  }
  assert.equal(last, 0)
  c.dispose()
})

test('the frozen fall is seeded, finite and grows as a prefix of its triangles', () => {
  const c = fall(), a = cascadeIceGeometry(c, { seed: 7, ...small }), b = cascadeIceGeometry(c, { seed: 7, ...small }), other = cascadeIceGeometry(c, { seed: 8, ...small })
  for (const name in a.geometry.attributes) {
    assert.deepEqual(a.geometry.attributes[name].array, b.geometry.attributes[name].array)
    assert.ok(a.geometry.attributes[name].array.every(Number.isFinite), name)
  }
  assert.notDeepEqual(a.geometry.attributes.frRise.array, other.geometry.attributes.frRise.array)
  const count = a.geometry.index.count, { array } = a.geometry.index, rise = a.geometry.attributes.frRise
  assert.equal(a.live(0), 0); assert.equal(a.live(1), count)
  for (const f of [.2, .5, .8]) for (let i = a.live(f); i < count; i += 3)
    assert.ok(Math.min(rise.getW(array[i]), rise.getW(array[i + 1]), rise.getW(array[i + 2])) >= f - 1e-6)
  c.dispose()
})

test('invalid states and meshes are refused', async () => {
  const c = fall()
  for (const f of [-.1, 1.1, NaN]) assert.throws(() => c.setFreeze(f), RangeError)
  assert.throws(() => cascadeIceGeometry({}), TypeError)
  assert.throws(() => cascadeIceGeometry(c, { columns: 4 }), RangeError)
  assert.throws(() => cascadeIceGeometry(c, { bulk: 9 }), RangeError)
  await assert.rejects(createCascadeIce({ cascade: c, snow: 2 }), RangeError)
  c.dispose()
})
