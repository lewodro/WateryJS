import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3, Vector4 } from 'three'
import { bowWaveHeight, createOcean, fieldEdge } from '../src/offshore/ocean.js'
import { createContactField } from '../src/offshore/contact-field.js'

const planVec = new Vector4(15, 3, 3, 2.2)
const plan2Vec = new Vector4(4, 0.05, 4.6, -3.6)

function mockOcean({ seaY = 0.25, fieldH = 0.4, rect = [-20, -20, 1 / 40, 1 / 40] } = {}) {
  const sea = {
    scale: 1,
    flow: [0, 0],
    table: { count: 0, geometric: 0, k: [], a: [], kx: [], kz: [], q: [], group: [], W: [], w: [], phase: [] },
    stats: () => ({ significantHeight: 1, kept: 0 }),
    sample(_x, _z, _t, out) { out.y = seaY; return out }
  }
  const field = {
    bytes: 16, columns: 2, rows: 2, range: 2, cell: 1,
    pack() {},
    rect(out = [0, 0, 0, 0]) {
      out[0] = rect[0]; out[1] = rect[1]; out[2] = rect[2]; out[3] = rect[3]
      return out
    },
    sample(_x, _z, out) { out.h = fieldH; return out }
  }
  const plan = { half: planVec.x, beam: planVec.y * 2, startX: planVec.z, fullness: planVec.w, stern: plan2Vec.x, halfBreadth: () => planVec.y }
  return createOcean({
    renderer: { isWebGLRenderer: true },
    sea,
    field,
    plan,
    grid: { fine: 1, step: 1, growth: 1, extent: 2 },
    sprayBudget: 4
  })
}

const mockCamera = () => ({ matrixWorld: new Matrix4(), updateMatrixWorld() {} })

test('contact field revision gates redundant uploads unless forced', async () => {
  const field = createContactField()
  const sea = {
    scale: 1, flow: [0, 0],
    table: { count: 0, geometric: 0 },
    stats: () => ({ significantHeight: 1, kept: 0 }),
    sample(_x, _z, _t, out) { out.y = 0; return out }
  }
  const plan = { half: 15, beam: 6, startX: 3, fullness: 2.2, stern: 4, halfBreadth: () => 3 }
  const ocean = await createOcean({
    renderer: { isWebGLRenderer: true }, sea, field, plan,
    grid: { fine: 1, step: 1, growth: 1, extent: 2 }, sprayBudget: 4
  })
  try {
    const tex = ocean.uniforms.fieldTex.value
    const skip = { skipUnchanged: true }
    const r0 = field.revision
    assert.equal(ocean.uploadField(skip), false, 'initial pack is already current')

    // One bump per call, however many cells are deposited; failed draws change nothing.
    assert.equal(field.splat(1e6, 0, 0.1), false)
    assert.equal(field.revision, r0)
    field.splat(0, 0, 0.2, 0.5)
    assert.equal(field.revision, r0 + 1)
    field.line(0, 0, 1, 0, 6, 0.1, 0.3, 0.2, 0, 0)
    assert.equal(field.revision, r0 + 2)

    let version = tex.version
    assert.equal(ocean.uploadField(skip), true)
    assert.equal(tex.version, version + 1)
    // Duplicate request with unchanged revision is skipped.
    version = tex.version
    const uploads = ocean.stats.uploads
    assert.equal(ocean.uploadField(skip), false)
    assert.equal(tex.version, version)
    assert.equal(ocean.stats.uploads, uploads)

    // Raw host mutation is invisible to the revision: skipped when trusted, forced by default.
    field.h[10] = 0.5
    assert.equal(ocean.uploadField(skip), false)
    assert.equal(ocean.uploadField(), true)
    assert.equal(tex.version, version + 1)

    // advance and setSolid bump the revision.
    const r1 = field.revision
    field.advance(0.05)
    assert.equal(field.revision, r1 + 1)
    field.setSolid(() => true, 0, 0, 1, 1)
    assert.equal(field.revision, r1 + 2)
    assert.equal(ocean.uploadField(skip), true)

    // reset returns steps to 0 but the revision keeps growing, so the same step differs.
    field.advance(0.05)
    const stepBefore = field.steps, r2 = field.revision
    assert.equal(ocean.uploadField(skip), true)
    field.reset()
    field.advance(0.05)
    assert.equal(field.steps, 1)
    assert.ok(stepBefore >= 1 && field.revision > r2)
    assert.equal(ocean.uploadField(skip), true)
  } finally {
    ocean.dispose()
  }
})

test('bowWaveHeight produces positive bow bulge, negative stern hollow, and zero when stationary', () => {
  const identity = new Matrix4()
  const speed = 8
  const bow = bowWaveHeight(planVec.x, 0, identity, planVec, plan2Vec, speed)
  const stern = bowWaveHeight(-planVec.x, 0, identity, planVec, plan2Vec, speed)

  // At the stem (s = 0, d = 0), head = U^2 / (2g) with 1.05 + 0.42 * cos(0.35) factor.
  const head = (speed * speed) / 19.62
  const expectedBow = head * (1.05 + 0.42 * Math.cos(0.35))
  assert.ok(Math.abs(bow - expectedBow) < 1e-4, `bow ${bow} vs ${expectedBow}`)
  assert.ok(bow > 0)
  assert.ok(stern < 0)

  assert.equal(bowWaveHeight(planVec.x, 0, identity, planVec, plan2Vec, 0), 0)
  assert.equal(bowWaveHeight(-planVec.x, 0, identity, planVec, plan2Vec, 0), 0)
  assert.equal(bowWaveHeight(planVec.x, 0, identity, planVec, plan2Vec, -2), 0)
})

test('bowWaveHeight is invariant under hull rotation and translation', () => {
  const identity = new Matrix4()
  const hull = new Matrix4().makeRotationY(0.73).setPosition(12, 0, -9)
  const invHull = hull.clone().invert()
  const speed = 7.5

  for (const [lx, lz] of [[planVec.x, 0], [-planVec.x, 0], [6, 3.5], [-10, -2.5]]) {
    const world = new Vector3(lx, 0, lz).applyMatrix4(hull)
    const expected = bowWaveHeight(lx, lz, identity, planVec, plan2Vec, speed)
    const rotated = bowWaveHeight(world.x, world.z, invHull, planVec, plan2Vec, speed)
    assert.ok(Math.abs(rotated - expected) < 1e-12, `mismatch at (${lx},${lz}): ${rotated} vs ${expected}`)
  }
})

test('fieldEdge tapers smoothly inside the 0.07 UV margin and vanishes outside rect', () => {
  const rect = new Vector4(-10, -10, 1 / 20, 1 / 20)
  assert.equal(fieldEdge(0, 0, rect), 1)
  assert.equal(fieldEdge(-10, 0, rect), 0)
  assert.equal(fieldEdge(10.5, 0, rect), 0)
  assert.equal(fieldEdge(0, -12, rect), 0)

  // Midpoint of the 0.07 margin: u = 0.035 -> x = -10 + 0.035 * 20 = -9.3, smoothstep = 0.5.
  const mid = fieldEdge(-9.3, 0, rect)
  assert.ok(Math.abs(mid - 0.5) < 1e-12, `expected 0.5, got ${mid}`)
})

test('createOcean.heightAt combines sea, tapered field, and rotated steady bow wave', async () => {
  const ocean = await mockOcean({ seaY: 0.25, fieldH: 0.4, rect: [-20, -20, 1 / 40, 1 / 40] })
  try {
    const hull = new Matrix4().makeRotationY(Math.PI / 2).setPosition(4, 0, -2)
    const invHull = hull.clone().invert()
    const speed = 6
    ocean.update({
      camera: mockCamera(),
      seconds: 1,
      hull,
      wake: { x: 0, z: 0, dx: 0, dz: -1, speed, amplitude: 0.4, foam: 0.3 }
    })

    // Bow in world space: (4, 0, -2 - 15) = (4, 0, -17) — inside rect interior.
    const bowWorld = new Vector3(planVec.x, 0, 0).applyMatrix4(hull)
    const bowExpected = 0.25 + 0.4 * fieldEdge(bowWorld.x, bowWorld.z, ocean.uniforms.rect.value) +
      bowWaveHeight(bowWorld.x, bowWorld.z, invHull, planVec, plan2Vec, speed)
    assert.ok(Math.abs(ocean.heightAt(bowWorld.x, bowWorld.z) - bowExpected) < 1e-12)

    // Stern in world space: (4, 0, 13) — inside rect interior.
    const sternWorld = new Vector3(-planVec.x, 0, 0).applyMatrix4(hull)
    const sternExpected = 0.25 + 0.4 * fieldEdge(sternWorld.x, sternWorld.z, ocean.uniforms.rect.value) +
      bowWaveHeight(sternWorld.x, sternWorld.z, invHull, planVec, plan2Vec, speed)
    assert.ok(Math.abs(ocean.heightAt(sternWorld.x, sternWorld.z) - sternExpected) < 1e-12)

    // Outside field rect: field contribution is tapered to 0.
    const farH = ocean.heightAt(50, 50)
    assert.ok(Math.abs(farH - (0.25 + bowWaveHeight(50, 50, invHull, planVec, plan2Vec, speed))) < 1e-12)

    // Stationary: bow wave contribution drops to 0.
    ocean.update({
      camera: mockCamera(),
      seconds: 2,
      hull,
      wake: { x: 0, z: 0, dx: 0, dz: -1, speed: 0, amplitude: 0, foam: 0 }
    })
    assert.ok(Math.abs(ocean.heightAt(bowWorld.x, bowWorld.z) - (0.25 + 0.4 * fieldEdge(bowWorld.x, bowWorld.z, ocean.uniforms.rect.value))) < 1e-12)
  } finally {
    ocean.dispose()
  }
})
