import test from 'node:test'
import assert from 'node:assert/strict'
import { currentMap, sampleCurrent, currentDepth } from '../src/current.js'
import { bandTimes } from '../src/pass.js'
import { Vector4 } from 'three'

const bounds = { minX: -2, maxX: 2, minZ: 0, maxZ: 2, width: 3, height: 2 }
test('A deep neighbour only invalidates a sounding if it carries weight',()=>{
  const f=currentMap({...bounds,sample(x,z,p){p.depth=x<0?0:x>0?2:(51+51*z)/255}})
  assert.equal(currentDepth(f,-2,1),0)
  assert.equal(currentDepth(f,0,1),.4)
  assert.equal(currentDepth(f,-1,1),.2)
  assert.equal(currentDepth(f,-.1,3),null)
  assert.equal(currentDepth(f,.1,1),null)
  assert.equal(currentDepth(f,2,2),null)
  assert.equal(currentDepth(null,0,0),null)
})
test('Current map is centred on the survey limits and interpolates downstream', () => {
  const f = currentMap({ ...bounds, range: 2, sample(x, z, v) { v.x = x; v.z = z; v.sun = z / 2 } })
  assert.equal(f.clipped, 0)
  assert.deepEqual(sampleCurrent(f, 1, 0.5), { x: 1, z: 0.5, sun: 0.25, foam: 0 })
  const out = {}
  assert.equal(sampleCurrent(f, -4, 3, out), out)
  assert.deepEqual(out, { x: -2, z: 2, sun: 1, foam: 0 })
})
test('Signed range clamps symmetrically, reports lost cells and rejects bad input', () => {
  const f = currentMap({ ...bounds, range: 1, sample: x => ({ x: 2 * x }) })
  assert.equal(f.clipped, 4)
  assert.equal(sampleCurrent(f, -2, 0).x, -1)
  assert.equal(sampleCurrent(f, 0, 0).x, 0)
  assert.equal(sampleCurrent(f, 2, 0).x, 1)
  assert.throws(() => currentMap({ ...bounds, sample: () => ({ x: NaN }) }), RangeError)
})
test('The interpolation seam never crosses wave bands', () => {
  const v = new Vector4()
  for (const t of [-1e6, -0.001, 0, 5.599, 6.399, 3e6]) for (const layer of [0, 1]) {
    const start = layer * 96
    bandTimes(t, v, layer, start)
    assert.ok(v.x >= start && v.x < start + 96)
    assert.ok(v.y >= start && v.y < start + 96)
    assert.ok(v.z >= start && v.z < start + 96)
    assert.ok(v.w >= -.5 && v.w < .5)
  }
})
