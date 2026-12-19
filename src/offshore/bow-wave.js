// The water a bow shoulders aside, drawn as a body rather than as particles.
// When the bow drives into a swell it throws one thick, swept-back wedge,
// followed by two weaker scallops. Each is a curled sheet that climbs the
// plating, leans outward, peels aft and lets go of the hull while it breaks
// up. Between swells there is nothing. Steps with the ship simulation, so
// the picture at a time t only depends on the ticks before it.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial } from 'three'
import { shaderPair } from './dialect.js'
import { skyHelpers } from './ocean-shader.js'
import { hash01 } from './random.js'

const clamp = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t

// Delay (s), size, and length (m) of the wedge and its two scallops.
const PULSES = [[0, 1, 10.5], [.5, .56, 6.4], [1, .36, 4.4]]
const LIFE = 2, ALONG = 40, ACROSS = 17, EVENTS = 6, MAX = EVENTS * PULSES.length

// Section from the plating over the crest and lip down to the toe, as
// (reach, height): first thrown and curled, then slumped.
const CURL = [[0,.22],[.10,.55],[.30,.88],[.55,1],[.80,.93],[1,.68],[.93,.50],[.86,.30],[.98,.06],[1.3,-.14]]
const SLUMP = [[-.1,-.1],[.14,.20],[.36,.46],[.62,.60],[.86,.52],[1.06,.34],[1.14,.20],[1.22,.08],[1.32,-.02],[1.5,-.12]]
// Catmull-Rom through the points, resampled once for the fixed grid.
function section(points) {
  const out = []
  for (let j = 0; j < ACROSS; j++) {
    const f = j / (ACROSS - 1) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(f)), t = f - i
    const p = k => points[clamp(i + k, 0, points.length - 1)]
    out.push([0, 1].map(c => { const a = p(-1)[c], b = p(0)[c], d = p(1)[c], e = p(2)[c]
      return b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))) }))
  }
  return out
}
const curl = section(CURL), slump = section(SLUMP)

const inputs = [['world', 'vec3f'], ['normal', 'vec3f'], ['shape', 'vec4f'], ['eye', 'vec4f'], ['view', 'vec4f'],
  ['sun', 'vec4f'], ['light', 'vec4f'], ['horizon', 'vec4f'], ['zenith', 'vec4f'], ['foamTex', 'tex']]
// shape = metres along the sheet, 0..1 across it, body left (1 whole, 0 gone), taper of both ends.
const entry = `fn bowWaveShade(${inputs.map(([n, t]) => t === 'tex' ? `TEX(${n})` : `${n}: ${t}`).join(', ')}) -> vec4f {
  let V: vec3f = normalize(eye.xyz - world);
  var n: vec3f = normalize(normal);
  n = n * (step(0.0, dot(n, V)) * 2.0 - 1.0);
  // Broad folds run over the crest and lag aft. Nothing finer than a hand.
  let st: vec2f = vec2f(shape.x * 0.17 - shape.y * 0.62, shape.y * 0.36 + shape.x * 0.05);
  let lod: f32 = max(1.6, log2(max(length(fwidth(st)) * 256.0, 1.0)));
  let a: vec4f = SAMPLE(foamTex, st, lod);
  let b: vec4f = SAMPLE(foamTex, st * vec2f(0.37, 0.43) + vec2f(0.31, 0.17), lod);
  let grain: f32 = clamp((0.66 * a.z + 0.34 * b.z - 0.5) * 2.7 + 0.5, 0.0, 1.0);
  let fine: f32 = SAMPLE(foamTex, st * vec2f(2.7, 2.1) + vec2f(0.71, 0.43), max(1.0, lod + 1.2)).z - 0.5;
  // Foam gathers on the lip and at the toe. The face between stays water.
  let lip: f32 = smoothstep(0.20, 0.56, shape.y) * (1.0 - smoothstep(0.57, 0.68, shape.y));
  let toe: f32 = smoothstep(0.76, 0.95, shape.y);
  let broken: f32 = 1.0 - shape.z;
  let cover: f32 = clamp(0.08 + 0.72 * lip * lip + (0.22 + 0.62 * b.w) * toe + 0.24 * broken, 0.0, 1.0);
  let foam: f32 = smoothstep(-0.16, 0.36, cover - grain * 0.84 + fine * 0.5);
  let hollow: f32 = 1.0 - 0.5 * smoothstep(0.54, 0.68, shape.y) * (1.0 - smoothstep(0.78, 0.98, shape.y)) * shape.z;

  let skyAmb: vec3f = (zenith.rgb * 0.62 + horizon.rgb * 0.38) * light.w;
  let sunRad: vec3f = light.rgb * sun.w;
  let up: f32 = n.y * 0.5 + 0.5;
  let F: f32 = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0);
  let R: vec3f = reflect(-V, n);
  let mirror: vec3f = seaSky(normalize(vec3f(R.x, max(R.y, 0.02), R.z)), sun, light, horizon, zenith);
  let water: vec3f = (skyAmb * vec3f(0.075, 0.115, 0.14) * (0.25 + 1.0 * up) + vec3f(0.008, 0.026, 0.033) * lip + mirror * F * 0.7) * hollow;
  let froth: vec3f = vec3f(0.80, 0.86, 0.89) * (skyAmb * (0.34 + 0.72 * up * up) + sunRad * max(dot(n, sun.xyz), 0.0) * 0.42) * hollow * (0.80 + 0.26 * grain);
  var col: vec3f = mix(water, froth, foam * 0.93);

  // Tear from the ends and the edges inward, in pieces, never as one fade.
  let edge: f32 = smoothstep(0.0, 0.24, shape.y) * (1.0 - smoothstep(0.84, 1.0, shape.y));
  let body: f32 = min(shape.w, edge) * (0.25 + 0.75 * shape.z) * smoothstep(0.0, 0.35, shape.z);
  let alpha: f32 = smoothstep(0.0, 0.42, body * 1.45 - (grain + fine * 0.8) * (0.5 + 0.5 * broken));

  let dist: f32 = max(dot(world - eye.xyz, view.xyz), 0.0);
  let fd: f32 = eye.w * dist;
  col = mix(col, seaSky(normalize(vec3f(-V.x, 0.0001, -V.z)), sun, light, horizon, zenith), 1.0 - exp(-fd * fd));
  if (alpha < 0.03) {
    discard;
  }
  return vec4f(col, alpha);
}`

/**
 * `sim` is a createShipSimulation result, `ocean` the createOcean it feeds.
 * Add `object` to the scene and call `update(seconds, ahead)` after
 * `ocean.update()`. Scenes that restore a simulation checkpoint take one here too.
 */
export async function createBowWave({ renderer, ocean, sim, height = 2.5, reach = 4 }) {
  if (!sim?.contact?.data || !ocean?.uniforms || !(height > 0) || !(reach > 0)) throw new TypeError('Expected a ship simulation and its ocean')
  const { form, ring, hull, contact, spray, field } = sim, { plan } = form, c = contact.data
  const sides = [-1, 1].map(s => ring.map((p, i) => i).filter(i => ring[i].side === s).sort((a, b) => ring[b].x - ring[a].x))
  const events = Array.from({ length: EVENTS }, () => ({ side: 0, start: -Infinity, strength: 0, seed: 0 }))
  const state = { cursor: 0, last: [-Infinity, -Infinity], was: [0, 0] }

  const shader = shaderPair(entry, skyHelpers)
  let material
  if (renderer.isWebGPURenderer) material = (await import('./ocean-gpu.js')).gpuSheet(shader, inputs, ocean.uniforms)
  else {
    const uniforms = {}
    for (const [n] of inputs.slice(3)) uniforms['u_' + n] = ocean.uniforms[n]
    material = new ShaderMaterial({ uniforms,
      vertexShader: 'attribute vec4 shape;varying vec3 vWorld;varying vec3 vNormal2;varying vec4 vShape;void main(){vWorld=position;vNormal2=normal;vShape=shape;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `${inputs.slice(3).map(([n, t]) => `uniform ${t === 'tex' ? 'sampler2D' : 'vec4'} u_${n};`).join('\n')}
varying vec3 vWorld;varying vec3 vNormal2;varying vec4 vShape;
${shader.glsl}
void main(){gl_FragColor=bowWaveShade(vWorld,vNormal2,vShape,${inputs.slice(3).map(([n]) => 'u_' + n).join(',')});
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })
  }
  // Depth is written so that the lip covers its own face in any draw order.
  Object.assign(material, { name: 'Offshore bow wave', transparent: true, depthWrite: true, side: DoubleSide })

  const count = MAX * ALONG * ACROSS
  const position = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  const normal = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage)
  const shape = new BufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage)
  const index = []
  for (let m = 0; m < MAX; m++) for (let i = 0; i < ALONG - 1; i++) for (let j = 0; j < ACROSS - 1; j++) {
    const a = (m * ALONG + i) * ACROSS + j, b = a + ACROSS
    index.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', position); geometry.setAttribute('normal', normal); geometry.setAttribute('shape', shape)
  geometry.setIndex(index)
  const object = new Mesh(geometry, material)
  object.name = 'Offshore bow wave'; object.frustumCulled = false; object.renderOrder = 5; object.visible = false

  // Waterline state at body station x, between the contact points.
  const at = { im: 0, nx: 0, nz: 0 }
  function station(q, x, ahead) {
    const list = sides[q]
    let k = 1
    while (k < list.length - 1 && ring[list[k]].x > x) k++
    const a = list[k - 1], b = list[k], f = clamp((ring[a].x - x) / (ring[a].x - ring[b].x), 0, 1)
    at.im = mix(c.immersion[a] + c.rise[a] * ahead, c.immersion[b] + c.rise[b] * ahead, f)
    at.nx = mix(c.nx[a], c.nx[b], f); at.nz = mix(c.nz[a], c.nz[b], f)
    const l = Math.hypot(at.nx, at.nz) || 1
    at.nx /= l; at.nz /= l
    return at
  }

  // Size and place of one pulse at age a (s); false when it is not there.
  const now = {}
  function pulse(e, k, t) {
    const [delay, size, length] = PULSES[k], a = t - e.start - delay
    if (a <= 0 || a >= LIFE) return false
    const grow = ss(0, .3, a), fall = ss(.6, 1.5, a)
    now.size = size * e.strength
    now.fall = fall
    now.height = height * now.size * grow * (1 - .62 * fall)
    now.reach = reach * Math.sqrt(size) * (.45 + .55 * e.strength) * (.4 + .6 * ss(0, .9, a))
    now.gap = 1.5 * Math.sqrt(size) * ss(.4, 1.7, a)
    // Unrolls from the stem first, then lets go of it and runs aft.
    now.length = length * (.4 + .6 * ss(0, .55, a))
    now.start = -.3 + .5 * a + 4 * Math.max(0, a - .35) ** 1.25
    now.left = 1 - ss(.75, 1.85, a)
    return true
  }
  const profile = u => ss(0, .42, u) * (1 - ss(.38, 1.02, u))

  const skin = [0, 0, 0]
  // World point of pulse `now`: u along it (bow to aft), (o, h) its section.
  function place(q, u, o, h, lift, ahead, out) {
    const aft = now.start + now.length * u + .5 * now.reach * o * (.3 + u)
    const x = plan.half - aft
    station(q, x, ahead)
    const side = q ? 1 : -1
    // Where the forefoot hangs clear of the sea there is nothing to push.
    const wet = ss(form.keel(x) + .1, form.keel(x) + .9, at.im) * (1 - ss(19, 27, aft))
    const off = now.gap * (.25 + u) + now.reach * (.22 + .88 * u) * o
    const y = at.im + h * now.height * lift * wet - .12 - .3 * (1 - ss(0, .3, lift))
    const cut = clamp(y, 0, form.sheer(x))
    hull.point(x + form.rake(x) * cut / form.sheer(x), y, side * form.breadth(x, cut), skin)
    out[0] = skin[0] + at.nx * off; out[1] = skin[1]; out[2] = skin[2] + at.nz * off
    return wet
  }

  const pw = [0, 0, 0], carry = [0, 0]
  function tick(event) {
    if (event === 'reset') {
      for (const e of events) e.start = -Infinity
      state.cursor = 0; state.last.fill(-Infinity); state.was.fill(0)
      return
    }
    const t = sim.time
    for (let q = 0; q < 2; q++) {
      let hit = 0
      for (const i of sides[q]) {
        if (ring[i].x < plan.half * .35) break
        if (c.immersion[i] > form.keel(ring[i].x) + .4) hit = Math.max(hit, c.impact[i])
      }
      // One gesture per swell: the next waits until this one has run out.
      if (hit > 1.15 && hit > state.was[q] && t - state.last[q] > 3) {
        state.last[q] = t
        Object.assign(events[state.cursor], { side: q, start: t, strength: .55, seed: hash01(sim.tick, q, 91) })
        state.cursor = (state.cursor + 1) % EVENTS
      }
      state.was[q] = hit
      for (const e of events) if (e.side === q && t - e.start < .45) e.strength += (clamp(.35 + .33 * hit, .6, 1.1) - e.strength) * .12
    }
    for (const e of events) for (let k = 0; k < PULSES.length; k++) if (pulse(e, k, t)) {
      const a = t - e.start - PULSES[k][0]
      // The plunging toe leaves the foam that the passing water then carries.
      if (a > .25 && a < 1.3) for (const u of [.4, .6, .8]) {
        const wet = place(e.side, u, 1.1, 0, 1, 0, pw)
        field.splat(pw[0], pw[2], 0, .020 * now.size * wet, .024 * now.size * wet, at.nx * 1.2, at.nz * 1.2)
      }
      // Few drops, thrown from the lip in families that share one path.
      const beat = Math.round(a * 60)
      if (k < 2 && (beat === 14 || beat === 26 || (beat === 38 && !k))) {
        const u = .42 + .16 * hash01(sim.tick, k, 17), wet = place(e.side, u, .9, .85, 1, 0, pw)
        carry[0] = sim.flow[0] * .9; carry[1] = sim.flow[1] * .9
        if (wet > .5) spray.emit({ x: pw[0], y: pw[1], z: pw[2], nx: at.nx, nz: at.nz, speed: 3.1 * Math.sqrt(now.size), count: k ? 6 : 10,
          spread: .22, mist: .05, carry, scale: .13, width: 1.8 })
      }
    }
  }
  const off = sim.onTick(tick)

  const corner = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]
  const p = [0, 0, 0], levels = new Float32Array(6)
  function update(t, ahead = 0) {
    let m = 0
    const P = position.array, N = normal.array, S = shape.array
    for (const e of events) for (let k = 0; k < PULSES.length; k++) {
      if (!pulse(e, k, t)) continue
      // The sea rises or falls away from the plating: read it at the toe.
      for (let i = 0; i < levels.length; i++) {
        place(e.side, i / (levels.length - 1), .8, 0, 0, ahead, p)
        levels[i] = clamp(ocean.heightAt(p[0], p[2], t) - p[1], -1.5, 1.5)
      }
      const first = m++ * ALONG * ACROSS
      for (let i = 0; i < ALONG; i++) {
        const u = i / (ALONG - 1), f = u * (levels.length - 1), l = Math.min(levels.length - 2, Math.floor(f))
        const water = mix(levels[l], levels[l + 1], f - l)
        // Uneven shoulders, so that no two lips are the same.
        const lift = profile(u) * (1 + .13 * Math.sin(u * 11 + e.seed * 40) + .07 * Math.sin(u * 23 + e.seed * 90))
        const ends = ss(0, .3, u) * (1 - ss(.5, 1, u)) * ss(.1, .6, profile(u) * now.height)
        // Reach and height enter a place almost linearly, so four corners of
        // the section carry the whole row instead of a hull lookup per vertex.
        const wetA = place(e.side, u, 0, 0, lift, ahead, corner[0]), wetB = place(e.side, u, 1.3, 0, lift, ahead, corner[1])
        place(e.side, u, 0, 1, lift, ahead, corner[2]); place(e.side, u, 1.3, 1, lift, ahead, corner[3])
        const offA = now.gap * (.25 + u), offB = now.reach * (.22 + .88 * u)
        for (let j = 0; j < ACROSS; j++) {
          const o = mix(curl[j][0], slump[j][0], now.fall), h = mix(curl[j][1], slump[j][1], now.fall)
          // Broad slanted folds give the skin a light and a dark side, and
          // make the lip advance in tongues.
          const s = u * now.length - o * 2.6 + e.seed * 30, over = ss(.1, .5, h)
          const fold = Math.sin(s * 1.7 + Math.sin(s * .9)) * .5 + Math.sin(s * 4.1 + 1.7 * Math.sin(s * 1.3)) * .5
          const oo = o * (1 + .09 * fold * over), a = oo / 1.3, b = h + .075 * fold * over, wet = clamp(mix(wetA, wetB, a), 0, 1)
          const v = first + i * ACROSS + j
          for (let n = 0; n < 3; n++) P[v * 3 + n] = mix(mix(corner[0][n], corner[1][n], a), mix(corner[2][n], corner[3][n], a), b)
          P[v * 3 + 1] += water * clamp((offA + offB * oo) / 2, 0, 1)
          S[v * 4] = u * now.length + e.seed * 50 + k * 13; S[v * 4 + 1] = j / (ACROSS - 1)
          S[v * 4 + 2] = now.left; S[v * 4 + 3] = ends * wet
        }
      }
      for (let i = 0; i < ALONG; i++) for (let j = 0; j < ACROSS; j++) {
        const v = first + i * ACROSS + j
        const a = (i ? v - ACROSS : v) * 3, b = (i < ALONG - 1 ? v + ACROSS : v) * 3
        const d = (j ? v - 1 : v) * 3, g = (j < ACROSS - 1 ? v + 1 : v) * 3
        const ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2]
        const bx = P[g] - P[d], by = P[g + 1] - P[d + 1], bz = P[g + 2] - P[d + 2]
        const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, r = 1 / (Math.hypot(x, y, z) || 1)
        N[v * 3] = x * r; N[v * 3 + 1] = y * r; N[v * 3 + 2] = z * r
      }
    }
    object.visible = m > 0
    geometry.setDrawRange(0, m * (ALONG - 1) * (ACROSS - 1) * 6)
    if (m) for (const a of [position, normal, shape]) {
      a.clearUpdateRanges(); a.addUpdateRange(0, m * ALONG * ACROSS * a.itemSize); a.needsUpdate = true
    }
    return m
  }
  function checkpoint() {
    const saved = events.map(e => ({ ...e })), { cursor } = state, last = [...state.last], was = [...state.was]
    return () => {
      events.forEach((e, i) => Object.assign(e, saved[i]))
      Object.assign(state, { cursor, last: [...last], was: [...was] })
    }
  }
  function dispose() { off(); object.removeFromParent(); geometry.dispose(); material.dispose() }
  return { object, events, update, checkpoint, dispose }
}
