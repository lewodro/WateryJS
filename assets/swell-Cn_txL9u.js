const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./three.webgpu-H5aKrF68.js","./three.core-BkCwB-2w.js","./three.webgpu-JlT9n-Db.js","./three.tsl-BaY8kUiE.js","./three.tsl-DNG-aDn0.js"])))=>i.map(i=>d[i]);
import{Co as e,Fo as t,Fs as n,Is as r,Ps as i,Zr as a,jn as o}from"./three.core-BkCwB-2w.js";import{n as s}from"./microstructure-DpWbTdMt.js";import{a as c,i as l,n as u,r as d}from"./ocean-CjeGUZ1R.js";import{n as f}from"./spectrum-CoKqqUEu.js";import{n as p}from"./dialect-CoKnqA30.js";import{a as m,i as h,n as g}from"./ocean-shader-CAtLFgF4.js";import{t as _}from"./preload-helper-HclGiUj8.js";var v=[`gauge`,`eye`,`span`,`anchor`,`fine`],y=[...v,`lens`,`cell`],b=[`eye`,`sun`,`light`,`horizon`,`zenith`,`volume`,`time`],x=[...v,...b.filter(e=>e!==`eye`)],S=e=>e.map(e=>e+`:vec4f`).join(`,`),C=`
fn seaPoint(p:vec3f,${S(v)},TEX(tiles))->vec4f{
  let labelXZ:vec2f=p.xz+gauge.xy;
  let toPoint:vec3f=vec3f(labelXZ.x,gauge.z,labelXZ.y)-eye.xyz;
  let pitch:f32=max(.52*p.y,.73*length(toPoint)*eye.w);
  let a:vec2f=seaCoord(labelXZ,span.x,anchor.xy,gauge.w);
  let b:vec2f=seaCoord(labelXZ,span.y,anchor.zw,gauge.w);
  let c:vec2f=seaCoord(labelXZ,span.z,fine.xy,gauge.w);
  let u:vec3f=seaTile(a,0,seaLod(pitch,span.x,gauge.w),TEXARG(tiles)).xyz;
  let v:vec3f=seaTile(b,1,seaLod(pitch,span.y,gauge.w),TEXARG(tiles)).xyz;
  let w:vec3f=seaTile(c,2,seaLod(pitch,span.z,gauge.w),TEXARG(tiles)).xyz;
  let point:vec3f=vec3f(labelXZ.x,gauge.z,labelXZ.y)+u+v+w;
  return vec4f(point,pitch);
}`,w=v.join(`,`),T=h(`
fn oceanVertex(p:vec3f,${S(v)},TEX(tiles))->vec4f{
  return seaPoint(p,${w},TEXARG(tiles));
}`,g+C),E=h(`
fn seaSensor(dir:vec3f,${S(y)},TEX(tiles))->f32{
  let forward:f32=max(.02,dot(lens.xyz,dir));
  let sensor:vec3f=eye.xyz+dir*(lens.w/forward);
  if(abs(sensor.y-gauge.z)>cell.y || forward<.035){return (sensor.y-gauge.z)*forward;}
  var at:vec2f=sensor.xz-gauge.xy;
  var height:f32=gauge.z;
  var closest:f32=1e10;
  for(var i:i32=0;i<5;i=i+1){
    let node:vec2f=at/cell.x;
    let fraction:vec2f=fract(node);
    var base:vec2f=floor(node)*cell.x;
    var size:f32=cell.x;
    if(fraction.x+fraction.y>1.){
      base=base+vec2f(size);size=-size;
    }
    let p:vec3f=seaPoint(vec3f(base.x,cell.x,base.y),${w},TEXARG(tiles)).xyz;
    let a:vec3f=seaPoint(vec3f(base.x+size,cell.x,base.y),${w},TEXARG(tiles)).xyz-p;
    let b:vec3f=seaPoint(vec3f(base.x,cell.x,base.y+size),${w},TEXARG(tiles)).xyz-p;
    let det:f32=a.x*b.z-a.z*b.x;
    let offsetXZ:vec2f=sensor.xz-p.xz;
    if(abs(det)<.00001*size*size){break;}
    let w:vec2f=vec2f(b.z*offsetXZ.x-b.x*offsetXZ.y,a.x*offsetXZ.y-a.z*offsetXZ.x)/det;
    let bounded:vec2f=max(w,vec2f(.0));
    let uv:vec2f=bounded/max(1.,bounded.x+bounded.y);
    let distanceToFace:f32=length(offsetXZ-uv.x*a.xz-uv.y*b.xz);
    if(distanceToFace<closest){
      closest=distanceToFace;
      height=p.y+uv.x*a.y+uv.y*b.y;
    }
    if(closest<.00005){break;}
    at=base+size*uv+offsetXZ-a.xz*uv.x-b.xz*uv.y;
  }
  return (sensor.y-height)*forward;
}`,g+C),D=p(`
fn openSky(direction:vec3f,clearance:f32,${S(b)})->vec4f{
  let ray:vec3f=normalize(direction);
  let colour:vec3f=seaSky(ray,sun,light,horizon,zenith);
  let mu:f32=clamp(dot(ray,sun.xyz),.0,1.);
  let disc:f32=smoothstep(.999964,.999989,mu)*12.+.37*pow(mu,720.);
  let sky:vec3f=colour+light.xyz*disc*sun.w;
  let dim:f32=exp(-max(.0,-time.z)*.091);
  let depths:vec3f=volume.rgb*dim*(.65+.65*max(.0,ray.y)+.79*mu*mu);
  let under:f32=1.-smoothstep(-.00058,.00058,clearance);
  return vec4f(mix(sky,depths,under),1.);
}`,m),O=g+m+`
fn seaReflect(mu:f32)->f32{
  let k:f32=1.-clamp(mu,.0,1.);
  return .02037+.97963*k*k*k*k*k;
}
fn seaMicro(b:vec2f,st:f32,d:f32,TEX(grain))->vec4f{
  let a:vec2f=b+vec2f(-.032,.016)*st;
  let g:vec4f=SAMPLE(grain,a*.625,max(.0,log2(max(.001,d*160.))));
  return g;
}
fn seaTransport(ray:vec3f,leg:f32,rgb:vec3f,depth:f32,volume:vec4f,sun:vec4f)->vec3f{
  let through:vec3f=exp(-vec3f(.42,.179,.125)*leg*volume.w);
  let mu:f32=max(.0,dot(ray,sun.xyz));
  let source:vec3f=volume.rgb*(.65+.65*max(.0,ray.y)+.79*mu*mu)*exp(-depth*.091);
  return mix(source,rgb,through);
}
`,k=h(`
fn oceanPixel(pos:vec3f,labelXZ:vec2f,side:f32,${S(x)},TEX(tiles),TEX(grain))->vec4f{
  let delta:vec3f=pos-eye.xyz;
  let dist:f32=max(.001,length(delta));
  let ray:vec3f=delta/dist;
  let grazing:f32=1.-smoothstep(.035,.49,abs(ray.y));
  let pitch:f32=eye.w*dist*(.82+2.42*grazing*grazing);
  let a:vec2f=seaCoord(labelXZ,span.x,anchor.xy,gauge.w);
  let b:vec2f=seaCoord(labelXZ,span.y,anchor.zw,gauge.w);
  let c:vec2f=seaCoord(labelXZ,span.z,fine.xy,gauge.w);
  let k0:f32=seaLod(pitch,span.x,gauge.w);
  let k1:f32=seaLod(pitch,span.y,gauge.w);
  let k2:f32=seaLod(pitch,span.z,gauge.w);
  let h0:vec4f=seaTile(a,0,k0,TEXARG(tiles));
  let h1:vec4f=seaTile(b,1,k1,TEXARG(tiles));
  let h2:vec4f=seaTile(c,2,k2,TEXARG(tiles));
  let grad0:vec4f=seaTile(a,3,k0,TEXARG(tiles));
  let grad1:vec4f=seaTile(b,4,k1,TEXARG(tiles));
  let grad2:vec4f=seaTile(c,5,k2,TEXARG(tiles));
  let m0:vec4f=seaTile(a,6,k0,TEXARG(tiles));
  let m1:vec4f=seaTile(b,7,k1,TEXARG(tiles));
  let m2:vec4f=seaTile(c,8,k2,TEXARG(tiles));
  let jac:vec4f=grad0+grad1+grad2;
  let xz:f32=h0.w+h1.w+h2.w;
  let det:f32=(1.+jac.z)*(1.+jac.w)-xz*xz;
  let lost:f32=max(.0,m0.z+m1.z+m2.z-dot(grad0.xy,grad0.xy)-dot(grad1.xy,grad1.xy)-dot(grad2.xy,grad2.xy));
  let st:vec2f=labelXZ+fine.zw;
  let film:vec4f=seaMicro(st,time.x,pitch,TEXARG(grain));
  let micro:vec2f=(film.xy-vec2f(.5))*.145*light.w*(1.-smoothstep(.012,.14,pitch));
  // Complete Lagrangian tangents include both derivatives of horizontal
  // displacement. Use filtered slope variance only for unresolved waves.
  let tx:vec3f=vec3f(1.+jac.z,jac.x+micro.x,xz);
  let tz:vec3f=vec3f(xz,jac.y+micro.y,1.+jac.w);
  let n0:vec3f=normalize(cross(tz,tx)+vec3f(.0,.0001,.0));
  var normal:vec3f=n0;
  if(dot(normal,ray)>.0){normal=-normal;}
  let mu:f32=clamp(dot(normal,-ray),.0,1.);
  let peak:f32=smoothstep(.28,.65,1.-det)*smoothstep(-.12,.52,pos.y-gauge.z);
  let coverage:f32=m0.x+.56*m1.x+.24*m2.x;
  let age:f32=(m0.y+.56*m1.y+.24*m2.y)/max(.006,coverage);
  let shift:vec2f=st+vec2f(-.20,.04)*time.x;
  let wisps:vec4f=SAMPLE(grain,shift*vec2f(.125,.375)+.035*micro,max(.0,log2(max(.001,pitch*65.))));
  let lace:f32=clamp(.65+.88*(wisps.b-.5)+.74*(film.b-.5)+.54*(film.a-.5),.03,1.22);
  let recent:f32=max(peak*.91,coverage*(.96-.19*smoothstep(.12,2.4,age)));
  let patches:f32=smoothstep(.25,.98,recent*lace+.18*recent);
  let white:f32=mix(patches,.64*recent,smoothstep(.13,1.54,pitch));
  let air:f32=clamp(white+.16*coverage,.0,1.);
  if(time.y>.5){
    if(time.y<1.5){return vec4f(vec3f(.5)+vec3f(h0.y*.38,h1.y*2.7,h2.y*13.),1.);}
    if(time.y<2.5){return vec4f(clamp(1.-det,.0,1.),clamp(.4*det,.0,1.),peak,1.);}
    if(time.y<3.5){return vec4f(vec3f(k0,k1,k2)/7.,1.);}
    if(time.y<4.5){return vec4f(coverage,age*.47,peak,1.);}
    return vec4f(.5*n0+vec3f(.5),1.);
  }
  let mirror:vec3f=reflect(ray,normal);
  let direct:f32=sun.w*smoothstep(.0,.21,sun.y);
  if(side<.0){
    let escape:f32=1.-1.776889*(1.-mu*mu);
    let soften:f32=.041+.55*sqrt(lost+.004);
    let window:f32=smoothstep(-soften,soften,escape);
    let outRay:vec3f=refract(ray,normal,1.333);
    let transmit:f32=window*(1.-seaReflect(sqrt(max(.0,escape))));
    let sunshine:f32=pow(max(.0,dot(outRay,sun.xyz)),900.)*direct;
    let above:vec3f=seaSky(outRay,sun,light,horizon,zenith)+light.xyz*sunshine;
    let shafts:f32=pow(max(.0,dot(ray,sun.xyz)),6.)*(.46+.45*wisps.b+.23*film.b);
    let lower:vec3f=volume.rgb*(.52+.57*max(.0,mirror.y)+.42*max(.0,dot(mirror,sun.xyz))+air+1.3*shafts);
    let inside:vec3f=mix(mix(lower,above,transmit),horizon.rgb*(.44+.19*film.b),air*.78);
    return vec4f(seaTransport(ray,dist,inside,max(.0,-time.z),volume,sun),1.);
  }
  let face:f32=clamp(dot(normal,sun.xyz),.0,1.);
  let diffuse:f32=.35+.65*face;
  let height:f32=clamp((pos.y-gauge.z)*span.w,-1.,2.);
  let litCrest:f32=smoothstep(.17,1.37,height)*(.4+.6*smoothstep(-.39,.45,dot(ray,sun.xyz)));
  let froth:f32=min(1.,.51*air+.31*max(.0,1.-det));
  let underwater:vec3f=volume.rgb*(.52+.51*diffuse+.15*height)+vec3f(.011,.074,.069)*litCrest*direct+
      vec3f(.043,.144,.147)*froth;
  let reflected:vec3f=seaSky(mirror,sun,light,horizon,zenith);
  let slopeVar:f32=.00037+.00051*light.w+.54*lost;
  let fresnel:f32=seaReflect(mu)*(1.-.53*sqrt(slopeVar));
  let sunCos:f32=clamp(dot(mirror,sun.xyz),.0,1.);
  let specular:f32=exp((sunCos-1.)/(2.*slopeVar))*.018/(.00052+slopeVar);
  let visibility:f32=smoothstep(.01,.17,face)*(.17+.83*smoothstep(-.84,.23,height));
  let skyLit:vec3f=reflected+light.rgb*(specular*visibility*direct);
  let subsurface:vec3f=underwater*(.72+.28*light.w);
  let water:vec3f=mix(subsurface,skyLit,clamp(fresnel,.0,1.));
  let bubbles:vec3f=(horizon.rgb*.57+light.rgb*(.23+.46*face)*direct)*(.75+.41*film.a);
  let foam:vec3f=mix(water,bubbles,air);
  let haze:f32=1.-exp(-time.w*dist*(1.+.14*height));
  return vec4f(mix(foam,seaSky(ray,sun,light,horizon,zenith),haze),1.);
}`,O),A=[`final`,`bands`,`compression`,`mip`,`foam`,`normal`],j=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`,M=e=>e.map(e=>`uniform vec4 u_`+e+`;`).join(`
`),N=e=>e.map(e=>`u_`+e).join(`,`);function ee(t){let n=Object.fromEntries(Object.entries(t).map(([e,t])=>[`u_`+e,{value:t}]));return{water:new e({name:`WateryJS sea`,uniforms:n,side:2,vertexShader:`
varying vec3 worldPoint;
varying vec2 worldLabel;
uniform highp sampler2DArray u_tiles;
${M(v)}
${T.glsl}
void main(){
  worldPoint=oceanVertex(position,${N(v)},u_tiles).xyz;
  worldLabel=position.xz+u_gauge.xy;
  gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
}`,fragmentShader:`
varying vec3 worldPoint;
varying vec2 worldLabel;
uniform highp sampler2DArray u_tiles;
uniform sampler2D u_grain;
${M(x)}
${k.glsl}
void main(){
  gl_FragColor=oceanPixel(worldPoint,worldLabel,gl_FrontFacing?1.:-1.,${N(x)},u_tiles,u_grain);
  ${j}
}`}),sky:new e({name:`WateryJS sea horizon`,uniforms:n,depthWrite:!1,side:1,vertexShader:`varying vec3 dir;
varying float clearance;
uniform highp sampler2DArray u_tiles;
${M(y)}
${E.glsl}
void main(){
  dir=position;
  clearance=seaSensor(dir,${N(y)},u_tiles);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,fragmentShader:`varying vec3 dir;
varying float clearance;
${M(b)}
${D.glsl}
void main(){gl_FragColor=openSky(dir,clearance,${N(b)});${j}}`})}}async function te(e){let[{NodeMaterial:t},{positionGeometry:n,texture:r,sampler:i,varying:a,uniform:o,wgslFn:s,frontFacing:c}]=await Promise.all([_(()=>import(`./three.webgpu-H5aKrF68.js`),__vite__mapDeps([0,1,2]),import.meta.url),_(()=>import(`./three.tsl-BaY8kUiE.js`),__vite__mapDeps([3,4,2,1]),import.meta.url)]),l=Object.fromEntries([...new Set([...x,...y])].map(t=>[t,o(e[t])])),u=e=>e.map(e=>l[e]),d=e=>{let t=r(e);return[t,i(t)]},f=new t;f.name=`WateryJS sea`,f.side=2,f.fog=!1,f.lights=!1;let p=s(T.wgsl)(n,...u(v),...d(e.tiles)).toVar();f.positionNode=p.xyz;let m=a(n.xz.add(l.gauge.xy),`vSwellLabel`);f.fragmentNode=s(k.wgsl)(a(p.xyz,`vSwellPoint`),m,c.select(1,-1),...u(x),...d(e.tiles),...d(e.grain));let h=new t;h.side=1,h.depthWrite=!1,h.fog=!1,h.lights=!1,h.name=`WateryJS sea horizon`;let g=s(E.wgsl)(n,...u(y),...d(e.tiles));return h.fragmentNode=s(D.wgsl)(a(n,`vSeaDirection`),a(g,`vSeaClearance`),...u(b)),{water:f,sky:h}}async function P({renderer:e,seed:p=6138,n:m,backend:h=`auto`,spectrum:g,level:_=0,optics:v={},grid:y={},windGain:b=1,swellGain:x=1,physicsModes:S=1536,physicsGrid:C=0,originXZ:w=[0,0],debug:T=`final`,signal:E}={}){let D=!!e?.isWebGPURenderer;if(!D&&!e?.isWebGLRenderer)throw TypeError(`Expected a Three.js renderer`);if(![`auto`,`webgpu`,`cpu`].includes(h)||!D&&h===`webgpu`)throw RangeError(`Unsupported ocean backend`);if(!Number.isFinite(_)||!Number.isInteger(S)||S<1||!Number.isInteger(C)||![b,x].every(e=>Number.isFinite(e)&&e>=0&&e<=2.5)||!A.includes(T))throw RangeError(`Invalid open sea`);if(E?.throwIfAborted(),D&&(await e.init(),!e.backend.isWebGPUBackend))throw TypeError(`Use WebGLRenderer for WebGL 2`);let O=0,k=0;function j(e,t){if(!Number.isFinite(e)||!Number.isFinite(t))throw RangeError(`Expected a finite world origin`);O=e,k=t}j(...w);let M=D&&h!==`cpu`,N=g?.modes?g:f({seed:p,n:m??(M?256:64),...g});if(typeof N.sample!=`function`||typeof N.rmsError!=`function`||typeof N.encode!=`function`)throw TypeError(`Expected createOceanSpectrum output`);let P=C?c(N,{n:C,windGain:b,swellGain:x}):null,F={...d,horizon:[.58,.72,.83,4.7],zenith:[.16,.33,.57,.27],volume:[.009,.064,.089],density:1.04,sun:[-.31,.36,-.87],intensity:1.67,fog:84e-5,...v},I=new n(...F.sun).normalize(),L=N.lengths,R=y.step??.135,z=u({fine:11.5,growth:.052,extent:5800,...y,step:R}),ne=s(p^513),B=new o;B.name=`WateryJS ocean`;let V=(...e)=>new r(...e),H=new i,U=new n,W=new n,G=!1,K=0,q,J,Y,X,Z,Q=()=>{if(G)throw Error(`Sea has been disposed`)};function re(){G||(G=!0,B.removeFromParent(),B.clear(),J?.dispose(),q?.dispose(),ne.dispose(),z.dispose(),X?.geometry.dispose(),Y?.sky.dispose(),Y?.water.dispose())}let $={gauge:V(0,0,_,N.n),eye:V(),span:V(...L.map(e=>1/e),1/Math.max(.14,N.stats.significantHeight*.4)),anchor:V(),fine:V(),sun:V(I.x,I.y,I.z,F.intensity),light:V(...F.sunlight,b),horizon:V(...F.horizon),zenith:V(...F.zenith),volume:V(...F.volume,F.density),time:V(0,A.indexOf(T),0,F.fog),lens:V(),cell:V(R,0,0,0),grain:ne};try{({tiles:q,sim:J}=await l(e,N,M,E)),$.tiles=q,E?.throwIfAborted(),Y=D?await te($):ee($),Z=new a(z,Y.water),X=new a(new t(1,64,32),Y.sky),Z.frustumCulled=X.frustumCulled=!1,X.renderOrder=100,B.add(Z,X),E?.throwIfAborted()}catch(e){throw re(),e}let ie={};function ae(){return $.cell.y=8*N.rmsError(0,b,x)+.12,P?P.stats().omittedRms:N.rmsError(S,b,x)}let oe=ae();function se({wind:e=b,swell:t=x,debug:n=A[$.time.y]}){if(Q(),![e,t].every(e=>Number.isFinite(e)&&e>=0&&e<=2.5)||!A.includes(n))throw RangeError(`Invalid sea energy or display`);b=e,x=t,$.light.w=e,$.time.y=A.indexOf(n),P?.set({wind:e,swell:t}),oe=ae()}function ce(e){if(Q(),!Number.isFinite(e))throw RangeError(`Expected finite elapsed seconds`);J.update(e,b,x),K=e}function le(e,t,n={},r=K){return Q(),P?(P.sample(e+O,t+k,r,n),n.x-=O,n.z-=k,n.x0-=O,n.z0-=k):N.sample(e+O,t+k,r,n,S,b,x),n.body=0,n.bodyId=`ocean`,n.material=`water`,n.level=_,n.wet=n.valid=!0,n.surface=_+n.height,n.depth=N.depth+n.height,n.accuracy=P?`grid`:`spectral`,n.labelX-=O,n.labelZ-=k,n}let ue=(e,t,n=K)=>le(e,t,ie,n).surface;function de(e,t,n,r=K,i={}){if(!Number.isFinite(t))throw RangeError(`Expected finite height`);let a=ue(e,n,r);return i.height=a,i.floor=_-N.depth,i.wet=t>=i.floor&&t<a,i.layers=1,i.ceiling=i.wet?a:1/0,i.medium=i.wet?`water`:t<i.floor?`ground`:`air`,i}function fe(t,n){if(!t?.isPerspectiveCamera)throw TypeError(`Expected a perspective camera`);ce(n),t.getWorldPosition(U);let{x:r,y:i,z:a}=U,o=e.getRenderTarget();o?H.set(o.width,o.height):e.getDrawingBufferSize(H),$.eye.set(r,i,a,2/(Math.max(1,H.y)*t.projectionMatrix.elements[5])),$.gauge.x=Math.round((r+O)/R)*R-O,$.gauge.y=Math.round((a+k)/R)*R-k,$.anchor.set(O%L[0]/L[0],k%L[0]/L[0],O%L[1]/L[1],k%L[1]/L[1]),$.fine.set(O%L[2]/L[2],k%L[2]/L[2],O%16,k%16),$.time.x=n%400,$.time.z=i-_,t.getWorldDirection(W),$.lens.set(W.x,W.y,W.z,t.near),X.position.copy(U),X.scale.setScalar(t.far*.91)}return{object:B,mesh:Z,sky:X,spectrum:N,probes:P,query:le,columnAt:de,heightAt:ue,update:fe,advance:ce,set:se,rebase:j,dispose:re,get stats(){return{renderer:D?`webgpu`:`webgl2`,waves:M?`webgpu`:`cpu`,n:N.n,grids:3,steps:J.version,time:K,errorRms:oe,physicsModes:P?P.stats().kept:S,physicsGrid:C,triangles:z.index.count/3,bytes:J.bytes+N.n*N.n*9*8*4/3,disposed:G}}}}async function F({r:e,scene:t,camera:n,params:r,seed:i,inputs:a}){let o=await P({renderer:e,n:r.has(`n`)?Number(r.get(`n`)):void 0,seed:i,debug:r.get(`debug`)||`final`,backend:r.get(`fft`)||`auto`,windGain:+!r.has(`flat`),swellGain:+!r.has(`flat`)});t.add(o.object),n.far=8500,n.near=.042,n.fov=52,n.updateProjectionMatrix();let s={sea:[2.24,-.154,.44],low:[.105,-.017,.97],wind:[5,-.31,-.85],high:[20,-.41,.84],wide:[150,-.41,.86],under:[-2.28,.25,.27],up:[-3.1,1.08,-.13]},c=0;function l(i,l,u){let d=r.has(`rebase`)&&i>3,f=d?-100032:0,p=d?75001:0;o.rebase(-f,-p),r.has(`gust`)&&o.set({wind:.59+.64*(.5-.5*Math.cos(i*.56))}),o.advance(i),c=o.heightAt(f,p);let[m,h,g]=s[u]??s.sea,_=g+a.yaw,v=Math.max(-1.51,Math.min(1.51,h-a.pitch)),y=(u===`low`?c:u===`cross`?c+.93*Math.cos(i*.91):0)+(u===`cross`?0:m*a.zoom);n.position.set(f,y,p),n.lookAt(f-Math.sin(_)*Math.cos(v),y+Math.sin(v),p-Math.cos(_)*Math.cos(v)),o.update(n,i),e.render(t,n)}return{water:o,draw:l,proof:()=>({study:`swell`,value:c,unit:`m`,...o.stats}),dispose:o.dispose}}export{F as build};