import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createStillSurface, rippleSlopes } from '../src/still.js'

const square = [[0, 0], [10, 0], [10, 6], [0, 6]]

test('ripple slopes are balanced, repeat without a seam and follow the seed', () => {
  const { data, size } = rippleSlopes({ size: 64, seed: 3 }), at = (x, y, c) => data[(y * size + x) * 4 + c]
  for (const c of [0, 1]) {
    let sum = 0, inner = 0, seam = 0
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) sum += at(x, y, c)
    for (let y = 0; y < size; y++) { seam = Math.max(seam, Math.abs(at(0, y, c) - at(size - 1, y, c))); for (let x = 1; x < size; x++) inner = Math.max(inner, Math.abs(at(x, y, c) - at(x - 1, y, c))) }
    assert.ok(Math.abs(sum / size ** 2 - 127.5) < 1.5)
    assert.ok(seam <= inner)
  }
  assert.deepEqual(rippleSlopes({ size: 64, seed: 3 }).data, data)
  assert.notDeepEqual(rippleSlopes({ size: 64, seed: 4 }).data, data)
  assert.throws(() => rippleSlopes({ size: 4 }), RangeError)
})

test('the surface keeps its outline and level, faces up and leaves islands out', () => {
  const area = m => {
    const p = m.geometry.attributes.position, i = m.geometry.index, v = [0, 1, 2].map(() => new Vector3()); let sum = 0
    for (let k = 0; k < i.count; k += 3) { v.forEach((q, j) => q.fromBufferAttribute(p, i.getX(k + j))); const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])); assert.ok(n.y > 0); sum += n.y / 2 }
    return sum
  }
  for (const outline of [square, [...square].reverse()]) {
    const pond = createStillSurface({ outline, level: -1.2 }); pond.mesh.geometry.computeBoundingBox()
    const { min, max } = pond.mesh.geometry.boundingBox
    assert.ok([min.x, min.z, max.x - 10, max.z - 6, min.y + 1.2, max.y + 1.2].every(v => Math.abs(v) < 1e-6))
    assert.ok(Math.abs(area(pond.mesh) - 60) < 1e-4); pond.dispose()
  }
  const holed = createStillSurface({ outline: square, holes: [[[2, 2], [4, 2], [4, 4], [2, 4]]] })
  assert.ok(Math.abs(area(holed.mesh) - 56) < 1e-4); holed.dispose()
})

test('rejects broken input and updates light and time', () => {
  assert.throws(() => createStillSurface({ outline: [[0, 0], [1, 1]] }), TypeError)
  assert.throws(() => createStillSurface({ outline: [[0, 0], [1, 0], [NaN, 1]] }), TypeError)
  for (const holes of [null, {}, [5], [[]], [[[2, 2], [4, 2]]], [[[2, 2], [4, 2], [4, Infinity]]], [5, [2, 2]]]) assert.throws(() => createStillSurface({ outline: square, holes }), TypeError, JSON.stringify(holes))
  assert.throws(() => createStillSurface({ outline: square, ripple: -1 }), RangeError)
  for (const o of [{ ripple: Infinity }, { tile: Infinity }, { tile: 0 }, { drift: [1] }, { drift: [1, 0, 2] }, { drift: [Infinity, 0] }, { drift: [1, NaN] }, { drift: null }, { drift: 'ab' }]) assert.throws(() => createStillSurface({ outline: square, ...o }), RangeError, JSON.stringify(o))
  const calm = createStillSurface({ outline: square, ripple: 0, drift: [0, 0] }); assert.equal(calm.uniforms.uRipple.value.x, 0); calm.dispose()
  const pond = createStillSurface({ outline: square }); pond.update({ seconds: 4, sun: new Vector3(0, 3, 4) })
  assert.equal(pond.uniforms.uTime.value, 4); assert.ok(Math.abs(pond.uniforms.uSun.value.length() - 1) < 1e-9); pond.dispose()
})
