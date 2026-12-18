import {swashGLSL} from './runup.js';
import {lakeModes} from './vendor/sierra-water/lake-swell.js';
import {windX,windZ} from './vendor/sierra-water/shoal.js';
import {clamp,smooth} from './vendor/sierra-water/world.js';

// Rotate the long waves into the same heading as the first spectral band.
// The phases don't reset at either texture period. The CPU and both shader
// stages use the same metre, heading and time conventions.
export {windX,windZ};
const modes=lakeModes.map(({x,z,...m})=>({...m,x:x*windX-z*windZ,z:x*windZ+z*windX}));
const scale=.52;
export function swell(x,z,t){
  let h=0;
  for(const m of modes)h+=m.a*Math.cos(m.x*x+m.z*z+m.f-m.omega*t);
  return h*scale;
}
export function liftWeight(bank,wind,fetch,shade){
  return clamp(.092+.132*wind,.14,.4)*(.57+.43*Math.sqrt(clamp(fetch,0,1)))*
    (1-.46*clamp(shade,0,1))*smooth(.085,1.96,bank);
}
export function lift(x,z,t,wave,weight,runup=0){
  return clamp((wave+swell(x,z,t))*weight+runup,-.045,.045);
}
const vector=key=>'vec4('+modes.map(m=>m[key].toFixed(9)).join(',')+')';
export const surfaceGLSL=/* glsl */`
const vec2 basinWind=vec2(${windX.toFixed(9)},${windZ.toFixed(9)});
${swashGLSL}
const vec4 swellX=${vector('x')},swellZ=${vector('z')},swellAmp=${vector('a')}*${scale};
vec4 swellPhase(vec2 p,float t){
  return p.x*swellX+p.y*swellZ+${vector('f')}-t*${vector('omega')};
}
vec2 swellSlope(vec2 p,float t){
  vec4 d=-swellAmp*sin(swellPhase(p,t));
  return vec2(dot(d,swellX),dot(d,swellZ));
}
float liftWeight(vec4 flow,float wind){
  return clamp(.092+.132*wind,.14,.4)*(.57+.43*sqrt(clamp(flow.y,0.,1.)))*
    (1.-.46*clamp(flow.w,0.,1.))*smoothstep(.085,1.96,flow.z);
}
float lift(vec2 p,float t,float wave,float weight,float runup){
  return clamp((wave+dot(swellAmp,cos(swellPhase(p,t))))*weight+runup,-.045,.045);
}
`;
