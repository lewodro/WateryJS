import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {edgeResponse, fractureGraph, randomStream} from '../src/ice/fracture.js'
import {createIceSheet} from '../src/ice/sheet.js'

// Independent triangle-range map per piece for brute-force reference verification.
function buildPartRanges(graph) {
  const ranges = []
  let tri = 0
  for (const piece of graph.pieces) {
    const poly = piece.polygon.map(([x, z]) => new T.Vector2(x, z))
    const faces = T.ShapeUtils.triangulateShape(poly, [])
    const count = faces.length * 2 + piece.polygon.length * 2
    ranges.push({key: piece.key, start: tri, end: tri + count})
    tri += count
  }
  return ranges
}

// Simple independent brute-force reference over the live indexed BufferGeometry.
function bruteInterval(mesh, ranges, x, z) {
  const idx = mesh.geometry.index.array
  const p = mesh.geometry.attributes.position.array
  let min = Infinity, max = -Infinity, piece = null
  for (let r = 0; r < ranges.length; r++) {
    const {key, start, end} = ranges[r]
    for (let t = start; t < end; t++) {
      const k = t * 3
      const i = idx[k] * 3, j = idx[k + 1] * 3, l = idx[k + 2] * 3
      const x0 = p[i], z0 = p[i + 2], x1 = p[j], z1 = p[j + 2], x2 = p[l], z2 = p[l + 2]
      if (x < Math.min(x0, x1, x2) || x > Math.max(x0, x1, x2) ||
          z < Math.min(z0, z1, z2) || z > Math.max(z0, z1, z2)) continue
      const a = x1 - x0, b = z1 - z0, c = x2 - x0, d = z2 - z0
      const det = a * d - b * c
      if (Math.abs(det) < 1e-14) continue
      const u = ((x - x0) * d - (z - z0) * c) / det
      const v = (a * (z - z0) - b * (x - x0)) / det
      if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue
      const y = p[i + 1] * (1 - u - v) + p[j + 1] * u + p[l + 1] * v
      if (y < min) min = y
      if (y > max) { max = y; piece = key }
    }
  }
  return {covered: min <= max, bottom: min, top: max, piece}
}

function assertIntervalEqual(actual, expected, label) {
  assert.equal(actual.covered, expected.covered, `${label}: covered mismatch`)
  assert.equal(actual.piece, expected.piece, `${label}: piece mismatch`)
  if (expected.covered) {
    assert.ok(Math.abs(actual.bottom - expected.bottom) <= 1e-12, `${label}: bottom ${actual.bottom} vs ${expected.bottom}`)
    assert.ok(Math.abs(actual.top - expected.top) <= 1e-12, `${label}: top ${actual.top} vs ${expected.top}`)
  } else {
    assert.equal(actual.bottom, Infinity, `${label}: uncovered bottom`)
    assert.equal(actual.top, -Infinity, `${label}: uncovered top`)
  }
}

function testGraphEquivalence(name, graph, times, probes) {
  const sheet = createIceSheet(graph, null)
  const ranges = buildPartRanges(graph)
  assert.ok(sheet.mesh.geometry.index, `${name}: indexed geometry preserved`)
  assert.equal(ranges.at(-1).end, sheet.mesh.geometry.index.count / 3, `${name}: triangle count matches`)

  const out = {}
  // Query before first update(state) on rest geometry.
  for (let i = 0; i < Math.min(20, probes.length); i++) {
    const [x, z] = probes[i]
    assertIntervalEqual(sheet.interval(x, z, out), bruteInterval(sheet.mesh, ranges, x, z), `${name} rest #${i}`)
  }

  for (const t of times) {
    sheet.update(edgeResponse(t))
    for (let i = 0; i < probes.length; i++) {
      const [x, z] = probes[i]
      assertIntervalEqual(sheet.interval(x, z, out), bruteInterval(sheet.mesh, ranges, x, z), `${name} t=${t} #${i}`)
    }
  }
  sheet.dispose()
}

function makeProbes(graph, seed) {
  const rand = randomStream(seed)
  const probes = [
    [10, 10], [-5, 0], [0, 5], [1.8, 1.2], [-1.2, -1.0], [0, 0]
  ]
  for (const piece of graph.pieces) {
    probes.push([piece.x, piece.z])
    // Exact seam vertices and midpoints
    const poly = piece.polygon
    if (poly.length >= 2) {
      probes.push([poly[0][0], poly[0][1]])
      const m = Math.floor(poly.length / 2)
      probes.push([.5 * (poly[0][0] + poly[1][0]), .5 * (poly[0][1] + poly[1][1])])
      probes.push([poly[m][0], poly[m][1]])
    }
  }
  // Fracture zone and wide plate samples
  for (let i = 0; i < 60; i++) probes.push([(rand() - .5) * .9, (rand() - .5) * 1.0])
  for (let i = 0; i < 30; i++) probes.push([-1.7 + rand() * 4.0, -1.55 + rand() * 3.1])
  return probes
}

// 1. Default and alternate seeded fracture layouts, including time resets.
for (const seed of [6138, 2026]) {
  const graph = fractureGraph(seed)
  const times = [0, 0.85, 1.45, 2.1, 3.5, 0, 1.85]
  test(`Probe the indexed ice fragments and seams for seed ${seed}`, () =>
    testGraphEquivalence(`seed-${seed}`, graph, times, makeProbes(graph, seed + 17)))
}

// 2. Custom synthetic layout outside the old hardcoded bounds, with seam & gap opening.
test('New gaps in a translated sheet follow the top fragment and close on reset', () => {
  const seam = {uses: 2}, outer = {uses: 1}
  const customGraph = {
    pieces: [
      {
        key: 'anchor',
        polygon: [[3.0, 3.0], [3.5, 3.0], [3.5, 3.5], [3.0, 3.5]],
        boundaries: [outer, seam, outer, outer],
        x: 3.25, z: 3.25, motion: undefined
      },
      {
        key: 'wedge',
        polygon: [[3.5, 3.0], [4.0, 3.0], [4.0, 3.5], [3.5, 3.5]],
        boundaries: [outer, outer, outer, seam],
        x: 3.75, z: 3.25, motion: [0.01, 0.08, -0.02, -0.35, 0.25]
      }
    ]
  }
  const probes = [
    [3.25, 3.25], [3.75, 3.25], [3.5, 3.25], [3.52, 3.25], [3.55, 3.25],
    [3.0, 3.0], [4.05, 3.25], [0, 0]
  ]
  testGraphEquivalence('custom-shifted', customGraph, [0, 1.5, 2.4, 0], probes)

  // Verify seam covered at rest, gap opens after release, and recovers on reset.
  const sheet = createIceSheet(customGraph, null)
  const out = {}
  sheet.update(edgeResponse(0))
  assert.equal(sheet.interval(3.52, 3.25, out).covered, true)
  assert.equal(out.piece, 'wedge')
  sheet.update(edgeResponse(2.4))
  assert.equal(sheet.interval(3.52, 3.25, out).covered, false)
  assert.equal(out.piece, null)
  sheet.update(edgeResponse(0))
  assert.equal(sheet.interval(3.52, 3.25, out).covered, true)
  assert.equal(out.piece, 'wedge')
  sheet.dispose()
})
