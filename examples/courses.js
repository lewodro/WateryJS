import * as THREE from 'three'
import { createWaterSurface, createCourseGeometry, createPondGeometry } from '../src/index.js'

// A stream runs into a pond, with WebGLRenderer. ?t=20 holds one second, ?low looks along the bed.
const params = new URLSearchParams(location.search)
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.toneMapping = THREE.ACESFilmicToneMapping
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 600)
scene.background = new THREE.Color(0xb9c6cf)
scene.fog = new THREE.Fog(0xb9c6cf, 60, 260)
const sun = new THREE.DirectionalLight(0xfff0d6, 3)
sun.position.set(-30, 34, -40)
scene.add(sun, new THREE.HemisphereLight(0xdbe8f4, 0x6d6a50, 1.5))

const path = [[-46, 2.4, -26], [-34, 2.2, -12], [-20, 1.9, -16], [-9, 1.5, -4], [2, 1.05, -7], [11, .6, 2], [20, .3, 6]].map(([x, y, z]) => ({ x, y, z, width: 2.6 }))
const outline = Array.from({ length: 28 }, (_, i) => {
  const a = i / 14 * Math.PI, r = 12 + 1.6 * Math.sin(a * 3) + 1.1 * Math.cos(a * 2)
  return { x: 28 + r * 1.25 * Math.cos(a), z: 9 + r * .8 * Math.sin(a) }
})
const course = createCourseGeometry(THREE, path)
const basin = createPondGeometry(THREE, outline)

// Ground with a bed below both surfaces.
const centre = createCourseGeometry(THREE, path, { step: .3 }).attributes.position, floor = (x, z) => {
  let h = 1.35 - .026 * x + .16 * Math.sin(x * .21) * Math.cos(z * .17) + .3
  let d = 1e9, y = 0
  for (let i = 3; i < centre.count; i += 7) {
    const e = Math.hypot(centre.getX(i) - x, centre.getZ(i) - z)
    if (e < d) { d = e; y = centre.getY(i) }
  }
  h = THREE.MathUtils.lerp(y - .55, Math.max(h, y + .25), THREE.MathUtils.smoothstep(d, .5, 2.6))
  const a = Math.atan2((z - 9) / .8, (x - 28) / 1.25), r = Math.hypot((x - 28) / 1.25, (z - 9) / .8), edge = 11.2 + 1.6 * Math.sin(a * 3) + 1.1 * Math.cos(a * 2)
  return Math.min(h, THREE.MathUtils.lerp(-1.1, h, THREE.MathUtils.smoothstep(r - edge, -3, .8)))
}
const land = new THREE.PlaneGeometry(130, 90, 390, 270).rotateX(-Math.PI / 2), p = land.attributes.position
for (let i = 0; i < p.count; i++) p.setY(i, floor(p.getX(i), p.getZ(i)))
land.computeVertexNormals()
scene.add(new THREE.Mesh(land, new THREE.MeshStandardMaterial({ color: 0x77814f, roughness: 1 })))

const look = { matchScene: true, windSpeed: .6, sunDir: sun.position.clone().normalize(), sunColor: 0xffe9c4, skyColor: 0xa9bccb, shallowColor: 0x6f7350, deepColor: 0x2c3a30, causticsStrength: .08, foamStrength: .25 }
const waters = [createWaterSurface(THREE, { ...look, geometry: course, flowSpeed: .8, ripple: .75 }), createWaterSurface(THREE, { ...look, geometry: basin, waterLevel: .3, ripple: .4 })]
scene.add(...waters.map(w => w.mesh))
if (params.has('low')) {
  camera.position.set(-19, 3.6, -8)
  camera.lookAt(4, .8, -5)
} else {
  camera.position.set(6, 17, 42)
  camera.lookAt(6, 0, 0)
}
function resize() {
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
addEventListener('resize', resize)
resize()
renderer.setAnimationLoop(now => {
  for (const w of waters) w.uniforms.uTime.value = params.has('t') ? Number(params.get('t')) : now / 1000
  renderer.render(scene, camera)
  document.body.dataset.ready = 'true'
})
