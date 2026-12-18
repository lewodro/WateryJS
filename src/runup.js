// Adapted from Sierra Water's runup.js (MIT, Rehan and contributors).
// Use surveyed distance and fetch on an arbitrary shore. The two incident
// trains slow down as the water shallows. Their weak reflected counterpart
// travels outwards. Pin the dry rim to preserve the clipped surface.
import {windX,windZ} from './vendor/sierra-water/shoal.js';
import {smooth} from './vendor/sierra-water/world.js';

export function swash(x,z,bank,time,strength){
  if(bank<=.01||bank>=2.55)return 0;
  const along=x*windZ-z*windX;
  const phase=bank*(1.71+1.62/(1+.87*bank));
  const first=3.57*time+.43*along+1.94,second=4.73*time-.69*along;
  const envelope=smooth(.01,.47,bank)*(1-smooth(.55,2.55,bank));
  return envelope*strength*(.026*Math.sin(first+phase)+.013*Math.sin(second+1.39*phase)
    +.0052*Math.sin(first-phase-.51));
}
// Highest edge wash above the still level, metres. Same amplitude as the
// shader's waWash (.66+.34 of the two trains) for a bank with `runup`.
export function swashReach(wind=0,runup=1){
  if(!Number.isFinite(wind)||!Number.isFinite(runup)||wind<0||runup<0)throw new RangeError('Invalid swash input');
  return (.005+.019*wind)*runup;
}
export const swashGLSL=/* glsl */`
const vec2 basinCross=vec2(basinWind.y,-basinWind.x);
// Return derivatives in the two scalar coordinates followed by height.
vec3 shoreWaves(vec2 p,float d,float t,float strength){
  if(d<=.01||d>=2.55)return vec3(0.);
  float along=dot(p,basinCross);
  float first=3.57*t+.43*along+1.94,second=4.73*t-.69*along;
  float inv=1./(1.+.87*d),phase=d*(1.71+1.62*inv);
  vec3 a=vec3(first+phase,second+1.39*phase,first-phase-.51);
  vec3 amp=vec3(.026,.013,.0052)*strength;
  float u=clamp((d-.55)/2.,0.,1.),v=clamp((d-.01)/.46,0.,1.);
  float envelope=smoothstep(.01,.47,d)*(1.-smoothstep(.55,2.55,d));
  float h=dot(amp,sin(a));
  vec3 g=amp*cos(a)*envelope;
  float bankSlope=(1.71+1.62*inv*inv)*dot(g,vec3(1.,1.39,-1.))
    +h*(6.*v*(1.-v)/.46-3.*u*(1.-u));
  return vec3(dot(g,vec3(.43,-.69,.43)),bankSlope,h*envelope);
}
`;
