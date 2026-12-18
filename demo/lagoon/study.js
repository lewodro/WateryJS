import { createLagoon } from '../../src/lagoon/lagoon.js'
import { createSite } from './site.js'
import { createRig, lagoonViews } from './rig.js'

// R04 · Lagune unter Wasser. The host owns the loop, the overlay and the
// renderer; this study owns the scene content and renders every frame.
export async function build({ r, scene, camera, params, seed, fixed, inputs, invalidate }) {
  const site = createSite(seed)
  const water = await createLagoon({
    renderer: r, seed, backend: params.get('fft') ?? 'auto', sun: [-.546,.822,.23],
    sea: { swell: {scale: .85}, ripple: {length: 4.12, scale: .82, shortest: .13, longest: 1.85}, speed: .18 },
    caustics: { depths: [.88,1.54,2.07], margin: 20, texels: 768, samples: 4 },
    level: site.level, bed: site.bed, stones: site.shadows, land: site.land
  })
  const sand = water.groundMaterial('sand'), stone = water.groundMaterial('stone')
  const meshes = site.meshes(sand, stone)
  for (const mesh of meshes) scene.add(mesh)
  water.setReceivers(meshes.slice(1))
  // Light meter: the sunlit crown of the foreground stone.
  const receiver = site.receiver(meshes[1])
  const rig = createRig({ height: site.height, stones: site.shadows })
  let last = -Infinity, clock = null

  function draw(t, dt, view) {
    if (!Number.isFinite(t)) throw new RangeError('Expected finite seconds')
    if (!Object.hasOwn(lagoonViews, view)) view = 'reef'
    // A step back in time replays from a clean state.
    if (t < last) rig.rewind()
    const now = performance.now(), wall = clock === null ? 0 : (now - clock) / 1000
    clock = now
    const moving = rig.apply(camera, view, t, dt, inputs, wall)
    water.render(scene, camera, t)
    last = t
    if (moving && !fixed) invalidate()
  }
  function proof() {
    if (!Number.isFinite(water.time)) water.update(0)
    const e = water.irradiance(receiver.x, receiver.y, receiver.z, receiver.normal)
    return { study: 'lagoon', value: e.irradiance, unit: 'W/m²', focus: e.focus, depth: e.depth, receiver: 'stone crown' }
  }
  function reset() {
    rig.reset()
    last = -Infinity
  }
  function dispose() {
    for (const mesh of meshes) {
      scene.remove(mesh)
      mesh.geometry.dispose()
    }
    water.dispose()
  }
  return {
    water, draw, proof, reset, dispose,
    resize() { invalidate() },
    hint: 'Ziehen: Blick · Rad: Zoom · E/Q: Höhe · W/A/S/D: Schwimmen',
    receiver, site, rig
  }
}
