// Water surface shading for a hull on open fresh water, in the portable
// dialect (see dialect.js). Light model, per pixel:
//  - wave slopes: footprint-filtered wind components, older trail rings and
//    the hull's own wave system; unresolved slope variance widens the sun lobe;
//  - transmission: Beer–Lambert along the down-going sun path and the
//    refracted view path, single-scattered in-water light shadowed by the
//    hull footprint and the terrain height map;
//  - caustics: refraction Jacobian of the actual wave curvature at the
//    point where the sun ray entered;
//  - reflection: planar mirror capture (or sky), Fresnel, GGX sun;
//  - foam and aeration from the world-anchored wake field.
import { noiseCode } from './waves.js'
import { selfWaveShader } from './craft.js'
import { ringPhase } from './wake.js'

export const waterUniforms = ['uCamPos', 'uCamFwd', 'uCamRight', 'uCamUp', 'uProj', 'uSunDir', 'uSunCol', 'uSkyZen', 'uSkyHor',
  'uFog', 'uAbsorb', 'uScatter', 'uAmbient', 'uBoatA', 'uBoatB', 'uBoatC', 'uBoat', 'uFoam', 'uLand']
export const waterTextures = { tColour: 'rt', tDepth: 'depth', tMirror: 'rt', tFoam: 'map', tLand: 'map', tGrain: 'map' }

/** Sky radiance shared with the host's dome (same constants as the shader). */
export function skyRadiance(d, sky, out = [0, 0, 0]) {
  const h = Math.max(d[1], 0), m = Math.pow(h, 0.55)
  const mu = Math.max(0, d[0] * sky.sun[0] + d[1] * sky.sun[1] + d[2] * sky.sun[2])
  const glow = sky.glow * (0.05 * mu ** 4 + 0.16 * mu ** 32 + 0.9 * mu ** 900)
  const below = Math.min(1, Math.max(0, (d[1] + 0.08) / 0.09)), b = below * below * (3 - 2 * below)
  for (let i = 0; i < 3; i++) {
    const up = sky.horizon[i] + (sky.zenith[i] - sky.horizon[i]) * m + sky.sunColour[i] * glow
    out[i] = sky.horizon[i] * 0.86 + (up - sky.horizon[i] * 0.86) * b
  }
  return out
}

function localFunctions(hull) {
  return hull.shader() + selfWaveShader(hull) + `
vec3 toBoat(vec3 p) {
  vec4 q = vec4(p.x, p.y, p.z, 1.0);
  return vec3(dot(uBoatA, q), dot(uBoatB, q), dot(uBoatC, q));
}
float selfAt(vec2 p) {
  vec3 b = toBoat(vec3(p.x, 0.0, p.y));
  float s = -b.z;
  float width = hullBreadth(clamp(s,-${(0.5*hull.length-.001).toFixed(4)},${(0.5*hull.length-.001).toFixed(4)}));
  float xo = abs(b.x) - width * smoothstep(-${(0.5*hull.length+1.6).toFixed(4)},-${(0.5*hull.length).toFixed(4)},s);
  return selfWave(s, xo, uBoat.y);
}
`
}

// Carry the height and slope from a single evaluation of the wake on
// each grid vertex. No full-screen walk along the 96 historical samples.
export function skiffShape({waves,hull,trail,interval,life,calm=false}) {
  const source = noiseCode + waves.geometryShader() + localFunctions(hull) + `
const int TRAIL = ${trail};
const float TRAIL_DT = ${interval.toFixed(4)};
const float TRAIL_LIFE = ${life.toFixed(4)};
const float RING_PHASE = ${ringPhase.toFixed(4)};


vec4 liftGrid(vec3 vertex) {
  float t = uCamPos.w;
  vec2 P = vec2(vertex.x,vertex.z)+uGrid.xy;
  float fp = vertex.y;
  vec3 q = toBoat(vec3(P.x,0.,P.y));
  float level = swellAt(P,t,fp);
  if (length(q)>100.0 || uBoat.w<.5) {
    return vec4(level,0.,0.,0.);
  }
  float lift = 0.0;
  float broken = 0.0;
  // Trail rings: the divergent wake left where it was made.
  vec2 ringG = vec2(0.0, 0.0);
  for (int i = 0; i < TRAIL; i++) {
    vec4 smp = texFetch(tTrail, i, 0);
    float age = t - smp.z;
    if (smp.w <= 0.0 || age <= 0.0 || age > TRAIL_LIFE) {
      continue;
    }
    vec2 d = P - vec2(smp.x, smp.y);
    float r = length(d);
    float U = smp.w;
    float R = 0.62 + 0.3 * U * age;
    float lam = clamp(0.085 * U * U, 0.55, 3.4) * (1.0 + 0.06 * age);
    float rho = r - R;
    float wdt = select(0.9 * lam + 0.08 * R, 0.3 * lam, rho > 0.0);
    if (abs(rho) > 3.0 * wdt) {
      continue;
    }
    vec4 axis = texFetch(tTrail, i, 1);
    float side = abs(dot(d, vec2(axis.x, axis.y))) / max(r, 0.001);
    float H = 0.062 * smoothstep(0.6, 2.8, U) * (1.0 - 0.35 * smoothstep(4.5, 8.0, U));
    float seg = 0.4 + 0.6 * valueNoise(vec2(smp.z * 0.8, 4.7));
    float amp = H * U * TRAIL_DT * exp(-age / 5.5) / (1.0 + 0.2 * R) * (1.0 - smoothstep(0.75 * TRAIL_LIFE, TRAIL_LIFE, age)) * pow(side, 1.5) * seg;
    float vis = 1.0 - smoothstep(${calm?'0.06, 0.17':'0.16, 0.42'}, fp / lam);
    float k = 6.2831853 / lam;
    float e = exp(-(rho * rho) / (wdt * wdt));
    float ph = k * rho + RING_PHASE * smp.z * U;
    float cs = cos(ph);
    float sn = sin(ph);
    float dr = amp * e * (-2.0 * rho / (wdt * wdt) * cs - k * sn);
    ringG = ringG + d * (dr * vis / max(r, 0.001));
    lift = lift + amp * e * cs * vis;
    broken = broken + amp * e * k * vis;
  }

  float attached = selfAt(P);
  float heel = smoothstep(1.3,2.4,q.z) * (1.0 - smoothstep(3.0,7.0,q.z));
  float xoff = abs(q.x) - ${calm?'.80 - .37':'.73 - .32'} * (q.z - 1.9);
  float shoulder = exp(-${calm?'4.3':'7.3'}*xoff*xoff);
  float centre = exp(-1.4*q.x*q.x);
  float motor = smoothstep(1.3,5.4,uBoat.x) * heel;
  float rumble = valueNoise(P*3.4+vec2(.21,-1.23)*t);
  lift = lift + motor*(.081*shoulder-.034*centre+${calm?'.026':'.052'}*(rumble-.5)*(centre+shoulder));
  float dhdx = -.081*${calm?'8.6':'14.6'}*xoff*shoulder*sign(q.x)+.034*2.8*q.x*centre;
  ringG = ringG + motor*dhdx*vec2(uBoatA.x,uBoatA.z);
  return vec4(level+lift+attached,ringG.x,ringG.y,broken);
}
`
  return { uniforms: ['uCamPos','uGrid','uBoatA','uBoatB','uBoatC','uBoat'], textures: {tTrail:'fetch'}, entry:'liftGrid', source }
}

// Torn foam. Averaging the grain along the flow turns it into long streaks:
// thick foam closes over them, draining foam opens there first. The pattern
// lies on the water, drifts outwards with the shoulder and draws out with age,
// so an opening travels and lengthens instead of scrolling through the band.
// The side that advances gets a hard torn lip, the inner side runs out softly.
const calmFoam = `
    vec2 across = vec2(uBoatA.x,uBoatA.z) * clamp(q.x*2.2,-1.0,1.0);
    float age = min(sternDist/max(uBoat.x,1.5),2.6);
    vec2 reachOut = across * (.36*uFoam.w);
    vec2 uvIn = fuv-reachOut;
    vec2 uvOut = fuv+reachOut;
    float inner = texMap(tFoam,uvIn).x;
    float outer = texMap(tFoam,uvOut).x;
    float edge = 1.7*(inner-outer)/(inner+outer+.06);
    float rim = (abs(q.x)-.65-.31*sternDist)/(.24+.10*sternDist);
    edge = clamp(mix(edge,rim,young),-1.0,1.0)*smoothstep(.2,.6,abs(q.x));
    float lead = smoothstep(.0,.75,edge);
    vec2 flow = normalize(vec2(uBoatC.x,uBoatC.z)+across*(.3+.55*lead))*(.10+.075*age)*.42;
    float tearMip = max(1.3, log2(max(.01,135.0*fp)));
    vec2 uv0 = (P+.2*drift-across*(.6-.6*exp(-.9*age)))*.42;
    vec2 uvA = uv0+flow;
    vec2 uvB = uv0-flow;
    vec2 uvC = uvA+flow;
    vec2 uvD = uvB-flow;
    vec4 b = texLod(tGrain,uv0,tearMip);
    float streak = .24*b.z+.21*(texLod(tGrain,uvA,tearMip).z+texLod(tGrain,uvB,tearMip).z)+.17*(texLod(tGrain,uvC,tearMip).z+texLod(tGrain,uvD,tearMip).z);
    float fill = 1.0-exp(-1.5*mass);
    float body = 1.1*fill-.67+3.4*(streak-.5)+.25*(b.z-.5)-.05*age;
    float border = mix(.24,.08,lead)+min(.3,fp*2.2);
    cover = smoothstep(.15,.4,fill)*smoothstep(-border,border,body)*(.92-.2*smoothstep(2.6,4.6,sternDist));
    lip = lead*smoothstep(-.02,.08,body)*(1.0-smoothstep(.06,.26,body))*(1.0-.6*smoothstep(1.0,2.2,age));
    tone = .47+.17*smoothstep(.0,.7,body)+.6*(b.z-.5)+.36*lip;
    bub = clamp(air*.8*(.45+.9*streak)+fill*.3,.0,.9);
    grad = grad + (vec2(b.x,b.y)-.5)*(.16*air+.12*fill);
    variance = variance + .013*air+.005*cover;
`
export function waterSource({waves,hull,calm=false}) {
  return noiseCode + waves.shader() + localFunctions(hull) + `
vec3 skyColour(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 up = mix(uSkyHor.rgb, uSkyZen.rgb, pow(h, 0.55));
  float mu = max(dot(d, uSunDir.xyz), 0.0);
  vec3 glow = uSunCol.rgb / max(uSunDir.w, 0.001) * uSunCol.w * (0.05 * pow(mu, 4.0) + 0.16 * pow(mu, 32.0) + 0.9 * pow(mu, 900.0));
  return mix(uSkyHor.rgb * 0.86, up + glow, smoothstep(-0.08, 0.01, d.y));
}
float boatShade(vec3 p) {
  vec3 L = uSunDir.xyz;
  float ly = max(L.y, 0.05);
  vec3 a = toBoat(p + L * ((0.1 - p.y) / ly));
  vec3 b = toBoat(p + L * ((0.42 - p.y) / ly));
  vec3 c = toBoat(p + L * ((0.62 - p.y) / ly));
  float wa = min(hullBreadth(clamp(-a.z,-${(hull.half-.01).toFixed(4)},${(hull.half-.01).toFixed(4)})) - abs(a.x),${(hull.half-.01).toFixed(4)}-abs(a.z));
  float wb = min(hullBreadth(clamp(-b.z,-${(hull.half-.01).toFixed(4)},${(hull.half-.01).toFixed(4)})) - abs(b.x),${(hull.half-.01).toFixed(4)}-abs(b.z));
  float sm = -c.z + ${(hull.half + 0.2).toFixed(4)};
  float wm = .23-length(vec2(c.x,.79*sm));
  float occ = max(max(smoothstep(-.21,.26,wa), smoothstep(-.42,.51,wb)),.62*smoothstep(-.58,.44,wm));
  return 1.0 - .973 * occ * step(0.5, uBoat.w);
}

vec4 shadeWater(vec3 world, vec3 wakeData) {
  float t = uCamPos.w;
  vec3 eye = uCamPos.xyz;
  vec3 toEye = eye - world;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  vec2 P = vec2(world.x, world.z);
  vec3 q = toBoat(world);
  if (uBoat.w > 0.5) {
    if (hullInside(q) > -0.004) {
      discard;
    }
  }
  float zv = dot(-toEye, uCamFwd.xyz);
  vec2 ndc = vec2(dot(-toEye, uCamRight.xyz) / (zv * uCamFwd.w * uCamRight.w), dot(-toEye, uCamUp.xyz) / (zv * uCamFwd.w));
  vec2 coord = ndc * 0.5 + 0.5;
  float fp = dist * uCamUp.w / max(sqrt(max(V.y, 0.0)), 0.1);

  // Wind waves (filtered by footprint) and their unresolved variance.
  float gain = waveGain(P, t);
${calm?`  // Waves below a hand's breadth cross into a plaid on the sun path. Filter
  // them early; their slope still widens the lobe as unresolved variance.
  vec4 wv = waveField(P, t, fp*1.3+.08, gain);`:'  vec4 wv = waveField(P, t, fp, gain);'}
  float variance = wv.w;
  vec2 grad = vec2(wv.x, wv.y);

  vec2 ringG = vec2(wakeData.x,wakeData.y);
  grad = grad + ringG;

  // The hull's own wave system: bow pressure crest, side trough, stern hollow.
  if (uBoat.y > 0.0005 && uBoat.w > 0.5 && length(q) < 12.0) {
    float ex = 0.07;
    float hx = selfAt(P + vec2(ex, 0.0)) - selfAt(P - vec2(ex, 0.0));
    float hz = selfAt(P + vec2(0.0, ex)) - selfAt(P - vec2(0.0, ex));
    grad = grad + vec2(hx, hz) / (2.0 * ex);
  }

  // Two moving ripple bands with different headings. Each is a filtered
  // slope field. Move subpixel energy into the lobe, not into flashing pixels.
  vec2 slopeUV = P * vec2(.242, .357) + vec2(.029,-.046) * t + grad * .085;
  vec2 crossUV = vec2(.78 * P.x - .62 * P.y, .62 * P.x + .78 * P.y) * .636 + vec2(-.049,-.018) * t;
  float largeMip = max(0.0, log2(max(.01, 84.0 * fp)));
  float smallMip = max(0.0, log2(max(.01, 162.8 * fp)));
  vec4 swellTex = texLod(tGrain, slopeUV, largeMip);
  vec4 chopTex = texLod(tGrain, crossUV, smallMip);
  vec2 shortA = vec2(swellTex.x,swellTex.y) - .5;
  vec2 shortB = vec2(chopTex.x,chopTex.y) - .5;
  vec2 capillary = shortA * vec2(.152,.227) + vec2(.78*shortB.x+.62*shortB.y,-.62*shortB.x+.78*shortB.y) * .151;
  grad = grad + capillary * (.54 + .47 * gain);
  variance = variance + .0013 * smoothstep(1.0,4.0,smallMip);

  // Local material coordinates are independent of the direction stored
  // in each wake texel. Rotating world positions by a varying flow angle
  // near a turn would create discontinuities and long, stretched streaks.
  vec2 lobeUV = P * .166 + vec2(.005,-.009) * t;
  vec4 eddyTex = texLod(tGrain, lobeUV, largeMip);
  vec2 ripple = vec2(eddyTex.x,eddyTex.y)-.5;
  vec2 drift = ripple*.50 + (vec2(swellTex.z,chopTex.z)-.5)*.23;
  vec2 fuv = (P + drift) * uFoam.w;
  vec4 fm = texMap(tFoam, fuv);
  vec2 rel = (P - vec2(uFoam.x, uFoam.y)) * uFoam.w;
  float win = smoothstep(0.0,.04,rel.x)*smoothstep(0.0,.04,rel.y)*(1.0-smoothstep(.96,1.0,rel.x))*(1.0-smoothstep(.96,1.0,rel.y));
  float mass = fm.x * 2.0 * win;
  float air = fm.y * win;
  float speed = smoothstep(.7,4.9,uBoat.x);
  float nearEdge = max(0.0,hullBreadth(-q.z));
  float beside = abs(q.x) - nearEdge;
  float rail = (1.0-smoothstep(.0,.24 + .33*speed,abs(beside))) * smoothstep(-1.68,-.58,q.z)*(1.0-smoothstep(1.8,2.25,q.z));
  float sternDist = max(0.0,q.z-1.6);
  float jet = 1.0-smoothstep(.02,${calm?'.31+.11':'.24+.083'}*sternDist,abs(abs(q.x)-.65-${calm?'.31':'.271'}*sternDist));
  float young = jet*smoothstep(1.38,2.5,q.z)*(1.0-smoothstep(2.6,6.6,q.z));
  float attached = (rail * .68 + young*1.07) * speed * uBoat.w;
  float crush = smoothstep(.19,.74,wakeData.z)*smoothstep(.043,.212,length(ringG));
  mass = mass + attached * (.35+.47*swellTex.z)+.18*crush;
  air = clamp(air + attached * .36, 0.0,1.0);
${calm?`  // One pale tongue of motor water about 0.6 boat lengths long. It parts into
  // a long and a short prong.
  float tongue = (q.z-1.75)/(${(.6*hull.length).toFixed(3)}*(.88+.3*valueNoise(vec2(t*1.4,6.3))));
  float part = smoothstep(.3,.85,tongue);
  float sway = q.x+.2*(eddyTex.z-.5);
  float prongA = (1.0-smoothstep(.0,.27-.08*part,abs(sway-.25*part)))*(1.0-smoothstep(.6,1.15,tongue));
  float prongB = (1.0-smoothstep(.0,.27-.1*part,abs(sway+.24*part)))*(1.0-smoothstep(.5,.95,tongue));
  float lick = max(prongA,prongB)*smoothstep(-.02,.08,tongue)*speed*uBoat.w;
  air = clamp(air+.8*lick,0.0,1.0);
  mass = mass+1.15*lick;
  float lip = 0.0;
`:''}  float cover = 0.0;
  float bub = 0.0;
  float tone = 1.0;
  if (mass > .001 || air > .001) {
${calm?calmFoam:`    vec2 od = vec2(fm.z,fm.w) * 2.0 - 1.0;
    float ang = .5 * atan2(od.y,od.x);
    vec2 dir = vec2(cos(ang),sin(ang));
    vec2 uv0 = (P + .095*ripple) * .427 + vec2(t*.012, t*.019);
    vec2 uv1 = (P + .052*ripple) * 1.071 + vec2(t*.018, t*.023);
    vec2 uv2 = (P + .029*ripple) * 2.183 + vec2(t*.035, t*.029);
    vec2 trailLo = uv0 - dir*.068;
    vec2 trailHi = uv0 + dir*.068;
    float foamMip = max(0.0, log2(max(.01,109.0*fp)));
    float poreMip = max(0.0, log2(max(.01, 235.0*fp)));
    float mistMip = max(0.0, log2(max(.01, 488.0*fp)));
    vec4 a = texLod(tGrain,uv0,foamMip);
    vec4 b = texLod(tGrain,uv1,poreMip);
    vec4 c = texLod(tGrain,uv2,mistMip);
    float filament = .5*(texLod(tGrain,trailHi,foamMip).z+texLod(tGrain,trailLo,foamMip).z);
    float fibre = .37*a.z+.20*filament+.27*b.z+.16*c.z;
    float mixture = (.381*mass + .14*air) * (.54+.80*eddyTex.z);
    float holes = clamp((b.w-.51)*.277+(c.w-.51)*.16,-.28,.27);
    float broken = mixture+(fibre-.5)*1.45+holes+.075*crush;
    float border = .315+min(.3,fp*2.7);
    cover = smoothstep(.02,.295,mixture)*smoothstep(.335-border,.335+border,broken);
    tone = .455+.36*b.w+.27*(a.z-.5);
    cover = cover*(.735+.16*c.w);
    bub = clamp((air*.79+mass*.144)*(.35+fibre*.91+.30*eddyTex.z),.0,.97);
    grad = grad + (vec2(b.x,c.y)-.5)*(.37*air+.125*mass);
    variance = variance + .013*air+.005*cover;
`}  }
  vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));

  // Reflection and the sun.
  vec3 L = uSunDir.xyz;
  float NdV = max(dot(N, V), 0.02);
  float fres = 0.02 + 0.98 * pow(1.0 - NdV, 5.0);
  vec3 Rv = reflect(-V, N);
  vec3 refl = skyColour(vec3(Rv.x, abs(Rv.y), Rv.z));
  vec2 nh = vec2(N.x, N.z);
  vec2 mshift = vec2(dot(nh, vec2(uCamRight.x, uCamRight.z)), -dot(nh, vec2(uCamFwd.x, uCamFwd.z))) * (0.22 / (1.0 + 0.03 * dist));
  vec2 mc = clamp(vec2(coord.x, 1.0 - coord.y) + mshift, vec2(0.002, 0.002), vec2(0.998, 0.998));
  vec3 mirror = texRT(tMirror, mc).rgb;
  refl = mix(refl,mirror,uSkyZen.w);
  refl = refl * mix(.76,1.0,smoothstep(.08,.38,NdV));
  vec3 Hh = normalize(L + V);
  float NdH = max(dot(N, Hh), 0.0);
  float NdL = max(dot(N, L), 0.0);
${calm?`  // A wider, quieter sun path: the finest ripples spread the lobe instead of
  // sparkling one by one.
  vec2 broad = grad - .65 * capillary * (.54 + .47 * gain);
  N = normalize(vec3(-broad.x,1.0,-broad.y));
  NdH = max(dot(N,Hh),0.0);
  NdL = max(dot(N,L),0.0);
`:''}  float a2 = ${calm?'.0018 + .46':'.00062 + .68'} * variance;
  float dd = NdH * NdH * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159 * dd * dd);
  float fs = 0.02 + 0.98 * pow(1.0 - max(dot(Hh, V), 0.0), 5.0);
  float kk = 0.5 * sqrt(a2);
  float G = NdL / (NdL * (1.0 - kk) + kk) * (NdV / (NdV * (1.0 - kk) + kk));
  float spec = ${calm?'D * fs * G / (4.0 * NdV)':'min(D * fs * G / (4.0 * NdV), 14.0)'};${calm?'\n  spec = .42 * spec / (1.0 + .5 * spec);':''}

  // Refraction: bed colour, its depth and the path inside the water.
  float d0 = texDepth(tDepth, coord);
  float zo = uProj.y / (mix(d0, d0 * 2.0 - 1.0, uProj.z) + uProj.x);
  float thick0 = max(zo - zv, 0.0);
  vec2 rofs = vec2(dot(N, uCamRight.xyz), dot(N, uCamUp.xyz)) * (uAbsorb.w * min(thick0, 2.5) / max(zv, 1.0));
  vec2 rc = coord - rofs;
  float d1 = texDepth(tDepth, rc);
  float zr = uProj.y / (mix(d1, d1 * 2.0 - 1.0, uProj.z) + uProj.x);
  bool bad = zr < zv + 0.01;
  rc = select(rc, coord, bad);
  zr = select(zr, zo, bad);
  vec3 bed = texRT(tColour, rc).rgb;
  vec2 rn = rc * 2.0 - 1.0;
  vec3 ray = normalize(uCamFwd.xyz + uCamRight.xyz * (rn.x * uCamFwd.w * uCamRight.w) + uCamUp.xyz * (rn.y * uCamFwd.w));
  vec3 bedP = eye + ray * (zr / max(dot(ray, uCamFwd.xyz), 0.05));
  float depthB = max(-bedP.y, 0.0);
  // In-water path along the refracted ray (Snell, n = 1.333), not the
  // straight screen ray: grazing views see through a shorter column.
  float cosT = sqrt(max(1.0 - (1.0 - NdV * NdV) / 1.7778, 0.04));
  float under = min(length(bedP - world), depthB / cosT);
  vec3 mid = world + (bedP - world) * min(0.35, 1.2 / max(under, 0.001));

  // Sun visibility under water: hull footprint and terrain along the sun ray.
  float csWater = sqrt(.4375+.5625*L.y*L.y);
  vec3 entryShift = vec3(.75*L.x/csWater,1.0,.75*L.z/csWater);
  float visB = boatShade(bedP + entryShift*depthB);
  float visM = boatShade(mid + entryShift*max(0.0,-mid.y));
  float lb = 1.0;
  float lm = 1.0;
  for (int k = 0; k < 9; k++) {
    float sd = 0.5 + float(k * k) * 0.45;
    vec3 sa = bedP + L * sd;
    vec3 sb = mid + L * sd;
    vec2 ua = (vec2(sa.x, sa.z) - vec2(uLand.x, uLand.y)) * vec2(uLand.z, uLand.w);
    vec2 ub = (vec2(sb.x, sb.z) - vec2(uLand.x, uLand.y)) * vec2(uLand.z, uLand.w);
    float ha = texMap(tLand, ua).x;
    float hb = texMap(tLand, ub).x;
    lb = min(lb, smoothstep(-0.2, 0.3 + 0.04 * sd, sa.y - ha));
    lm = min(lm, smoothstep(-0.2, 0.3 + 0.04 * sd, sb.y - hb));
  }
  visB = visB * lb;
  visM = visM * lm;
  float visS = boatShade(world+vec3(.39*shortA.x,.035*shortA.y,.36*shortB.x))*lm;

  // Caustics from the curvature of the waves where the sun ray entered.
  float ct = sqrt(max(1.0 - (1.0 - L.y * L.y) / 1.7778, 0.05));
  vec2 lh = vec2(L.x, L.z) / max(length(vec2(L.x, L.z)), 0.0001);
  vec2 ent = vec2(bedP.x, bedP.z) + lh * (depthB * sqrt(1.0 - ct * ct) / ct);
  vec2 distort = vec2(valueNoise(ent*.63),valueNoise(ent*.76+8.3))-.5;
  vec4 wb = waveField(ent+.42*distort,t*.36,fp*1.4+depthB*.027+.048,waveGain(ent,t));
  float J = 1.0 + min(depthB,2.0) * .415 * wb.z;
  float caust = (inverseSqrt(J * J + 0.04) - 1.0) * smoothstep(0.03, 0.35, depthB) * (1.0 - smoothstep(6.0, 14.0, depthB));
  caust = max(caust, -0.6) * visB * uScatter.w;

  // Absorption, in-scattering and bubbles.
  vec3 Tdown = exp(-uAbsorb.rgb * (depthB / ct));
  vec3 Tview = exp(-uAbsorb.rgb * under);
  vec3 lit = uSunCol.rgb * (max(L.y, 0.0) * (0.25 + 0.75 * visM)) + uAmbient.rgb;
  vec3 inscat = uScatter.rgb * lit * (1.0 - Tview);
  float patchy = valueNoise(vec2(bedP.x,bedP.z)*.81)+.5*valueNoise(vec2(bedP.x,bedP.z)*2.63);
  float solar = mix(.36,1.0,visB);
  vec3 water = bed * (.72 + .35*patchy) * solar * (1.0 + caust) * Tdown * Tview + inscat;
  float proximity = 1.0-smoothstep(.7,1.68,abs(q.x));
  water = water*(1.0-.52*proximity*(1.0-smoothstep(1.42,3.8,abs(q.z))));
  vec3 aerated = mix(vec3(.25,.55,.44),vec3(.69,.86,.78),.32*bub)*lit*.34;
  water = mix(water, aerated, bub * .36);

  vec3 col = mix(water, refl, fres);
  col = col + uSunCol.rgb * (spec * visS * .63 * (1.0 - cover) * (1.0-.84*bub));
  vec3 foamCol = ${calm?'mix(vec3(.72,.87,.82),vec3(.95,.96,.94),lip)':'vec3(0.86, 0.9, 0.9)'} * tone * (uSunCol.rgb * (max(L.y, 0.0) * (0.2 + 0.8 * visS) * 0.8) + uAmbient.rgb * uAmbient.w);
  col = mix(col, foamCol, cover);
  float fogA = uFog.w * dist;
  col = mix(col, uFog.rgb, 1.0 - exp(-fogA * fogA));
  return vec4(col, 1.0);
}
`
}
