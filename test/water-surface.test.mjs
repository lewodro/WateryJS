import test from 'node:test'
import * as THREE from 'three'
import assert from 'node:assert/strict'
import {
  WATER_VERTEX_GLSL,
  WATER_FRAGMENT_GLSL,
  createWaterUniforms,
  syncWaterUniforms,
  createWaterSurface,
  createCourseGeometry,
  createPondGeometry,
} from '../src/index.js'

test('WATER_VERTEX_GLSL and WATER_FRAGMENT_GLSL are non-empty and declare key uniforms', () => {
  assert.equal(typeof WATER_VERTEX_GLSL, 'string')
  assert.equal(typeof WATER_FRAGMENT_GLSL, 'string')
  assert.ok(WATER_VERTEX_GLSL.length > 200)
  assert.ok(WATER_FRAGMENT_GLSL.length > 400)

  for (const uniform of ['uTime', 'uWindSpeed', 'uWindDir', 'uFlowDir', 'uFlowSpeed', 'uTemperatureC']) {
    assert.ok(WATER_VERTEX_GLSL.includes(uniform), `vertex shader missing ${uniform}`)
  }

  for (const uniform of [
    'uTime',
    'uWindSpeed',
    'uWindDir',
    'uFlowDir',
    'uFlowSpeed',
    'uRainIntensity',
    'uTemperatureC',
    'uSunDir',
    'uSunColor',
    'uSkyColor',
    'uShallowColor',
    'uDeepColor',
    'uClarity',
    'uCausticsStrength',
    'uFoamStrength',
    'uWaterDepth',
    'uShoreFade',
    'uIOR',
  ]) {
    assert.ok(WATER_FRAGMENT_GLSL.includes(uniform), `fragment shader missing ${uniform}`)
  }

  assert.ok(WATER_FRAGMENT_GLSL.includes('gl_FrontFacing'), 'fragment shader should detect underwater view via gl_FrontFacing')
  assert.ok(WATER_FRAGMENT_GLSL.includes('refract('), 'fragment shader should compute analytic refraction via refract(')
})

test('createWaterUniforms reads direction objects as well as arrays', () => {
  const uniforms = createWaterUniforms({
    windDir: { x: 0.6, y: 0.8 },
    flowDir: new (class Vector2 { constructor(x, y) { this.x = x; this.y = y } })(0.2, -0.4),
    sunDir: new (class Vector3 { constructor(x, y, z) { this.x = x; this.y = y; this.z = z } })(0.1, 0.9, -0.3),
  })

  assert.equal(uniforms.uWindDir.value.x, 0.6)
  assert.equal(uniforms.uWindDir.value.y, 0.8)
  assert.equal(uniforms.uFlowDir.value.x, 0.2)
  assert.equal(uniforms.uFlowDir.value.y, -0.4)
  assert.equal(uniforms.uSunDir.value.x, 0.1)
  assert.equal(uniforms.uSunDir.value.y, 0.9)
  assert.equal(uniforms.uSunDir.value.z, -0.3)

  const partial = createWaterUniforms({ windDir: { x: 0.25, z: -0.5 }, sunDir: [0.2, NaN, 0.7] })
  assert.equal(partial.uWindDir.value.x, 0.25)
  assert.equal(partial.uWindDir.value.y, -0.5)
  assert.equal(partial.uSunDir.value.x, 0.2)
  assert.equal(partial.uSunDir.value.y, 0.78)
  assert.equal(partial.uSunDir.value.z, 0.7)
})

test('water surface shaders keep smoothstep edges ascending', () => {
  for (const source of [WATER_VERTEX_GLSL, WATER_FRAGMENT_GLSL]) {
    assert.ok(!/smoothstep\(\s*0\.0\s*,\s*-/.test(source), 'smoothstep edge0 must be less than edge1')
  }
  assert.ok(WATER_VERTEX_GLSL.includes('smoothstep(0.0, 4.0, -uTemperatureC)'))
  assert.ok(WATER_FRAGMENT_GLSL.includes('smoothstep(0.0, 4.0, -uTemperatureC)'))
})

test('createWaterUniforms and syncWaterUniforms mutate uniforms in-place with zero allocations', () => {
  const uniforms = createWaterUniforms({
    windSpeed: 1.5,
    flowSpeed: 0.4,
    rainIntensity: 0,
    temperatureC: 18,
  })

  assert.equal(uniforms.uWaterDepth.value, 2.5)
  assert.equal(uniforms.uShoreFade.value, 0.35)
  assert.equal(uniforms.uIOR.value, 1.333)

  const windDirRef = uniforms.uWindDir.value
  const flowDirRef = uniforms.uFlowDir.value
  const sunDirRef = uniforms.uSunDir.value
  const mesh = { position: { x: 0, y: 0, z: 0 } }

  syncWaterUniforms(
    uniforms,
    {
      windSpeed: 8.5,
      windDir: [0.6, 0.8],
      flowDir: { x: 0, y: 1 },
      flowSpeed: 1.25,
      rainIntensity: 0.9,
      temperatureC: -5.5,
      sunDir: [0.2, 0.9, 0.3],
      waterLevel: 3.25,
    },
    0.5,
    mesh,
  )

  // Exact same object references (zero per-frame allocations)
  assert.strictEqual(uniforms.uWindDir.value, windDirRef)
  assert.strictEqual(uniforms.uFlowDir.value, flowDirRef)
  assert.strictEqual(uniforms.uSunDir.value, sunDirRef)

  // Mutated values
  assert.equal(uniforms.uTime.value, 0.5)
  assert.equal(uniforms.uWindSpeed.value, 8.5)
  assert.equal(uniforms.uWindDir.value.x, 0.6)
  assert.equal(uniforms.uWindDir.value.y, 0.8)
  assert.equal(uniforms.uFlowDir.value.x, 0)
  assert.equal(uniforms.uFlowDir.value.y, 1)
  assert.equal(uniforms.uFlowSpeed.value, 1.25)
  assert.equal(uniforms.uRainIntensity.value, 0.9)
  assert.equal(uniforms.uTemperatureC.value, -5.5)
  assert.equal(uniforms.uSunDir.value.x, 0.2)
  assert.equal(uniforms.uSunDir.value.y, 0.9)
  assert.equal(uniforms.uSunDir.value.z, 0.3)
  assert.equal(mesh.position.y, 3.25)
})

test('createWaterSurface integrates with Three.js-compatible namespace, syncSignals, and dispose', () => {
  let rotated = false
  let geoDisposed = false
  let matDisposed = false

  const mockTHREE = {
    FrontSide: 0,
    DoubleSide: 2,
    Vector2: class {
      constructor(x = 0, y = 0) {
        this.x = x
        this.y = y
      }
    },
    Vector3: class {
      constructor(x = 0, y = 0, z = 0) {
        this.x = x
        this.y = y
        this.z = z
      }
    },
    Color: class {
      constructor(hex) {
        this.hex = hex
      }
    },
    PlaneGeometry: class {
      constructor(w, d, sx, sz) {
        this.w = w
        this.d = d
        this.sx = sx
        this.sz = sz
      }
      rotateX(angle) {
        rotated = Math.abs(angle + Math.PI / 2) < 1e-6
      }
      dispose() {
        geoDisposed = true
      }
    },
    ShaderMaterial: class {
      constructor(params) {
        Object.assign(this, params)
      }
      dispose() {
        matDisposed = true
      }
    },
    Mesh: class {
      constructor(geometry, material) {
        this.geometry = geometry
        this.material = material
        this.position = { x: 0, y: 0, z: 0 }
      }
    },
  }

  const surface = createWaterSurface(mockTHREE, {
    width: 200,
    depth: 200,
    segments: 64,
    waterLevel: 1.2,
  })

  assert.ok(rotated, 'plane geometry should be rotated horizontally')
  assert.equal(surface.mesh.position.y, 1.2)
  assert.equal(surface.material.transparent, true)
  assert.equal(surface.material.side, mockTHREE.DoubleSide, 'material should default to DoubleSide for underwater TIR')

  const signals = new Map([
    ['windSpeed', 4.2],
    ['rainIntensity', 0.5],
    ['temperatureC', -2.0],
    ['waterLevel', 2.4],
  ])
  surface.syncSignals(signals, 0.016)
  assert.equal(surface.uniforms.uWindSpeed.value, 4.2)
  assert.equal(surface.uniforms.uRainIntensity.value, 0.5)
  assert.equal(surface.uniforms.uTemperatureC.value, -2.0)
  assert.equal(surface.mesh.position.y, 2.4)

  surface.dispose()
  assert.ok(geoDisposed, 'dispose() should dispose geometry')
  assert.ok(matDisposed, 'dispose() should dispose material')
})

const upward = geometry => {
  const p = geometry.attributes.position, i = geometry.index.array
  let area = 0
  for (let k = 0; k < i.length; k += 3) {
    const [a, b, c] = [i[k], i[k + 1], i[k + 2]]
    const y = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a))
    assert.ok(y > -1e-6, 'triangle faces down')
    area += y / 2
  }
  return area
}

test('a water course passes through its points, keeps its width and faces up', () => {
  const path = [{ x: 0, y: 5, z: 0 }, { x: 12, y: 4.8, z: 5, width: 4 }, { x: 30, y: 4.1, z: -3 }]
  const g = createCourseGeometry(THREE, path, { width: 3, step: 1, across: 6 })
  const p = g.attributes.position, c = g.attributes.course, s = g.attributes.shore, rows = p.count / 7
  for (const q of path) {
    let best = Infinity
    for (let r = 0; r < rows; r++) best = Math.min(best, Math.hypot(p.getX(r * 7 + 3) - q.x, p.getY(r * 7 + 3) - q.y, p.getZ(r * 7 + 3) - q.z))
    assert.ok(best < 1e-5)
  }
  for (let r = 0; r < rows; r++) {
    const w = Math.hypot(p.getX(r * 7) - p.getX(r * 7 + 6), p.getZ(r * 7) - p.getZ(r * 7 + 6))
    assert.ok(w > 2.99 && w < 4.01)
    assert.equal(s.getX(r * 7), 0)
    assert.equal(s.getX(r * 7 + 3), 1)
    assert.ok(Math.abs(Math.hypot(c.getZ(r * 7), c.getW(r * 7)) - 1) < 1e-6)
    if (r) assert.ok(c.getX(r * 7) > c.getX(r * 7 - 7) && p.getY(r * 7) <= p.getY(r * 7 - 7))
  }
  assert.ok(upward(g) > 90)
  assert.throws(() => createCourseGeometry(THREE, [{ x: 0, y: 0, z: 0 }]), /two points/)
  assert.throws(() => createCourseGeometry(THREE, [path[0], { x: 1, y: NaN, z: 0 }]), /Invalid point/)
  assert.throws(() => createCourseGeometry(THREE, [path[0], { ...path[0], y: 4 }, path[1]]), /Repeated point/)
  assert.throws(() => createCourseGeometry(THREE, path, { step: 0 }), RangeError)
  assert.throws(() => createCourseGeometry(THREE, path, { step: Infinity }), RangeError)
})

test('a pond fills its outline in either direction', () => {
  const outline = Array.from({ length: 16 }, (_, i) => ({ x: 9 + 12 * Math.cos(i / 8 * Math.PI), z: -4 + 7 * Math.sin(i / 8 * Math.PI) }))
  const expected = outline.reduce((s, p, i) => s + (p.x * outline[(i + 1) % 16].z - outline[(i + 1) % 16].x * p.z) / 2, 0)
  for (const o of [outline, [...outline].reverse()]) {
    const g = createPondGeometry(THREE, o, { shelf: 2 })
    assert.ok(Math.abs(upward(g) - expected) < 1e-3)
    const s = g.attributes.shore.array
    assert.equal(s[0], 1)
    assert.ok(s.slice(-16).every(v => v < 1e-6))
  }
  assert.throws(() => createPondGeometry(THREE, [{ x: 0, z: 0 }]), /three points/)
  assert.throws(() => createPondGeometry(THREE, outline, { shelf: Infinity }), RangeError)
})

test('custom geometry selects the shader variant and scene output is opt-in', () => {
  const plain = createWaterSurface(THREE)
  assert.deepEqual(plain.material.defines, {})
  assert.equal(plain.material.fog, false)
  assert.equal(plain.material.fragmentShader, WATER_FRAGMENT_GLSL)
  const geometry = createCourseGeometry(THREE, [{ x: 0, y: 0, z: 0 }, { x: 9, y: 0, z: 0 }])
  const brook = createWaterSurface(THREE, { geometry, matchScene: true })
  assert.equal(brook.mesh.geometry, geometry)
  assert.deepEqual(Object.keys(brook.material.defines), ['WATER_COURSE', 'WATER_SHORE'])
  assert.ok(brook.uniforms.fogColor)
  for (const chunk of ['tonemapping_fragment', 'colorspace_fragment', 'fog_fragment']) {
    assert.equal(brook.material.fragmentShader.split('#include <' + chunk + '>').length, 3)
  }
  assert.ok(brook.material.vertexShader.includes('#include <fog_vertex>'))
  plain.dispose()
  brook.dispose()
})
