// The water a bow shoulders aside. When the bow drives into a swell, the sea
// beside it rises into one steep, swept-back shoulder, followed by two weaker
// ones. They peel aft, spread and sink back. This is the sea itself: height,
// foam and air are laid over the contact field, so the ocean pass displaces,
// lights and breaks them like any other water and nothing can float on top.
// Steps with the ship simulation, so the picture at a time t only depends on
// the ticks before it.
import { hash01 } from './random.js'

const clamp = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t
// Smooth value noise, 0..1, from a fixed table. It is read per cell.
const N = 64, table = Float32Array.from({ length: N * N }, (_, i) => hash01(i % N, i / N | 0, 5))
function noise(x, y, seed) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  const i0 = i + seed * 7 & N - 1, i1 = i0 + 1 & N - 1, j0 = (j + seed * 13 & N - 1) * N, j1 = (j + 1 + seed * 13 & N - 1) * N
  return mix(mix(table[j0 + i0], table[j0 + i1], u), mix(table[j1 + i0], table[j1 + i1], u), v)
}

// Delay (s), size, and length (m) of the shoulder and the two that follow.
const PULSES = [[0, 1, 11], [.55, .58, 8], [1.1, .4, 6]]
const LIFE = 2.2, EVENTS = 6, SPAN = 27, WIDE = 13

/**
 * `sim` is a createShipSimulation result. Call `update(seconds, ahead)` for a
 * frame before `ocean.uploadField()`. Scenes that restore a simulation
 * checkpoint take one here too. `wash` is the foam a steady passage leaves
 * along the forward part of the hull.
 */
export function createBowWave({ sim, height = 2, reach = 4.4, wash = .95 }) {
  if (!sim?.contact?.data || !sim.field?.overlay || !(height > 0) || !(reach > 0) || !(wash >= 0)) throw new TypeError('Expected a ship simulation')
  const { form, ring, hull, contact, spray, field } = sim, { plan } = form, c = contact.data
  const sides = [-1, 1].map(s => ring.map((p, i) => i).filter(i => ring[i].side === s).sort((a, b) => ring[b].x - ring[a].x))
  const events = Array.from({ length: EVENTS }, () => ({ side: 0, start: -Infinity, strength: 0, seed: 0 }))
  const state = { cursor: 0, last: [-Infinity, -Infinity], was: [0, 0] }
  const over = field.overlay(), active = Array.from({ length: EVENTS * PULSES.length }, () => ({}))

  // Immersion of the waterline at body station x, between the contact points.
  function immersion(q, x) {
    const list = sides[q]
    let k = 1
    while (k < list.length - 1 && ring[list[k]].x > x) k++
    const a = list[k - 1], b = list[k]
    return mix(c.immersion[a], c.immersion[b], clamp((ring[a].x - x) / (ring[a].x - ring[b].x), 0, 1))
  }

  // Size and place of one pulse at age a (s); false when it is not there.
  function pulse(e, k, t, o) {
    const [delay, size, length] = PULSES[k], a = t - e.start - delay
    if (a <= 0 || a >= LIFE) return false
    const root = Math.sqrt(size)
    o.side = e.side; o.seed = Math.floor(e.seed * 4096) + k
    o.size = size * e.strength
    o.height = height * o.size * ss(0, .32, a) * (1 - ss(.65, LIFE, a))
    // Unrolls from the stem first, then lets go of it and runs aft.
    o.length = length * (.45 + .55 * ss(0, .6, a))
    o.start = -.6 + .5 * a + 3.6 * Math.max(0, a - .35) ** 1.2
    o.gap = .35 + 1.5 * root * ss(.3, 1.8, a)
    o.reach = reach * root * (.5 + .5 * ss(0, .9, a))
    o.left = 1 - ss(.9, LIFE, a)
    o.born = ss(0, .25, a)
    return true
  }
  // Where the crest of a pulse runs: distance from the plating at 0..1 along it.
  const crest = (o, u) => o.gap + o.reach * (.1 + .9 * u)

  const pw = [0, 0, 0], carry = [0, 0], now = {}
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
    for (const e of events) for (let k = 0; k < PULSES.length; k++) if (pulse(e, k, t, now)) {
      const a = t - e.start - PULSES[k][0], side = e.side ? 1 : -1
      const at = (u, out, y) => {
        const x = plan.half - now.start - now.length * u
        hull.point(x, immersion(e.side, x) + y, side * (plan.halfBreadth(clamp(x, -plan.half, plan.half)) + crest(now, u) + out), pw)
        return ss(form.keel(x) + .1, form.keel(x) + .9, immersion(e.side, x))
      }
      // The breaking crest leaves foam that the passing water then carries.
      if (a > .3 && a < 1.7) for (const u of [.3, .45, .6, .75]) {
        const torn = ss(.35, .6, noise(now.start + now.length * u, a * 1.5, now.seed))
        const wet = at(u, .4, 0) * torn
        field.splat(pw[0], pw[2], 0, .05 * now.size * wet, .03 * now.size * wet, 0, side * Math.cos(hull.state.yaw) * .8)
      }
      // Few drops, thrown from the crest in families that share one path.
      const beat = Math.round(a * 60)
      if (k < 2 && (beat === 14 || beat === 26 || (beat === 38 && !k))) {
        const wet = at(.34 + .16 * hash01(sim.tick, k, 17), .1, now.height * .9)
        carry[0] = sim.flow[0] * .9; carry[1] = sim.flow[1] * .9
        if (wet > .5) spray.emit({ x: pw[0], y: pw[1], z: pw[2], nx: hull.state.yaw ? side * Math.sin(hull.state.yaw) : 0, nz: side * Math.cos(hull.state.yaw),
          speed: 3.1 * Math.sqrt(now.size), count: k ? 6 : 10, spread: .22, mist: .05, carry, scale: .13, width: 1.8 })
      }
    }
  }
  const off = sim.onTick(tick)

  // Immersion along both sides, every metre from the stem, read once a frame.
  const breadth = Float32Array.from({ length: SPAN * 8 + 1 }, (_, i) => plan.halfBreadth(Math.max(-plan.half, plan.half - i / 8)))
  const wetness = new Float32Array((SPAN + 1) * 2)
  function update(t, ahead = 0, drift = ahead) {
    let m = 0
    for (const e of events) for (let k = 0; k < PULSES.length; k++) if (pulse(e, k, t, active[m])) m++
    for (let q = 0; q < 2; q++) for (let i = 0; i <= SPAN; i++) {
      const x = plan.half - i
      wetness[q * (SPAN + 1) + i] = ss(form.keel(x) + .1, form.keel(x) + .9, immersion(q, x)) * (1 - ss(20, SPAN, i))
    }
    const { lift, foam, air } = over, { columns, rows, cell } = field
    over.clear()
    const rect = field.rect(), ox = rect[0] + sim.flow[0] * drift + .5 * cell, oz = rect[1] + sim.flow[1] * drift + .5 * cell
    const o = hull.point(0, 0, 0, pw), cy = Math.cos(hull.state.yaw), sy = Math.sin(hull.state.yaw)
    const mid = plan.half - SPAN / 2, cx = o[0] + cy * mid, cz = o[2] - sy * mid
    const bx = Math.abs(cy) * (SPAN / 2 + 2) + Math.abs(sy) * WIDE, bz = Math.abs(sy) * (SPAN / 2 + 2) + Math.abs(cy) * WIDE
    const i0 = Math.max(0, Math.floor((cx - bx - ox) / cell)), i1 = Math.min(columns - 1, Math.ceil((cx + bx - ox) / cell))
    const j0 = Math.max(0, Math.floor((cz - bz - oz) / cell)), j1 = Math.min(rows - 1, Math.ceil((cz + bz - oz) / cell))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = ox + i * cell - o[0], dz = oz + j * cell - o[2]
      const x = cy * dx - sy * dz, z = sy * dx + cy * dz, s = plan.half - x, q = z > 0 ? 1 : 0
      if (s < -2 || s > SPAN) continue
      const side = Math.abs(z) - breadth[Math.max(0, Math.round(s * 8))]
      // Just under the plating the sea keeps the height it has beside it.
      if (side < -1.2) continue
      const d = s < 0 ? Math.sqrt(Math.max(0, side) ** 2 + s * s) : Math.max(0, side)
      const w = clamp(s, 0, SPAN - .001), wi = Math.floor(w), wet = mix(wetness[q * (SPAN + 1) + wi], wetness[q * (SPAN + 1) + wi + 1], w - wi)
      if (wet <= 0 || d > WIDE - 5.2) continue
      let h = 0, f = 0, a = 0
      for (let n = 0; n < m; n++) {
        const p = active[n], u = (s - p.start) / p.length
        if (p.side !== q || u <= 0 || u >= 1 || d - crest(p, u) > 6) continue
        const along = s - p.start * .5
        const body = ss(0, .34, u) * (1 - ss(.36, 1, u)) * p.height * (.84 + .32 * noise(along * .45, 3, p.seed))
        // Uneven tongues push the steep front out and hold it back.
        const e = d - crest(p, u) - .9 * (noise(along * .62, p.start * .25, p.seed + 7) - .5)
        // A steep front on a broad foot outside, a long easy back inside.
        const front = e > 0 ? .62 * (1 - ss(0, 1.5, e)) + .38 * Math.exp(-e * e / 9) : mix(1, .45 * p.left + .1, ss(0, crest(p, u) + .8, -e))
        h = Math.max(h, body * front) + .25 * Math.min(h, body * front)
        const force = ss(.05, .75, body / height) * p.born, rip = noise(along * .85 - e * .5, e * .7 + p.start * .4, p.seed + 19)
        const lip = Math.exp(-(((e - .15) / .55) ** 2)) * ss(.38, .58, rip)
        const foot = .62 * Math.exp(-(((e - 1.9) / 1) ** 2)) * ss(.42, .7, 1 - rip)
        const trail = e < 0 ? .4 * ss(.5, .8, rip) * Math.exp(e / 2.2) : 0
        f += force * (1.35 * lip + foot + trail)
        a += force * .62 * (e > 0 ? 1 - ss(.6, 2.6, e) : Math.exp(e / 1.6))
      }
      lift[j * columns + i] = h * wet; foam[j * columns + i] = f * wet; air[j * columns + i] = a * wet
      if (wash) {
        // Steady passage: a low, torn band that widens aft and ends amidships.
        const lane = (d - .5 - .11 * Math.max(0, s)) / (.8 + .045 * Math.max(0, s))
        if (Math.abs(lane) < 2.2) {
          const flow = s - 2.6 * t, rip = noise(flow * .42 + q * 31, d * .8, 5)
          foam[j * columns + i] += wash * wet * Math.exp(-lane * lane) * ss(0, 2.5, s) * (1 - ss(15, 23, s)) * ss(.36, .66, rip)
        }
      }
    }
    field.touch()
    return m
  }
  function checkpoint() {
    const saved = events.map(e => ({ ...e })), { cursor } = state, last = [...state.last], was = [...state.was]
    return () => {
      events.forEach((e, i) => Object.assign(e, saved[i]))
      Object.assign(state, { cursor, last: [...last], was: [...was] })
    }
  }
  function dispose() { off(); over.clear(); field.touch() }
  return { events, update, checkpoint, dispose }
}
