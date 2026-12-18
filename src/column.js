import {clearWaterGLSL,returnFit,diffuseLoss} from './vendor/sierra-water/lake-optics.js';

// Adapted from Sierra Water's lake-optics.js and optics.js (MIT, Rehan
// and contributors). Distances are in metres, all radiance is linear.
// Suspended silt adds to the clear-water losses rather than replacing them.
const [r,a,b,c]=returnFit;
export const columnGLSL=clearWaterGLSL+/* glsl */`
float waterFresnel(float incident){
  float n=1.333;
  float transmitted=sqrt(1.-(1.-incident*incident)/(n*n));
  float s=(incident-n*transmitted)/(incident+n*transmitted);
  float p=(n*incident-transmitted)/(n*incident+transmitted);
  return .5*(s*s+p*p);
}
vec3 waterColumnLight(vec3 bed,vec3 body,vec3 silt,float path,float incoming,float drop){
  vec3 loss=lakeOpticalDepth(path,incoming,drop)+silt*(path+.24*incoming);
  vec3 veil=1.-exp(-(lakeExtinction+silt)*path);
  // Diffuse upward light reflected back to the bed. The low-order fit
  // sums repeated bounces. Do not feed HDR highlights back into the sum.
  vec3 tau=drop*(lakeAbsorption+${diffuseLoss}+.24*silt);
  vec3 poly=1.+tau*(${a}+tau*(${b}+${c}*tau));
  vec3 bounce=poly/(poly-${r}*smoothstep(.04,.28,drop)*clamp(bed,vec3(0.),vec3(.81)));
  return bed*bounce*exp(-loss)+body*veil;
}
`;
