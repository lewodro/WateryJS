// The fan of water a slam throws off the bow wave. Every strand is one ribbon
// of water from one spot of the crest: its head left first and fastest, its
// tail last, so it hangs along its own ballistic path and stretches. Side by
// side the strands read as a torn sheet; with age a fixed pattern eats into
// each, which leaves threads and then long drops. Flights are closed-form in
// the time since the slam: nothing is simulated and a seek shows the same fan.
import {
  DynamicDrawUsage, BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, DoubleSide,
  ShaderMaterial, Vector4
} from 'three'
import { shaderPair } from './dialect.js'
import { skyHelpers } from './ocean-shader.js'
import { hash01, clamp } from './random.js'

const STRANDS = 54, DROPS = 40, VEILS = 12, EACH = STRANDS + DROPS + VEILS, SEGMENTS = 12, LIFE = 2.9, FACTS = 7

export const splashVertexInputs = [['corner', 'vec3f'], ['ia', 'vec4f'], ['ib', 'vec4f'], ['ic', 'vec4f'], ['eye', 'vec4f'], ['air', 'vec4f'], ['lens', 'vec4f']]
export const splashFragmentInputs = [['uv', 'vec2f'], ['ia', 'vec4f'], ['ib', 'vec4f'], ['ic', 'vec4f'], ['world', 'vec4f'], ['eye', 'vec4f'], ['view', 'vec4f'],
  ['sun', 'vec4f'], ['light', 'vec4f'], ['horizon', 'vec4f'], ['zenith', 'vec4f'], ['lens', 'vec4f'], ['foamTex', 'tex']]
const header = (name, inputs) => `fn ${name}(${inputs.map(([n, t]) => t === 'tex' ? `TEX(${n})` : `${n}: ${t}`).join(', ')}) -> vec4f {`

// ia = launch point and time, ib = velocity and seed, ic = half width (m),
// time between head and tail (s), life (s), hold of the wind.
const flight = /* wgsl */`
fn splashAt(v: f32, ia: vec4f, ib: vec4f, ic: vec4f, air: vec4f, now: f32) -> vec3f {
  let a: f32 = max(now - ia.w - v * ic.y, 0.0);
  let k: f32 = 0.35 + 1.5 * ic.w;
  let e: f32 = (1.0 - exp(-k * a)) / k;
  let p: vec3f = ia.xyz + ib.xyz * (e * (1.0 - 0.3 * v)) + air.xyz * (ic.w * (a - e));
  return vec3f(p.x, p.y - 9.81 * (a - e) / k, p.z);
}
`
const vertex = `${header('splashVertex', splashVertexInputs)}
  let now: f32 = lens.x;
  let age: f32 = now - ia.w;
  let p: vec3f = splashAt(corner.y, ia, ib, ic, air, now);
  let q: vec3f = splashAt(corner.y - 0.06, ia, ib, ic, air, now);
  let r: vec3f = splashAt(corner.y + 0.06, ia, ib, ic, air, now);
  let run: vec3f = q - r + ib.xyz * 0.0005;
  let to: vec3f = eye.xyz - p;
  let side: vec3f = normalize(cross(run, to) + vec3f(0.000001, 0.0, 0.0));
  // Narrow at the head, broad where the sheet still hangs together.
  let body: f32 = sqrt(max(0.0, sin(3.14159265 * (0.04 + 0.92 * corner.y))));
  let wide: f32 = ic.x * body * (0.45 + 1.5 * min(age, 1.0));
  // Never thinner than a pixel and a half: the fragment fades it instead.
  let pixel: f32 = length(to) / max(lens.y, 1.0);
  let on: f32 = step(0.0, age) * step(age, ic.z);
  if (ib.w >= 1.0) {
    // Mist has no direction of its own: a patch that faces the eye and drifts.
    let c: vec3f = splashAt(0.5, ia, ib, ic, air, now);
    let toward: vec3f = normalize(eye.xyz - c);
    let across: vec3f = normalize(cross(vec3f(0.0, 1.0, 0.0), toward));
    let tall: f32 = ic.x * (0.7 + 1.3 * min(max(age, 0.0), 1.5)) * on;
    return vec4f(c + (across * corner.x * 1.25 + cross(toward, across) * (corner.y * 2.0 - 1.0)) * tall, 100.0);
  }
  return vec4f(p + side * (corner.x * max(wide, 0.75 * pixel) * on), wide / max(pixel, 0.00001));
}`
const fragment = `${header('splashShade', splashFragmentInputs)}
  let age: f32 = clamp((lens.x - ia.w) / max(ic.z, 0.001), 0.0, 1.0);
  let x: f32 = uv.x;
  // Threads along the flight. They belong to the water and travel with it.
  let veil: f32 = step(1.0, ib.w);
  let st: vec2f = vec2f(x * mix(ic.x * 0.62, 0.11, veil) + ib.w * 7.3, uv.y * mix(0.11, 0.17, veil) + ib.w * 3.7);
  let lod: f32 = clamp(log2(max(length(fwidth(st)) * 256.0, 1.0)), 0.0, 4.0);
  let a: vec4f = SAMPLE(foamTex, st, lod);
  let b: vec4f = SAMPLE(foamTex, vec2f(st.x * 1.9 + 0.31, st.y * 4.5 + 0.17), lod);
  let mass: f32 = 0.5 + 1.25 * (0.55 * a.z + 0.45 * b.z - 0.5) + 0.16 * (1.0 - x * x) - 0.05 * uv.y;
  let eaten: f32 = 0.46 + 0.44 * smoothstep(0.0, 0.9, age);
  let soft: f32 = 0.07 + 0.05 * age;
  // A thin film stays between the threads while the sheet is young.
  // Fine mist: no threads, only a breath that shows once the sheet is gone.
  let y: f32 = uv.y * 2.0 - 1.0;
  let r: f32 = length(vec2f(x, y) + (a.xy - vec2f(0.5)) * 0.5);
  let haze: f32 = 0.15 * (1.0 - smoothstep(0.1, 0.85, r)) * smoothstep(0.3, 0.7, a.z) * (1.0 - smoothstep(0.75, 1.0, length(vec2f(x, y)))) * smoothstep(0.1, 0.4, age) * (1.0 - smoothstep(0.45, 0.95, age));
  var alpha: f32 = smoothstep(eaten - soft, eaten + soft, mass) * 0.8 + 0.2 * smoothstep(eaten - 0.22, eaten, mass) * (1.0 - age);
  alpha = alpha * (1.0 - x * x * x * x) * smoothstep(0.0, 0.1, uv.y) * (1.0 - smoothstep(0.72, 1.0, uv.y));
  alpha = mix(alpha, haze, veil);
  alpha = alpha * (1.0 - smoothstep(0.6, 1.0, age)) * smoothstep(0.0, 0.07, age) * clamp(world.w / 0.75, 0.0, 1.0) * lens.z;
  if (alpha < 0.004) {
    discard;
  }
  let V: vec3f = normalize(eye.xyz - world.xyz);
  let fwd: f32 = pow(max(dot(-V, sun.xyz), 0.0), 3.0);
  let amb: vec3f = (zenith.rgb * 0.62 + horizon.rgb * 0.38) * light.w;
  // Thin water lets the sea tint through, the torn threads are bright.
  let bright: f32 = smoothstep(0.0, 0.3, mass - eaten);
  var col: vec3f = amb * mix(vec3f(0.68, 0.78, 0.84), vec3f(1.22, 1.22, 1.2), bright) + light.rgb * (sun.w * (0.16 + 0.12 * bright + 0.45 * fwd));
  let dist: f32 = max(dot(world.xyz - eye.xyz, view.xyz), 0.0);
  let fd: f32 = eye.w * dist;
  col = mix(col, seaSky(normalize(vec3f(-V.x, 0.0001, -V.z)), sun, light, horizon, zenith), 1.0 - exp(-fd * fd));
  return vec4f(col, alpha);
}`

const glslType = { vec4f: 'vec4', tex: 'sampler2D' }
function glMaterial(sh, u) {
  const uniforms = {}
  for (const k of Object.keys(u)) uniforms['u_' + k] = u[k]
  const own = { corner: 'position', ia: 'iA', ib: 'iB', ic: 'iC' }, seen = { uv: 'vUv', ia: 'vA', ib: 'vB', ic: 'vC', world: 'vW' }
  const declare = (inputs, skip) => inputs.filter(([n]) => !(n in skip)).map(([n, t]) => `uniform ${glslType[t]} u_${n};`).join('\n')
  const call = (name, inputs, map) => `${name}(${inputs.map(([n]) => map[n] ?? 'u_' + n).join(', ')})`
  const pass = 'varying vec2 vUv;\nvarying vec4 vA;\nvarying vec4 vB;\nvarying vec4 vC;\nvarying vec4 vW;\n'
  return new ShaderMaterial({
    name: 'Bow splash (GLSL)', uniforms,
    vertexShader: `${declare(splashVertexInputs, own)}\nattribute vec4 iA;\nattribute vec4 iB;\nattribute vec4 iC;\n${pass}${sh.vertex.glsl}
void main() {
  vUv = position.xy; vA = iA; vB = iB; vC = iC;
  vW = ${call('splashVertex', splashVertexInputs, own)};
  gl_Position = projectionMatrix * viewMatrix * vec4(vW.xyz, 1.0);
}`,
    fragmentShader: `${declare(splashFragmentInputs, seen)}\n${pass}${sh.fragment.glsl}
void main() {
  gl_FragColor = ${call('splashShade', splashFragmentInputs, seen)};
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
  })
}

/**
 * `ocean` is a createOcean result, `bow` a createBowWave result, `wind` the
 * apparent wind [x, z] in m/s. Add `object` to the scene and call
 * `update(seconds, camera, height)` with the drawing height in pixels.
 */
export async function createBowSplash({ ocean, bow, wind = [0, 0], flow = [0, 0], strength = 1 }) {
  if (!ocean?.uniforms || !bow?.events || ![...wind, ...flow, strength].every(Number.isFinite) || strength <= 0) throw new TypeError('Expected an ocean and a bow wave')
  const v4 = (...a) => ({ value: new Vector4(...a) }), { eye, view, sun, light, horizon, zenith, foamTex } = ocean.uniforms
  const u = { eye, view, sun, light, horizon, zenith, foamTex, air: v4(wind[0], 0, wind[1], 0), lens: v4(0, 1000, 1, 0) }
  const sh = { vertex: shaderPair(vertex, flight), fragment: shaderPair(fragment, skyHelpers) }
  const material = ocean.stats.renderer === 'webgpu' ? (await import('./bow-splash-gpu.js')).splashMaterial(sh, u) : glMaterial(sh, u)
  Object.assign(material, { transparent: true, depthWrite: false, blending: NormalBlending, side: DoubleSide })

  const geometry = new InstancedBufferGeometry(), strip = [], index = []
  for (let j = 0; j <= SEGMENTS; j++) {
    strip.push(-1, j / SEGMENTS, 0, 1, j / SEGMENTS, 0)
    if (j < SEGMENTS) { const a = j * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
  }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(strip), 3))
  geometry.setIndex(index)
  const budget = bow.events.length * EACH
  const [ia, ib, ic] = ['iA', 'iB', 'iC'].map(n => {
    const a = new InstancedBufferAttribute(new Float32Array(budget * 4), 4).setUsage(DynamicDrawUsage)
    geometry.setAttribute(n, a)
    return a
  })
  geometry.instanceCount = 0
  const object = new Mesh(geometry, material)
  object.name = 'Bow splash'
  object.frustumCulled = false
  object.renderOrder = 11
  object.visible = false
  const filled = bow.events.map(() => -Infinity)

  // All strands of one slam. Neighbours share a tongue, so the fan has three
  // to five fingers instead of an even fringe.
  function fill(n, e) {
    const key = Math.round(e.seed * 1e6), power = e.strength * strength, root = Math.sqrt(power), knots = e.line.length / FACTS - 1
    const fingers = Array.from({ length: 6 }, (_, f) => .55 + .6 * hash01(key, f, 3)), lean = .3 * (hash01(key, 1, 8) - .5)
    for (let j = 0; j < EACH; j++) {
      const r = k => hash01(key, j, k), drop = j >= STRANDS, veil = j >= STRANDS + DROPS, i = n * EACH + j
      const at = drop ? r(2) : (j + .7 * r(2)) / STRANDS, g = at * 5, f = Math.min(4, Math.floor(g)), w = g - f
      const finger = (fingers[f] + (fingers[f + 1] - fingers[f]) * w * w * (3 - 2 * w)) * (.5 + .5 * Math.sin(Math.PI * Math.min(1, .14 + at * .95)))
      const g2 = Math.min(knots - .001, at * knots), k = Math.floor(g2), m = g2 - k, l = o => e.line[k * FACTS + o] * (1 - m) + e.line[k * FACTS + FACTS + o] * m
      // Weaker slams throw fewer strands, and dry plating throws none.
      const gone = r(1) > (.45 + .7 * power) * Math.sqrt(l(5)) || k + 2 > e.count
      const nx = l(3), nz = l(4), up = (1.5 + 10 * root) * finger * (drop ? .8 + .45 * r(3) : .84 + .24 * r(3)), out = (2.2 + 4.6 * root) * (.75 + .4 * finger) * (.85 + .35 * r(4))
      const fan = (at - .5) * 2 + lean + .25 * (r(5) - .5)
      // One interval late: by then both launch points beside it are known.
      const born = l(6) + e.line[k * FACTS + FACTS + 6] - e.line[k * FACTS + 6] + .05 * r(6) + (drop ? .08 + .12 * r(7) : 0)
      ia.array.set([l(0) + .15 * (r(8) - .5), l(1) - .25, l(2) + .15 * (r(9) - .5), born], i * 4)
      ib.array.set([nx * out + nz * fan * out * .5 * (e.side ? 1 : -1) + flow[0] * .45, up, nz * out - nx * fan * out * .5 * (e.side ? 1 : -1) + flow[1] * .45, r(10) + (veil ? 1 : 0)], i * 4)
      ic.array.set(veil ? [(.8 + .7 * r(11)) * (.5 + .5 * root), .3 + .25 * r(12), gone ? 0 : 1 + .4 * r(13), .34 + .2 * r(14)]
        : drop ? [.035 + .05 * r(11) ** 2, .035 + .05 * r(12), gone ? 0 : .7 + .6 * r(13), .22 + .2 * r(14)]
        : [(.3 + .4 * r(11)) * (.6 + .4 * root), .24 + .2 * r(12), gone ? 0 : (.9 + .4 * r(13)) * (.75 + .3 * root), .07 + .1 * r(14)], i * 4)
    }
    filled[n] = e.start + e.count
  }

  function update(seconds, camera, height = 1080) {
    if (!Number.isFinite(seconds)) throw new RangeError('Invalid splash time')
    let last = 0, touched = false
    bow.events.forEach((e, n) => {
      const age = seconds - e.start
      if (!(age >= -.02 && age < LIFE)) return
      if (filled[n] !== e.start + e.count) { fill(n, e); touched = true }
      last = n + 1
    })
    geometry.instanceCount = last * EACH
    object.visible = last > 0
    if (touched) ia.needsUpdate = ib.needsUpdate = ic.needsUpdate = true
    u.lens.value.set(seconds, .5 * height * (camera?.projectionMatrix.elements[5] ?? 2), .95 * clamp(strength, .5, 1), 0)
  }
  function dispose() { object.removeFromParent(); geometry.dispose(); material.dispose() }
  return { object, update, dispose }
}
