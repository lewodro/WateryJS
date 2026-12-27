// Build once for distribution. Importing the surface never loads a shader
// transpiler, and small fixes to the optical model have just one source.
import { writeFile, readFile } from 'node:fs/promises'
import GLSLDecoder from 'three/addons/transpiler/GLSLDecoder.js'
import WGSLEncoder from 'three/addons/transpiler/WGSLEncoder.js'
import Transpiler from 'three/addons/transpiler/Transpiler.js'
import { lightInputs, lightImages, lightBody } from '../src/light-field.js'
import { interfaceBody, interfaceInputs, interfaceImages } from '../src/interface.js'
import { displacement } from '../src/profile.js'
import { driftInputs, driftImages, inkInputs, inkImages, driftVertex, driftFragment } from '../src/foam-drift.js'
import { wakeInputs, wakeImages, wakeBody } from '../src/wake-field.js'
import { stepInputs, stepImages, stepBody } from '../src/dynamics.js'
import { images, inputs, waterBody } from '../src/pass.js'
import { fieldInputs, fieldImages, fieldBody } from '../src/contact.js'

function compile(inputs,images,bodySource,first,entry,fn) {
  const glsl = Object.entries(inputs).map(([k, v]) => 'uniform ' + v + ' ' + k + ';').join('\n') + bodySource
  const shader = new Transpiler(new GLSLDecoder(), new WGSLEncoder()).parse(glsl)
  const types = { vec4: 'vec4f', mat3: 'mat3x3f' }
  const controls = Object.entries(inputs)
  const samplers = Object.entries(images)
  const args = ['coord:vec2f', ...controls.map(([k, v]) => 'val_' + k + ':' + types[v])]
  const functions = []
  const resources = new Map()
  const globals = controls.map(([k, v]) => 'var<private> ' + k + ':' + types[v] + ';')

  // A framebuffer's native Y axis points down. Uploaded array layers and
  // current/sky data use the same row order as the OpenGL source.
  for (const [k, kind] of samplers) {
    const name = 'read_' + k, array = kind === 'array', depth = kind === 'depth'
    const handles = new Map([[k, depth ? 'texture_depth_2d' : array ? 'texture_2d_array<f32>' : 'texture_2d<f32>']])
    if (!depth) handles.set(k + 'S', 'sampler')
    resources.set(name, handles)
    const values = Array.from(handles, ([key, type]) => key + ':' + type)
    args.push(...values)
    values.push('q:vec2f')
    if (array) values.push('layer:f32')
    if (!depth) values.push('m:f32')
    const uv = depth || kind === 'colour' ? 'vec2f(q.x,1.-q.y)' : 'q'
    const code = depth ?
      'let wh=vec2i(textureDimensions(' + k + '));return textureLoad(' + k +
        ',clamp(vec2i(' + uv + '*vec2f(wh)),vec2i(0),wh-1),0);' :
      'return textureSampleLevel(' + k + ',' + k + 'S,' + uv + (array ? ',i32(layer)' : '') + ',m);'
    functions.push('fn ' + name + '(' + values.join(',') + ')->' + (depth ? 'f32' : 'vec4f') + '{' + code + '}')
  }

  const start = shader.indexOf('fn '+first)
  if (start < 0) throw new Error('Unsupported shader compiler output')
  const body = shader.slice(start).replace(/\buniforms\./g, '').replace(/\batan\(/g, 'atan2(')
    .replace(/1\. \+ \( \( \( irradiance - 1\. \)/, 'vec2f(1.) + ( ( ( irradiance - vec2f(1.) )')
  for (const part of body.split(/\n(?=fn )/)) {
    const signature = part.match(/^fn (\w+)\(/)
    if (!signature) throw new Error('Unrecognised function ' + part.slice(0, 60))
    const name = signature[1], handles = new Map()
    // The source is in dependency order. A WGSL texture handle can be a
    // function parameter, but cannot be assigned to private storage.
    let s = part.replace(/\b(\w+)\(/g, (call, callee) => {
      const reads = resources.get(callee)
      if (!reads?.size) return call
      for (const [k, v] of reads) handles.set(k, v)
      return call + [...reads.keys()].join(',') + ','
    })
    resources.set(name, handles)
    const params = Array.from(handles, ([k, v]) => k + ':' + v).join(',')
    if (params) s = s.replace(signature[0], signature[0] + params + ',')
    functions.push(s.replace(/\n\n+/g, '\n').trim())
  }
  const code = [
    'fn '+fn+'(' + args.join(',') + ')->vec4f{',
    ...controls.map(([k]) => k + '=val_' + k + ';'),
    'return '+(entry==='waShade'?'vec4f(':'')+entry+'(' + [...resources.get(entry).keys()].join(',') + ',coord)'+(entry==='waShade'?',1.)':'')+';',
    '}', ...globals, ...functions
  ].join('\n')
  return code
}
const surface=compile(inputs,images,waterBody,'waterBedFocus','waShade','waterySurface')
const grid=compile(interfaceInputs,interfaceImages,interfaceBody,'waSample','waGridPoint','wateryInterface')
const sunlight=compile(lightInputs,lightImages,lightBody,'waSample','waLightField','wateryCaustics')
const step=compile(stepInputs,stepImages,stepBody,'dsImpulse','dsStep','wateryStep')
const particle=compile(driftInputs,driftImages,driftVertex,'drPart','drPosition','wateryDrift')
const contact=compile(fieldInputs,fieldImages,fieldBody,'ctFoot','ctStep','wateryContact')
const pigment=compile(inkInputs,inkImages,driftFragment,'drInk','drInk','wateryInk')
const shedding=compile(wakeInputs,wakeImages,wakeBody,'wkAdd','wkField','wateryWake')
const profile = new Transpiler(new GLSLDecoder(), new WGSLEncoder()).parse(displacement)
const kernel = profile.slice(profile.indexOf('fn waGridHash'))
if (!kernel.startsWith('fn waGridHash')||!kernel.includes('fn waDisplace')) throw new Error('Unsupported profile compiler output')
const output = '// Generated by npm run shader from src/pass.js, src/dynamics.js and src/profile.js.\nexport default ' + JSON.stringify(surface) + '\nexport const simulation = ' + JSON.stringify(step) + '\nexport const deformation = ' + JSON.stringify(kernel) + '\nexport const boundary = '+JSON.stringify(grid)+'\nexport const sunlight = '+JSON.stringify(sunlight)+'\nexport const particle = '+JSON.stringify(particle)+'\nexport const pigment = '+JSON.stringify(pigment)+'\nexport const shedding = '+JSON.stringify(shedding)+'\nexport const contact = '+JSON.stringify(contact)+'\n'
const dest = new URL('../src/surface-wgsl.js', import.meta.url)
if (process.argv.includes('--check')) {
  if (output !== (await readFile(dest, 'utf8')).replaceAll('\r\n', '\n')) throw new Error('Run npm run shader')
} else await writeFile(dest, output)

import {scene} from '../src/above/scene.js'
const coast = new Transpiler(new GLSLDecoder(), new WGSLEncoder()).parse(scene)
const abovePath = new URL('../src/above/scene-wgsl.js', import.meta.url)
const aboveText = '// Source: scene.js. Rebuild with npm run shader.\nexport const scene = `' + coast.slice(coast.indexOf('fn mod_float_float')) + '`\n'
if (process.argv.includes('--check')) {
  if (aboveText !== (await readFile(abovePath,'utf8')).replaceAll('\r\n','\n')) throw new Error('Run npm run shader')
} else await writeFile(abovePath,aboveText)
