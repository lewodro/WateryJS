import * as THREE from 'three'
import { createStillSurface } from '../src/still.js'

// A calm pond with a mirror and an island, with WebGLRenderer. ?t=20 holds one second.
const params = new URLSearchParams(location.search)
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.toneMapping = THREE.ACESFilmicToneMapping
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .1, 400)
scene.background = new THREE.Color(0xb9c6cf)
const sun = new THREE.DirectionalLight(0xfff0d6, 3)
sun.position.set(-30, 34, -40)
scene.add(sun, new THREE.HemisphereLight(0xdbe8f4, 0x6d6a50, 1.5))

const round = (cx, cz, r, n = 48) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = r * (1 + .08 * Math.sin(a * 3)); return [cx + k * 1.4 * Math.cos(a), cz + k * Math.sin(a)] })
const outline = round(0, 0, 15), island = round(7, -3, 2.2), level = -.5
const pond = createStillSurface({ outline, holes: [island], level, ripple: .05 })
scene.add(pond.mesh)

const flat = o => o.map(([x, z]) => new THREE.Vector2(x, -z))
const land = new THREE.Shape([[-120, -120], [120, -120], [120, 120], [-120, 120]].map(p => new THREE.Vector2(...p)))
land.holes = [new THREE.Path(flat(outline))]
const turf = new THREE.MeshStandardMaterial({ color: 0x77814f, roughness: 1, side: THREE.DoubleSide }), grow = (shape, top) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, top - 1.2, 0)
  scene.add(new THREE.Mesh(g, turf))
}
grow(land, 0); grow(new THREE.Shape(flat(island)), -.1)
const box = (x, z, w, h, d, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .8 })); m.position.set(x, h / 2 - .1, z); scene.add(m) }
box(-6, -21, 9, 5, 6, 0xd8c9a8); box(-1, -20, 3, 11, 3, 0xb5573f); box(7, -3, .5, 3, .5, 0xf1ead9)
for (let i = 0; i < 7; i++) box(8 + i * 3.4, -22 - i % 2 * 2, .35, 4 + i % 3, .35, 0x57452f)

camera.position.set(-5, 2.2, 21); camera.lookAt(0, 1.4, -8)
const size = new THREE.Vector2(), light = sun.position.clone().normalize()
const fit = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix() }
addEventListener('resize', fit); fit()
renderer.setAnimationLoop(now => {
  renderer.getDrawingBufferSize(size)
  pond.update({ seconds: params.has('t') ? +params.get('t') : now / 1000, sun: light, sunlight: 0xfff0d6 })
  pond.capture(renderer, scene, camera, size.x / 2, size.y / 2)
  renderer.render(scene, camera)
})
