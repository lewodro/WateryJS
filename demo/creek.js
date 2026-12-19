import {
  Color, DirectionalLight, Float32BufferAttribute, HemisphereLight, Mesh, MeshStandardMaterial,
  PlaneGeometry, BufferGeometry, InstancedMesh, Object3D, Vector2, FogExp2, DataTexture,
  LinearFilter, RedFormat
} from 'three'
import { aquaticPlants } from './plants.js'
import { createRapids } from '../src/rapids.js'
import { createSpillway, createCascade } from '../src/plunge.js'
import { riparian } from './riparian.js'
import { piece } from './land/piece.js'
import * as hydrology from '../src/reach.js'
import { currentMap, stoneCurrent, sampleCurrent, shoreField, shoreStages, basinChart } from '../src/index.js'
import { stoneHead } from '../src/stone-head.js'
import { mineral } from './mineral.js'
import { horizon } from './horizon.js'
import { random, ridge, smooth, turn } from './seed.js'

// Local box projection by the dominant triangle axis. A top or side
// cannot collapse to a line at the poles of a spherical parameterisation.
function rockGeometry(positions, indices, large, id, neutral) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setIndex(Array.from(indices))
  g.computeVertexNormals()
  const geo = g.toNonIndexed()
  const p = geo.attributes.position, uv = [], shade = []
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j), y = p.getY(j), z = p.getZ(j)
    const axis = j - j%3
    const n = geo.attributes.normal
    const nx = Math.abs(n.getX(axis)+n.getX(axis+1)+n.getX(axis+2))
    const ny = Math.abs(n.getY(axis)+n.getY(axis+1)+n.getY(axis+2))
    const nz = Math.abs(n.getZ(axis)+n.getZ(axis+1)+n.getZ(axis+2))
    if (ny > nx && ny > nz) uv.push(x,z)
    else if (nx > nz) uv.push(z,y)
    else uv.push(x,y)
    const moss = large ? smooth(0.52, 0.77, ridge(x * 6 + id, z * 5 + y) + 0.47 * y) : 0
    const k = 0.22 + 0.76 * smooth(-0.19, 0.21, y)
    if(neutral) {
      const grey = k*(1-.5*moss)
      shade.push(grey*.994,grey,grey*1.006)
    } else shade.push(k * (1 - 0.61 * moss), k * (1 - 0.4 * moss), k * (1 - 0.85 * moss))
  }
  geo.setAttribute('color', new Float32BufferAttribute(shade, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geo
}

// Small static occluders still have contact in the shade. Only one
// channel, one upload, no extra pass or per-frame CPU work.
function occlusion(size) {
  const n = 1024, data = new Uint8Array(n*n).fill(255)
  const map = new DataTexture(data,n,n,RedFormat)
  map.channel = 1
  map.magFilter = map.minFilter = LinearFilter
  map.needsUpdate = true
  return { map, add(x,z,r) {
    const u = n * (0.5 + x/size), v = n * (0.5 + z/size), w = r*n/size
    for (let j = Math.max(0,Math.floor(v-w)); j < Math.min(n,v+w); j++) {
      for (let i = Math.max(0,Math.floor(u-w)); i < Math.min(n,u+w); i++) {
        const d = ((i+0.5-u)**2 + (j+0.5-v)**2)/(w*w)
        data[j*n+i] = Math.min(data[j*n+i], 255 * (0.12 + 0.88*smooth(0.1,1,d)))
      }
    }
  } }
}

// Bank study (W02): a gentle gravel bar on the outer bank with two shallow
// hollows and a steep cut bank behind it. Local coordinate s is the
// distance from the channel centre line; heights in metres.
export const barHollows = [
  { s: 1.5, z: -0.36, rs: 0.22, rz: 0.17, depth: 0.07 },
  { s: 1.74, z: 0.38, rs: 0.27, rz: 0.19, depth: 0.065 }
]
export const barLevels = [-0.075, -0.05, -0.025, 0, 0.025, 0.05, 0.075]
function gravelBar(s, z, x) {
  const along = smooth(-1.35, -0.95, z) * (1 - smooth(1.0, 1.4, z))
  const across = smooth(0.42, 0.8, s) * (1 - smooth(1.98, 2.85, s))
  const weight = along * across
  if (weight <= 0) return { weight: 0, height: 0 }
  let h = -0.1 + 0.15 * (s - 0.8) / 1.2 + 0.014 * (ridge(x * 7.3, z * 7.3) - 0.5) + 0.006 * (ridge(x * 23, z * 23) - 0.5)
  for (const p of barHollows) {
    // Each pocket has a scoured inlet, a gravel spur and a shallow
    // side basin. The mesh and the drainage flood use this same surface.
    const flip = p.z < 0 ? -1 : 1
    const a = (s - p.s) / p.rs, b = flip * (z - p.z) / p.rz
    if (Math.abs(a)>2.8 || Math.abs(b)>2.8) continue
    const u = a + .17*Math.sin(3.9*b + 1.4*a) + .21*(ridge(16*x,15*z)-.5)
    const v = b + .24*Math.sin(3.2*a - .64*b) + .28*(ridge(15*z,23*x)-.5)
    const cup = Math.exp(-1.68*(u*u+v*v))
    const inlet = Math.exp(-4.4*((a-.49)**2 + (b+.56)**2))
    const spur = Math.exp(-7.8*((a-.52)**2 + (b-.08)**2))
    h -= p.depth * (cup + .65*inlet - .24*spur)
  }
  return { weight, height: h }
}

export function creek(scene, mode = 'creek', seed = 6138, shedding = true, { bar = false, clearing = null, neutral = false, discharge='normal',ford=false } = {}) {
  const rain = mode === 'rain', lake = mode === 'lake', falls = mode === 'falls', fast = mode === 'rapids' || falls
  const study = bar && mode === 'creek'
  const rand = random(seed)
  const { map } = horizon(scene, neutral ? 'slate' : lake ? 'evening' : rain ? 'rain' : 'pool', rain ? 0.82 : 1)
  const direction = lake ? [-0.09,neutral ? .34 : .194,-0.97] : [-0.29, 0.79, -0.54]
  const sun = new DirectionalLight(neutral ? 0xfff5e5 : lake ? 0xffb565 : 0xffefd2, rain ? 0.43 : lake ? 4.65 : 4.1)
  sun.position.fromArray(direction).multiplyScalar(lake ? 26 : 13)
  sun.castShadow = !rain
  const extent = lake ? 12 : 6
  Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 0.2, far: 53 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.004
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  scene.fog = new FogExp2(lake ? 0xffc28d : rain ? 0x9db0b9 : 0xc3d4c8, lake ? 0.019 : rain ? 0.075 : 0.043)
  if(neutral)scene.fog.color.setHex(rain ? 0x9eaab2 : 0xb5c3cb)
  scene.add(sun, new HemisphereLight(neutral ? 0xcbd9e6 : lake ? 0xb9caff : 0xc8e4ff, neutral ? 0x92908c : 0x87875b, rain ? 1.44 : lake ? 1.12 : 1.04))
  const center = z => -0.56 * Math.sin(z * 0.91) + 0.95 * smooth(3,8,-z)
  const spill=falls?createSpillway({seed,centre:center(-1.62),flow:discharge}):null
  const shelf = z => falls ? 0.86 * (1-smooth(-1.78,-1.36,z)) : 0
  function natural(x, z) {
    const bend = Math.abs(x - center(z))
    const b = lake ? smooth(4.5, 6.7, Math.hypot(bend,z*0.32) + 0.83*ridge(x,z)) :
      smooth(1.05, 2.67, bend + 0.53 * ridge(x,z))
    const close = smooth(lake ? 14 : 11, lake ? 19 : 15,Math.abs(z))
    const surface=shelf(z) + (lake ? -0.78 : -0.46) + (lake ? 1.47 : 1.04) * b + 0.31 * ridge(x * 1.4, z * 1.4) +
      close*1.6 + smooth(lake ? 6 : 3,12,bend)*ridge(x*0.23,z*0.18)*(lake ? 1.33 : 2.3)
    if(!spill||z < -3.1||z>1.3)return surface
    const d=z-spill.lipZ(x),section=spill.crest(x)
    const sill=section+.14*b-.23*smooth(.0,.73,-d)
    const scour=-.55+.24*ridge(2*x,3*z)-.29*Math.exp(-((d-.77)**2)*2.1)
    const h=sill+(scour-sill)*smooth(.0,.238,d+.049*(ridge(x*7,z*11)-.53))
    const blend=smooth(-3.1,-2.14,z)*(1-smooth(-.52,1.3,z))*(1-smooth(1.33,2.1,bend))
    return surface+(h-surface)*blend
  }
  function bed(x, z) {
    const h = natural(x, z)
    if (!study) return h
    const g = gravelBar(x - center(z), z, x)
    return g.weight > 0 ? h + (g.height - h) * g.weight : h
  }
  function light(x, z) {
    if (lake || rain) return 0.84
    const gap = 0.15 * Math.cos(x * 1.4 - z * 1.84) + 0.18 * Math.sin(x * 2.33 + z * 1.13)
    return smooth(0.34, 0.64, ridge(2 * x, 2 * z) + gap + 0.48 * (ridge(x * 9, z * 9) - 0.5))
  }
  const aoSize = lake ? 16 : 9, ao = occlusion(aoSize)
  const spanX = lake ? 46 : 24, spanZ = lake ? 46 : 36
  const geometry = new PlaneGeometry(spanX, spanZ, 224, 288).rotateX(-Math.PI / 2)
  // Height of the rendered coarse floor, piecewise linear on its own
  // triangles. The analytic bed has 9 cm detail that the 20 cm grid omits.
  function floorAt(x, z) {
    const sx = spanX / 224, sz = spanZ / 288
    const fx = Math.min(223.999, Math.max(0, (x + spanX / 2) / sx)), fz = Math.min(287.999, Math.max(0, (z + spanZ / 2) / sz))
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j
    const x0 = -spanX / 2 + i * sx, z0 = -spanZ / 2 + j * sz
    const a = bed(x0, z0), b = bed(x0, z0 + sz), c = bed(x0 + sx, z0 + sz), d = bed(x0 + sx, z0)
    // PlaneGeometry splits each quad into (a, b, d) and (b, c, d).
    return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v)
  }
  // The study bar needs ~1.5 cm triangles to hold its hollows; the coarse
  // floor is lowered underneath and a dense patch carries the exact bed.
  const patch = study ? { minX: -0.25, maxX: 3.1, minZ: -1.45, maxZ: 1.5, inset: 0.16 } : null
  const under = (x, z) => patch && x > patch.minX + patch.inset && x < patch.maxX - patch.inset &&
    z > patch.minZ + patch.inset && z < patch.maxZ - patch.inset
  function surface(geometry, lift, lower) {
    const { position, uv } = geometry.attributes, tint = [], uv1 = []
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), h = bed(x, z)
      position.setY(i, h + lift - (lower && under(x, z) ? 0.12 : 0))
      uv.setXY(i, x / 1.42, (z-(falls?.94*h:0))/1.42)
      uv1.push(x/aoSize + 0.5,z/aoSize + 0.5)
      // A baked dark strip marks the fixed waterline of the ordinary scene.
      // With a moving level the shore memory darkens the ground instead.
      const v = (0.12 + 0.79 * light(x,z)) * (0.32 + 0.62 * ridge(x*3,z*3)) *
        (study ? 0.86 : 0.5 + 0.5*smooth(0,0.11,Math.abs(h-0.014)))
      const b = smooth(-0.13, 0.31, h)
      if(neutral){
        const l = (.85 - .32 * b) * v + .036+(falls?.095*Math.exp(-((z+1.6)**2)/.21):0)
        tint.push(l, l * .992, l * .97)
      } else tint.push(v * (0.81 - 0.61 * b), v * (0.7 - 0.48 * b), v * (0.48 - 0.4 * b))
    }
    geometry.computeVertexNormals()
    geometry.setAttribute('color', new Float32BufferAttribute(tint,3))
    geometry.setAttribute('uv1', new Float32BufferAttribute(uv1,2))
    return geometry
  }
  surface(geometry, 0, true)
  const ground = new MeshStandardMaterial({
    ...mineral(true,neutral), vertexColors: true, roughness: 0.91, normalScale: new Vector2(0.42,0.42), aoMap: ao.map
  })
  const floor = new Mesh(geometry, ground)
  floor.receiveShadow = true
  scene.add(floor)
  if (patch) {
    const w = patch.maxX - patch.minX, d = patch.maxZ - patch.minZ
    const fine = new PlaneGeometry(w, d, Math.round(w / 0.015), Math.round(d / 0.015)).rotateX(-Math.PI / 2)
      .translate((patch.minX + patch.maxX) / 2, 0, (patch.minZ + patch.maxZ) / 2)
    const bar = new Mesh(surface(fine, 0.003, false), ground)
    bar.receiveShadow = true
    scene.add(bar)
  }
  const material = new MeshStandardMaterial({ ...mineral(false,neutral), vertexColors: true,
    normalScale: new Vector2(0.44,0.44), roughness: rain ? 0.38 : 0.59 })
  material.map.repeat.set(1.34,1.34)
  material.normalMap.repeat.set(1.34,1.34)
  const stone = new Object3D(), pigment = new Color(), obstacles = [], cuts = []
  const accents = falls ? [[-.92,-.22,.92],[1.68,-1.47,1.04],[-.27,-1.82,.73],[.51,.91,.67]] : fast ? [[-0.64,-0.23,1.08],[0.84,-1.34,1.35],[-0.22,-2.43,1.22],[0.42,0.62,0.91],
    [0.26,-3.49,1.27],[-0.92,-3.1,1.39]] : [[-0.85,-0.49,0.88],[0.86,-1.65,1.12],[-0.27,-3.05,1.33]]
  for (let i = 0; i < 13; i++) {
    const large = i < 7, count = large ? 17 : 316
    const { positions, indices } = piece({ id: 'bank-' + i, seed: i + 367, rock: i % 2 ? 'granite' : 'limestone',
      kind: large ? (i % 3 ? 'boulder' : 'pebble') : 'pebble', lod: large ? 'mid' : 'far',
      weathering: 0.46, age: 0.74, transport: large ? 0.69 : 0.81 })
    const mesh = new InstancedMesh(rockGeometry(positions, indices, large, i, neutral), material, count)
    for (let j = 0; j < count; j++) {
      let z = rand() * 10.1 - 7
      let x = large ? (rand() > 0.5 ? 1 : -1) * ((lake ? 4.58 : 1.26) + 1.31 * rand()) + center(z) : rand() * 5.4 - 2.7
      if (lake && !large) x += 3.17
      let size = large ? 0.24 + 1.02 * rand() ** 2 : 0.027 + 0.22 * rand() ** 4
      const accent = j === 0 && !lake && i < accents.length
      if (accent) [x,z,size] = accents[i]
      const h = accent ? shelf(z)-0.125 : bed(x,z) - size*(large ? 0.092 : 0.016)
      // The study keeps its gravel bar free of boulders (same random draws).
      const s = x - center(z)
      const cleared = (study && large && s > 0.55 && s < 2.25 && z > -1.25 && z < 1.3) ||
        (falls && !accent && Math.abs(z-spill.lipZ(x))<.32 && Math.abs(x-spill.centre)<2.13)
      stone.position.set(x,h,z)
      stone.rotation.set(0.48 * (rand()-0.5), rand()*turn, 0.57 * (rand()-0.5))
      stone.scale.set(size,size*(0.62+0.5*rand()),size*(0.58+0.67*rand()))
      if (cleared) stone.scale.setScalar(1e-5)
      stone.updateMatrix()
      mesh.setMatrixAt(j,stone.matrix)
      const warmth = rand()-0.5, v = (0.15+0.64*rand()) * (0.25+0.68*light(x,z)) * (accent ? 0.75 : 1)
      mesh.setColorAt(j,neutral ? pigment.setRGB(v*(.96+.06*warmth),v,v*(1.025-.1*warmth)) :
        pigment.setRGB(v*(0.97+0.43*warmth),v*0.92,v*(0.85-0.55*warmth)))
      if (cleared) continue
      ao.add(x,z,size*0.77)
      if (large && size > 0.28) cuts.push({ positions, indices, matrix: stone.matrix.elements.slice(), h, size, z })
      if (large && size > 0.28 && Math.abs(h-shelf(z)) < size*0.5) {
        const obstacle = hydrology.stoneSection(positions, indices, stone.matrix.elements,shelf(z))
        if (obstacle?.radius > 0.058) obstacles.push(obstacle)
      }
    }
    mesh.receiveShadow = mesh.castShadow = true
    scene.add(mesh)
  }
  // The study keeps the bar itself open; the cut bank behind keeps its plants.
  // An optics study keeps its test basin free of plants (per scene rectangle).
  const open = clearing?.[mode] ?? null
  const clear = study ? (x, z) => { const s = x - center(z); return s > 0.3 && s < 2.3 && z > -1.5 && z < 1.55 } :
    open ? (x, z) => x > open.minX && x < open.maxX && z > open.minZ && z < open.maxZ : null
  if (!neutral) riparian(scene,{bed,light,center,lake,seed,clear})
  const floaters=neutral ? null : aquaticPlants(scene,{seed,lake,center,bed,light,shelf,clear})
  const reach = lake ? null : hydrology.bakeReach({
    sections: [-8, 5].map(s => ({ s, halfWidth: 3.5, depth: 0.5 })),
    depthAt: (s, x) => shelf(s)-bed(x,s), obstacles, columns: 129, maxStep: 0.048, speed: fast ? 0.77 : 0.31
  })
  const basin = lake && basinChart({minX:-8,maxX:8,minZ:-19,maxZ:19,depthAt:(x,z)=>-bed(x,z),cell:0.18,recovery:9})
  const wind = [0,0]
  let row=0
  let field = currentMap({
    minX: lake ? -8 : -3.5, maxX: lake ? 8 : 3.5, minZ: lake ? -19 : -8, maxZ: lake ? 19 : 5,
    width: lake ? 128 : reach.columns, height: lake ? 256 : reach.rows,
    sample(x,z,v) {
      if (lake) {
        basin.sample(x,z,wind)
        v.depth = -bed(x,z)
        v.z = 0.054 * wind[1]
      } else {
        // A reach samples cell centres on locally refined stations.
        // Resample those positions to the uniform, edge-aligned map.
        while(row+2<reach.rows && z>reach.station[row+1])row++
        const t=(z-reach.station[row])/(reach.station[row+1]-reach.station[row])
        const u=Math.min(reach.columns-1,Math.max(0,(x+3.5)*reach.columns/7-.5))
        const col=Math.min(reach.columns-2,Math.floor(u)), a=u-col
        const i=row*reach.columns+col,j=i+reach.columns
        const interpolate=data=>(1-t)*((1-a)*data[i]+a*data[i+1])+t*((1-a)*data[j]+a*data[j+1])
        v.depth=interpolate(reach.depth)
        v.x=interpolate(reach.across)
        v.z=interpolate(reach.along)
        v.foam = interpolate(reach.foam) * (fast ? 0.78 : rain ? 0.16 : 0.32) + smooth(1.34,2.4,v.z)*(fast ? 0.15 : 0.02)
      }
      v.sun = light(x,z)
      if(ford)v.mobility=smooth(-1.04,-.35,x)*(.76+.22*ridge(x*2,z*3))
    }
  })
  const shoreGrid={
    minX:lake?-7:-3.5,maxX:lake?7:3.5,minZ:lake?-11:-8,maxZ:lake?7:5,
    width:lake?512:344,height:lake?672:640,bed,
    velocity:(x,z,v)=>sampleCurrent(field,x,z,v)
  }
  // Level-dependent stone sections: the same boulders cut at each stage.
  const sectionsAt = level => level === 0 ? obstacles : cuts.filter(c => Math.abs(c.h - shelf(c.z) - level) < c.size*0.5)
    .map(c => hydrology.stoneSection(c.positions, c.indices, c.matrix, shelf(c.z) + level)).filter(o => o?.radius > 0.058)
  const bank=falls ? null : study ? shoreStages({...shoreGrid,levels:barLevels,obstacles:sectionsAt,level:0}) :
    shoreField({...shoreGrid,obstacles})
  if(mode==='creek')field=stoneCurrent({field,bank,obstacles,shedding,depthAt:(x,z)=>-bed(x,z)})
  // The sheet bakes its own level. The shading still needs to know where a
  // stone is wet and which share of its edge carries foam.
  if(mode==='rapids')field.head=stoneHead({field,bank,obstacles,depthAt:(x,z)=>-bed(x,z)})
  const sheet = falls ? createCascade({spill,bed,center}) : fast ? createRapids({field,bed,center,flow:1.12,obstacles,columns:176,rows:320,calm:.85,bow:1.1,lap:.02}) : null
  const emitters = sheet?.emitters??[]
  if (!falls && fast) {
    for(const o of obstacles) {
      if(o.radius<0.24 || o.s < -4 || o.s>1.3) continue
      for(const x of [o.bounds.minY-0.045,o.bounds.maxY+0.045]){
        if(bed(x,o.s)<-0.08)emitters.push({x,z:o.s,y:0.014,vz:0.48,speed:0.59+rand()*0.43,radius:0.05,size:0.0039})
      }
    }
  }
  return { bed, ground: patch ? null : floorAt, center, light, lake, seed, emitters, track:sheet?.track, floaters, settings: {
    bank, foamDrift:mode==='creek'?2150:0, scattering:lake?.61:1.04, shoreFoam:lake?1.04:1.10,runup:lake?1.2:.81,
    wetSand: false, horizon:[0.82,1.07,1.23],
    sheet, sheetOnly: fast,
    environment: map, field, sun: direction, wind: lake ? 0.57 : mode==='rapids' ? .34 : fast ? 0.54 : rain ? 0.25 : 0.19,
    flow: fast ? 1.12 : lake ? 1 : 0.92, density: lake ? 1.15 : rain ? 1.52 : 0.82, caustics: rain ? 0 : lake ? 1.8 : mode==='rapids' ? .8 : 1.32,
    tint: lake ? [0.012,0.081,0.077] : [0.005,0.079,0.068], haze: lake ? 0.006 : 0.006,
    rain: rain ? 0.84 : 0, intensity: rain ? 0.04 : lake ? 3.2 : 1,
    // Estimated share of direct sun in the opaque radiance of open ground.
    directShare: rain ? 0.1 : lake ? 0.55 : 0.75,
    sunlight: neutral ? [1,.944,.865] : lake ? [1,0.47,0.14] : [1,0.93,0.78]
  } }
}
