import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, DataUtils, Mesh, Vector4 } from 'three'
import { surveySolids } from '../src/lagoon/receivers.js'
import { createFFT } from '../src/lagoon/fft.js'
import { createSea, sampleGrid } from '../src/lagoon/sea.js'
import { createCaustics } from '../src/lagoon/caustics.js'
import { createMeter, layerMix, sphereShadow } from '../src/lagoon/meter.js'
import { criticalAngle, fresnel, inscatter, ior, lagoonWater, lagoonSky, refract, segment, sunBelow, swellMatrix, displacement } from '../src/lagoon/optics.js'
import { glslSources } from '../src/lagoon/shader-glsl.js'
import { wgslSources, groundWGSL, compositeWGSL } from '../src/lagoon/shader-wgsl.js'
import { landElevation, lagoonInputs } from '../src/lagoon/inputs.js'
import { basePose, createRig, crossHeight, crossPeriod, lagoonViews } from '../demo/lagoon/rig.js'
import { createSite } from '../demo/lagoon/site.js'

// R04: lagoon under water. Metres, seconds, Y up.
const frames = [0, 1, 2.4, 3.7, 5.2, 7.3]
const sun = sunBelow([-.3, .85, .42])
const sea = createSea({ seed: 6138 })
const focus = createCaustics(sea, sun)
const site = createSite(6138)

test('the FFT synthesises single modes exactly', () => {
  const n = 16, fft = createFFT(n), re = new Float64Array(n * n), im = new Float64Array(n * n)
  re[3 + 2 * n] = 1
  fft.grid(re, im)
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++)
    assert.ok(Math.abs(re[x + z * n] - Math.cos(2 * Math.PI * (3 * x + 2 * z) / n)) < 1e-12)
  assert.throws(() => createFFT(12), RangeError)
})

test('the wave field is the engine spectrum, deterministic and exactly periodic', () => {
  const other = createSea({ seed: 6138 })
  sea.update(2.4); other.update(7.3); other.update(2.4)
  assert.deepEqual(Array.from(other.ripple.height), Array.from(sea.ripple.height), 'no history dependence')
  const a = Float32Array.from(sea.swell.height)
  other.update(2.4 + sea.period)
  let diff = 0
  for (let i = 0; i < a.length; i++) diff = Math.max(diff, Math.abs(a[i] - other.swell.height[i]))
  assert.ok(diff < 1e-6, 'period ' + sea.period + ' s')
  sea.update(0)
  const b = Float32Array.from(sea.ripple.height)
  sea.update(1)
  let moved = 0, slope = 0
  for (let i = 0; i < b.length; i++) {
    moved = Math.max(moved, Math.abs(b[i] - sea.ripple.height[i]))
    slope += sea.ripple.slopeX[i] ** 2 + sea.ripple.slopeZ[i] ** 2
  }
  slope = Math.sqrt(slope / b.length)
  assert.ok(moved > 1e-3, 'the ripples travel')
  assert.ok(slope > .02 && slope < .2, 'ripple rms slope ' + slope)
  assert.ok(sea.bound > .005 && sea.bound < .25, 'surface excursion ' + sea.bound + ' m')
  assert.ok(sea.ripple.modes > 1000 && sea.swell.modes > 50)
  assert.throws(() => createSea({ seed: -1 }), RangeError)
  // CPU sampling uses the texel convention of the GPU grids.
  const g = sea.ripple
  assert.equal(sampleGrid(g.height, g.size, 5, 7), g.height[5 + 7 * g.size])
  assert.ok(Math.abs(sea.sample(g.spacing * 5, g.spacing * 7).height - g.height[5 + 7 * g.size] -
    sampleGrid(sea.swell.height, sea.swell.size, 5 * g.spacing / sea.swell.spacing, 7 * g.spacing / sea.swell.spacing)) < 1e-6)
})

test('Snell, Fresnel and total internal reflection', () => {
  const sa = Math.hypot(sun.air[0], sun.air[2]), sw = Math.hypot(sun.water[0], sun.water[2])
  assert.ok(Math.abs(sa - ior * sw) < 1e-9, 'sin θa = n sin θw')
  assert.ok(Math.abs(criticalAngle * 180 / Math.PI - 48.6) < .05)
  assert.ok(Math.abs(fresnel(1, 1 / ior) - .0204) < 5e-4)
  assert.equal(fresnel(Math.cos(criticalAngle + .01), ior), 1)
  assert.ok(fresnel(Math.cos(criticalAngle - .01), ior) < 1)
  assert.equal(refract([.8, .6, 0], [0, -1, 0], ior), null, 'outside Snell’s window the underside is a mirror')
  assert.ok(sun.transmittance > .95 && sun.transmittance < .99)
  // The linear swell response matches the exact refraction for small slopes.
  const m = swellMatrix(sun), d = displacement(sun, .01, -.006)
  assert.ok(Math.abs(d[0] - (m[0] * .01 - m[1] * .006)) < 2e-4 && Math.abs(d[1] - (m[2] * .01 - m[3] * .006)) < 2e-4)
  // A level sun would bend by 1 - 1/n = 0.25 per unit slope; an oblique one more.
  assert.ok(m[0] > .2 && m[0] < .6 && m[3] > .2 && m[3] < .6, 'swell response ' + m.map(v => v.toFixed(3)))
})

test('scattering along the optical path matches numeric integration', () => {
  const d = [.3, -.2, -.93], l = Math.hypot(...d), dir = d.map(v => v / l), z = 1.1, length = 7.5
  const { radiance, transmittance } = inscatter(z, dir, length, sun)
  const steps = 6000, w = lagoonWater, g = w.anisotropy
  const cs = dir[0] * sun.water[0] + dir[1] * sun.water[1] + dir[2] * sun.water[2]
  const hg = (1 - g * g) / (4 * Math.PI * (1 + g * g - 2 * g * cs) ** 1.5)
  const phase = .45 / (4 * Math.PI) + .55 * hg
  for (let c = 0; c < 3; c++) {
    let single = 0, multi = 0
    const a = w.absorption[c], b = w.scattering, k = w.diffuse[c]
    // Single scattering of the beam at each depth; the multiply scattered
    // field starts from the local light at z and decays with Kd.
    const start = lagoonSky.ambient[c] * .92 * Math.exp(-k * z) + lagoonSky.sun[c] * lagoonSky.irradiance * sun.beam * Math.exp(-k * z / sun.cosWater) * sun.cosWater
    for (let i = 0; i < steps; i++) {
      const s = (i + .5) * length / steps, depth = z - dir[1] * s
      const beam = lagoonSky.sun[c] * lagoonSky.irradiance * sun.beam * Math.exp(-k * depth / sun.cosWater)
      single += beam * phase * Math.exp(-(a + b) * s) * length / steps
      multi += start * Math.exp(-k * (depth - z)) * (.5 / Math.PI) * Math.exp(-(a + b * (1 - g)) * s) * length / steps
    }
    const numeric = b * single + (b - b * g) * multi
    assert.ok(Math.abs(radiance[c] - numeric) / numeric < 2e-3, 'channel ' + c)
    assert.ok(Math.abs(transmittance[c] - Math.exp(-(w.absorption[c] + w.scattering) * length)) < 1e-12)
  }
  // Water colour: red is lost first, the far veil is blue-green.
  const far = inscatter(1, [1, 0, 0], 1e4, sun).radiance
  assert.ok(far[2] > far[1] && far[1] > 3 * far[0], 'turquoise veil ' + far.map(v => v.toFixed(3)))
  assert.ok(segment(-5, 2) > 0 && Number.isFinite(segment(0, 1e5)))
})

test('photon mesh caustics conserve energy, focus with depth and stay bounded', () => {
  sea.update(2.4)
  focus.update()
  const contrast = []
  for (let k = 0; k < 3; k++) {
    const mean = focus.mean(k, 96)
    assert.ok(Math.abs(mean - 1) < .04,'layer ' + k + ' mean irradiance ' + mean)
    let sum = 0, peak = 0
    for (let i = 0; i < 2000; i++) {
      const v = focus.irradiance(k, (i * .618034 % 1) * focus.length, (i * .754878 % 1) * focus.length)
      sum += (v - 1) ** 2; peak = Math.max(peak, v)
    }
    contrast.push(Math.sqrt(sum / 2000))
    assert.ok(peak < 3 * (1 + 7) * focus.layers[k].scale, 'energy capped')
  }
  assert.ok(contrast[0] > .05 && contrast[1] > contrast[0] * .9, 'filaments sharpen with depth ' + contrast.map(v => v.toFixed(3)))
  assert.ok(contrast[1] < 1.6, 'no blown-out lattice')
  // The windowed lookup equals a full scan of every drawn triangle.
  const u = 2.31, v = 4.07, layer = focus.layers[1], P = layer.position, I = layer.intensity, side = focus.side
  let full = 0
  for (let j = 0; j < side - 1; j++) for (let i = 0; i < side - 1; i++) {
    const a = i + j * side
    for (const [p, q, r] of [[a, a + 1, a + side + 1], [a, a + side + 1, a + side]]) {
      const x0 = P[3 * p], y0 = P[3 * p + 1], x1 = P[3 * q], y1 = P[3 * q + 1], x2 = P[3 * r], y2 = P[3 * r + 1]
      const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
      if (!d) continue
      const l0 = ((y1 - y2) * (u - x2) + (x2 - x1) * (v - y2)) / d, l1 = ((y2 - y0) * (u - x2) + (x0 - x2) * (v - y2)) / d
      if (l0 >= 0 && l1 >= 0 && 1 - l0 - l1 >= 0) full += l0 * I[p] + l1 * I[q] + (1 - l0 - l1) * I[r]
    }
  }
  assert.ok(Math.abs(full - focus.irradiance(1, u, v)) < 1e-9)
  // World stable: the map is periodic with the ripple tile, not with the view.
  assert.ok(Math.abs(focus.sample(2, 1.3, -.7) - focus.sample(2, 1.3 + focus.length, -.7 - 2 * focus.length)) < 1e-6)
  assert.ok(focus.layers.every(l => l.reach < (focus.margin - 1) * focus.length / sea.ripple.size), 'margin holds every fold')
})

test('ripple scale changes the focal contrast while keeping light finite at all three receiver depths', () => {
  const stats = (opts) => {
    const s = createSea({ seed: 6138, ripple: opts }), c = createCaustics(s, sun)
    s.update(2.4); c.update()
    const g = s.ripple
    let sl = 0, cu = 0
    for (let z = 0; z < g.size; z++) for (let x = 0; x < g.size; x++) {
      const i = x + z * g.size, e = ((x + 1) & (g.size - 1)) + z * g.size
      sl += g.slopeX[i] ** 2 + g.slopeZ[i] ** 2
      cu += ((g.slopeX[e] - g.slopeX[i]) / g.spacing) ** 2
    }
    const out = { slope: Math.sqrt(sl / g.size ** 2), curvature: Math.sqrt(cu / g.size ** 2), contrast: [] }
    assert.ok(out.slope > 0 && out.slope < .25 && out.curvature > 0 && out.curvature < 4)
    for (let k = 0; k < 3; k++) {
      let sum = 0, dark = 0, bright = 0
      for (let i = 0; i < 1500; i++) {
        const v = c.irradiance(k, (i * .618034 % 1) * c.length, (i * .754878 % 1) * c.length)
        assert.ok(Number.isFinite(v) && v >= 0)
        sum += (v - 1) ** 2; if (v < .6) dark++; if (v > 2) bright++
      }
      assert.ok(dark < 1200 && bright < 420)
      out.contrast.push(Math.sqrt(sum / 1500))
    }
    return out
  }
  const lines = [{}, { scale: 2, shortest: .3 }, { scale: 2.6, shortest: .3 }, { scale: 2.6, shortest: .4 }, { scale: 3.4, shortest: .4 }, { scale: 3.4, shortest: .5, longest: 3 }].map(stats)
  assert.ok(lines[2].slope > lines[1].slope && lines[2].contrast[1] > lines[1].contrast[1])
  assert.ok(lines.every(v => v.contrast[0] < v.contrast[2]))
})

test('the stone-crown light meter reads a changing, bounded irradiance in W/m²', () => {
  const s = createSea({ seed: 6138 }), c = createCaustics(s, sun)
  const spheres = site.shadows.map(o => [o.x, o.y, o.z, o.radius])
  const meter = createMeter({ sea: s, caustics: c, sun, spheres })
  const stone = site.stones[0], top = stone.y + .9 * stone.size[1]
  const values = frames.map(t => { s.update(t); c.update(); return meter(stone.x, top, stone.z) })
  for (const v of values) {
    assert.ok(Number.isFinite(v.irradiance) && v.irradiance > 0 && v.irradiance < 4000, 'irradiance ' + v.irradiance)
    assert.ok(v.depth > 1 && v.depth < 2.2)
    assert.ok(Math.abs(v.irradiance - v.flat * v.focus) < 1e-9)
    assert.ok(v.flat > 500 && v.flat < 900, 'attenuated beam ' + v.flat)
  }
  assert.ok(new Set(values.map(v => v.irradiance.toFixed(3))).size >= 5, 'the caustic network moves over the receiver')
  // Replaying the same instant after other frames gives the same reading.
  s.update(2.4); c.update()
  assert.equal(meter(stone.x, top, stone.z).irradiance, values[2].irradiance)
  // Behind a stone, along the refracted sun, the receiver is shaded.
  const o = site.shadows[4], w = sun.water
  const behind = [o.x - w[0] / w[1] * .3, o.y - .3, o.z - w[2] / w[1] * .3]
  assert.ok(sphereShadow(behind, w, [o.x, o.y, o.z, o.radius]) < .05)
  assert.equal(layerMix([2, 2, 2], 0, [.6, 1.3, 2.5]), 1, 'no focusing at the surface itself')
  assert.equal(meter(0, .5, 0).medium, 'air')
})

test('cross view dives air → water → air without jumps; up view looks into the window', () => {
  assert.ok(crossHeight(0) > .3 && crossHeight(8) < -.8 && crossHeight(crossPeriod - .5) > .3)
  let previous = crossHeight(0), crossings = 0
  for (let t = 1 / 60; t <= crossPeriod; t += 1 / 60) {
    const y = crossHeight(t)
    assert.ok(Math.abs(y - previous) < .015, 'below 0.9 m/s at ' + t)
    if (Math.sign(y) !== Math.sign(previous)) crossings++
    previous = y
  }
  assert.equal(crossings, 2)
  // Linger at the waterline: slow vertical speed while crossing.
  let tc = 0
  for (let t = 2; t < 8; t += .001) if (crossHeight(t) <= 0) { tc = t; break }
  assert.ok(Math.abs(crossHeight(tc + .2) - crossHeight(tc - .2)) < .03)
  assert.ok(basePose('up', 3).pitch > 1 && basePose('up', 3).y < -1)
  for (const t of frames) {
    const p = basePose('reef', t)
    assert.ok(p.y < -.9 && p.y > site.height(p.x, p.z) + .4, 'reef camera hovers under water')
  }
  // Portrait keeps a usable horizontal field of view.
  const portrait = basePose('reef', 0, 9 / 16), h = 2 * Math.atan(Math.tan(portrait.fov * Math.PI / 360) * 9 / 16) * 180 / Math.PI
  assert.ok(portrait.fov > 60 && h >= 55, 'portrait fov ' + portrait.fov)
  assert.deepEqual(Object.keys(lagoonViews), ['reef', 'cross', 'up'])
})

test('inputs: absolute height, E/Q with decaying velocity, pointer angles and zoom', () => {
  const camera = { aspect: 16 / 9, fov: 50, position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z } },
    target: null, lookAt(x, y, z) { this.target = [x, y, z] }, updateProjectionMatrix() {} }
  const rig = createRig({ height: site.height, stones: site.shadows })
  const inputs = { keys: new Set(), yaw: 0, pitch: 0, zoom: 1, height: -.4 }
  rig.apply(camera, 'reef', 1, 0, inputs)
  assert.equal(camera.position.y, -.4, 'inputs.height is the camera Y, also at rest')
  inputs.height = null
  rig.apply(camera, 'reef', 1, 1 / 60, inputs)
  assert.ok(Math.abs(camera.position.y - basePose('reef', 1).y) < 1e-12)
  inputs.keys.add('KeyE')
  for (let i = 0; i < 60; i++) rig.apply(camera, 'reef', 1, 0, inputs, 1 / 60)
  assert.ok(inputs.height > basePose('reef', 1).y + .3, 'E rises while paused, height ' + inputs.height)
  inputs.keys.clear()
  let moving = true, steps = 0
  while (moving && steps < 200) { moving = rig.apply(camera, 'reef', 1, 1 / 60, inputs); steps++ }
  assert.ok(steps < 120, 'the vertical velocity decays to rest in ' + steps + ' frames')
  inputs.height = -9
  rig.apply(camera, 'reef', 1, 0, inputs)
  assert.ok(camera.position.y > site.height(camera.position.x, camera.position.z), 'never inside the sand')
  inputs.height = null; inputs.yaw = .3; inputs.pitch = .2; inputs.zoom = 1.5
  rig.apply(camera, 'reef', 1, 0, inputs)
  const p = basePose('reef', 1)
  assert.ok(Math.abs(camera.fov - p.fov * 1.5) < 1e-9)
  const t = camera.target, dx = t[0] - camera.position.x, dz = t[2] - camera.position.z, dy = t[1] - camera.position.y
  assert.ok(Math.abs(Math.atan2(dx, -dz) - (p.yaw + .3)) < 1e-9 && Math.abs(Math.asin(dy) - (p.pitch + .2)) < 1e-9)
})

test('refracted rays see the topmost transformed mesh even outside the camera image', () => {
  const lower = new Mesh(new BoxGeometry(2,.5,1.3)), higher = new Mesh(new BoxGeometry(.45,.3,.28))
  lower.position.set(1,-2,3)
  higher.position.set(1.11,-1.47,3)
  higher.rotation.y=-.83
  const n=128, data=new Uint16Array(4*n*n).fill(DataUtils.toHalfFloat(-2.41)), box=new Vector4()
  surveySolids([higher,lower],data,n,box)
  function read(x,z) {
    const i=Math.floor((x-box.x)*box.z*n), j=Math.floor((z-box.y)*box.w*n)
    return Array.from(data.subarray(4*(i+n*j),4*(i+n*j+1)),v=>DataUtils.fromHalfFloat(v))
  }
  const [bed,top,nx,nz]=read(1.1,3)
  assert.ok(Math.abs(bed+2.41)<.003,'original bed intact')
  assert.ok(Math.abs(top+1.32)<.002 && nx===0 && nz===0)
  assert.ok(Math.abs(read(.35,3)[1]+1.75)<.002)
  assert.ok(read(.35,3.682)[1]<-6)
  lower.geometry.dispose(); higher.geometry.dispose()
})

test('the site: a bank to the right, separate half-buried stones, a grey shore', () => {
  assert.ok(site.height(2.78, -2.87) > -.75 && site.height(-1, -2) < -1.55, 'bank rises to the right of the view')
  assert.ok(site.height(0, 0) < -1.5)
  for (let i = 0; i < site.stones.length; i++) {
    const a = site.stones[i]
    assert.ok(a.y < site.height(a.x, a.z) + .3 * a.size[1], 'buried base')
    for (let j = i + 1; j < site.stones.length; j++) {
      const b = site.stones[j], gap = Math.hypot(a.x - b.x, a.z - b.z)
      assert.ok(gap > 1.2 * (Math.max(a.size[0], a.size[2]) + Math.max(b.size[0], b.size[2])), 'stones never touch')
    }
  }
  let dry = 0
  for (let k = 0; k < 64; k++) {
    const az = k / 64 * 2 * Math.PI
    if (site.height(200 * Math.sin(az), 200 * Math.cos(az)) > 0) dry++
    assert.ok(landElevation(site.land, az) > 0)
  }
  assert.equal(dry, 64, 'the lagoon is closed by land')
  assert.ok(site.height(40, 30) < -2, 'open lagoon between bank and shore')
})

test('GLSL and WGSL passes define the same functions and constants', () => {
  const glNames = name => [...name.matchAll(/\b(?:float|vec[234]|bool|void)\s+(lg\w+)\(/g)].map(m => m[1]).sort()
  const gpuNames = name => [...name.matchAll(/\bfn\s+(lg\w+)\(/g)].map(m => m[1]).sort()
  const numbers = s => new Set([...s.replace(/\/\/.*$/gm, ' ').replace(/\b(?:vec[234]f?|lg\w+|v_\w+|texture_2d<f32>|array<vec4f,\d+>)/g, ' ')
    .matchAll(/(?<![\w.])(\d+\.?\d*(?:e-?\d+)?|\.\d+(?:e-?\d+)?)(?![\w])/g)].map(m => +m[1]))
  for (const part of ['library', 'ground', 'composite']) {
    assert.deepEqual(gpuNames(wgslSources[part]), glNames(glslSources[part]), part)
    const a = numbers(glslSources[part]), b = numbers(wgslSources[part])
    const missing = [...a].filter(x => !b.has(x)), extra = [...b].filter(x => !a.has(x))
    assert.deepEqual([missing, extra], [[], []], part + ' constants')
  }
  for (const k of lagoonInputs) {
    assert.ok(groundWGSL.includes('v_' + k + ':vec4f') && compositeWGSL.includes(k + '=v_' + k + ';'))
  }
  assert.ok(groundWGSL.startsWith('fn lagoonGround(') && compositeWGSL.startsWith('fn lagoonComposite('))
})

test('deferred lagoon fields resolve only on demand and never use an obsolete clock', () => {
  const a=createSea({seed:6138}), b=createSea({seed:6138})
  for(const time of [0,.7,1.3,1e4+1/60,-2,.7]){
    b.update(time)
    a.update(time-.01,true)
    a.update(time,true)
    assert.equal(a.update(time,true),false)
    assert.ok(!a.swell.ready && !a.ripple.ready)
    assert.deepEqual(a.ripple.height,b.ripple.height)
    assert.ok(!a.swell.ready && a.ripple.ready)
    assert.deepEqual(a.sample(.12,-.55),b.sample(.12,-.55))
    assert.ok(a.swell.ready)
    assert.equal(a.bound,b.bound)
    assert.equal(a.update(time),false)
  }
  assert.throws(()=>createSea({swell:{scale:Infinity}}),RangeError)
})
