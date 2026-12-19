import test from 'node:test'
import assert from 'node:assert/strict'
import {
  WATER_VERTEX_GLSL,
  WATER_FRAGMENT_GLSL,
  createWaterUniforms,
  syncWaterUniforms,
  createWaterSurface,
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
