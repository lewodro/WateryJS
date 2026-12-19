import { ACESFilmicToneMapping, CustomToneMapping, ShaderChunk } from 'three'

// One look for the whole lab, inside the tone mapping every pixel already
// passes: no extra pass, no change for users of the package. ACES first, then
// a gentle curve around mid grey and a lift that favours muted colours.
// Bright, nearly neutral pixels (foam, glints) keep their white, and the
// curve lets go near black.
const contrast = .30, pivot = .37, vibrance = .40
const curve = `
  float grLight = dot(c, vec3(.2126, .7152, .0722));
  float grValue = sqrt(max(grLight, 1e-6));
  float grRatio = 1. + ${contrast.toFixed(3)} * (1. - grValue) * (grValue - ${pivot.toFixed(3)}) * min(1., 4. * grValue);
  c *= grRatio * grRatio;
  grLight *= grRatio * grRatio;
  float grHigh = max(c.r, max(c.g, c.b)), grLow = min(c.r, min(c.g, c.b));
  float grMuted = 1. - (grHigh - grLow) / max(grHigh, 1e-4);
  float grFoam = 1. - smoothstep(.16, .5, grLow);
  c = grLight + (c - grLight) * (1. + ${vibrance.toFixed(3)} * grMuted * grFoam);`

export async function grade(renderer) {
  if (new URLSearchParams(location.search).get('grade') === '0') {
    renderer.toneMapping = ACESFilmicToneMapping
    return
  }
  if (renderer.isWebGPURenderer) {
    const { Fn, acesFilmicToneMapping, wgslFn } = await import('three/tsl')
    const look = wgslFn(`fn waterGrade(colour: vec3f) -> vec3f {
  var c: vec3f = colour;${curve.replace(/float (\w+)/g, 'var $1: f32').replace(/vec3\(/g, 'vec3f(')
    .replace(/, (gr\w+ = min)/, '; var $1').replace('c = grLight + (', 'c = vec3f(grLight) + (').replace(/(\W)\.(\d)/g, '$10.$2')}
  return clamp(c, vec3f(0.), vec3f(1.));
}`)
    renderer.library.addToneMapping(Fn(([colour, exposure]) => look(acesFilmicToneMapping(colour, exposure))), CustomToneMapping)
  } else {
    const hook = 'vec3 CustomToneMapping( vec3 color ) { return color; }'
    if (!ShaderChunk.tonemapping_pars_fragment.includes(hook)) return
    ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(hook,
      `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping(color);${curve}
  return clamp(c, 0., 1.);
}`)
  }
  renderer.toneMapping = CustomToneMapping
}
