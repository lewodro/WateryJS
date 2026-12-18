import{n as e,t}from"./three.module-CVXSlQuY.js";import{B as n,Cn as r,Co as i,Dr as a,Fo as o,Fs as s,G as c,Gi as l,Gn as u,Ht as d,Is as f,Nn as p,Pi as m,Pn as h,Ps as g,Pt as _,Qt as v,So as y,Us as b,V as x,Wt as S,Xi as C,Yi as w,Yr as T,Zi as E,Zr as D,do as O,eo as ee,et as k,io as te,jr as A,ks as ne,no as j,oo as re,q as ie,ta as ae}from"./three.core-BkCwB-2w.js";import{a as M,c as oe,n as se,t as ce}from"./boat-BwFQA30U.js";import{t as le}from"./BufferGeometryUtils-DYJN1Lnt.js";import{t as N}from"./piece-tuUXhNF3.js";var P=Object.freeze({lagoon:Object.freeze({shallowColor:3856076,deepColor:679290,clarity:.92,foamStrength:.55,causticsStrength:.88,waterDepth:3.2,shoreFade:.42,ior:1.333,shaftStrength:.72}),river:Object.freeze({shallowColor:3903354,deepColor:1262410,clarity:.68,foamStrength:.85,causticsStrength:.55,waterDepth:2,shoreFade:.28,ior:1.333,shaftStrength:.38}),pond:Object.freeze({shallowColor:4552020,deepColor:1453602,clarity:.42,foamStrength:.25,causticsStrength:.3,waterDepth:1.5,shoreFade:.25,ior:1.333,shaftStrength:.2}),ocean:Object.freeze({shallowColor:1802147,deepColor:335675,clarity:.78,foamStrength:.95,causticsStrength:.62,waterDepth:8,shoreFade:.55,ior:1.338,shaftStrength:.6}),moor:Object.freeze({shallowColor:4866859,deepColor:1709838,clarity:.22,foamStrength:.18,causticsStrength:.12,waterDepth:1.2,shoreFade:.2,ior:1.335,shaftStrength:.1}),glacier:Object.freeze({shallowColor:7328488,deepColor:1132907,clarity:.86,foamStrength:.48,causticsStrength:.75,waterDepth:4.5,shoreFade:.35,ior:1.331,shaftStrength:.68})});function ue(e){if(typeof e!=`string`||!Object.prototype.hasOwnProperty.call(P,e))throw RangeError(`Unknown water preset "${String(e)}". Available presets: ${Object.keys(P).join(`, `)}`);return{...P[e]}}function de({maxParticles:e=256,gravity:t=-9.81}={}){let n=Math.max(1,Math.floor(e)),r=new Float32Array(n*3),i=new Float32Array(n*3),a=new Float32Array(n),o=new Float32Array(n),s=new Float32Array(n),c=new Float32Array(n),l=0,u=2654435769;function d(){return u=u*1664525+1013904223>>>0,u/4294967296}function f(e,t,u,f=1,p=16){let m=Number.isFinite(f)?Math.max(.05,f):1,h=Math.min(Math.max(0,Math.floor(p)),n-l);for(let n=0;n<h;n++){let f=l,p=f*3,g=n/Math.max(1,h)*Math.PI*2+(d()-.5)*.35,_=(1.2+d()*2.2)*m,v=(2.4+d()*3.1)*m;r[p]=e,r[p+1]=t,r[p+2]=u,i[p]=Math.cos(g)*_,i[p+1]=v,i[p+2]=Math.sin(g)*_,a[f]=0,o[f]=.45+d()*.55*Math.min(2,m),s[f]=(.12+d()*.18)*Math.min(2,.6+m*.4),c[f]=1,l++}return h}function p(e,t,u,f,p,m=1,h=12){let g=Number.isFinite(m)?Math.max(.05,m):1,_=Math.hypot(f,p),v=_>1e-6?f/_:1,y=_>1e-6?p/_:0,b=-y,x=v,S=Math.min(Math.max(0,Math.floor(h)),n-l);for(let n=0;n<S;n++){let n=l,f=n*3,p=(1.6+d()*2.8)*g,m=(d()-.5)*1.6*g,h=(1.8+d()*2.6)*g;r[f]=e+(d()-.5)*.15,r[f+1]=t,r[f+2]=u+(d()-.5)*.15,i[f]=v*p+b*m,i[f+1]=h,i[f+2]=y*p+x*m,a[n]=0,o[n]=.55+d()*.65*Math.min(2,g),s[n]=(.18+d()*.25)*Math.min(2.2,.7+g*.4),c[n]=.9,l++}return S}function m(e){if(!Number.isFinite(e)||e<=0||l===0)return;let n=Math.exp(-.85*e),u=0;for(;u<l;){let d=a[u]+e;if(d>=o[u]){if(l--,u<l){let e=u*3,t=l*3;r[e]=r[t],r[e+1]=r[t+1],r[e+2]=r[t+2],i[e]=i[t],i[e+1]=i[t+1],i[e+2]=i[t+2],a[u]=a[l],o[u]=o[l],s[u]=s[l],c[u]=c[l]}continue}let f=u*3;i[f]*=n,i[f+1]=(i[f+1]+t*e)*n,i[f+2]*=n,r[f]+=i[f]*e,r[f+1]+=i[f+1]*e,r[f+2]+=i[f+2]*e,a[u]=d,c[u]=Math.max(0,1-d/o[u]),u++}}function h(){l=0}return{maxParticles:n,positions:r,velocities:i,ages:a,lifetimes:o,scales:s,alphas:c,emitSplash:f,emitWaveSpray:p,step:m,clear:h,get activeCount(){return l}}}var F=`
precision highp float;

uniform float uTime;
uniform float uWindSpeed;
uniform vec2 uWindDir;
uniform vec2 uFlowDir;
uniform float uFlowSpeed;
uniform float uTemperatureC;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
varying float vCrest;
varying float vDepthHint;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 3; i++) {
    value += amp * valueNoise(p);
    p = p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return value;
}

vec3 gerstnerWave(
  vec2 pos,
  vec2 dir,
  float steepness,
  float wavelength,
  float speed,
  float time,
  inout vec3 tangent,
  inout vec3 binormal
) {
  float k = 6.28318530718 / max(wavelength, 0.001);
  float c = sqrt(9.81 / k) * speed;
  vec2 d = normalize(dir);
  float f = k * (dot(d, pos) - c * time);
  float a = steepness / k;

  float cosF = cos(f);
  float sinF = sin(f);

  tangent += vec3(
    -d.x * d.x * (steepness * sinF),
    d.x * (steepness * cosF),
    -d.x * d.y * (steepness * sinF)
  );
  binormal += vec3(
    -d.x * d.y * (steepness * sinF),
    d.y * (steepness * cosF),
    -d.y * d.y * (steepness * sinF)
  );

  return vec3(
    d.x * (a * cosF),
    a * sinF,
    d.y * (a * cosF)
  );
}

void main() {
  vUv = uv;
  vec4 worldBase = modelMatrix * vec4(position, 1.0);
  vec2 xz = worldBase.xz;

  // Dampen wave motion as water freezes below 0 C
  float iceFactor = smoothstep(0.0, -4.0, uTemperatureC);
  float liquidFactor = 1.0 - iceFactor * 0.92;

  float windAmp = clamp(0.15 + uWindSpeed * 0.08, 0.12, 1.4) * liquidFactor;
  vec2 wDir = length(uWindDir) > 0.0001 ? normalize(uWindDir) : vec2(1.0, 0.0);
  vec2 wPerp = vec2(-wDir.y, wDir.x);

  vec2 flowOffset = uFlowDir * (uFlowSpeed * uTime);
  vec2 sampleXZ = xz - flowOffset;

  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  vec3 disp = vec3(0.0);

  // 4-wave Gerstner stack
  disp += gerstnerWave(sampleXZ, wDir, 0.16 * windAmp, 14.0, 1.00, uTime, tangent, binormal);
  disp += gerstnerWave(sampleXZ, normalize(wDir * 0.85 + wPerp * 0.52), 0.12 * windAmp, 8.5, 1.15, uTime, tangent, binormal);
  disp += gerstnerWave(sampleXZ, normalize(wDir * 0.72 - wPerp * 0.69), 0.09 * windAmp, 4.8, 1.30, uTime, tangent, binormal);
  disp += gerstnerWave(sampleXZ, normalize(-wDir * 0.35 + wPerp * 0.93), 0.06 * windAmp, 2.6, 1.45, uTime, tangent, binormal);

  // FBM micro-displacement
  float fbmH = (fbm(sampleXZ * 0.35 + wDir * uTime * 0.35) - 0.5) * 0.12 * windAmp;
  disp.y += fbmH;

  vec3 displacedWorld = worldBase.xyz + disp;
  vWorldPos = displacedWorld;
  vNormal = normalize(cross(binormal, tangent));
  vCrest = clamp(disp.y * 1.8 + fbmH * 2.5, 0.0, 1.0);

  // Edge distance hint for shoreline foam / shallow absorption
  vec2 edgeDist = min(uv, 1.0 - uv);
  vDepthHint = clamp(min(edgeDist.x, edgeDist.y) * 6.0, 0.0, 1.0);

  gl_Position = projectionMatrix * viewMatrix * vec4(displacedWorld, 1.0);
}
`;function fe(e,t,n){return e&&typeof e.Vector2==`function`?new e.Vector2(t,n):{x:t,y:n}}function pe(e,t,n,r){return e&&typeof e.Vector3==`function`?new e.Vector3(t,n,r):{x:t,y:n,z:r}}function I(e,t){if(e&&typeof e.Color==`function`)return new e.Color(t);let n=typeof t==`number`?t:16777215;return{r:(n>>16&255)/255,g:(n>>8&255)/255,b:(n&255)/255}}function me(e={},t=null){let n=typeof e.preset==`string`?{...ue(e.preset),...e}:e,r=n.windDir??[1,0],i=n.flowDir??[0,0],a=n.sunDir??[.45,.78,.42];return{uTime:{value:n.time??0},uWindSpeed:{value:n.windSpeed??2},uWindDir:{value:fe(t,r[0]??1,r[1]??0)},uFlowDir:{value:fe(t,i[0]??0,i[1]??0)},uFlowSpeed:{value:n.flowSpeed??0},uRainIntensity:{value:n.rainIntensity??0},uTemperatureC:{value:n.temperatureC??15},uSunDir:{value:pe(t,a[0]??.45,a[1]??.78,a[2]??.42)},uSunColor:{value:I(t,n.sunColor??16774358)},uSkyColor:{value:I(t,n.skyColor??8173800)},uShallowColor:{value:I(t,n.shallowColor??2795688)},uDeepColor:{value:I(t,n.deepColor??670556)},uClarity:{value:n.clarity??.75},uCausticsStrength:{value:n.causticsStrength??.65},uFoamStrength:{value:n.foamStrength??.7},uWaterDepth:{value:n.waterDepth??2.5},uShoreFade:{value:n.shoreFade??.35},uIOR:{value:n.ior??1.333},uShaftStrength:{value:n.shaftStrength??.45},uImpacts:{value:n.impacts instanceof Float32Array?n.impacts:new Float32Array(64)}}}var L=6.28318530718,R=9.81;function he(e,t,n){return e<t?t:e>n?n:e}function ge(e,t,n){let r=he((n-e)/(t-e),0,1);return r*r*(3-2*r)}function _e(e,t,n,{windSpeed:r=2,windDir:i=[1,0],waterLevel:a=0,temperatureC:o=15,flowDir:s=null,flowSpeed:c=0}={},l=null){let u=l??{height:0,nx:0,ny:1,nz:0},d=1-ge(0,-4,o)*.92,f=he(.15+Math.max(0,r)*.08,.12,1.4)*d,p=1,m=0;if(Array.isArray(i))p=Number.isFinite(i[0])?i[0]:1,m=Number.isFinite(i[1])?i[1]:0;else if(i&&typeof i==`object`){p=Number.isFinite(i.x)?i.x:1;let e=i.y??i.z;m=Number.isFinite(e)?e:0}let h=Math.hypot(p,m),g=h>1e-4?p/h:1,_=h>1e-4?m/h:0,v=-_,y=g,b=e,x=t;if(s&&c){let e=Array.isArray(s)?s[0]??0:s.x??0,t=Array.isArray(s)?s[1]??0:s.y??s.z??0;b-=e*c*n,x-=t*c*n}let S=1,C=0,w=0,T=0,E=0,D=1,O=0;{let e=L/14,t=Math.sqrt(R/e)*1,r=.16*f,i=e*(g*b+_*x-t*n),a=r/e,o=Math.cos(i),s=Math.sin(i),c=r*s,l=r*o;S+=-g*g*c,C+=g*l,w+=-g*_*c,T+=-g*_*c,E+=_*l,D+=-_*_*c,O+=a*s}{let e=g*.85+v*.52,t=_*.85+y*.52,r=Math.hypot(e,t)||1,i=e/r,a=t/r,o=L/8.5,s=Math.sqrt(R/o)*1.15,c=.12*f,l=o*(i*b+a*x-s*n),u=c/o,d=Math.cos(l),p=Math.sin(l),m=c*p,h=c*d;S+=-i*i*m,C+=i*h,w+=-i*a*m,T+=-i*a*m,E+=a*h,D+=-a*a*m,O+=u*p}{let e=g*.72-v*.69,t=_*.72-y*.69,r=Math.hypot(e,t)||1,i=e/r,a=t/r,o=L/4.8,s=Math.sqrt(R/o)*1.3,c=.09*f,l=o*(i*b+a*x-s*n),u=c/o,d=Math.cos(l),p=Math.sin(l),m=c*p,h=c*d;S+=-i*i*m,C+=i*h,w+=-i*a*m,T+=-i*a*m,E+=a*h,D+=-a*a*m,O+=u*p}{let e=-g*.35+v*.93,t=-_*.35+y*.93,r=Math.hypot(e,t)||1,i=e/r,a=t/r,o=L/2.6,s=Math.sqrt(R/o)*1.45,c=.06*f,l=o*(i*b+a*x-s*n),u=c/o,d=Math.cos(l),p=Math.sin(l),m=c*p,h=c*d;S+=-i*i*m,C+=i*h,w+=-i*a*m,T+=-i*a*m,E+=a*h,D+=-a*a*m,O+=u*p}let ee=E*w-D*C,k=D*S-T*w,te=T*C-E*S,A=Math.hypot(ee,k,te);return u.height=a+O,A>1e-6?(u.nx=ee/A,u.ny=k/A,u.nz=te/A):(u.nx=0,u.ny=1,u.nz=0),u}function ve({waterLevel:e=0,windSpeed:t=2,windDir:n=[1,0],damping:r=.92}={}){let i={waterLevel:e,windSpeed:t,windDir:n},a={height:0,nx:0,ny:1,nz:0};return{stepBody(e,t,n){if(!e)return e;let o=Number.isFinite(t)&&t>0?Math.min(t,.1):0,s=Number.isFinite(e.x)?e.x:0,c=Number.isFinite(e.z)?e.z:0,l=Number.isFinite(e.draft)?e.draft:0,u=Number.isFinite(e.stiffness)?e.stiffness:18,d=i.waterLevel,f=0,p=1,m=0,h=e.points;if(Array.isArray(h)&&h.length>0){let e=0,t=0,r=0,o=0,u=h.length;for(let l=0;l<u;l++){let u=h[l],d=Array.isArray(u)?u[0]??0:u?.x??0,f=Array.isArray(u)?u[1]??0:u?.z??u?.y??0;_e(s+d,c+f,n,i,a),e+=a.height,t+=a.nx,r+=a.ny,o+=a.nz}d=e/u-l;let g=Math.hypot(t,r,o);g>1e-6&&(f=t/g,p=r/g,m=o/g)}else _e(s,c,n,i,a),d=a.height-l,f=a.nx,p=a.ny,m=a.nz;let g=Number.isFinite(e.y)?e.y:d,_=Number.isFinite(e.vy)?e.vy:0;if(o>0){let t=(d-g)*u,n=he(r,.01,.9999)**(o*60);_=(_+t*o)*n,g+=_*o;let i=Math.atan2(m,p),a=Math.atan2(-f,p),s=Math.min(1,o*8),c=Number.isFinite(e.pitch)?e.pitch:0,l=Number.isFinite(e.roll)?e.roll:0;e.pitch=c+(i-c)*s,e.roll=l+(a-l)*s}return e.y=g,e.vy=_,e}}}1/Math.sqrt(8);var ye=`#version 300 es
precision highp float;

in vec2 vUv;
out vec2 fragOut;

uniform sampler2D uPrevField;
uniform sampler2D uObstacleMap;
uniform vec2 uTexelSize;
uniform vec2 uShiftUV;
uniform vec2 uFlowDir;
uniform float uDamping;
uniform float uWaveSpeed;
uniform int uImpulseCount;
uniform vec4 uImpulses[8]; // xy = uv, z = strength, w = radiusUV

void main() {
  // Toroidal world-snapping + semi-Lagrangian flow advection
  vec2 advectedUv = vUv + uShiftUV - uFlowDir * uTexelSize;

  // Out-of-bounds after shift resets cleanly to calm water
  if (advectedUv.x < 0.0 || advectedUv.x > 1.0 || advectedUv.y < 0.0 || advectedUv.y > 1.0) {
    fragOut = vec2(0.0);
    return;
  }

  // Solid obstacle mask (rocks, piers, hulls)
  float obsC = texture(uObstacleMap, advectedUv).r;
  if (obsC > 0.5) {
    fragOut = vec2(0.0);
    return;
  }

  vec2 center = texture(uPrevField, advectedUv).rg;
  float hC = center.r;
  float vC = center.g;

  vec2 uvL = advectedUv - vec2(uTexelSize.x, 0.0);
  vec2 uvR = advectedUv + vec2(uTexelSize.x, 0.0);
  vec2 uvD = advectedUv - vec2(0.0, uTexelSize.y);
  vec2 uvU = advectedUv + vec2(0.0, uTexelSize.y);

  // Neumann reflection at obstacle boundaries: substitute hC so dh/dn = 0
  float hL = texture(uObstacleMap, uvL).r > 0.5 ? hC : texture(uPrevField, uvL).r;
  float hR = texture(uObstacleMap, uvR).r > 0.5 ? hC : texture(uPrevField, uvR).r;
  float hD = texture(uObstacleMap, uvD).r > 0.5 ? hC : texture(uPrevField, uvD).r;
  float hU = texture(uObstacleMap, uvU).r > 0.5 ? hC : texture(uPrevField, uvU).r;

  float laplacian = (hL + hR + hD + hU) - 4.0 * hC;
  float c2 = uWaveSpeed * uWaveSpeed;

  float vNext = (vC + c2 * laplacian) * uDamping;
  float hNext = (hC + vNext) * uDamping;

  // Inject queued point impulses
  for (int i = 0; i < 8; i++) {
    if (i >= uImpulseCount) break;
    vec4 imp = uImpulses[i];
    float dist = length(vUv - imp.xy);
    float r = max(imp.w, 1e-4);
    if (dist < r) {
      float falloff = 1.0 - dist / r;
      hNext += imp.z * falloff * falloff;
    }
  }

  fragOut = vec2(clamp(hNext, -2.0, 2.0), clamp(vNext, -2.0, 2.0));
}
`;function be({size:e=128,worldExtent:t=48,damping:n=.985,waveSpeed:r=.35}={}){let i=Math.max(16,Math.floor(e)),a=Math.max(1,t),o=a/i,s=0,c=0,l=0,u=0,d=new Float32Array(32),f=0,p={dx:0,dz:0,shiftU:0,shiftV:0,originX:0,originZ:0},m={data:d,count:0};return{updateCenter(e,t){let n=Math.round(e/o)+0,r=Math.round(t/o)+0,a=n-s,d=r-c;return s=n,c=r,l=n*o+0,u=r*o+0,p.dx=a,p.dz=d,p.shiftU=a/i,p.shiftV=d/i,p.originX=l,p.originZ=u,p},addImpulse(e,t,n=.5,r=.75){if(f>=8)return!1;let i=(e-l)/a+.5,s=(t-u)/a+.5;if(i<0||i>1||s<0||s>1)return!1;let c=f*4;return d[c]=i,d[c+1]=s,d[c+2]=n,d[c+3]=Math.max(o,r)/a,f++,!0},getImpulseBuffer(){return m.count=f,m},consumeImpulses(){let e=f;return f=0,m.count=0,e},stats(){return{size:i,worldExtent:a,texelWorldSize:o,texelCount:i*i,format:`RG16F`,damping:n,waveSpeed:r,originX:l,originZ:u,queuedImpulses:f}}}}var z=`
const float KELVIN_TAN = 0.35355339; // tan(asin(1/3)) = 1 / sqrt(8)

vec2 sampleKelvinWake(vec2 worldXZ, vec2 craftXZ, vec2 craftVel, float hullWidth) {
  float speed = length(craftVel);
  if (speed < 0.15) return vec2(0.0);

  vec2 fwd = craftVel / speed;
  vec2 right = vec2(-fwd.y, fwd.x);
  vec2 delta = worldXZ - craftXZ;

  float behind = -dot(delta, fwd);
  if (behind <= 0.0) return vec2(0.0);

  float lateral = abs(dot(delta, right));
  float halfWidth = max(hullWidth, 0.25) * 0.5;
  float coneRadius = behind * KELVIN_TAN + halfWidth;

  // Outside the 19.47° Kelvin cone
  if (lateral > coneRadius * 1.25) return vec2(0.0);

  // Smooth cone envelope + longitudinal decay
  float coneMask = 1.0 - smoothstep(coneRadius * 0.85, coneRadius * 1.25, lateral);
  float distDecay = 1.0 / sqrt(1.0 + behind * 0.18);
  float speedGain = clamp(speed / 6.0, 0.0, 1.5);

  // Wave number inversely proportional to speed^2 (gravity waves g / v^2)
  float k = clamp(9.81 / max(speed * speed, 1.0), 0.35, 3.5);

  // Divergent V-arm crests concentrated near the Kelvin cusp (lateral ~= behind * tan(19.47°))
  float cuspDist = abs(lateral - behind * KELVIN_TAN);
  float cuspBand = exp(-(cuspDist * cuspDist) / max(0.35 + behind * 0.06, 0.1));
  float divergent = cos(k * (behind * 0.72 - lateral * 2.05)) * cuspBand;

  // Transverse wave arcs spanning the interior of the V-cone
  float transverseMask = 1.0 - smoothstep(0.0, coneRadius, lateral);
  float transverse = cos(k * behind + (lateral * lateral) / max(behind + 1.0, 1.0)) * transverseMask * 0.45;

  float height = (divergent + transverse) * coneMask * distDecay * speedGain * 0.35;
  float foam = clamp((cuspBand * 0.85 + max(0.0, divergent) * 0.4) * coneMask * distDecay * speedGain, 0.0, 1.0);

  return vec2(height, foam);
}
`;function xe({dryRate:e=.08}={}){let t=Math.max(0,e),n=0;return{wet(e=1){let t=Math.min(1,Math.max(0,e));return t>n&&(n=t),n},update(e,r=!1){return r?(n=1,n):(n=Math.max(0,n-t*(Number.isFinite(e)&&e>0?e:0)),n)},getWetness(){return n},reset(){n=0}}}function Se(){let e=document.createElement(`canvas`),t=e.getContext(`2d`);e.width=2048,e.height=1024;let n=437,r=()=>(n=Math.imul(n,1664525)+1013904223>>>0)/4294967296;function i(e,n,r,i,a,o){t.strokeStyle=`rgb(`+o+`,`+o+`,`+o+`)`,t.lineWidth=a,t.beginPath(),t.moveTo(e,n),t.lineTo(r,i),t.stroke()}for(let e=0;e<8;e++){t.save(),t.translate(e*256,0),t.beginPath(),t.rect(4,4,248,1016),t.clip(),t.translate(128,0),t.scale(.82,1);let n=(r()-.5)*18,a=.7+.38*r(),o=120+r()*90,s=e=>n*(1-e/1024)+1.55*Math.cos(e*.012);for(let e=22;e<1018;e+=4)i(s(e),e,s(e+5),e+5,1+e*.009,66);for(let t=0;t<228;t++){let n=935-(t+r())*4;if(n>780+e%3*66&&r()>.22)continue;let c=s(n),l=t%2?1:-1,u=(.23+.72*r())*128*l*a*(n/944)**.59*(1+.12*Math.sin(n*.048)),d=(.24+.86*r())*o*(n/980)**.72-14,f=65+Math.round(r()*87)+Math.round((1-n/980)*24),p=c,m=n,h=12+Math.floor(Math.abs(u)*.18);for(let e=0;e<=h;e++){let t=e/h,a=c+u*t,o=n+d*t*(1.55-.61*t)-t**6*17;i(p,m,a,o,Math.max(.5,2.1-1.6*t),f),p=a,m=o;for(let e=0;e<3;e++){let e=(9+r()*29)*(1.12-.49*t)*Math.min(1,.17+n*.004),s=(r()-.21)*l*e,c=(r()*1.7-.64)*e,u=Math.min(250,f+Math.round(78*r()*t));i(a,o,a+s,o+c,1.3+r()*2.5,u);for(let e=0;e<5;e++){let t=a+s*e*.22,n=o+c*e*.22;i(t,n,t+s*.22+(r()-.55)*12,n+c*.19-r()*9,1.1+r()*1.8,u)}}}}t.restore()}let a=new ie(e);return a.minFilter=A,a.anisotropy=4,a}var{abs:B,pow:Ce,cos:V,sin:H,max:U,min:we}=Math,W=(e,t)=>oe(e,t,76);function G(e,t){let n=B(e+1.6*H(.12*t))-7-2*H(.18*t)-U(-t-30,0)*.64,r=2.2*W(.15*e,.15*t)+.92*W(.41*e,.41*t)+.36*W(e,t);return-(1.86*Math.exp(-((e/5.3)**2)-((t+18)/11)**4))+U(-4.3,we(2.5+.11*B(e),n*.46-1.6))+r-.38+H(e*4.6+t*2.7+W(e*.53,t*.45))*.043}function Te(e){let t=M(e),n=new Uint8Array(1048576),r=[];for(let e=0;e<256;e++)r.push([t()*.72,t()*.72]);for(let e=0;e<262144;e++){let i=e%512/512,a=Math.floor(e/512)/512,o=16*i+.4*H(37.699*a+.47*V(25.133*i)),s=16*a+.39*V(31.4159*i+H(25.133*a)),c=9,l=9;for(let e=Math.floor(s)-1;e<=Math.floor(s)+1;e++)for(let t=Math.floor(o)-1;t<=Math.floor(o)+1;t++){let n=r[(e&15)*16+(t&15)],i=(t+n[0]-o)**2+(e+n[1]-s)**2;i<c?(l=c,c=i):i<l&&(l=i)}n[e*4]=t()*256,n[e*4+1]=t()*256,n[e*4+2]=255*Math.exp(-17*(Math.sqrt(l)-Math.sqrt(c))),n[e*4+3]=255*t()}let i=new _(n,512,512);return i.wrapS=i.wrapT=O,i.magFilter=a,i.minFilter=A,i.generateMipmaps=!0,i.needsUpdate=!0,i}var K=`
uniform float uTime,wet,glacier;
uniform vec3 uSunDir,lightTint;
uniform sampler2D grain,occlusion;
uniform mat4 shadowVP;
float sunVisibility(vec3 p){
 vec4 proj=shadowVP*vec4(p,1.);
 vec3 sc=proj.xyz*.5+.5;
 if(sc.x<=0.||sc.x>=1.||sc.y<=0.||sc.y>=1.)return 1.;
 float light=0.;
 for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)
   light+=smoothstep(-.00085,.00085,textureLod(occlusion,sc.xy+vec2(float(a),float(b))*.00039,0.).r-sc.z+.00069);
 return mix(1.,light/9.,smoothstep(.0,.08,min(min(sc.x,1.-sc.x),min(sc.y,1.-sc.y))));
}
float noiseAt(vec2 p){return texture2D(grain,(p+.5)/512.,-9.).r;}
float fractal(vec2 p){return noiseAt(p)*.49+noiseAt(p*2.07)*.28+noiseAt(p*4.15)*.15+noiseAt(p*8.34)*.08;}
vec3 air(vec3 d){
 float a=max(.0,d.y),sun=max(dot(d,uSunDir),0.);
 float gold=.91-smoothstep(.07,.53,uSunDir.y)*.86;
 vec3 c=mix(mix(vec3(.57,.82,1.05),vec3(1.,.575,.26),gold),vec3(.056,.185,.285),smoothstep(.0,.68,a));
 vec2 q=d.xz/(a+.086)*vec2(.8,2.4)+uTime*.008;
 float cloud=smoothstep(.42,.78,fractal(q+2.1*fractal(q*.6)))*smoothstep(.01,.13,a);
 c=mix(c,mix(vec3(.44,.55,.69),vec3(1.,.78,.53),gold)*(.65+.9*sun),cloud*.78);
 c+=lightTint*(pow(sun,9.)*.36+pow(sun,96.)*.65+pow(sun,830.)*2.1+smoothstep(.99989,.99995,sun)*16.);
 return c;
}
float caustic(vec2 p){
 vec2 a=p*.112+vec2(.003,-.002)*uTime;
 vec2 r=vec2(.0,.009)*(noiseAt(p*.62+uTime*.1)-.5);
 float l=texture2D(grain,a+r).b,h=texture2D(grain,mat2(.81,.59,-.59,.81)*a*1.24-r).b;
 return (l+h+.72*l*h);
}
vec3 fogLight(vec3 c,vec3 p){
 vec3 v=p-cameraPosition;
 float d=length(v);
 vec3 haze=air(normalize(v+vec3(0.,-.03,0.)));
 return mix(c,min(haze,vec3(1.3,1.,.81)),1.-exp(-d*(.0032+.004*exp(-abs(p.y)*.36))));
}`;function Ee(e,t,r){let a=M(r),s=[],c=new D(new o(480,44,24),new i({uniforms:t,side:1,depthWrite:!1,vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,fragmentShader:K+`varying vec3 ray;void main(){gl_FragColor=vec4(air(normalize(ray)),1.);}`}));c.frustumCulled=!1,c.renderOrder=-5,e.add(c);let l=new i({uniforms:t,side:2,vertexShader:`varying vec3 p,N;void main(){p=position;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:K+`
  varying vec3 p,N; uniform float mirror;
  void main(){
   if(mirror>.5&&p.y<-.01||mirror<-.5&&p.y>.0)discard;
   vec2 q=p.xz+vec2(.43,1.26)*p.y;
   float m=fractal(q*.78), grainy=fractal(q*10.),micro=texture2D(grain,q*.127).a;
   float seam=smoothstep(.47,.52,abs(fract(p.y*1.75+p.x*.18+p.z*.06+grainy*.21+m*.6)-.5));
   vec3 norm=normalize(N+vec3(grainy-.5,0.,m-.5)*.51);
   float lit=sunVisibility(p);
   float lux=max(dot(norm,normalize(uSunDir+vec3(.18,.28,0.))),0.)*lit;
   float sand=(1.-smoothstep(-2.,-.05,p.y))*smoothstep(.63,.98,norm.y);
   float moss=smoothstep(.15,2.4,p.y)*smoothstep(.16,.88,norm.y)*smoothstep(.31,.6,m);
   vec3 base=mix(vec3(.04,.04,.039),vec3(.24,.205,.157),m);
   base=mix(base,vec3(.13,.144,.05),moss);
   base*=.19+.93*grainy+.45*micro-.26*seam;
   base=mix(base,vec3(.53,.415,.26)*(.41+.62*m+.29*micro),sand);
   base=mix(base,vec3(.73,.84,.91),glacier*smoothstep(.26,.66,p.y)*smoothstep(.52,.9,N.y+grainy*.19));
   base*=1.-.52*wet*(1.-smoothstep(.06,.43,p.y+.13*(m-.5)))*smoothstep(-.69,.0,p.y);
   float occl=.78+.22*smoothstep(-.4,.74,N.y);
   vec3 c=base*(vec3(.18,.264,.344)*occl+lightTint*(2.14*lux+.081));
   if(p.y<0.)c*=1.+caustic(q+uSunDir.xz*p.y*.41)*.87*(.34+.66*lit)*smoothstep(-.05,.34,-p.y);
   gl_FragColor=vec4(fogLight(c,p),1.);
  }`});function d(t){t.computeVertexNormals(),t.deleteAttribute(`uv`);let n=new D(t,l);e.add(n)}let f=new E(112,164,326,419).rotateX(-Math.PI/2).translate(0,0,-18),p=f.attributes.position;for(let e=0;e<p.count;e++){let t=p.getX(e),n=p.getZ(e);p.setY(e,G(t,n))}d(f);let h=[];function g(e,t,i,o,c,l,u){let d=N({id:s.length+1,seed:r+s.length,rock:`sandstone`,kind:`field`,size:[o,c,l],age:.68,weathering:.63,segments:u}),f=new x;f.setAttribute(`position`,new n(d.positions,3)),f.setIndex(new n(d.indices,1)),f.rotateY(a()*Math.PI).rotateZ(.06+a()*.16).translate(e,t,i),s.push(f)}for(let e=0;e<148;e++){let e=24-a()*91,t=(a()<.5?1:-1)*(8+a()**1.8*23+U(-e-30,0)*.71),n=1.3+6*a()**2+U(0,B(t)-12)*.15,r=n*(.72+a()*.83),i=G(t,e);if(g(t,i-.15,e,n*1.43,r,n*1.24,B(t)<15?16:8),i>0)for(let r=0;r<8;r++)h.push([t+(a()-.5)*n*2,i-.3,e+(a()-.5)*n*2,2+a()*5.1])}for(let e=0;e<113;e++){let e=(a()-.5)*18,t=19-a()*68,n=.13+a()**3*1.8;g(e,G(e,t),t,n*1.43,n*.73,n,8)}d(le(s));for(let e of s)e.dispose();t.fir={value:Se()};let _=new u(new E(1,1).translate(0,.5,0),new i({uniforms:t,side:2,vertexShader:`varying vec3 p;varying vec2 v;varying vec2 shade;
 void main(){
  vec3 root=instanceMatrix[3].xyz;
  vec3 tangent=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
  p=root+tangent*instanceMatrix[0][0]*position.x+vec3(0.,position.y*instanceMatrix[1][1],0.);
  v=vec2((uv.x+mod(float(gl_InstanceID),8.))/8.,uv.y);
  shade=vec2(uv.y,fract(float(gl_InstanceID)*.7548));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,fragmentShader:K+`uniform sampler2D fir;varying vec3 p;varying vec2 v,shade;
 void main(){
  vec4 leaf=texture2D(fir,v);if(leaf.a<.36)discard;
  float sun=pow(max(0.,shade.x-.09+.12*shade.y),2.1)*sunVisibility(p);
  vec3 c=mix(vec3(.006,.015,.014),vec3(.051,.081,.04),leaf.r*shade.x);
  c+=mix(vec3(.25,.25,.036),vec3(.34,.45,.52),glacier)*sun*pow(leaf.r,3.);
  gl_FragColor=vec4(fogLight(c,p),1.);
 }`}),h.length),v=new m,y=0;for(let[e,,t,n]of h){let r=G(e,t);r<.62||(v.position.set(e,r-n*.09,t),v.scale.set(n*(.5+.24*a()),n*1.2,1),v.updateMatrix(),_.setMatrixAt(y++,v.matrix))}_.count=y,e.add(_);for(let e=0;e<3;e++){let t=new E(1,1,680,27),n=t.attributes.position;for(let t=0;t<n.count;t++){let r=n.getX(t)*6.284,i=n.getY(t)+.5,a=95+47*e+i*31+12*W(r*14,9*i),o=(8+40*W(r*6,7+e)+10*W(r*27,1+e)+6*W(r*68,i*7)+4*W(r*144,17))*(1-.88*Math.exp(-r*r*8))*(.8+.31*e);n.setXYZ(t,H(r)*a,o*i-5,-V(r)*a)}d(t)}}function De(e,t){let n=be({size:128,worldExtent:32,waveSpeed:.32,damping:.984}),i=new Uint8Array(16384);for(let e=0;e<128;e++)for(let n=0;n<128;n++)i[n+128*e]=t((n+.5)/128*32-16,(e+.5)/128*32-16)>=0?255:0;let a=new _(i,128,128,re);a.needsUpdate=!0;let o=new b(128,128,{type:p,format:ee,depthBuffer:!1}),s=o.clone(),l={uPrevField:null,uObstacleMap:a,uTexelSize:new g(1/128,1/128),uShiftUV:new g,uFlowDir:new g,uDamping:n.stats().damping,uWaveSpeed:n.stats().waveSpeed,uImpulseCount:0,uImpulses:n.getImpulseBuffer().data};for(let e in l)l[e]={value:l[e]};let u=new j({glslVersion:r,uniforms:l,depthTest:!1,depthWrite:!1,vertexShader:`in vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:ye.replace(`#version 300 es`,``).replace(`fragOut = vec2(clamp`,`vec2 rim=min(vUv,1.-vUv); fragOut = mix(.70,1.,smoothstep(.0,.06,min(rim.x,rim.y)))*vec2(clamp`)}),d=new D(new E(2,2),u),f=new c;d.frustumCulled=!1;function m(){n.consumeImpulses();let t=e.getRenderTarget(),r=e.getClearColor(new k),i=e.getClearAlpha();e.setClearColor(0,0);try{for(let t of[o,s])e.setRenderTarget(t),e.clear()}finally{e.setRenderTarget(t),e.setClearColor(r,i)}}return m(),{reset:m,get texture(){return o.texture},hit(e,t,r=.24){return n.addImpulse(e,t,r,.81)},step(t,r,i,a,c,u){c%3==0&&Math.hypot(i,a)>.2&&n.addImpulse(t+(c%2?.54:-.54),r,.063,.49);let p=e.getRenderTarget();l.uPrevField.value=o.texture,l.uImpulseCount.value=n.getImpulseBuffer().count,l.uFlowDir.value.set(0,u/60*128/32),e.setRenderTarget(s);try{e.render(d,f),[o,s]=[s,o],n.consumeImpulses()}finally{e.setRenderTarget(p)}},dispose(){d.geometry.dispose(),u.dispose(),o.dispose(),s.dispose(),a.dispose()}}}var Oe=`
uniform vec4 craft;
uniform sampler2D waves;
`+z+`
float ripple(vec2 p){
 vec2 uv=p/32.+.5;
 float m=max(abs(uv.x-.5),abs(uv.y-.5));
 return texture2D(waves,uv).r*(1.-smoothstep(.42,.5,m));
}
float hullWave(vec2 p){
 float b=p.y-craft.y,x=abs(p.x-craft.x);
 float bow=exp(-pow(abs(x-.38-.38*(b+2.)),2.)*5.-pow(abs(b+.68),2.)*.46);
 return sampleKelvinWake(p,craft.xy,craft.zw,1.56).x*.41+bow*.105+ripple(p)*.78;
}`,ke=F.replace(`void main()`,Oe+`
void main()`).replace(`disp.y += fbmH;`,`disp.y += fbmH; disp.y += hullWave(xz+disp.xz);`),Ae=`
uniform sampler2D substrate,depthMap;
uniform vec2 res;
uniform vec3 uShallowColor,uDeepColor;
uniform float uClarity,uShaftStrength,uCausticsStrength,below;
uniform mat4 invView;
vec3 back(vec2 p,float d){
 vec4 wp=invView*vec4(p*2.-1.,d*2.-1.,1.);
 return wp.xyz/wp.w;
}
vec3 fogWater(vec3 c,vec3 p,float s){
 vec3 ext=mix(vec3(.64,.27,.15),vec3(.39,.115,.072),uClarity);
 vec3 trans=exp(-s*ext);
 vec3 medium=mix(uDeepColor*.49,uShallowColor*.33,exp(-.095*s));
 vec3 dir=normalize(p-cameraPosition);
 float rays=pow(max(.0,dot(dir,uSunDir)),3.);
 vec2 o=(cameraPosition.xz-uSunDir.xz*cameraPosition.y)*.71;
 vec2 path=dir.xz-dir.y*uSunDir.xz;
 float columns=pow(smoothstep(.22,.9,noiseAt(vec2(atan(dir.z,dir.x)*17.6,uTime*.11))),1.7);
 float bands=.0;
 for(int k=0;k<6;k++){
  vec2 q=o+path*min(s,14.)*(.06+float(k)*.115);
  bands+=pow(noiseAt(q+uTime*.074),3.);
 }
 float shafts=pow(smoothstep(.22,.91,noiseAt(vec2((dir.x*4.+dir.y*1.72)/(.79+abs(dir.z)),.083*uTime)*vec2(4.,1.))),3.);
 return trans*c+vec3(.11,.35,.4)*shafts*(.44+.56*rays)*smoothstep(.0,7.,s)*uShaftStrength+(1.-trans)*(medium+vec3(.074,.302,.39)*(.073+.25*rays)*(bands+.47*columns)*uShaftStrength);
}`,je=K+Ae+`
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 vec3 c=texture2D(substrate,uv).rgb;
 {
  vec3 p=back(uv,texture2D(depthMap,uv).x);
  float wetPixel=max(below,smoothstep(.04,.31,-p.y));
  if(wetPixel>.001)c=mix(c,fogWater(c,p,distance(cameraPosition,p)),wetPixel);
 }
 gl_FragColor=vec4(c,1.);
}`,Me=K+Oe+Ae+`
varying vec3 vWorldPos,vNormal;
uniform sampler2D reflected;
uniform mat4 reflectionVP,projectionMatrix,hullInverse;
uniform float uFoamStrength,uWindSpeed;
uniform vec2 uFlowDir;
uniform float uFlowSpeed;
vec3 detail(vec2 p,float d){
 vec2 a=p*vec2(1.43,2.1)+vec2(.34,-.65)*uTime;
 vec2 b=mat2(.75,.66,-.66,.75)*p*vec2(5.,3.8)+vec2(-.73,.32)*uTime;
 vec2 grad=(texture2D(grain,a/512.).rg-.5)*.11+(texture2D(grain,b/512.).rg-.5)*.061;
 grad+=(texture2D(grain,p*.027+uTime*.005).rg-.5)*.032*(1.-smoothstep(8.,28.,d));
 float m=(.64+uWindSpeed*.095)*(1.-smoothstep(14.,110.,d)*.86);
 return vec3(grad.x,0.,grad.y)*m;
}
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 float depth=texture2D(depthMap,uv).r;
 if(depth<gl_FragCoord.z)discard;
 vec3 p=vWorldPos, V=normalize(cameraPosition-p);
 if(hullInside((hullInverse*vec4(p,1.)).xyz)>-.008)discard;
 float d=distance(cameraPosition,p);
 vec2 q=p.xz-uTime*uFlowSpeed*uFlowDir;
 vec3 N=normalize(vNormal+detail(q,d));
 vec2 e=vec2(.074,0.);
 N=normalize(N+vec3(hullWave(p.xz-e)-hullWave(p.xz+e),0.,hullWave(p.xz-e.yx)-hullWave(p.xz+e.yx))/.148);
 vec3 bottom=back(uv,depth);
 vec3 R=reflect(-V,N);
 float incidence=clamp(abs(dot(N,V)),0.,1.);
 float fres=.032+.968*pow(1.-incidence,4.3);
 vec4 rc=reflectionVP*vec4(p.x,0.,p.z,1.);
 vec2 st=.5+.5*rc.xy/rc.w+vec2(N.x,N.z)*.088;
 float mask=smoothstep(.0,.036,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
 vec3 reflection=texture2D(reflected,clamp(st,.002,.998)).rgb;
 vec2 wake=sampleKelvinWake(p.xz,craft.xy,craft.zw,1.56);
 vec2 local=p.xz-craft.xy;
 float astern=local.y;
 float wash=exp(-.06*max(astern,0.))*smoothstep(.98,2.22,astern);
 float noise1=fractal(q*2.85+fractal(q*1.1)*2.1);
 float noise2=fractal(q*14.+noise1*6.);
 float shape=1.-smoothstep(.06,max(.11,.38+astern*.085),abs(local.x+.56*(noise1-.5)));
 float sides=exp(-9.*pow(abs(abs(local.x)-.81-.15*astern),2.))*(1.-smoothstep(1.8,5.8,astern))*smoothstep(-2.,-.32,astern);
 float prop=smoothstep(.75,2.05,astern)*exp(-.095*astern);
 float aerated=1.1*sides+wake.y*.94+wash*(shape*.84+.16*prop);
 float lace=fractal(q*27.+noise2*7.);
 float airMass=clamp(aerated,0.,1.26);
 float foam=smoothstep(1.02,1.42,noise1*.67+noise2*.56+lace*.46+airMass*.409)*smoothstep(.04,.67,airMass);
 if(!gl_FrontFacing){
   vec3 through=refract(-V,-N,1.333);
   float tir=1.-smoothstep(.63,.687,incidence);
   vec3 sky=air(normalize(through+vec3(.0,.002,.0)));
   vec3 dark=mix(vec3(.007,.088,.115),reflection,mask*.48);
   vec3 c=mix(sky,dark,max(tir,fres));
   c+=vec3(.18,.31,.3)*pow(max(.0,1.-abs(incidence-.667)),48.);
   c=mix(c,vec3(.50,.75,.73),foam*.72);
   c=fogWater(c,p,d);
   gl_FragColor=vec4(c,1.);return;
 }
 vec3 transmitted=refract(-V,N,.75019);
 float thickness=max(0.,p.y-bottom.y);
 vec3 entry=p+transmitted*min(4.5,thickness/max(.2,-transmitted.y));
 vec4 clip=projectionMatrix*viewMatrix*vec4(entry,1.);
 vec2 rb=.5+.5*clip.xy/clip.w;
 float edge=smoothstep(.0,.07,min(min(rb.x,1.-rb.x),min(rb.y,1.-rb.y)));
 rb=mix(uv,rb,.83*edge);
 float hit=texture2D(depthMap,rb).x;
 vec3 backPos=back(rb,hit);
 if(hit<=gl_FragCoord.z||backPos.y>p.y){rb=uv;backPos=bottom;}
 float s=min(38.,distance(p,backPos));
 vec3 bed=texture2D(substrate,rb).rgb;
 vec3 ext=mix(vec3(.77,.34,.28),vec3(.62,.226,.139),uClarity);
 vec3 opaque=exp(-s*ext);
 vec3 deep=mix(uDeepColor*.46,uShallowColor*.32,exp(-.26*s));
 float lit=sunVisibility(p);
 vec3 c=mix(deep,bed,opaque)*(.49+.51*lit);
 vec3 sky=mix(air(R),reflection,mask*.84);
 c=mix(c,sky,fres);
 // A broad glint contains the energy that falls below pixel scale.
 float broad=dot(normalize(V+uSunDir),N);
 float spec=pow(max(.0,broad),620.)*1.6+pow(max(.0,broad),2750.)*7.7;
 c+=lightTint*spec*(.27+fres)*lit;
 float shore=(1.-smoothstep(.0,.32,thickness))*smoothstep(.01,.07,thickness);
 foam=max(foam,smoothstep(.44,.67,noise2*.67+noise1*.33)*shore*.91);
 vec3 froth=mix(vec3(.23,.38,.43),vec3(1.35,1.31,1.21),noise2*lace*1.53)*(.67+.33*lit);
 c=mix(c,froth,min(1.,foam*(.66+.48*uFoamStrength)));
 c=mix(c,vec3(.084,.3,.38),min(.23,aerated*.12)*(1.-foam));
 vec2 shade=local+vec2(.295,-1.24);
 float ao=1.-smoothstep(.5,1.5,length(shade/vec2(1.04,3.04)));
 c*=1.-.7*ao;
 c+=lightTint*foam*(.19+.38*pow(max(.0,dot(-V,uSunDir)),7.));
 gl_FragColor=vec4(mix(c,air(normalize(p-cameraPosition))*.8,smoothstep(46.,163.,d)),1.);
}`,Ne=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,Pe=`
uniform sampler2D hdr;uniform float below;varying vec2 vUv;
void main(){
 vec2 p=vUv-.5;vec3 c=texture2D(hdr,vUv).rgb;
 vec3 b=vec3(0.);
 for(int i=0;i<12;i++){
   float a=float(i)*2.39996;vec2 q=vUv+vec2(cos(a)*.56,sin(a))*(float(i)+1.)*.0024;
   b+=max(texture2D(hdr,q).rgb-1.,vec3(0.));
 }
 c+=b*.012;
 c*=1.11-.68*dot(p,p);c=mix(c,vec3(.003,.052,.084),below*.13);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;function q(){let r=new URLSearchParams(location.search),a=r.has(`capture`),o=document.querySelector(`canvas`),u=Number(r.get(`seed`)||6138),m=new t({canvas:o,antialias:!1,preserveDrawingBuffer:a,powerPreference:`high-performance`});m.toneMapping=4,m.toneMappingExposure=1.09,m.info.autoReset=!1;let _=new w(54,1,.032,660),O=_.clone(),ee=new c,A=new y,j=(...e)=>new s(...e),re=new S(16768952,2.38);A.add(re,new h(16186111,7379627,1.67));let ie=()=>new b(1,1,{type:p}),M=ie(),oe=ie(),le=ie();M.depthTexture=new d(1,1,ne);let N=De(m,G),P=me({preset:`lagoon`,windDir:[.6,-.8]},e);for(let[e,t]of Object.entries({craft:new f,res:new g,waves:N.texture,wet:1,glacier:0,below:0,lightTint:j(1,.74,.46),grain:Te(u),reflected:oe.texture,reflectionVP:new T,invView:new T,mirror:0,substrate:M.texture,depthMap:M.depthTexture,hdr:le.texture}))P[e]={value:t};let F=new l(-51,51,49,-49,.25,210);F.position.set(36,42,-99),F.lookAt(0,0,-12),F.updateMatrixWorld(),P.shadowVP={value:new T().multiplyMatrices(F.projectionMatrix,F.matrixWorldInverse)};let fe=new b(3072,3072);fe.depthTexture=new d(3072,3072,ne),P.occlusion={value:null},P.uSunDir.value.set(.31,.38,-1).normalize(),Ee(A,P,u),m.setRenderTarget(fe),m.render(A,F),m.setRenderTarget(null),P.occlusion.value=fe.depthTexture;let pe=se({draft:.2}),I=ce(pe);P.hullInverse={value:new T},A.add(I.group),I.group.traverse(e=>{if(!e.material)return;let t=e.material.color;e.material.roughness===.8?t.setHex(10576437):e.material.roughness===.86?t.setHex(5519914):e.material.roughness===.48?t.setHex(1921368):e.material.roughness===.32&&t.setHex(2111812)});let L=new E(1,1,434,596).rotateX(-Math.PI/2),R=L.attributes.position;for(let e=0;e<R.count;e++){let t=R.getX(e),n=R.getZ(e);R.setXYZ(e,t*(47+1430*t*t),0,n*(106+1350*n*n)-18)}let he=new D(L,new i({uniforms:P,vertexShader:ke,fragmentShader:Me.replace(`void main()`,`float select(float a,float b,bool c){return c?b:a;}
`+pe.shader()+`void main()`),side:2})),ge=e=>{let t=new D(new E(2,2),new i({uniforms:P,vertexShader:Ne,fragmentShader:e,depthWrite:!1,depthTest:!1}));return t.frustumCulled=!1,t},ye=ge(je),be=ge(Pe),z=de({maxParticles:1850}),Se=new x;for(let[e,t,r]of[[`position`,z.positions,3],[`aScale`,z.scales,1],[`opacity`,z.alphas,1]])Se.setAttribute(e,new n(t,r).setUsage(v));let B=new ae(Se,new i({uniforms:P,transparent:!0,depthWrite:!1,vertexShader:`attribute float opacity,aScale;varying float strength;uniform vec2 res;void main(){vec4 eye=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*eye;
 gl_PointSize=clamp(res.y*aScale*.05/-eye.z,1.,11.);strength=opacity*smoothstep(-.03,.13,position.y);}`,fragmentShader:`varying float strength;void main(){float a=1.-smoothstep(.0,.51,length(gl_PointCoord-.5));gl_FragColor=vec4(1.7,1.53,1.24,a*strength*.62);}`}));B.frustumCulled=!1,A.add(B);let{sin:Ce,cos:V,min:H,max:U}=Math,we=e=>U(0,H(1,e)),W=(e,t,n)=>{let r=we((n-e)/(t-e));return r*r*(3-2*r)},K={points:[[-.66,-1.28],[.66,-1.28],[-.66,1.28],[.66,1.28]],stiffness:173,draft:-.006},Oe=ve({windSpeed:2.5,windDir:[.6,-.8],damping:.79}),Ae=xe(),q=-1,Fe=`lagoon`,Ie=0,J=0,Y=!1,Le=0,Re=`lagoon`,ze=0,X=0,Z=!1,Be=Object.fromEntries([`lagoon`,`river`,`ocean`,`glacier`].map(e=>{let t=ue(e);return[e,{...t,shallow:new k(t.shallowColor),deep:new k(t.deepColor)}]}));function Ve(e){let t=Re,n=Fe,r=W(0,1.04,e-ze);Y||(e<4?t=n=`lagoon`:e<5.55?(t=`lagoon`,n=`ocean`,r=W(4,4.95,e)):e<6.55?(t=`ocean`,n=`glacier`,r=W(5.55,6.21,e)):(t=`glacier`,n=`lagoon`,r=W(6.55,7.53,e))),document.querySelectorAll(`[data-p]`).forEach(e=>{let i=String(e.dataset.p===(r>.5?n:t));e.getAttribute(`aria-pressed`)!==i&&e.setAttribute(`aria-pressed`,i)});let i=Be[t],a=Be[n],o=(e,t)=>e+(t-e)*r;P.uShallowColor.value.lerpColors(i.shallow,a.shallow,r),P.uDeepColor.value.lerpColors(i.deep,a.deep,r);for(let e of[`clarity`,`shaftStrength`,`causticsStrength`,`foamStrength`])P[`u`+e[0].toUpperCase()+e.slice(1)].value=o(i[e],a[e]);P.glacier.value=o(Number(t===`glacier`),Number(n===`glacier`)),P.uWindSpeed.value=2.5+o(Number(t===`ocean`),Number(n===`ocean`))*2.7,P.uFlowDir.value.set(0,1),P.uFlowSpeed.value=.63*o(Number(t===`river`),Number(n===`river`))}function He(e){let t=Math.round(e*60);for(t<q&&(q=-1,K.vy=K.y=K.pitch=K.roll=0,Ae.reset(),N.reset(),z.clear());q<t;){let e=++q/60;K.z=14-e*4.05,K.x=1.2*Ce(e*.36),Oe.stepBody(K,1/60,e);let t=_e(-7,1,e,{windDir:[.6,-.8],windSpeed:2.5}).height;P.wet.value=Ae.update(1/60,t>.031),N.step(K.x,K.z+1.85,.432*V(.36*e),-4.05,q,P.uFlowSpeed.value),z.step(1/60);for(let t of[-1,1]){let n=K.z-.56+.38*Ce(4*e+t);z.emitWaveSpray(K.x+t*.715,K.y+.015,n,t,1,.67+.17*Ce(e*6.8+t),16)}}P.waves.value=N.texture;for(let e of Object.values(Se.attributes))e.needsUpdate=!0;Se.setDrawRange(0,z.activeCount),I.group.position.set(K.x,K.y,K.z),I.group.rotation.set(K.pitch+.036,-.104*V(e*.36),K.roll,`YXZ`),I.prop.rotation.z=e*31,I.frame.updateWorldMatrix(!0,!1),P.hullInverse.value.copy(I.frame.matrixWorld).invert(),P.craft.value.set(K.x,K.z,.432*V(.36*e),-4.05)}let Ue=j(0,1,0),Q=j(),$=j();function We(e){let t=I.group.position,n=53;if(Y){let e=J;$.set(4.3-2.6*e,2.3-4.3*e,6.51-5.3*e).applyAxisAngle(Ue,Le),Q.set(0,.29+.64*e,-1.42+e)}else if(e<2)$.set(5.32-e*1.25,1.04+e*1.15,4.04+e*1.14),Q.set(-.7,.15,-1),n=47+e*2;else if(e<4){let t=e-2;$.set(-2.28+.58*t,.59+t*.59,4.18+.65*t),Q.set(-.52,.05,.09),n=62}else if(e<7.5){let t=(e-4)/3.5;$.set(-4.7+6.85*t,6.29-3.85*t,6.34),Q.set(.03,0,-.23)}else if(e<10.5){let t=e-7.5;$.set(2.18-1.77*t+.46*(1-W(.29,.98,t)),1.01*(1-W(0,.524,t))-.2*W(.33,.79,t)-2.28*W(.61,1.39,t)+.66*W(2.16,2.96,t),3.16-1.31*t),Q.set(-1.53+1.93*W(1.38,2.88,t),-2.23+3.5*W(.72,2.25,t),-1.55+.28*t),n=69+10*W(0,2,t)}else{let t=e-10.5;$.set(-3.25+.64*t,.37+1.51*t,5.08+2.34*t),Q.set(0,.48+.38*t,-1.5),n=54-1.53*t}$.add(t),Q.add(t),_.aspect<1&&$.sub(Q).multiplyScalar(H(1.7,1.2/_.aspect)).add(Q),$.y=Math.max($.y,G($.x,$.z)+.49),_.near=!Y&&e>=7.5&&e<10.5?.14:.032,_.fov=n,_.updateProjectionMatrix(),_.position.copy($),_.lookAt(Q),_.updateMatrixWorld(),P.invView.value.multiplyMatrices(_.matrixWorld,_.projectionMatrixInverse);let r=_e($.x,$.z,e,{windDir:[.6,-.8],windSpeed:2.5}).height-$.y;P.below.value=W(-.089,.091,r);let i=Y?J:W(7.5,8.48,e)*(1-W(9.92,10.5,e));P.uSunDir.value.set(.235-.012*e,.136+1.47*i,-1).normalize(),P.lightTint.value.set(1,.67+.27*i,.325+.5*i),re.position.copy(P.uSunDir.value),re.color.copy(new k().setRGB(...P.lightTint.value.toArray())),O.copy(_),O.position.y=-$.y,O.up.set(0,-1,0),O.lookAt(Q.x,-Q.y,Q.z),O.updateMatrixWorld(),P.reflectionVP.value.multiplyMatrices(O.projectionMatrix,O.matrixWorldInverse)}function Ge(e){m.info.reset(),P.uTime.value=e,Ve(e),He(e),We(e);let t=P.below.value>.5;P.mirror.value=t?-1:1,I.group.visible=B.visible=!t,m.setRenderTarget(oe),m.render(A,O),I.group.visible=B.visible=!0,P.mirror.value=0,m.setRenderTarget(M),m.render(A,_),m.setRenderTarget(le),m.render(ye,ee),m.autoClear=!1,m.render(he,_),m.autoClear=!0,m.setRenderTarget(null),m.render(be,ee)}function Ke(){let e=innerWidth,t=innerHeight,n=a?1:H(devicePixelRatio,1.5,1920/e);_.aspect=e/t,m.setPixelRatio(n),m.setSize(e,t,!1),m.getDrawingBufferSize(P.res.value);let{x:r,y:i}=P.res.value;for(let e of[M,le])e.setSize(r,i);oe.setSize(Math.ceil(r*.58),Math.ceil(i*.58))}function qe(){return[m.info.render.calls,m.info.render.triangles,z.activeCount]}if(Ke(),(a||r.has(`clean`))&&document.body.classList.add(`clean`),document.querySelector(`#load`).remove(),Ge(0),window.cinema={canvas:o,renderAt:Ge,stats:qe},!a){let e=document.querySelector(`#pause`),t=document.querySelector(`#dive`),n=0,r=0,i=null;function a(){!document.hidden&&!r&&(r=requestAnimationFrame(s))}function s(e){if(r=0,!Z&&n&&e-n<16.3){a();return}let t=n?H(.066,(e-n)/1e3):0;n=e,Z||(X+=t,X>=15&&(X-=15,ze-=15));let i=Number(Ie);Math.abs(i-J)>.001?J+=(i-J)*(1-Math.exp(-U(.016,t)*3.2)):J=i,Ge(X),Z&&i===J||a()}function c(){Z=!Z,e.textContent=Z?`▶`:`Ⅱ`,e.setAttribute(`aria-label`,Z?`Play`:`Pause`),n=0,a()}function l(e){Re=Z?e:Fe,Fe=e,Y=!0,ze=X,a()}for(let e of document.querySelectorAll(`[data-p]`))e.onclick=()=>l(e.dataset.p);t.onclick=()=>{Ie=!Ie,Y=!0,t.textContent=Ie?`Rise ↑`:`Dive ↓`,a()},e.onclick=c,o.onpointerdown=e=>{i={x:e.clientX,angle:Le},o.setPointerCapture(e.pointerId)},o.onpointermove=e=>{i&&Math.abs(e.clientX-i.x)>3&&(Y=!0,Le=i.angle+(e.clientX-i.x)*.007,a())},o.onpointerup=e=>{if(i&&Math.abs(e.clientX-i.x)<4){let t=new te;t.setFromCamera(new g(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight),_);let n=t.ray.intersectPlane(new C(Ue,0),j());n&&(N.hit(n.x,n.z),z.emitSplash(n.x,0,n.z,.8,85))}i=null,a()},o.onpointercancel=()=>{i=null},addEventListener(`keydown`,e=>{e.target instanceof HTMLButtonElement||(e.code===`Space`&&(e.preventDefault(),c()),e.key.toLowerCase()===`h`&&document.body.classList.toggle(`clean`),e.key.toLowerCase()===`d`&&t.click(),e.key.toLowerCase()===`r`&&(Y=!1,X=ze=Le=J=Ie=0,t.textContent=`Dive ↓`,a()))}),document.addEventListener(`visibilitychange`,()=>{n=0,document.hidden?(cancelAnimationFrame(r),r=0):a()}),addEventListener(`resize`,()=>{Ke(),a()}),matchMedia(`(prefers-reduced-motion: reduce)`).matches&&c(),a()}}export{q as mountLab};