import { NoBlending } from 'three'
import { NodeMaterial } from 'three/webgpu'
export { StorageTexture } from 'three/webgpu'
import { wgslFn, uniform, texture, sampler, varying, uv, positionLocal, positionWorld, normalWorld, modelNormalMatrix, modelWorldMatrix, distance,
  attribute, positionGeometry, normalGeometry, dot, sin, float, smoothstep, mix, vec2, vec3, vec4 } from 'three/tsl'
import { photonOptions, photonWGSL } from './photon.js'
import { groundWGSL, compositeWGSL } from './shader-wgsl.js'
import { lagoonInputs, stoneSlots } from './inputs.js'

// WebGPU node materials of the lagoon passes. The uniform objects are the
// same Vector4 instances the WebGL path uses, so one update serves both.
function controls(u, kind) {
  const list = lagoonInputs.map(k => uniform(k === 'lgKind' ? kind : u[k].value, 'vec4'))
  for (let i = 0; i < stoneSlots; i++) list.push(uniform(u.lgStones.value[i], 'vec4'))
  return list
}
function images(maps) {
  const out = []
  for (const map of maps) {
    const node = texture(map)
    node.getUniformHash = () => node.uuid
    out.push(node, sampler(node))
  }
  return out
}

export function photonMaterial(u,layer,field) {
  const m = new NodeMaterial()
  Object.assign(m,photonOptions)
  const target=uniform(layer,'vec4')
  const profile=wgslFn(photonWGSL)(positionLocal,uniform(u.lgTiles.value,'vec4'),target,
    uniform(u.lgSun.value,'vec4'),uniform(u.lgSunW.value,'vec4'),uniform(u.lgLayers.value.w,'float'),...images([field]))
  m.vertexNode=vec4(profile.xy,.5,1)
  m.fragmentNode=vec4(target.yzw.mul(varying(profile.z)),1)
  return m
}

// Rooted instances use the same height-dependent phase as the GL pass.
// Frequencies complete an integer number of cycles at the 1000 s wrap.
function vegetation(material,u,color,bedSlope){
  const r=attribute('lagoonRoot','vec4'), h=attribute('lagoonHabit','vec4')
  const t=uniform(u.lgLevel.value,'vec4').w, f=uv().x
  const wave=sin(dot(r.xz,vec2(1.42,.75)).sub(t.mul(1.21265476)).add(f.mul(.86)))
  const eddy=sin(dot(r.xz,vec2(-.82,2.4)).sub(t.mul(.74141587)).add(f.mul(.61)))
  const load=wave.mul(.72).add(eddy.mul(.29)).add(.34).mul(h.w)
  const bend=vec2(.93,.36).mul(load.div(float(1).add(load.mul(load).mul(.55))))
  const turn=v=>vec2(h.x.mul(v.x).sub(h.y.mul(v.z)),h.y.mul(v.x).add(h.x.mul(v.z)))
  const y=positionGeometry.y
  const window=attribute('lagoonRange','vec4')
  const eye=uniform(u.lgEye.value,'vec4').xyz
  const d=distance(eye,modelWorldMatrix.mul(vec4(r.xyz,1)).xyz)
  const cover=smoothstep(window.x,window.y,d).mul(smoothstep(window.z,window.w,d).oneMinus())
  const size=cover.mul(cover.mul(-.71).add(1.71))
  const planar=turn(positionGeometry).add(bend.mul(y.mul(f))).mul(size)
  const rise=y.mul(float(1).sub(dot(bend,bend).mul(f).mul(f).mul(.59)))
  const vertical=rise.mul(size.mul(2).min(1))
  const n=turn(normalGeometry)
  const ny=normalGeometry.y.sub(dot(n,bend).mul(f).mul(1.45))
  // Optional per-root tangent plane. Carry the shear through the inverse
  // transpose too, so both backends light a tilted shell consistently.
  const slope=bedSlope?attribute('lagoonSlope','vec2').mul(uv().y):null
  const lift=bedSlope?vertical.add(dot(planar,slope)):vertical
  const lateral=bedSlope?n.sub(slope.mul(ny)):n
  material.positionNode=r.xyz.add(vec3(planar.x,lift,planar.y).mul(r.w))
  const normal=varying(modelNormalMatrix.mul(vec3(lateral.x,ny,lateral.y)).normalize())
  const tint=varying(color.mul(h.z).mul(mix(.22,1.29,smoothstep(.06,.91,f))))
  return {normal,tint}
}

export function groundMaterial(u, kind, maps, vertexColors, bedSlope) {
  const material = new NodeMaterial()
  material.name = 'Lagoon ground'
  const color=vertexColors?attribute('color','vec3'):vec3(1)
  const {normal,tint}=kind.x===2?vegetation(material,u,color,bedSlope):{normal:normalWorld,tint:color}
  material.fragmentNode = wgslFn(groundWGSL)(positionWorld, normal, tint, ...controls(u, kind), ...images([maps.caustic, maps.swell]))
  material.blending = NoBlending
  material.fog = false
  return material
}

export function compositeMaterial(u, maps) {
  const material = new NodeMaterial()
  material.name = 'Lagoon water'
  material.depthTest = material.depthWrite = false
  material.vertexNode = vec4(positionLocal.xy, .5, 1)
  const cover = texture(maps.bed)
  cover.getUniformHash = () => cover.uuid
  maps.coverNode = cover
  material.fragmentNode = wgslFn(compositeWGSL)(uv(), ...controls(u, u.lgKind.value),
    ...images([maps.caustic, maps.swell, maps.opaque, maps.ripple, maps.bed]), cover, sampler(cover))
  material.fog = false
  return material
}
