import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { createShallows } from '../demo/swash/reef.js'
import { readBeds } from '../demo/lagoon/bed.js'
import { createBeach, stoneTop } from '../src/swash/beach.js'
import { createWaveTrain, createOffshore, boreShape } from '../src/swash/waves.js'
import { createSwash, createSwashSimulation, connectedFilm } from '../src/swash/solver.js'
import { body, inputs, images, glslFragment } from '../src/swash/shader.js'
import { toWGSL } from '../src/swash/wgsl.js'
import GLSLDecoder from 'three/addons/transpiler/GLSLDecoder.js'
import WGSLEncoder from 'three/addons/transpiler/WGSLEncoder.js'
import Transpiler from 'three/addons/transpiler/Transpiler.js'

// R03 swash: metres, seconds, Y up. Same seed and frame times as the browser proof.
const seed = 6138
const frames = [0, 1.1, 2.4, 3.4, 4.6, 6.1]
const beach = createBeach({ seed })
const train = () => createWaveTrain({ seed, anchor: 6.0, depth: .4 })

test('the reef trades cushions for taller algae without duplicating sites as water deepens', async () => {
  const bytes = await readFile(new URL('../demo/land/reef.bin', import.meta.url))
  const packed = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
  function census(depth, standsOnly) {
    let calls = 0, cushions = 0
    const sites = new Set()
    const beds = readBeds(packed, BufferGeometry, { standsOnly, depthAt: () => { calls++; return depth } })
    for (const { form, levels, capacity, roots } of beds) {
      assert.equal(levels.length, standsOnly ? 1 : 3)
      if (!standsOnly) for (const g of levels) assert.ok(!g.hasAttribute('uv'))
      if (form === 'cushionSponge') cushions += capacity
      const start = sites.size
      roots((x, z) => sites.add(x + '/' + z))
      assert.equal(sites.size - start, capacity)
      for (const g of levels) g.dispose()
    }
    assert.equal(calls, sites.size)
    return { sites, cushions }
  }
  const shelf = census(.32, true), slope = census(.69, false), deep = census(2.1, false)
  assert.deepEqual(shelf.sites, slope.sites)
  assert.deepEqual(deep.sites, slope.sites)
  assert.ok(shelf.cushions > .75 * shelf.sites.size)
  assert.ok(shelf.cushions > slope.cushions && slope.cushions > deep.cushions)
  assert.ok(deep.cushions < .15 * deep.sites.size)
})

test('the shallow reef keeps a submerged silhouette and restores the original cove', async () => {
  const bytes = await readFile(new URL('../demo/land/reef.bin', import.meta.url))
  const packed = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
  assert.ok(packed.byteLength < 150 * 1024)
  const grid = new PlaneGeometry(10, 8, 8, 8)
  grid.rotateX(-Math.PI / 2).translate(0, -.34, -4)
  const colors = new BufferAttribute(new Float32Array(3 * grid.attributes.position.count).fill(.52), 3)
  grid.setAttribute('color', colors)
  const bare = new MeshBasicMaterial({ vertexColors: true })
  const floor = new Mesh(grid, bare), sand = colors.array, before = sand.slice()
  const reef = createShallows(packed, beach, floor)
  assert.equal(reef.group.visible, false)
  assert.equal(floor.material, bare)
  assert.equal(colors.array, sand)
  assert.equal(reef.stats.draws, 3)
  assert.ok(reef.stats.count > 950 && reef.stats.triangles < 40000)
  const cushions = reef.group.children.find(mesh => mesh.material.map && !mesh.material.alphaTest)
  assert.ok(cushions.count > .75 * reef.stats.count)
  const skin = cushions.material.map
  assert.ok(skin.generateMipmaps && skin.image.data.byteLength <= 96 * 96 * 4)
  const forked = reef.group.children.filter(mesh => mesh.material.alphaTest)
  assert.equal(forked.length, 2)
  const tips = forked[0].material.map
  assert.ok(tips.generateMipmaps)
  assert.ok(tips.image.data.byteLength <= 64 * 64 * 4)
  for (const { material, geometry } of forked) {
    assert.equal(material.map, tips)
    assert.ok(material.alphaTest > 0 && !material.transparent)
    const { uv, position } = geometry.attributes
    assert.equal(uv.count, position.count)
    assert.ok(uv.array.every(v => v >= 0 && v <= 1))
    assert.ok(uv.array.includes(1))
  }
  const matrix = new Matrix4()
  for (const mesh of reef.group.children) {
    assert.ok(mesh.name.endsWith('Stand'))
    const p = mesh.geometry.attributes.position
    let high = 0
    for (let i = 0; i < p.count; i++) high = Math.max(high, p.getY(i))
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      const m = matrix.elements
      assert.ok(m[13] + high * m[5] < beach.level - .14)
      assert.ok(Math.abs(beach.bed(m[12],m[14]) - m[13] - .009*m[5]) < 1e-5)
    }
  }
  reef.show(true)
  const map = floor.material.map, version = colors.version
  assert.ok(map.generateMipmaps)
  assert.notDeepEqual(colors.array, before)
  reef.show(true)
  assert.equal(colors.version, version)
  reef.show(false)
  assert.equal(colors.array, sand)
  assert.deepEqual(sand, before)
  assert.equal(floor.material, bare)
  reef.show(true)
  let disposed = 0
  map.addEventListener('dispose', () => disposed++)
  let tipsDisposed = 0, skinDisposed = 0
  skin.addEventListener('dispose', () => skinDisposed++)
  tips.addEventListener('dispose', () => tipsDisposed++)
  reef.dispose()
  reef.dispose()
  assert.equal(disposed, 1)
  assert.equal(tipsDisposed, 1)
  assert.equal(skinDisposed, 1)
  assert.equal(reef.group.children.length, 0)
  assert.equal(colors.array, sand)
  assert.equal(floor.material, bare)
  grid.dispose()
  bare.dispose()
})

test('swash rejects runaway replays before touching state and can prime a long host clock', async () => {
  const options={beach,waves:train(),cell:.25,warm:.2}
  const s=await createSwashSimulation(options)
  assert.equal(s.backend,'cpu')
  const before=s.measure()
  for(const t of [NaN,-.1,Number.MAX_VALUE,10000])assert.throws(()=>s.advance(t),RangeError)
  assert.deepEqual(s.measure(),before)
  s.primeAt(10000);s.advance(10000.25)
  assert.ok(Math.abs(s.time-10000.25)<1e-8)
  s.advance(0)
  assert.deepEqual(s.measure(),before)
  assert.throws(()=>createSwash({...options,warm:Infinity}),RangeError)
  await assert.rejects(createSwashSimulation({...options,backend:'webgpu'}),RangeError)
  await assert.rejects(createSwashSimulation({...options,signal:AbortSignal.abort()}),{name:'AbortError'})
})
const started = performance.now()
const sim = createSwash({ beach, waves: train() })
const warmMs = performance.now() - started
const series = []
for (let t = 0; t <= 9; t += 1 / 30) {
  sim.advance(t)
  series.push({ t, ...sim.measure(), foamZ: foamCentre(sim), foamFlux: foamFlux(sim) })
}
function foamCentre(s) {
  let m = 0, z = 0
  for (let j = 0; j < s.nz; j++) for (let i = 0; i < s.nx; i++) {
    const k = j * s.nx + i
    if (s.bed[k] < s.level) continue
    m += s.foam[k]; z += s.foam[k] * (s.minZ + (j + .5) * s.cell)
  }
  return m > 1e-6 ? z / m : NaN
}
// Landward foam transport over the beach face, m²·m/s.
function foamFlux(s) {
  let q = 0
  for (let j = 0; j < s.nz; j++) for (let i = 0; i < s.nx; i++) {
    const k = j * s.nx + i
    if (s.bed[k] > s.level - .05 && s.depth[k] > 1e-3) q += s.foam[k] * .5 * (s.w[k] + s.w[k + s.nx]) * s.cell * s.cell
  }
  return q
}
const at = t => series.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)

test('the cove bed is deterministic, slopes landward and keeps stones apart', () => {
  const again = createBeach({ seed })
  for (const [x, z] of [[0, 0], [1.3, 2.2], [-3.1, -1.7], [12, -30]]) assert.equal(beach.bed(x, z), again.bed(x, z))
  assert.ok(Math.abs(beach.coarse(0, beach.shoreline(0)) - beach.level) < .01)
  assert.ok(beach.coarse(0, 2.5) > beach.coarse(0, 0) + .15, 'foreshore rises')
  assert.ok(beach.coarse(0, -4) < beach.level - .18, 'seaward terrace under water')
  assert.ok(beach.stones.length >= 12)
  for (let a = 0; a < beach.stones.length; a++) for (let b = a + 1; b < beach.stones.length; b++) {
    const s = beach.stones[a], t = beach.stones[b]
    assert.ok(Math.hypot(s.x - t.x, s.z - t.z) > (s.r + t.r) * 1.2, 'stones must not intersect')
  }
  const s = beach.stones[0]
  assert.ok(stoneTop(s, s.x, s.z) > beach.coarse(s.x, s.z) + .03, 'stone stands out of the sand')
  assert.equal(stoneTop(s, s.x + 3 * s.r, s.z), -Infinity)
})

test('every wave differs and the bore shape has a steep front and finite energy', () => {
  const w = train()
  const set = [0, 1, 2, 3, 4, 5].map(k => w.wave(k))
  assert.equal(new Set(set.map(x => x.height.toFixed(4))).size, 6)
  assert.equal(new Set(set.map(x => x.angle.toFixed(4))).size, 6)
  for (let k = 1; k < 6; k++) assert.ok(set[k].time - set[k - 1].time > 4.5 && set[k].time - set[k - 1].time < 9.7)
  assert.equal(boreShape(-2), 0)
  assert.ok(Math.abs(Math.max(...Array.from({ length: 400 }, (_, i) => boreShape(i / 100 - 1))) - 1) < 1e-3)
  assert.ok(boreShape(.15) - boreShape(-.15) > .5, 'front rises within 0.3 s')
  let mean = 0
  for (let t = 0; t < 71; t += .01) {
    const e = w.elevation(1.3, t)
    assert.ok(Number.isFinite(e) && e > -.2 && e < .25)
    mean += e * .01 / 71
  }
  assert.ok(Math.abs(mean) < .004, `mean level ${mean.toFixed(4)} m`)
  const far = createOffshore({ train: w, profile: z => beach.profileAt(0, z) - beach.level, edge: -4.3 })
  assert.ok(far.delay[far.rows - 1] > 10, 'offshore crests arrive later')
  assert.ok(far.gain[far.rows - 1] < far.gain[0], 'unbroken offshore swell is lower')
  const d = far.update(12)
  assert.equal(d.length, far.columns * far.rows * 4)
  assert.ok(d.every(Number.isFinite))
})

test('the run-up gauge follows water around a stone and excludes a stranded puddle', () => {
  const edge = connectedFilm(3,5)
  const h = [1,1,1, 1,0,1, 1,1,1, 0,0,0, 0,1,0]
  assert.deepEqual([...edge(h)], [2,2,2])
  h[7]=0
  assert.deepEqual([...edge(h)], [2,0,2])
  h[8]=h[6]=0
  assert.deepEqual([...edge(h)], [1,0,1])
})

test('swash runs up and back down the beach within the proof frames', () => {
  assert.ok(warmMs < 9000, `warm start ${warmMs.toFixed(0)} ms`)
  const fronts = series.filter(s => s.t <= 6.15).map(s => s.front)
  const hi = Math.max(...fronts), lo = Math.min(...fronts)
  const trace = series.filter((s, i) => i % 15 === 0).map(s => s.t.toFixed(1) + ':' + s.front.toFixed(2) + '/' + s.foamZ.toFixed(2)).join(' ')
  assert.ok(hi > 1.0, `maximum run-up ${hi.toFixed(3)} m · ${trace}`)
  assert.ok(hi - lo > .8, `excursion ${(hi - lo).toFixed(3)} m`)
  const values = frames.map(t => at(t).front)
  assert.equal(new Set(values.map(v => v.toFixed(3))).size, frames.length, 'every frame measures a new front: ' + values.map(v => v.toFixed(3)))
  // Uprush, then backwash: the peak lies strictly inside the window.
  const peak = series.filter(s => s.t <= 6.15).reduce((a, b) => b.front > a.front ? b : a)
  assert.ok(peak.t > .4 && peak.t < 5.8, `peak at ${peak.t.toFixed(2)} s`)
  assert.ok(at(Math.min(6.1, peak.t + 1.8)).front < peak.front - .25, 'backwash withdraws the film')
  for (const s of series) {
    assert.ok([s.front, s.wetArea, s.volume, s.foamArea, s.speed].every(Number.isFinite))
    assert.ok(s.speed < 3.7 && s.volume < 2.5)
  }
})

test('foam rides the uprush landward and the backwash seaward, then decays', () => {
  const window = series.filter(s => s.t <= 8)
  const peak = window.reduce((a, b) => b.front > a.front ? b : a)
  const up = window.filter(s => s.t < peak.t - .3 && s.t > peak.t - 2.5), down = window.filter(s => s.t > peak.t + .6 && s.t < peak.t + 3)
  const flux = a => a.reduce((s, v) => s + v.foamFlux, 0) / a.length
  const trace = window.filter((s, i) => i % 15 === 0).map(s => s.t.toFixed(1) + ':' + s.foamFlux.toFixed(4)).join(' ')
  assert.ok(flux(up) > 0, `uprush carries foam landward ${trace}`)
  assert.ok(flux(down) < 0, `backwash carries foam seaward ${trace}`)
  const foam = sim.foam
  for (let k = 0; k < foam.length; k++) assert.ok(foam[k] >= 0 && foam[k] <= 1.9)
  // Collected foam: the densest cells sit well above the mean.
  let max = 0, mean = 0
  for (const f of foam) { max = Math.max(max, f); mean += f / foam.length }
  assert.ok(max > 4 * mean && max > .4, `max ${max} mean ${mean}`)
})

test('wet sand stays dark after the film has gone, sheen fades first', () => {
  const s = createSwash({ beach, waves: train() })
  s.advance(0)
  let best = -1, wettest = 0
  for (const t of [1, 1.5, 2, 2.5, 3, 3.5, 4]) {
    s.advance(t)
    for (let k = 0; k < s.depth.length; k++) if (s.depth[k] > .003 && s.bed[k] > s.level + .08 && s.bed[k] > wettest) { wettest = s.bed[k]; best = k }
  }
  assert.ok(best >= 0, 'run-up wets the upper beach')
  let dried = -1
  for (let t = 4; t <= 9; t += 1 / 20) {
    s.advance(t)
    if (s.depth[best] === 0 && dried < 0) dried = t
    if (dried > 0 && t - dried > 1.5) break
  }
  assert.ok(dried > 0, 'the highest wetted cell drains')
  assert.ok(s.wet[best] > .7, `wetness ${s.wet[best]}`)
  assert.ok(s.sheen[best] < .3 && s.wet[best] > s.sheen[best] + .4, `sheen ${s.sheen[best]}`)
})

test('film parts around a stone, never covers its crown, and pools remain in hollows', () => {
  const big = beach.stones.filter(t => t.r > .15 && t.z > .3 && t.z < 2.4)
  assert.ok(big.length >= 2)
  const s = createSwash({ beach, waves: train() })
  let around = 0, crown = 0, pooled = 0
  for (let t = 0; t <= 9; t += .1) {
    s.advance(t)
    for (const st of big) {
      const i = Math.floor((st.x - s.minX) / s.cell), j = Math.floor((st.z - s.minZ) / s.cell), k = j * s.nx + i
      const ring = [k - 4, k + 4, k - 4 * s.nx, k + 4 * s.nx].filter(q => s.depth[q] > .002).length
      if (ring >= 2) { around++; if (s.depth[k] === 0) crown++ }
    }
    // Disconnected water above still level, behind a dry seaward rim.
    for (let j = 2; j < s.nz; j++) for (let i = 0; i < s.nx; i++) {
      const k = j * s.nx + i
      if (s.depth[k] > .004 && s.bed[k] > s.level + .06 && s.depth[k - s.nx] === 0 && s.depth[k - 2 * s.nx] === 0) pooled++
    }
  }
  assert.ok(around > 10, `wetted around stones ${around}`)
  assert.ok(crown / around > .7, `crowns stay dry ${crown}/${around}`)
  assert.ok(pooled > 20, `pooled cells ${pooled}`)
})

test('any frame order replays the same state; rewind restarts from the warm start', () => {
  const a = createSwash({ beach, waves: train() }), b = createSwash({ beach, waves: train() })
  for (let t = 0; t <= 3.4; t += 1 / 60) a.advance(t)
  a.advance(1.1)
  a.advance(3.4)
  b.advance(3.4)
  assert.deepEqual(a.measure(), b.measure())
  assert.deepEqual(Array.from(a.depth), Array.from(b.depth))
  assert.deepEqual(Array.from(a.offset), Array.from(b.offset))
  const steps = b.steps
  b.advance(3.4)
  assert.equal(b.steps, steps, 'dt = 0 does not step')
  assert.throws(() => b.advance(NaN), RangeError)
  assert.ok(a.bytes < 6e6, 'bounded memory')
})

test('beach renders between ticks without stepping gameplay, including after a rewind', () => {
  const s = createSwash({beach, waves:train(), cell:.14, rate:120, warm:.2})
  const frame = t => {
    s.advance(t)
    const fields = Array.from({length:3}, () => new Float32Array(4*s.nx*s.nz))
    s.pack(...fields)
    return fields
  }
  const clock = 78/s.rate
  const a = frame(clock)
  const state = s.measure(), steps = s.steps
  const mid = frame(clock+.5/s.rate)
  assert.equal(s.steps,steps)
  assert.deepEqual(s.measure(),state)
  assert.ok(Math.abs(s.displayClock - (s.clock-.5/s.rate)) < 1e-6)
  const b = frame(clock+1/s.rate)
  for (const [channel,components] of [[0,[1,2,3]],[1,[0]],[2,[0,1,2,3]]]) {
    let active = 0
    for (let k=0; k<a[channel].length; k+=4) for (const c of components) {
      const lo=a[channel][k+c], hi=b[channel][k+c], value=mid[channel][k+c]
      if(Math.abs(hi-lo)<1e-5)continue
      active++
      assert.ok(Math.abs(value-(lo+hi)*.5)<2e-5,'intermediate state must be continuous')
    }
    assert.ok(active>0,'the test needs moving material in each map')
  }
  const back = frame(clock+.5/s.rate)
  for (let j=0;j<3;j++) assert.deepEqual(back[j],mid[j])
  s.primeAt(300)
  assert.equal(s.displayClock,s.clock)
  s.reset()
  assert.equal(s.displayClock,s.clock)
})

test('receding film has no height step as sand dries and charts remain at rest', () => {
  const s=createSwash({beach, waves:train(),cell:.14,warm:0})
  const k=s.depth.findIndex((h,i)=>h===0&&s.bed[i]>.06&&i%s.nx>1&&i>0.95*s.nx*s.nz)
  assert.ok(k>=0)
  const out=Array.from({length:3},()=>new Float32Array(4*s.nx*s.nz))
  let prev
  for(let i=40;i>=0;i--){
    s.depth[k]=s.view[4*k+1]=i*.0001
    s.pack(...out)
    const y=out[0][4*k]
    if(prev!==undefined)assert.ok(Math.abs(prev-y)<.0008,'single drying cell popped')
    prev=y
  }
  s.offset[2*k]=.14
  s.secondOffset[2*k]=-.08
  s.advance(1/s.rate)
  assert.equal(s.offset[2*k],Math.fround(.14))
  assert.equal(s.secondOffset[2*k],Math.fround(-.08))
})

test('the composite is one GLSL source and transpiles to a WGSL entry for WebGPU', () => {
  assert.match(glslFragment, /void main\(\)\{gl_FragColor=vec4\(swShade\(swCoordUV\),1\.\);/)
  assert.match(body, /waterColumnLight\(bed,swBody\(silt,cdom\),silt\+cdom,path,incoming,drop\)/)
  // WGSL binds never-reassigned locals with let: no swizzle writes.
  assert.ok(!/\b\w+\.[xyzwrgb]{1,4}\s*[-+*/]?=[^=]/.test(body), 'no component assignment')
  const code = toWGSL({ GLSLDecoder, WGSLEncoder, Transpiler }, { inputs, images, body, entry: 'swShade', name: 'swashComposite' })
  const has = (re, what) => assert.ok(re.test(code), what)
  has(/^fn swashComposite\(coord:vec2f,/, 'entry first')
  has(/\bconst lakeAbsorption\s*:/, 'module constant')
  const head = code.slice(code.indexOf('fn swShade('), code.indexOf('fn swShade(') + 400)
  for (const k of ['swColor:texture_2d<f32>', 'swColorS:sampler', 'swDepth:texture_depth_2d', 'swFlow:texture_2d<f32>'])
    assert.ok(head.includes(k), 'handle ' + k)
  assert.ok(!/unknown node|undefined|uniforms\./.test(code), 'clean output')
  // Unary minus on a group keeps its parentheses (transpiler precedence guard).
  has(/-1\.?0? \* \( lakeExtinction \+ silt \)/, 'veil exponent grouped')
  for (const k of Object.keys(inputs)) has(new RegExp('var<private> ' + k + ':vec4f;'), k)
})
