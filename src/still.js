// A calm pond as one ordinary mesh for hosts on WebGLRenderer that own their frame: accumulated stills, several render
// targets, their own tone mapping. Depth, refraction and moving wakes stay with createWater.
import {
  Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, RepeatWrapping, RGBAFormat, ShaderMaterial,
  Shape, ShapeGeometry, UnsignedByteType, Vector2, Vector3
} from 'three'
import { createWaterMirror } from './mirror.js'

/**
 * Slopes of small waves that repeat without a seam: RG hold dy/dx and dy/dz, coded from -1..1.
 * Every wave fits a whole number of times into the tile, so two copies at odd scales hide the repeat.
 */
export function rippleSlopes({ size = 256, waves = 40, seed = 1 } = {}) {
  if (!(Number.isInteger(size) && size > 7 && Number.isInteger(waves) && waves > 0)) throw new RangeError('Ripples need a size of 8 or more and a number of waves')
  let a = seed >>> 0
  const r = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const set = Array.from({ length: waves }, () => {
    const k = 2 + 13 * r() ** 1.6, turn = (r() - .5) * 2.6, i = Math.round(Math.cos(turn) * k), j = Math.round(Math.sin(turn) * k)
    return { i, j: i || j ? j : 1, phase: r() * Math.PI * 2, height: 1 / (1 + Math.hypot(i, j)) }
  })
  const sx = new Float32Array(size * size), sz = new Float32Array(size * size), at = Math.PI * 2 / size
  let peak = 0
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = y * size + x
    for (const w of set) { const c = Math.cos((w.i * x + w.j * y) * at + w.phase) * w.height; sx[n] += c * w.i; sz[n] += c * w.j }
    peak = Math.max(peak, Math.abs(sx[n]), Math.abs(sz[n]))
  }
  const data = new Uint8Array(size * size * 4)
  for (let n = 0; n < size * size; n++) { data[n * 4] = Math.round((sx[n] / peak * .5 + .5) * 255); data[n * 4 + 1] = Math.round((sz[n] / peak * .5 + .5) * 255); data[n * 4 + 3] = 255 }
  return { data, size }
}

const vertexShader = /* glsl */`
varying vec3 vPlace; varying vec4 vMirror; uniform mat4 uProject;
void main(){ vec4 p = modelMatrix * vec4(position, 1.); vPlace = p.xyz; vMirror = uProject * p; gl_Position = projectionMatrix * viewMatrix * p; }`
const fragmentShader = /* glsl */`
varying vec3 vPlace; varying vec4 vMirror;
uniform sampler2D uSlopes, uReflected; uniform vec3 uDeep, uSky, uSun, uSunlight; uniform vec4 uRipple; uniform float uTime, uHas;
vec2 slope(vec2 p){
  vec2 a = texture2D(uSlopes, p / uRipple.y + uRipple.zw * uTime).rg, b = texture2D(uSlopes, vec2(p.y, -p.x) / (uRipple.y * 2.73) - uRipple.wz * uTime * .6).rg;
  return (a - .5 + vec2(-(b.y - .5), b.x - .5) * 1.3) * uRipple.x;
}
void main(){
  vec3 eye = cameraPosition - vPlace; float far = length(eye); eye /= far;
  vec2 s = slope(vPlace.xz); vec3 n = normalize(vec3(-s.x, 1., -s.y));
  float c = max(dot(n, eye), .02), f = .02 + .98 * pow(1. - c, 5.);
  // the picture shifts along the view for a tilt towards the viewer, sideways for a tilt across it, less with a flat view
  vec2 u = vMirror.xy / vMirror.w, ahead = normalize(eye.xz + 1e-5); float along = dot(s, ahead), across = dot(s, vec2(-ahead.y, ahead.x));
  u += vec2(across * .28, along * .55) * mix(.35, 1., clamp(eye.y * 3., 0., 1.));
  vec3 ray = reflect(-eye, n), light = uSky;
  if (uHas > .5) light = texture2D(uReflected, clamp(u, .002, .998)).rgb;
  vec3 h = normalize(uSun + eye); float glint = pow(max(dot(n, h), 0.), 900.) * 24.;
  gl_FragColor = vec4(uDeep * (.75 + .25 * c) * (1. - f) + light * f + uSunlight * glint * f, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/**
 * `outline` is a simple polygon of [x, z] in metres, `level` its height, `holes` are islands.
 * `ripple` is the steepest slope of the small waves, `tile` their repeat in metres, `drift` the wind in metres per second.
 * `deep` is the light that comes back out of the water, linear RGB, to be scaled with the daylight of the host.
 */
export function createStillSurface({ outline, holes = [], level = 0, ripple = .05, tile = 2.6, drift = [.05, .03], deep = 0x2a3324, sky = 0x9fb4c8, seed = 1 } = {}) {
  const polygon = o => Array.isArray(o) && o.length >= 3 && o.every(p => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]))
  if (!polygon(outline) || !Array.isArray(holes) || !holes.every(polygon) || !Number.isFinite(level)) throw new TypeError('A still surface needs an outline and islands of at least three [x, z] points and a level')
  if (!(Number.isFinite(ripple) && ripple >= 0) || !(Number.isFinite(tile) && tile > 0)) throw new RangeError('Ripples need a slope of zero or more and a tile above zero')
  if (!Array.isArray(drift) || drift.length !== 2 || !drift.every(Number.isFinite)) throw new RangeError('drift must be two finite numbers in metres per second')
  const ring = o => o.map(([x, z]) => new Vector2(x, -z)), shape = new Shape(ring(outline)); shape.holes = holes.map(o => new Shape(ring(o)))
  const geometry = new ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, level, 0), { data, size } = rippleSlopes({ seed })
  const slopes = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
  Object.assign(slopes, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true })
  const uniforms = {
    uSlopes: { value: slopes }, uReflected: { value: null }, uHas: { value: 0 }, uProject: { value: new Matrix4() }, uTime: { value: 0 },
    uDeep: { value: new Color(deep) }, uSky: { value: new Color(sky) }, uSun: { value: new Vector3(0, 1, 0) }, uSunlight: { value: new Color(0, 0, 0) }, uRipple: { value: { x: ripple * 2, y: tile, z: drift[0] / tile, w: drift[1] / tile } }
  }
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader }), mesh = new Mesh(geometry, material)
  mesh.name = 'still water'
  // clip space to the picture; the reflected camera draws upside down, see mirrorCamera
  const window = new Matrix4().set(.5, 0, 0, .5, 0, -.5, 0, .5, 0, 0, 1, 0, 0, 0, 0, 1)
  let mirror = null
  return {
    mesh, uniforms,
    /** Draws the shore as the water sees it. Call it before every picture, with the camera of that picture. `hide` lists objects to leave out. */
    capture(renderer, scene, camera, width, height, hide = []) {
      mirror ??= createWaterMirror(renderer)
      const off = [mesh, ...hide].filter(o => o.visible); for (const o of off) o.visible = false
      try {
        camera.updateMatrixWorld()
        const picture = mirror.capture(scene, camera, level, Math.max(1, Math.round(width)), Math.max(1, Math.round(height)))
        uniforms.uReflected.value = picture; uniforms.uHas.value = picture ? 1 : 0
        uniforms.uProject.value.copy(window).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
        return picture !== null
      } finally { for (const o of off) o.visible = true }
    },
    /** `seconds` moves the ripples, `sun` is a unit vector to the light and `sunlight` its colour. */
    update({ seconds, sun, sunlight, deep: d } = {}) {
      if (seconds !== undefined) uniforms.uTime.value = seconds
      if (sun) uniforms.uSun.value.copy(sun).normalize()
      if (sunlight) uniforms.uSunlight.value.set(sunlight)
      if (d !== undefined) uniforms.uDeep.value.set(d)
    },
    dispose() { geometry.dispose(); material.dispose(); slopes.dispose(); mirror?.dispose() }
  }
}
