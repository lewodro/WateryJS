import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  createWaterSurface,
  createBuoyancySolver,
  createImpactRing,
  createSplashPool,
  computeShoreWetness,
  getWaterPreset,
  sampleWaveHeight,
} from '../src/index.js'

const params = new URLSearchParams(window.location.search)
const isTrailerMode = params.get('trailer') === '1'
if (isTrailerMode) {
  document.body.classList.add('trailer-mode')
}

// ---------------------------------------------------------------------------
// Preset environment profiles (water preset + wind/flow/temperature/sky tint)
// ---------------------------------------------------------------------------
const PRESET_PROFILES = {
  lagoon: {
    ...getWaterPreset('lagoon'),
    windSpeed: 2.2,
    windDir: [0.88, 0.47],
    flowSpeed: 0.15,
    flowDir: [0.6, 0.2],
    temperatureC: 24,
    sunColor: 0xffd79a,
    skyColor: 0x7cb8e8,
    fogSurface: 0xd9a87c,
    fogUnder: 0x0b4f66,
  },
  river: {
    ...getWaterPreset('river'),
    windSpeed: 2.6,
    windDir: [0.95, 0.3],
    flowSpeed: 1.65,
    flowDir: [0.96, 0.28],
    temperatureC: 16,
    sunColor: 0xffe2b0,
    skyColor: 0x89bce0,
    fogSurface: 0xc9b092,
    fogUnder: 0x104145,
  },
  ocean: {
    ...getWaterPreset('ocean'),
    windSpeed: 5.8,
    windDir: [0.82, -0.57],
    flowSpeed: 0.35,
    flowDir: [0.7, -0.4],
    temperatureC: 14,
    sunColor: 0xffc680,
    skyColor: 0x5c96cc,
    fogSurface: 0xb59584,
    fogUnder: 0x062542,
  },
  glacier: {
    ...getWaterPreset('glacier'),
    windSpeed: 1.6,
    windDir: [-0.6, 0.8],
    flowSpeed: 0.1,
    flowDir: [-0.4, 0.6],
    temperatureC: -2.4,
    sunColor: 0xfff0d4,
    skyColor: 0x9ecff0,
    fogSurface: 0xbcd4e6,
    fogUnder: 0x11496b,
  },
}

let activePresetName = 'lagoon'
let targetProfile = PRESET_PROFILES.lagoon

// ---------------------------------------------------------------------------
// Renderer, Scene, Camera, Controls
// ---------------------------------------------------------------------------
const host = document.getElementById('canvas-host')
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.08
host.appendChild(renderer.domElement)

const scene = new THREE.Scene()
const surfaceFogColor = new THREE.Color(targetProfile.fogSurface)
const underwaterFogColor = new THREE.Color(targetProfile.fogUnder)
const fog = new THREE.FogExp2(surfaceFogColor.getHex(), 0.0065)
scene.fog = fog

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.15, 420)
camera.position.set(17, 7.5, 22)

const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping = true
controls.dampingFactor = 0.06
controls.maxDistance = 58
controls.minDistance = 4
controls.maxPolarAngle = Math.PI * 0.92
controls.target.set(0, 0.4, 0)
controls.enabled = !isTrailerMode

// ---------------------------------------------------------------------------
// Golden-hour Lighting & Sky Dome
// ---------------------------------------------------------------------------
const SUN_DIR = new THREE.Vector3(-0.62, 0.34, -0.71).normalize()

const sunLight = new THREE.DirectionalLight(0xffd294, 2.8)
sunLight.position.copy(SUN_DIR).multiplyScalar(90)
scene.add(sunLight)

const hemiLight = new THREE.HemisphereLight(0x9bc8f0, 0x3b2c22, 0.95)
scene.add(hemiLight)

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uSunDir: { value: SUN_DIR.clone() },
    uTopColor: { value: new THREE.Color(0x1f4b78) },
    uHorizonColor: { value: new THREE.Color(0xf2a66b) },
    uSunColor: { value: new THREE.Color(0xfff1cc) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uSunDir;
    uniform vec3 uTopColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uSunColor;
    varying vec3 vWorldDir;
    void main() {
      vec3 dir = normalize(vWorldDir);
      float h = clamp(dir.y, 0.0, 1.0);
      vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.52));
      float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
      sky += uSunColor * pow(sunAmt, 14.0) * 0.45;
      sky += uSunColor * pow(sunAmt, 240.0) * 1.8;
      gl_FragColor = vec4(sky, 1.0);
    }
  `,
})
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), skyMat)
scene.add(skyDome)

// ---------------------------------------------------------------------------
// Procedural Volcanic / Sandstone Cove Seabed & Shoreline Boulders
// ---------------------------------------------------------------------------
function pseudoNoise(x, z) {
  return (
    Math.sin(x * 0.14 + z * 0.09) * 0.5 +
    Math.cos(x * 0.27 - z * 0.21) * 0.3 +
    Math.sin(x * 0.53 + z * 0.47) * 0.2
  )
}

function coveHeight(x, z) {
  const dist = Math.hypot(x, z)
  const angle = Math.atan2(z, x)
  // Open mouth of the cove toward +Z / +X, rocky amphitheater around -Z / -X
  const coveRimMask = 0.55 + 0.45 * Math.cos(angle + Math.PI * 0.65)
  const basin = -4.6 + Math.pow(dist / 36, 2.2) * (6.2 + coveRimMask * 7.5)
  const ridge = Math.max(0, (dist - 24) * 0.28 * coveRimMask)
  const detail = pseudoNoise(x, z) * (0.55 + Math.min(1.6, dist * 0.03))
  return Math.min(14.5, basin + ridge + detail)
}

function buildCoveSeabed() {
  const geo = new THREE.PlaneGeometry(130, 130, 128, 128)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)

  const sandColor = new THREE.Color(0xcfb184)
  const rockColor = new THREE.Color(0x52463d)
  const volcanicColor = new THREE.Color(0x2f2b2a)
  const tmpColor = new THREE.Color()

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = coveHeight(x, z)
    pos.setY(i, y)

    const rockBlend = THREE.MathUtils.clamp((y + 1.2) / 3.8, 0, 1)
    tmpColor.copy(sandColor).lerp(rockColor, rockBlend)
    if (y > 2.2) {
      tmpColor.lerp(volcanicColor, THREE.MathUtils.clamp((y - 2.2) / 6.0, 0, 0.65))
    }

    // Shoreline wetness darkening via WateryJS computeShoreWetness
    const wetness = computeShoreWetness(y, 0.0, 0.35, 0.9)
    const darken = 1.0 - wetness * 0.38
    colors[i * 3] = tmpColor.r * darken
    colors[i * 3 + 1] = tmpColor.g * darken
    colors[i * 3 + 2] = tmpColor.b * darken
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  })
  const mesh = new THREE.Mesh(geo, mat)
  scene.add(mesh)
}

function buildShorelineBoulders() {
  const boulderSpecs = [
    [-19, -18, 4.6, 3.2, 4.2],
    [-25, -8, 5.2, 3.8, 4.8],
    [-14, -24, 6.0, 4.5, 5.1],
    [4, -26, 5.5, 4.0, 4.6],
    [18, -21, 4.8, 3.4, 4.3],
    [25, -10, 4.2, 2.8, 3.9],
    [-24, 9, 3.6, 2.2, 3.4],
    [-11, -14, 2.2, 1.5, 2.0],
    [12, -13, 2.5, 1.6, 2.2],
    [22, 6, 3.0, 1.8, 2.7],
  ]

  const baseGeo = new THREE.DodecahedronGeometry(1, 1)
  const mat = new THREE.MeshStandardMaterial({
    color: 0x463e38,
    roughness: 0.86,
    metalness: 0.06,
    flatShading: true,
  })

  for (let i = 0; i < boulderSpecs.length; i++) {
    const [x, z, sx, sy, sz] = boulderSpecs[i]
    const rock = new THREE.Mesh(baseGeo, mat)
    const groundY = coveHeight(x, z)
    rock.position.set(x, Math.max(-0.9, groundY - 0.3), z)
    rock.scale.set(sx, sy, sz)
    rock.rotation.set(i * 0.4, i * 1.1, i * 0.25)
    scene.add(rock)
  }
}

buildCoveSeabed()
buildShorelineBoulders()

// ---------------------------------------------------------------------------
// WateryJS Surface + Impact Ring + Splash Particle Pool
// ---------------------------------------------------------------------------
const impactRing = createImpactRing({ maxImpacts: 16, decaySeconds: 3.6 })
const splashPool = createSplashPool({ maxParticles: 320, gravity: -9.81 })

const water = createWaterSurface(THREE, {
  width: 120,
  depth: 120,
  segments: 128,
  preset: 'lagoon',
  windSpeed: targetProfile.windSpeed,
  windDir: targetProfile.windDir,
  flowSpeed: targetProfile.flowSpeed,
  flowDir: targetProfile.flowDir,
  temperatureC: targetProfile.temperatureC,
  sunDir: [SUN_DIR.x, SUN_DIR.y, SUN_DIR.z],
  sunColor: targetProfile.sunColor,
  skyColor: targetProfile.skyColor,
  impacts: impactRing.data,
})
scene.add(water.mesh)

// 1 InstancedMesh for all splash drops & wave spray
const dropGeo = new THREE.IcosahedronGeometry(0.16, 1)
const dropMat = new THREE.MeshStandardMaterial({
  color: 0xeaf8ff,
  emissive: 0x4b7f94,
  emissiveIntensity: 0.35,
  roughness: 0.15,
  metalness: 0.05,
  transparent: true,
  opacity: 0.86,
})
const splashMesh = new THREE.InstancedMesh(dropGeo, dropMat, splashPool.maxParticles)
splashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
splashMesh.frustumCulled = false
scene.add(splashMesh)

const dummy = new THREE.Object3D()

function syncSplashInstancedMesh() {
  const count = splashPool.activeCount
  const { positions, scales, alphas } = splashPool
  for (let i = 0; i < count; i++) {
    const i3 = i * 3
    const s = scales[i] * (0.45 + 0.55 * alphas[i])
    dummy.position.set(positions[i3], positions[i3 + 1], positions[i3 + 2])
    dummy.scale.setScalar(s)
    dummy.updateMatrix()
    splashMesh.setMatrixAt(i, dummy.matrix)
  }
  splashMesh.count = count
  splashMesh.instanceMatrix.needsUpdate = true
}

// ---------------------------------------------------------------------------
// Stylized Wooden Boat + Buoyancy Solver
// ---------------------------------------------------------------------------
function createWoodenBoat() {
  const group = new THREE.Group()

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x6b3f24, roughness: 0.72 })
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x9c663f, roughness: 0.65 })
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe0,
    roughness: 0.85,
    side: THREE.DoubleSide,
  })
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xffa63d,
    emissiveIntensity: 2.0,
  })

  // Hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.62, 3.6), hullMat)
  hull.position.y = 0.12
  group.add(hull)

  // Pointed bow
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.86, 1.4, 4), hullMat)
  bow.rotation.x = Math.PI / 2
  bow.rotation.y = Math.PI / 4
  bow.position.set(0, 0.16, 2.35)
  group.add(bow)

  // Deck benches
  const bench1 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.42), trimMat)
  bench1.position.set(0, 0.42, -0.7)
  group.add(bench1)

  const bench2 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.42), trimMat)
  bench2.position.set(0, 0.42, 0.6)
  group.add(bench2)

  // Mast & warm sunlit sail
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.8, 8), trimMat)
  mast.position.set(0, 2.1, 0.15)
  group.add(mast)

  const sailGeo = new THREE.BufferGeometry()
  sailGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([
      0.04, 3.85, 0.15,
      0.04, 1.05, 0.15,
      0.04, 1.15, -1.65,
    ], 3)
  )
  sailGeo.computeVertexNormals()
  const sail = new THREE.Mesh(sailGeo, sailMat)
  group.add(sail)

  // Warm bow lantern
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lanternMat)
  lantern.position.set(0, 0.72, 1.85)
  group.add(lantern)

  const lanternLight = new THREE.PointLight(0xffb454, 1.8, 8)
  lanternLight.position.copy(lantern.position)
  group.add(lanternLight)

  return group
}

const boatMesh = createWoodenBoat()
scene.add(boatMesh)

const buoyancy = createBuoyancySolver({
  waterLevel: 0,
  windSpeed: targetProfile.windSpeed,
  windDir: targetProfile.windDir,
  damping: 0.9,
})

const boatBody = {
  x: 0,
  z: 0,
  y: 0,
  vy: 0,
  pitch: 0,
  roll: 0,
  draft: 0.16,
  stiffness: 20,
  points: [
    [0, 1.6],
    [0, -1.5],
    [0.7, 0],
    [-0.7, 0],
  ],
}

// ---------------------------------------------------------------------------
// Interactive UI: Presets, Dive/Surface Toggle, Click-to-Splash
// ---------------------------------------------------------------------------
const presetButtons = Array.from(document.querySelectorAll('[data-preset]'))
const diveToggleBtn = document.getElementById('dive-toggle')

function selectPreset(name) {
  if (!PRESET_PROFILES[name]) return
  activePresetName = name
  targetProfile = PRESET_PROFILES[name]
  for (const btn of presetButtons) {
    const active = btn.dataset.preset === name
    btn.classList.toggle('active', active)
    btn.setAttribute('aria-selected', String(active))
  }
}

for (const btn of presetButtons) {
  btn.addEventListener('click', () => selectPreset(btn.dataset.preset))
}

let isUnderwater = false
let diveTransition = null

function startCameraTransition(toPos, toTarget, duration = 1.35) {
  diveTransition = {
    elapsed: 0,
    duration,
    fromPos: camera.position.clone(),
    toPos: toPos.clone(),
    fromTarget: controls.target.clone(),
    toTarget: toTarget.clone(),
  }
}

if (diveToggleBtn) {
  diveToggleBtn.addEventListener('click', () => {
    isUnderwater = !isUnderwater
    diveToggleBtn.textContent = isUnderwater ? 'Surface' : 'Dive'
    diveToggleBtn.classList.toggle('active', isUnderwater)
    if (isUnderwater) {
      startCameraTransition(
        new THREE.Vector3(boatBody.x + 5.5, -2.6, boatBody.z + 6.5),
        new THREE.Vector3(boatBody.x - 4.0, 2.2, boatBody.z - 5.0),
        1.4
      )
    } else {
      startCameraTransition(
        new THREE.Vector3(17, 7.5, 22),
        new THREE.Vector3(0, 0.4, 0),
        1.4
      )
    }
  })
}

// Click-on-water raycast -> addImpact + emitSplash
const raycaster = new THREE.Raycaster()
const pointerNdc = new THREE.Vector2()
const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const hitPoint = new THREE.Vector3()
let pointerDownPos = { x: 0, y: 0 }

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY }
})

renderer.domElement.addEventListener('pointerup', (e) => {
  if (isTrailerMode) return
  const dragDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y)
  if (dragDist > 6) return

  pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1
  pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1
  raycaster.setFromCamera(pointerNdc, camera)
  if (raycaster.ray.intersectPlane(waterPlane, hitPoint)) {
    const t = water.uniforms.uTime.value
    impactRing.addImpact(hitPoint.x, hitPoint.z, t, 1.35)
    splashPool.emitSplash(hitPoint.x, 0.08, hitPoint.z, 1.25, 22)
  }
})

// ---------------------------------------------------------------------------
// Smooth Uniform Interpolation for Preset Transitions
// ---------------------------------------------------------------------------
const tmpShallow = new THREE.Color()
const tmpDeep = new THREE.Color()
const tmpSun = new THREE.Color()
const tmpSky = new THREE.Color()
const tmpSurfFog = new THREE.Color()
const tmpUnderFog = new THREE.Color()

function blendWaterPreset(dt) {
  const k = 1 - Math.exp(-dt * 2.6)
  const u = water.uniforms

  tmpShallow.setHex(targetProfile.shallowColor)
  tmpDeep.setHex(targetProfile.deepColor)
  tmpSun.setHex(targetProfile.sunColor)
  tmpSky.setHex(targetProfile.skyColor)
  tmpSurfFog.setHex(targetProfile.fogSurface)
  tmpUnderFog.setHex(targetProfile.fogUnder)

  u.uShallowColor.value.lerp(tmpShallow, k)
  u.uDeepColor.value.lerp(tmpDeep, k)
  u.uSunColor.value.lerp(tmpSun, k)
  u.uSkyColor.value.lerp(tmpSky, k)
  surfaceFogColor.lerp(tmpSurfFog, k)
  underwaterFogColor.lerp(tmpUnderFog, k)

  u.uClarity.value += (targetProfile.clarity - u.uClarity.value) * k
  u.uCausticsStrength.value += (targetProfile.causticsStrength - u.uCausticsStrength.value) * k
  u.uFoamStrength.value += (targetProfile.foamStrength - u.uFoamStrength.value) * k
  u.uWaterDepth.value += (targetProfile.waterDepth - u.uWaterDepth.value) * k
  u.uShoreFade.value += (targetProfile.shoreFade - u.uShoreFade.value) * k
  u.uIOR.value += (targetProfile.ior - u.uIOR.value) * k
  u.uShaftStrength.value += (targetProfile.shaftStrength - u.uShaftStrength.value) * k

  u.uWindSpeed.value += (targetProfile.windSpeed - u.uWindSpeed.value) * k
  u.uWindDir.value.x += (targetProfile.windDir[0] - u.uWindDir.value.x) * k
  u.uWindDir.value.y += (targetProfile.windDir[1] - u.uWindDir.value.y) * k
  u.uFlowSpeed.value += (targetProfile.flowSpeed - u.uFlowSpeed.value) * k
  u.uFlowDir.value.x += (targetProfile.flowDir[0] - u.uFlowDir.value.x) * k
  u.uFlowDir.value.y += (targetProfile.flowDir[1] - u.uFlowDir.value.y) * k
  u.uTemperatureC.value += (targetProfile.temperatureC - u.uTemperatureC.value) * k
}

// ---------------------------------------------------------------------------
// ?trailer=1 Autonomous 15-Second Cinematic Choreography
// ---------------------------------------------------------------------------
const TRAILER_DURATION = 15.0
let trailerSplashCooldown = 0
const camTargetVec = new THREE.Vector3()

function smoothstep01(t) {
  const c = THREE.MathUtils.clamp(t, 0, 1)
  return c * c * (3 - 2 * c)
}

function updateTrailerChoreography(elapsed, dt) {
  const t = elapsed % TRAILER_DURATION
  trailerSplashCooldown -= dt

  if (t < 4.0) {
    // 0-4s: Golden-hour lagoon establishing sweep over cove & gliding buoyant boat
    if (activePresetName !== 'lagoon') selectPreset('lagoon')
    const p = smoothstep01(t / 4.0)
    const angle = THREE.MathUtils.lerp(0.65, -0.35, p)
    const radius = THREE.MathUtils.lerp(27, 17, p)
    camera.position.set(
      Math.sin(angle) * radius,
      THREE.MathUtils.lerp(9.5, 4.8, p),
      Math.cos(angle) * radius
    )
    camTargetVec.set(boatBody.x * 0.6, 0.5, boatBody.z * 0.6)
    camera.lookAt(camTargetVec)
  } else if (t < 8.0) {
    // 4-8s: Close-up boat wake + rhythmic splash bursts + smooth preset switch (lagoon -> ocean -> glacier)
    if (t < 5.3) {
      if (activePresetName !== 'lagoon') selectPreset('lagoon')
    } else if (t < 6.7) {
      if (activePresetName !== 'ocean') selectPreset('ocean')
    } else {
      if (activePresetName !== 'glacier') selectPreset('glacier')
    }

    const p = smoothstep01((t - 4.0) / 4.0)
    const orbitA = THREE.MathUtils.lerp(-0.5, 1.15, p)
    camera.position.set(
      boatBody.x + Math.sin(orbitA) * 7.8,
      THREE.MathUtils.lerp(3.2, 2.1, p),
      boatBody.z + Math.cos(orbitA) * 7.8
    )
    camTargetVec.set(boatBody.x, boatBody.y + 0.45, boatBody.z)
    camera.lookAt(camTargetVec)

    if (trailerSplashCooldown <= 0) {
      trailerSplashCooldown = 0.72
      const sx = boatBody.x + (Math.sin(elapsed * 3.1) * 1.4)
      const sz = boatBody.z + (Math.cos(elapsed * 2.7) * 1.4)
      impactRing.addImpact(sx, sz, water.uniforms.uTime.value, 1.3)
      splashPool.emitSplash(sx, 0.1, sz, 1.25, 24)
    }
  } else if (t < 12.0) {
    // 8-12s: Underwater dive showcasing Snell's Window (TIR) + Volumetric Light Shafts + Caustics
    if (activePresetName !== 'lagoon') selectPreset('lagoon')
    const p = smoothstep01((t - 8.0) / 4.0)
    const diveY = p < 0.22
      ? THREE.MathUtils.lerp(1.4, -2.7, smoothstep01(p / 0.22))
      : THREE.MathUtils.lerp(-2.7, -2.2, (p - 0.22) / 0.78)
    const sweep = THREE.MathUtils.lerp(-0.4, 0.55, p)
    camera.position.set(
      Math.sin(sweep) * 9.0,
      diveY,
      Math.cos(sweep) * 9.0
    )
    // Look upward toward the sun through Snell's Window
    camTargetVec.set(-4.5, 3.8, -5.5)
    camera.lookAt(camTargetVec)
  } else {
    // 12-15s: Emerge back to golden-hour cove vista
    if (activePresetName !== 'lagoon') selectPreset('lagoon')
    const p = smoothstep01((t - 12.0) / 3.0)
    camera.position.set(
      THREE.MathUtils.lerp(4.6, 17.0, p),
      THREE.MathUtils.lerp(-2.0, 7.5, p),
      THREE.MathUtils.lerp(7.5, 22.0, p)
    )
    camTargetVec.set(0, THREE.MathUtils.lerp(2.2, 0.4, p), 0)
    camera.lookAt(camTargetVec)
  }
}

// ---------------------------------------------------------------------------
// Animation Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock()
let wakeTimer = 0
const waveSample = { height: 0, nx: 0, ny: 1, nz: 0 }

function animate() {
  requestAnimationFrame(animate)
  const dt = Math.min(clock.getDelta(), 0.05)
  const elapsed = clock.elapsedTime

  // Smoothly blend preset uniforms
  blendWaterPreset(dt)

  // Advance water time uniform
  water.syncSignals(null, dt)
  const waterTime = water.uniforms.uTime.value

  // Glide boat along a gentle figure-8 cove path
  const pathT = elapsed * 0.24
  const nextX = Math.sin(pathT) * 8.5
  const nextZ = Math.sin(pathT * 2.0) * 4.2
  const dx = nextX - boatBody.x
  const dz = nextZ - boatBody.z
  const speed = Math.hypot(dx, dz) / Math.max(dt, 0.001)
  boatBody.x = nextX
  boatBody.z = nextZ

  buoyancy.stepBody(boatBody, dt, waterTime)

  boatMesh.position.set(boatBody.x, boatBody.y, boatBody.z)
  const heading = Math.atan2(dx, dz)
  boatMesh.rotation.set(boatBody.pitch, heading, boatBody.roll)

  // Emit periodic boat wake ripples & bow spray
  wakeTimer += dt
  if (wakeTimer >= 0.24) {
    wakeTimer = 0
    const dirX = Math.sin(heading)
    const dirZ = Math.cos(heading)
    impactRing.addWake(boatBody.x - dirX * 1.6, boatBody.z - dirZ * 1.6, speed * 1.4, waterTime)

    sampleWaveHeight(boatBody.x + dirX * 1.8, boatBody.z + dirZ * 1.8, waterTime, {
      windSpeed: water.uniforms.uWindSpeed.value,
      windDir: water.uniforms.uWindDir.value,
    }, waveSample)
    if (water.uniforms.uWindSpeed.value > 2.0) {
      splashPool.emitWaveSpray(
        boatBody.x + dirX * 1.8,
        waveSample.height + 0.12,
        boatBody.z + dirZ * 1.8,
        dirX,
        dirZ,
        0.7,
        6
      )
    }
  }

  // Step splash particles & sync InstancedMesh
  splashPool.step(dt)
  syncSplashInstancedMesh()

  // Camera update (trailer mode vs interactive mode)
  if (isTrailerMode) {
    updateTrailerChoreography(elapsed, dt)
  } else {
    if (diveTransition) {
      diveTransition.elapsed += dt
      const p = smoothstep01(diveTransition.elapsed / diveTransition.duration)
      camera.position.lerpVectors(diveTransition.fromPos, diveTransition.toPos, p)
      controls.target.lerpVectors(diveTransition.fromTarget, diveTransition.toTarget, p)
      if (p >= 1) diveTransition = null
    }
    controls.update()
  }

  // Smoothly shift fog when submerged below water level
  const submerged = camera.position.y < -0.05
  fog.color.lerp(submerged ? underwaterFogColor : surfaceFogColor, 1 - Math.exp(-dt * 8))
  const targetDensity = submerged ? 0.042 : 0.0065
  fog.density += (targetDensity - fog.density) * (1 - Math.exp(-dt * 8))

  renderer.render(scene, camera)
}

animate()

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})
