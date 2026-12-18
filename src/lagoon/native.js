import { NoBlending } from 'three'
import { NodeMaterial } from 'three/webgpu'
export { StorageTexture } from 'three/webgpu'
import { wgslFn, uniform, texture, sampler, varying, uv, positionLocal, positionWorld, normalWorld, vec4 } from 'three/tsl'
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

export function groundMaterial(u, kind, maps) {
  const material = new NodeMaterial()
  material.name = 'Lagoon ground'
  material.fragmentNode = wgslFn(groundWGSL)(positionWorld, normalWorld, ...controls(u, kind), ...images([maps.caustic, maps.swell]))
  material.blending = NoBlending
  material.fog = false
  return material
}

export function compositeMaterial(u, maps) {
  const material = new NodeMaterial()
  material.name = 'Lagoon water'
  material.depthTest = material.depthWrite = false
  material.vertexNode = vec4(positionLocal.xy, .5, 1)
  material.fragmentNode = wgslFn(compositeWGSL)(uv(), ...controls(u, u.lgKind.value),
    ...images([maps.caustic, maps.swell, maps.opaque, maps.ripple, maps.bed]))
  material.fog = false
  return material
}
