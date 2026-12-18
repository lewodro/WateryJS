// R01 · Arbeitsboot im Seegang. A grey work boat makes 2.6 m/s through a
// long swell from the port quarter and a short wind sea from the port bow.
// The frame follows the ship's mean position: water, waves and the distant
// coast flow past at the ship's speed. Fixed 60 Hz ticks (sim.js) drive the
// hull, the waterline contact, the contact field and the spray; the offshore
// water pass adds the spectral sea, whitecaps and the Kelvin wedge.
import * as T from 'three'
import { createWaterSpray } from '../../src/index.js'
import { createOcean, createOceanSpectrum, createOceanProbes } from '../../src/offshore/index.js'
import { buildBoat } from './boat.js'
import { createCameraRig } from './camera.js'
import { buildScenery } from './scenery.js'
import { createOffshoreSim, SPEED, TICK } from './sim.js'

export async function build({ r, scene, camera, params, seed, inputs }) {
  const scale=Math.min(1.4,Math.max(.5,Number(params.get('sea'))||1.115))
  const spectral=!params.has('analytic')
  const probes=spectral?createOceanProbes(createOceanSpectrum({seed,n:r.isWebGPURenderer?256:64,
    flow:[SPEED,0],swell:{heading:[-.35,-1]},wind:{heading:[.6,-1],period:5}}),
    {n:64,windGain:scale,swellGain:scale}):undefined
  const sim = createOffshoreSim({ seed, scale, sea:probes })
  const { sea, plan, form, hull, field, flow } = sim
  const ocean = await createOcean({ renderer: r, sea, field, plan, seed, sprayBudget: sim.spray.budget, deckTop: 6.4, keelDepth: 3.2, wind: sim.windDir })

  // Scene: sky dome, water, boat, distant coast, soft overcast light.
  scene.background = null
  scene.fog = new T.FogExp2(new T.Color(...ocean.horizonColour(0, -1)), ocean.optics.fog)
  scene.add(ocean.sky, ocean.object, ocean.spray)
  const boat = buildBoat(form,sim.ring)
  scene.add(boat.group, boat.wire, boat.block)
  const scenery = buildScenery(seed)
  scene.add(scenery.group)
  const sunDir = new T.Vector3(...ocean.optics.sun).normalize()
  const hemi = new T.HemisphereLight(new T.Color(0.7, 0.745, 0.79), new T.Color(0.12, 0.15, 0.18), 2.35)
  const sun = new T.DirectionalLight(new T.Color(...ocean.optics.sunlight), 2.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 1, far: 220 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.04
  scene.add(hemi, sun, sun.target)

  // Fine single droplets: the WateryJS spray, launched from the bow and the
  // shoulders only at ticks where the contact reported an impact.
  const emitters = [
    { x: 0, z: 0, vx: 0.9, vz: 0.5, speed: 6.4, radius: 1.3, size: 0.034 },
    { x: 1, z: 0, vx: 1.1, vz: -1.8, speed: 5.6, radius: 1.3, size: 0.03 },
    { x: 2, z: 0, vx: 1.6, vz: 0.9, speed: 4.6, radius: 1.8, size: 0.03 },
    { x: 3, z: 0, vx: 1.5, vz: -1.5, speed: 4.2, radius: 1.8, size: 0.028 },
    { x: 0, z: 0, vx: 0.2, vz: 1.2, speed: 4.8, radius: 1.0, size: 0.023 },
    { x: 2, z: 0, vx: 2.2, vz: 0.2, speed: 3.6, radius: 2.4, size: 0.024 }
  ]
  for (const e of emitters) e.size *= .53
  const fine = createWaterSpray({ emitters, budget: 1220, seed: (seed ^ 0x2bd) >>> 0, track: sim.track })
  scene.add(fine.object)

  const rig = createCameraRig({ length: plan.length })
  sim.onTick(kind => {
    if(kind==='reset')rig.reset()
    rig.follow(TICK,hull)
  })
  rig.follow(TICK, hull)

  const boatMatrix = new T.Matrix4(), matrixArray = new Float64Array(16)
  const pw = [0, 0, 0], tip = new T.Vector3(), hook = new T.Vector3(), span = new T.Vector3()
  const wireUp = new T.Vector3(0, 1, 0), forward = new T.Vector3()
  const wake = { x: 0, z: 0, dx: 1, dz: 0, speed: SPEED, amplitude: 0.075, foam: 0.6, offset: 2.2 }
  const pressed = list => list.some(k => inputs.keys?.has(k))

  function draw(t, dt, view) {
    if (!Number.isFinite(t)) throw new RangeError('Invalid time')
    t = Math.max(0, t)
    if (dt > 0) {
      if (pressed(['ArrowUp', 'KeyW'])) sea.scale = Math.min(1.35, sea.scale + 0.25 * dt)
      if (pressed(['ArrowDown', 'KeyS'])) sea.scale = Math.max(0.5, sea.scale - 0.25 * dt)
    }
    if(t<sim.time-1e-7&&sea.scale===startScale)restoreStart()
    sim.advance(t)
    // Ticks run at 60 Hz. Show the time that has passed since the last one,
    // so the ship keeps moving evenly on any display.
    const ahead = Math.min(TICK, Math.max(0, t - sim.time))
    hull.between(ahead, () => present(t, ahead, view))
  }

  function present(t, ahead, view) {
    boatMatrix.fromArray(hull.matrix(matrixArray))
    boat.group.matrix.copy(boatMatrix)
    boat.wet(sim.wetLine)
    boat.group.matrixWorldNeedsUpdate = true
    // Crane wire hangs from the jib tip; the hook swings with the ship.
    tip.fromArray(form.crane.tip).applyMatrix4(boatMatrix)
    hook.set(tip.x + sim.pendulum.x + sim.pendulum.vx*ahead, tip.y - form.crane.wire, tip.z + sim.pendulum.z + sim.pendulum.vz*ahead)
    span.subVectors(hook, tip)
    boat.wire.position.copy(tip).addScaledVector(span, 0.5)
    boat.wire.scale.set(1, span.length(), 1)
    boat.wire.quaternion.setFromUnitVectors(wireUp, span.normalize().negate())
    boat.block.position.copy(hook)
    boat.block.quaternion.copy(boat.wire.quaternion)
    scenery.update(t, flow[0])
    fine.update(t)
    const stem = hull.point(plan.half, 0, 0, pw)
    wake.x = stem[0]; wake.z = stem[2]
    rig.apply(camera, view, inputs, (x, z) => ocean.heightAt(x, z, t), ahead)
    // The contact film steps on every second tick.
    const drift = ahead + (sim.tick & 1)*TICK
    ocean.update({ camera, seconds: t, hull: boatMatrix, wake, drift })
    ocean.uploadField({skipUnchanged:true, ahead:drift})
    ocean.uploadSpray(sim.spray, ahead)
    const centre = hull.point(hull.centre[0], 0, 0, pw)
    sun.target.position.set(centre[0], 0, centre[2])
    sun.position.set(centre[0] + sunDir.x * 90, sunDir.y * 90, centre[2] + sunDir.z * 90)
    forward.set(0, 0, -1).transformDirection(camera.matrixWorld)
    scene.fog.color.setRGB(...ocean.horizonColour(forward.x, forward.z))
    r.render(scene, camera)
  }

  // The six-second settling history can take many frames. Yield between
  // batches on first load, then restore its exact result on an ordinary replay.
  while(sim.tick<0){
    const begin=performance.now()
    do sim.advance(Math.min(0,sim.tick+2)*TICK)
    while(sim.tick<0&&performance.now()-begin<10)
    if(sim.tick<0)await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)))
  }
  const startScale=sea.scale,restore=sim.checkpoint(),anchor={...rig.anchor}
  function restoreStart(){
    restore()
    Object.assign(rig.anchor,anchor)
    fine.clear()
  }

  return {
    water: ocean,
    hint: '↑ / ↓ adjust swell · Drag to orbit · Scroll to zoom',
    draw,
    proof: () => ({...sim.proof(),waves:ocean.stats.waves,steps:ocean.stats.steps}),
    reset() {
      if(sea.scale===startScale)restoreStart()
      else {sim.reset();sim.advance(0);fine.clear()}
    },
    resize() {},
    dispose() {
      ocean.dispose(); boat.dispose(); scenery.dispose(); fine.dispose()
      sun.shadow.dispose()
      scene.remove(hemi, sun, sun.target, boat.group, boat.wire, boat.block, scenery.group)
      scene.fog = null
    }
  }
}
