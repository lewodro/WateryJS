import{Co as e,Dr as t,Hn as n,Is as r,It as i,Nn as a,Pt as o,So as s,Un as c,Yi as l,Zi as u,Zr as d,eo as f,et as p,jr as m,lo as h,oo as g}from"./three.core-BkCwB-2w.js";import{n as _,o as v}from"./spectrum-CvHBg20a.js";import{t as y}from"./column-CTqqd2q6.js";var b=y+`
uniform sampler2D waterBedColor,waterBedDepth;
uniform vec2 waterPixel,waterProjectionOffset;
uniform vec4 waterClip;
uniform float waterCapture;

float waterMetres(vec2 uv){
  float depth=textureLod(waterBedDepth,uv,0.).x;
  return waterClip.x/((1.-depth)+depth*(waterClip.x/waterClip.y));
}
vec2 waterScreen(vec3 p){
  return .5+waterProjectionOffset+p.xy*waterClip.zw/max(.001,-p.z);
}
float waterAspect(vec2 uv){
  vec2 edge=min(uv,1.-uv);
  return smoothstep(.002,.064,min(edge.x,edge.y));
}


float reflectedDepth(highp sampler2D scene,ivec2 cell,vec2 invClip){
  float z=texelFetch(scene,cell,0).r;
  return invClip.y+(1.-z)*(invClip.x-invClip.y);
}
vec4 reflectedRay(highp sampler2D scene,vec4 clip,vec3 start,vec3 ray,vec2 range,vec2 projectionOffset){
  float end=range.y;
  if(ray.z>0.)end=min(end,(-clip.x-start.z)/ray.z);
  if(ray.z<0.)end=min(end,(-clip.y-start.z)/ray.z);
  vec3 a=start+ray*range.x,b=start+ray*end;
  if(end<=range.x||-a.z<clip.x||-a.z>=clip.y)return vec4(0.);

  // Both 1/Z and travel/Z are affine in projected distance. A depth
  // comparison therefore needs no projection or division inside the walk.
  ivec2 size=textureSize(scene,0);
  vec2 invClip=1./clip.xy;
  float ka=-1./a.z,kb=-1./b.z,dk=kb-ka;
  vec2 p=(.5+projectionOffset+a.xy*ka*clip.zw)*vec2(size);
  vec2 d=(b.xy*kb-a.xy*ka)*clip.zw*vec2(size);
  if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,vec2(size))))return vec4(0.);
  vec2 side=step(vec2(0.),d),signs=side*2.-1.;
  vec2 span=1./max(abs(d),vec2(1e-7)),slope=signs*span;
  vec2 edge=(side*vec2(size)-p)*slope;
  float limit=min(1.,min(edge.x,edge.y));
  ivec2 cell=ivec2(p);
  ivec2 crossings=abs(ivec2(p+d*limit)-cell);
  bool compact=crossings.x+crossings.y<=20;
  vec2 next=(vec2(cell)+side-p)*slope;
  float surface=0.,clearTo=0.,front=0.;
  // At least one depth quantum, including at a distant grazing angle.
  float bias=1.2e-7*invClip.x;
  for(int i=0;i<21;i++){
    if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,size)))return vec4(0.);
    float leave=min(limit,min(next.x,next.y));
    float probe=reflectedDepth(scene,cell,invClip);
    float farSide=dk<=0.?leave:max(0.,max(next.x-span.x,next.y-span.y));
    if(probe>invClip.y&&probe+bias>=ka+dk*farSide){surface=probe;break;}
    if(leave>=limit)return vec4(0.);
    clearTo=leave;front=probe;
    if(compact){
      // Traverse both axes on a corner. Thin diagonal slivers count too.
      vec2 advance=step(next,next.yx);
      cell+=ivec2(signs*advance);
      next+=span*advance;
    }else{
      // Only a single depth layer is available. Bound long rays to 17
      // projected probes, then at most five refinements.
      if(i==16)return vec4(0.);
      float s=limit*float(i+1)/16.;
      // We may have just sampled a post above its reflection point.
      // Spend the next probe on its projected depth before stepping past.
      if(i<15&&dk<0.&&probe>=ka+dk*s)s=(probe-ka)/dk;
      cell=clamp(ivec2(p+d*s),ivec2(0),size-1);
      next=(vec2(cell)+side-p)*slope;
    }
  }
  if(surface==0.)return vec4(0.);
  for(int i=0;i<5;i++){
    float enter=max(next.x-span.x,next.y-span.y);
    if(compact||enter<=clearTo+1e-6)break;
    float s=.5*(clearTo+enter);
    // On wide captures a final midpoint can still miss a wall by several
    // pixels. Intersect the local reciprocal-depth slope, then verify the
    // predicted texel. Keep bisection across sky and discontinuities.
    if(i==4&&front>invClip.y){
      float outside=ka+dk*clearTo-front,inside=surface-(ka+dk*enter);
      if(outside>0.&&inside>0.)s=mix(clearTo,enter,outside/(outside+inside));
    }
    ivec2 mid=clamp(ivec2(p+d*s),ivec2(0),size-1);
    vec2 border=(vec2(mid)+side-p)*slope;
    float leave=min(limit,min(border.x,border.y));
    float probe=reflectedDepth(scene,mid,invClip);
    float farSide=dk<=0.?leave:max(0.,max(border.x-span.x,border.y-span.y));
    if(probe>invClip.y&&probe+bias>=ka+dk*farSide){
      cell=mid;next=border;surface=probe;
    }else{clearTo=leave;front=probe;}
  }

  // Validate only inside the actual pixel slab. A foreground depth jump
  // terminates the ray even when another reflection lies behind it.
  float enter=max(0.,max(next.x-span.x,next.y-span.y));
  float leave=min(limit,min(next.x,next.y));
  if(enter>=leave)return vec4(0.);
  float s=abs(dk)>1e-8?clamp((surface-ka)/dk,enter,leave):.5*(enter+leave);
  float z=1./(ka+dk*s);
  float travel=mix(ka*range.x,kb*end,s)*z;
  float gap=abs(z-1./surface),tolerance=.022+.0014*travel+.00045*z;
  return vec4(vec2(cell)+.5,travel,1.-smoothstep(.4*tolerance,tolerance,gap));
}
vec4 reflectedRay(highp sampler2D scene,vec4 clip,vec3 start,vec3 ray,vec2 range){
  return reflectedRay(scene,clip,start,ray,range,vec2(0.));
}

vec4 reflectedBank(vec3 start,vec3 ray,vec3 plane,float footprint){
  if(dot(ray,plane)<.01||ray.z>.32)return vec4(0.);
  vec4 hit=reflectedRay(waterBedDepth,waterClip,start,ray,vec2(.14,63.),waterProjectionOffset);
  if(hit.w<=0.)return vec4(0.);
  vec2 uv=hit.xy*waterPixel;
  float confidence=hit.w*waterAspect(uv)*smoothstep(.04,.31,hit.z*dot(ray,plane));
  confidence*=1.-smoothstep(24.,63.,hit.z);
  if(confidence<=0.)return vec4(0.);
  // Keep the soft highlight on broad surfaces without pulling the sky
  // or a foreground boot into a one-pixel reed.
  float softness=clamp(.65+footprint*4.,.65,2.4);
  float depth=-start.z-ray.z*hit.z;
  vec3 centre=textureLod(waterBedColor,uv,0.).rgb,pigment=centre;
  for(int i=-1;i<=1;i+=2){
    vec2 tap=uv+waterPixel*(float(i)*floor(softness+.5));
    float delta=abs(waterMetres(tap)-depth);
    float weight=(1.-smoothstep(.028+.002*depth,.095+.014*depth,delta))*min(.25,.25*softness);
    pigment+=(textureLod(waterBedColor,tap,0.).rgb-centre)*weight;
  }
  return vec4(min(vec3(2.),pigment),confidence);
}

// Snell refraction through the water column. Keep the unperturbed hit at
// a foreground discontinuity so a boot or reed never smears over the bank.
vec3 waterBelow(vec3 p,vec3 incidence,vec3 n,vec3 up,inout float depth,out float path,out float contact,
    out vec4 receiver){
  vec2 uv=gl_FragCoord.xy*waterPixel;
  float bedZ=waterMetres(uv);
  float distanceToBed=max(.0,bedZ+p.z);
  float line=distanceToBed/max(.05,-incidence.z);
  float down=max(.0,-dot(incidence,up));
  // The actual opaque bank, a root or a stone can emerge well inside
  // the survey strip. Reuse its resolved depth, also at grazing angles.
  contact=line*max(.22,down);
  float apparent=line*max(.035,down);
  // A multisample depth resolve may pick a subpixel rather than the
  // centre. Stay with the known depth inside that projected uncertainty.
  float error=clamp(.5*bedZ*dot(abs(up.xy),waterPixel/waterClip.zw),.0001,.07);
  depth=mix(depth,min(depth+.36,apparent),.76*smoothstep(error,2.*error,abs(depth-apparent)));
  vec3 ray=refract(incidence,n,1./1.333);
  path=depth/max(.3,-dot(ray,up));
  vec2 bend=waterScreen(p+ray*path);
  // A single visible layer cannot reveal the bed behind a sharp edge.
  // Limit the shift near that edge and retain contact under the actor.
  vec2 delta=bend-uv;
  float extent=length(delta);
  bend=uv+delta*min(1.,.092/max(.0001,extent));
  vec2 texel=(floor(bend/waterPixel)+.5)*waterPixel;
  float sampleZ=waterMetres(texel);
  // Compare signed distances below the same local water plane. At a
  // grazing angle, even a perfectly level bed has very different camera
  // depths at the two UVs. Above-water foreground is never a bed sample.
  vec3 sight=vec3((texel-.5-waterProjectionOffset)/waterClip.zw,-1.);
  float drop=dot(p-sampleZ*sight,up);
  float positive=smoothstep(.0,.06,drop)*smoothstep(.0,.073,distanceToBed);
  float edge=1.-smoothstep(.31+path*.64,1.03+path*1.75,abs(drop-line*down));
  float amount=positive*edge*waterAspect(bend);
  vec3 bottom=mix(textureLod(waterBedColor,uv,0.).rgb,textureLod(waterBedColor,bend,0.).rgb,amount);
  // Recover the very point whose colour was read. The depth texel is a
  // nearest sample, the colour is bilinear. Reproject the plane through
  // that depth to the actual colour UV to avoid stepping between texels.
  // Keep the nominal plane through subpixel MSAA uncertainty.
  vec3 bentSight=vec3((bend-.5-waterProjectionOffset)/waterClip.zw,-1.);
  float realDrop=mix(depth,drop,smoothstep(error,2.*error,abs(drop-depth)));
  float fall=-dot(bentSight,up);
  float planeZ=(realDrop-dot(p,up))/max(.018,fall);
  vec3 hit=bentSight*mix(sampleZ,planeZ,smoothstep(.018,.056,fall))-p;
  // Rejected foreground and the last pixels of a limited screen trace
  // fade the light instead of sliding its coordinates towards the eye.
  float available=1.-smoothstep(.078,.112,extent);
  receiver=vec4(hit,available*amount);
  path*=mix(.67,1.,smoothstep(.0,.24,distanceToBed));
  return bottom;
}
// Original entry point for callers that only need the bed colour.
vec3 waterBelow(vec3 p,vec3 incidence,vec3 n,vec3 up,inout float depth,out float path,out float contact){
  vec4 receiver;
  return waterBelow(p,incidence,n,up,depth,path,contact,receiver);
}

// Trace backwards from the receiver to the sun's entry on the mean
// surface. The two wave fields already contain the ripple deflections.
// Input and output are vectors in the same frame, relative to the viewer's
// surface hit. An offset is stable even in worlds far from the origin.
vec3 waterSunEntry(vec3 bedOffset,vec3 up,vec3 toSun,out float sunPath){
  vec3 down=refract(-toSun,up,1./1.333);
  sunPath=max(0.,-dot(bedOffset,up))/max(.4,-dot(down,up));
  return bedOffset-down*sunPath;
}

// Both irradiance layers have unit mean. Multiply their deviations around
// that mean so narrow bright folds also have dimmer interstices. The two
// depths of focus differ. Return a signed irradiance adjustment, not glow.
float waterBedFocus(vec2 irradiance,float column,float energy){
  float nearWeight=smoothstep(.012,.19,column);
  float swell=smoothstep(.13,1.67,column);
  float blur=max(.0,column-.61);
  vec2 response=vec2(.26+.82*swell,1.83/(1.+1.78*blur*blur));
  vec2 flux=1.+(irradiance-1.)*response*nearWeight;
  return clamp(flux.x*flux.y-1.,-.86,2.4)*clamp(energy,.0,1.);
}
`;function x({minX:e,maxX:t,minZ:n,maxZ:r,width:i=256,height:a=i,range:o=3,sample:s}={}){if(typeof s!=`function`||![e,t,n,r,o].every(Number.isFinite)||e>=t||n>=r||o<=0||![i,a].every(e=>Number.isInteger(e)&&e>=2&&e<=4096))throw RangeError(`Expected finite ordered bounds, a positive range and a 2D sampling grid`);let c=new Uint8ClampedArray(i*a*4),l={},u=0,d,f;for(let p=0,m=0;p<a;p++)for(let h=0;h<i;h++,m+=4){let g=e+(t-e)*h/(i-1),_=n+(r-n)*p/(a-1);l.x=l.z=l.foam=0,l.sun=1,l.depth=l.mobility=void 0;let v=s(g,_,l)??l,y=v.x??0,b=v.z??0,x=v.foam??0,S=v.sun??1;if(v.depth!==void 0){if(!Number.isFinite(v.depth))throw RangeError(`Non-finite depth`);d??=new Uint8ClampedArray(i*a).fill(255),d[m/4]=v.depth*255}if(v.mobility!==void 0){if(!Number.isFinite(v.mobility)||v.mobility<0||v.mobility>1)throw RangeError(`Expected sediment mobility 0–1`);f??=new Uint8ClampedArray(i*a),f[m/4]=v.mobility*255}if(!Number.isFinite(y+b+x+S))throw RangeError(`Non-finite current at `+g+`, `+_);Math.max(Math.abs(y),Math.abs(b))>o&&u++,c[m]=128+127*Math.max(-1,y/o),c[m+1]=128+127*Math.max(-1,b/o),c[m+2]=255*x,c[m+3]=255*S}return{data:new Uint8Array(c.buffer),width:i,height:a,minX:e,maxX:t,minZ:n,maxZ:r,range:o,clipped:u,depth:d&&new Uint8Array(d.buffer),mobility:f&&new Uint8Array(f.buffer)}}function S(e,t,n,r={}){let{minX:i,maxX:a,minZ:o,maxZ:s,width:c,height:l,data:u,range:d}=e,f=Math.max(0,Math.min(c-1,(t-i)*(c-1)/(a-i))),p=Math.max(0,Math.min(l-1,(n-o)*(l-1)/(s-o))),m=Math.min(c-2,Math.floor(f)),h=Math.min(l-2,Math.floor(p)),g=f-m,_=p-h,v=4*(m+c*h);function y(e){let t=v+e,n=v+c*4+e;return(u[t]*(1-g)+u[t+4]*g)*(1-_)+(u[n]*(1-g)+u[n+4]*g)*_}r.x=(y(0)-128)*d/127,r.z=(y(1)-128)*d/127,r.foam=y(2)/255,r.sun=y(3)/255;let b=e.mobility,x=v/4;return b?r.mobility=((b[x]*(1-g)+b[x+1]*g)*(1-_)+(b[x+c]*(1-g)+b[x+c+1]*g)*_)/255:r.mobility!=null&&(r.mobility=0),r}function C(e,t,n){if(!e?.depth)return null;let{minX:r,maxX:i,minZ:a,maxZ:o,width:s,height:c,depth:l}=e;if(!(t>=r&&t<=i&&n>=a&&n<=o))return null;let u=(t-r)/(i-r)*(s-1),d=(n-a)/(o-a)*(c-1),f=Math.min(s-2,Math.floor(u)),p=Math.min(c-2,Math.floor(d)),m=f+s*p,h=u-f,g=d-p,_=(1-h)*(1-g),v=h*(1-g),y=(1-h)*g,b=h*g;return _>1e-12&&l[m]===255||v>1e-12&&l[m+1]===255||y>1e-12&&l[m+s]===255||b>1e-12&&l[m+s+1]===255?null:(_*l[m]+v*l[m+1]+y*l[m+s]+b*l[m+s+1])/255}var w=(e,t=!0)=>[e,`>`,t?`(?:\\.0|0\\.0?)`:`0?\\.5`,!1],T={diagnostics:{on:e=>e.waOptions.value.y!==0||e.waInspect.value.w>0,cut:[w(`waInspect.w`),[`(?:waMode|mode)`,`==`,`[1-9]\\d*\\.0?`,!1],[`waMode`,`>`,`17\\.5`,!1],[`mode`,`==`,`(?:\\.0|0\\.0?)`,!0]]},port:{on:e=>e.waPort.value.x>0,cut:[w(`waPort.x`)]},sheet:{on:e=>e.waMedium.value.w>.5,cut:[w(`waMedium.w`,!1),[`waMedium.w`,`>`,`1\\.5`,!1],w(`masked`,!1)]},roll:{on:e=>e.waMedium.value.w>.5&&e.waChart.value.x>1.5&&e.waChart.value.x<2.5,cut:[w(`curl`,!1),[`curl`,`<`,`0?\\.5`,!0],w(`folded`,!1),[`folded`,`<`,`0?\\.5`,!0]]},fall:{on:e=>e.waMedium.value.w>.5&&e.waChart.value.x>.5&&e.waChart.value.x<1.5,cut:[w(`falling`),[`falling`,`>`,`0?\\.001`,!1],w(`chute`),[`chute`,`<`,`0?\\.001`,!0]]},plume:{on:e=>e.waPlume.value.w>.001,cut:[[`waPlume.w`,`>`,`0?\\.001`,!1]]},mist:{on:e=>e.waMistBox.value.w>.001,cut:[[`waMistBox.w`,`>`,`0?\\.001`,!1]]},ponds:{on:e=>e.waShoreState.value.x>.5,cut:[w(`waShoreState.x`,!1)]},reservoirs:{on:e=>e.waReservoirDepth.value.x>0,cut:[w(`waReservoirDepth.x`)]},shades:{on:e=>e.waOccU0.value.w>.5,cut:[w(`waOccU0.w`,!1)]},silt:{on:e=>e.waOptions.value.w>0,cut:[w(`waOptions.w`)]},hulls:{on:e=>e.waTouch.value.x>.5,cut:[w(`waTouch.x`,!1)]}},E=Object.keys(T),D=(e,t=[])=>E.filter(n=>T[n].on(e)||t.includes(n));function O(e,t=null,n=[]){let r=e,i=(e,t)=>{let n=r.replace(e,t);if(n===r)throw Error(`Surface shader has no `+e);r=n};t!==null&&(i(/\bwet\s*<\s*-\s*7\.0?/,t?`wet<=.5`:`wet>.5`),i(/(\bside\b[^=;]*=\s*)wet\b/,`$1`+(t?`1.`:`0.`)));for(let e of n)for(let[t,n,r,a]of T[e].cut)i(RegExp(`\\b`+t.replace(`.`,`\\.`)+`\\s*`+n+`\\s*`+r+`(?![\\d.])`,`g`),String(a));return r}var k=Object.fromEntries([`waEye`,`waMotion`,`waClock`,`waBounds`,`waMap`,`waFetch`,`waTurnA`,`waTurnB`,`waOrigin`,`waGrain`,`waDrift`,`waPhase`,`waTiles`,`waBandA`,`waBandB`,`waDynamics`,`waOpt`,`waPort`,`waBankBounds`].map(e=>[e,`vec4`])),A={waAtlas:`array`,waField:`map`,waHistory:`colour`,waBank:`map`,waSheet:`colour`},j=`
// Periodic, C1-continuous quadratic B-spline through three atlas slices.
vec4 waSample(vec2 p,vec4 frames,float scale,float lod){
  vec2 q=p*scale;
  vec4 a=read_waAtlas(q,frames.x,lod);
  vec4 b=read_waAtlas(q,frames.y,lod);
  vec4 c=read_waAtlas(q,frames.z,lod);
  float u=.5-frames.w;
  float v=.5+frames.w;
  vec4 rays=b+(a-b)*(.5*u*u)+(c-b)*(.5*v*v);
  return (rays*255.-vec4(128.,128.,128.,.0))/vec4(${v.slope}.,${v.slope}.,1.,${v.light}.);
}
vec4 waLocalWeather(vec2 p){
  if(waFetch.z<=.0)return vec4(waMotion.z,waMotion.z,waMotion.w,1.);
  vec2 q=(p-waFetch.xy)*abs(waFetch.zw);
  vec4 w=vec4(.0);
  if(waFetch.w<.0)w=read_waBank(q,.0);
  else w=read_waSheet(q,.0);
  return vec4(w.xy*2.,w.zw);
}
vec4 waWindBand(vec2 p,vec4 frames,float scale,float lod,vec4 turn){
  vec2 anchor=waOrigin.xy;
  if(scale==waTiles.y)anchor=waOrigin.zw;
  if(waFetch.z<=.0)return waSample(p+anchor,frames,scale,lod);
  vec2 q=vec2(turn.x*p.x-turn.y*p.y,turn.y*p.x+turn.x*p.y)+anchor;
  vec4 a=waSample(q,frames,scale,lod);
  vec4 b=waSample(vec2(-q.y,q.x),frames,scale,lod);
  vec2 g=a.xy*turn.z+vec2(b.y,-b.x)*turn.w;
  return vec4(turn.x*g.x+turn.y*g.y,turn.x*g.y-turn.y*g.x,a.zw*turn.z+b.zw*turn.w);
}
vec4 waMoving(vec2 p,vec2 flow,float lod){
  if(dot(flow,flow)<.00001)return waWindBand(p,waBandB,waTiles.y,lod,waTurnB);
  float a=fract(waPhase.y);
  float b=fract(a+.5);
  vec4 u=waWindBand(p-flow*((a-.5)*.81),waBandB,waTiles.y,lod,waTurnB);
  vec4 v=waWindBand(p-flow*((b-.5)*.81),waBandB,waTiles.y,lod,waTurnB);
  float w=abs(2.*a-1.);
  return mix(u,v,w*w*(3.-2.*w));
}
vec4 waSite(vec2 p){
  vec2 q=(p-waBounds.xy)*waBounds.zw;
  vec4 a=read_waField(waMap.xy+clamp(q,vec2(0.),vec2(1.))*(vec2(1.)-2.*waMap.xy),0.);
  return vec4(waMotion.xy+(a.xy*255.-vec2(128.))*(waMap.w*waMap.z/127.),a.z*waMap.w,a.w);
}
vec4 waBeach(vec2 p){
  if(waBankBounds.z<=0.)return vec4(1.,0.,0.,0.);
  vec2 uv=(p-waBankBounds.xy)*waBankBounds.zw;
  vec2 edges=min(uv,vec2(1.)-uv);
  float cover=smoothstep(.0,.022,min(edges.x,edges.y));
  vec4 q=read_waBank(uv,0.);
  return mix(vec4(1.,0.,0.,0.),vec4((q.xyz*255.-vec3(128.))/127.,q.w),cover);
}
float waWash(vec2 p,float d){
  float t=waClock.x;
  float f=sin(3.51858377*t+7.82*d+p.x*1.76-p.y*.57);
  float g=sin(4.71238898*t+11.7*d-p.x*2.15+p.y*1.61);
  return (.66*f+.34*g)*(.005+.019*waLocalWeather(p).x)*waPort.w;
}
// A small speed-dependent drawdown joins the bulge immediately
// upstream of a stone. The surface sampler uses the same metres.
float waHead(vec2 v){
  return .0032-.022*min(.66,dot(v,v));
}
float waWaterY(vec2 p){
  vec2 q=(p-waBounds.xy)*waBounds.zw;
  vec2 edges=min(q,vec2(1.)-q);
  float history=0.;
  if(waDynamics.x>.0)history=read_waHistory(q,0.).x*smoothstep(.0,.04,min(edges.x,edges.y));
  float d=waBeach(p).x;
  vec4 weather=waLocalWeather(p);
  float swell=waWindBand(p-waPhase.zw,waBandA,waTiles.x,0.,waTurnA).z;
  vec4 site=waSite(p);
  vec2 velocity=site.xy;
  float ripple=waMoving(p,velocity,0.).z;
  float gain=1.;
  if(waFetch.z>.0)gain=.19+.9*min(1.47,weather.y);
  float h=(swell*(.00032+.00038*weather.x)+ripple*.00012*gain)*mix(.43,1.,smoothstep(.0,.53,d));
  float wake=waDrift.w*clamp(site.z,.0,1.);
  h+=waDrift.z*waHead(velocity)*max(wake,1.-smoothstep(.19,.62,d))-.0042*wake;
  float lip=.0036*waPort.w*exp(-abs(d)/.021);
  return waEye.w+history+waOpt.y*(h+lip+waWash(p,d)*(1.-smoothstep(.09,.89,d)));
}
vec4 waGridPoint(vec2 coord){
  vec2 s=coord*2.-vec2(1.);
  vec2 q=s*s;
  vec2 p=waEye.xz+s*(vec2(.21)+q*(vec2(2.4)+q*(vec2(8.)+q*56.)));
  return vec4(p.x,waWaterY(p),p.y,1.);
}
`,M={waSolar:`vec4`,waLightA:`vec4`,waLightB:`vec4`,waLightC:`vec4`},N=`
vec4 waLightRipples(vec2 p,vec2 flow,float lod){
  float a=fract(waSolar.y);
  float b=fract(a+.5);
  vec4 u=waWindBand(p-flow*((a-.5)*.81),waLightB,waTiles.y,lod,waTurnB);
  vec4 v=waWindBand(p-flow*((b-.5)*.81),waLightB,waTiles.y,lod,waTurnB);
  float w=abs(2.*a-1.);
  return mix(u,v,w*w*(3.-2.*w));
}
`;function P(t,n){let r=new l,i=new s,a=t?t.createInterfacePass(n):new e({side:2,uniforms:n,toneMapped:!1,vertexShader:[...Object.keys(k).map(e=>`uniform vec4 `+e+`;`),...Object.entries(A).map(([e,t])=>t===`array`?`uniform highp sampler2DArray `+e+`; vec4 read_`+e+`(vec2 q,float i,float m){return textureLod(`+e+`,vec3(q,i),m);}`:`uniform highp sampler2D `+e+`; vec4 read_`+e+`(vec2 q,float m){return textureLod(`+e+`,q,m);}`),j,`void main(){gl_Position=projectionMatrix*modelViewMatrix*waGridPoint(uv);}`].join(`
`),fragmentShader:`void main(){gl_FragColor=vec4(1.);}`}),o=new d(new u(2,2,192,192),a);return o.frustumCulled=!1,t&&(o.onBeforeRender=a.userData.sync),i.add(o),{render(e,t,n,a){r.copy(t,!1),r._reversedDepth=t.reversedDepth,r.matrixAutoUpdate=!1,r.matrixWorldAutoUpdate=!0,r.matrix.copy(t.matrixWorld),r.near=a,r.updateProjectionMatrix();for(let e of[0,5,8,9])r.projectionMatrix.elements[e]=t.projectionMatrix.elements[e];r.projectionMatrixInverse.copy(r.projectionMatrix).invert(),e.setRenderTarget(n),e.render(i,r)},dispose(){o.geometry.dispose(),a.dispose()}}}var F=Object.fromEntries([`waPlume`,`waPlumeBox`,`waMistBox`,...Array.from({length:8},(e,t)=>[`waJet`+t,`waMist`+t]).flat()].map(e=>[e,`vec4`]));function I(e,t,n,r){let i=t/8,a=e-t*.5+i*.5,o=new Float32Array(32),s={},c=[a,i,0,0],l=[0,0,0,0],u=new Float32Array(32),d=[0,0,0,0],f;function p(e){if(f===e)return;let t=1/0,p=-1/0,m=0,h=0;c[2]=n(e);let g=1/0,_=-1/0,v=0,y=0;for(let n=0;n<8;n++){let c=a+n*i,l=n*4;s.mist=0,r(e,c,s);let d=Math.max(.012,s.depth),f=Math.max(.018,s.radius),b=Math.max(0,s.density);o[l]=s.z,o[l+1]=f,o[l+2]=d,o[l+3]=b,t=Math.min(t,s.z-f),p=Math.max(p,s.z+f),m=Math.max(m,d),h=Math.max(h,b);let x=Math.max(.012,s.lift??0),S=Math.max(.018,s.spread??0),C=s.front??s.z;u[l]=C,u[l+1]=S,u[l+2]=x,u[l+3]=Math.max(0,s.mist),g=Math.min(g,C-S),_=Math.max(_,C+S),v=Math.max(v,x),y=Math.max(y,u[l+3])}l[0]=t,l[1]=p,l[2]=c[2]-m*1.21,l[3]=i*1.73,d[0]=g,d[1]=_,d[2]=c[2]+1.36*v,d[3]=y,c[3]=h,f=e}function m(e,t,n,r){if(p(r),t>c[2]||t<l[2]||n<l[0]||n>l[1])return 0;let s=0;for(let r=0;r<8;r++){let u=4*r,d=(e-a-r*i)/l[3],f=(t-c[2])/o[u+2]+.21,p=(n-o[u])/o[u+1],m=Math.max(0,1-d*d-f*f-p*p);s+=m*m*o[u+3]}return s}return{update:p,densityAt:m,cells:o,span:c,bounds:l,mist:u,mistBounds:d}}var L=`
vec3 waCanopy(vec3 d,float lod){
  if(waPort.y<.5)return waSkyLight(d,lod);
  vec3 a=abs(d);
  vec2 panel=vec2(0.);
  vec2 q=vec2(0.);
  if(d.y>max(a.x,a.z)){
    panel=vec2(1.,1.);
    q=d.xz/max(.0001,d.y);
  }else if(-d.y>max(a.x,a.z)){
    panel=vec2(2.,1.);
    q=vec2(d.x,-d.z)/max(.0001,-d.y);
  }else if(a.x>a.z){
    if(d.x>.0){
      panel=vec2(1.,0.);
      q=vec2(d.z,d.y)/a.x;
    }else{
      panel=vec2(0.,1.);
      q=vec2(-d.z,d.y)/a.x;
    }
  }else{
    q=d.xy/max(.0001,a.z);
    if(d.z>.0){
      panel=vec2(2.,0.);
      q=vec2(-q.x,q.y);
    }
  }
  vec2 uv=(panel+vec2(.5)+q*waFilter.x)/vec2(3.,2.);
  float level=clamp(lod+waFilter.y,.0,waFilter.z);
  return read_waAirProbe(uv,level).rgb;
}
// The light-field lookup is parameterised by entry on the mean plane.
// A single backward correction accounts for lateral bending. A finite
// light source regularises the singularity where adjacent rays cross.
float waBundle(vec4 ray,float depth,float softness){
  float j=1.+depth*(ray.z+depth*ray.w);
  return min(4.5,inversesqrt(j*j+softness)) - 1.;
}
// At low sun the inverse footprint spans many incoming rays. Limit
// the coherent part as the footprint and angular spread increase.
float waBundleDepth(float depth){
  float incidence=smoothstep(.04,.9,waSun.y);
  float lensPower=(.74+2.49*incidence)/(.77+1.15*waMotion.z);
  return min(1.05,depth)*lensPower;
}
// Entry of the direct sunlight that reaches receiver r: solve e+d*B(e)=r on
// the mean plane with fixed-point steps on the stored ray field B (offset
// per metre of depth). The CPU twin is sunEntry in transit.js.
vec2 waEntry(vec3 r,float level){
  float d=max(.0,level-r.y);
  vec3 still=refract(-waSun.xyz,vec3(.0,1.,.0),.7501875);
  vec2 b=still.xz/max(.38,-still.y);
  vec2 e=r.xz-b*d;
  if(waPool.z>.0&&d>.0){
    for(int i=0;i<2;i++){
      vec2 uv=(e-waPool.xy)*waPool.z;
      e=r.xz-(b+read_waRays(uv,.0).xy*waMargin(uv))*d;
    }
  }
  return e;
}
// Sun visibility of a receiver: the straight air path above the level, or
// below it the refracted leg to its entry followed by the air path.
float waSunReachAt(vec3 r,vec2 entry,float level,float blur){
  if(waOccU0.w<.5)return 1.;
  if(r.y>=level)return waSunOpen(r,waSun.xyz,.0005,80.,blur);
  vec3 top=vec3(entry.x,level,entry.y);
  vec3 leg=top-r;
  float span=max(.0001,length(leg));
  return waSunOpen(r,leg/span,.0005,span,blur)*waSunOpen(top,waSun.xyz,.0005,80.,blur);
}
float waIrradianceAt(vec3 receiver,vec2 foot,float lightLevel,float width){
  float depth=lightLevel-receiver.y;
  float sun=waSun.w*smoothstep(.02,.31,waSun.y)*(1.-.86*waMotion.w);
  if(sun<.001||depth<=.0||depth>4.||width>.14||waOpt.z<=.0)return 0.;
  // True sun leg from the receiver's own entry, not the vertical depth.
  float lengthIn=length(vec3(receiver.x-foot.x,depth,receiver.z-foot.y));
  vec4 entry=waSite(foot);
  float lod=max(.0,log2(max(.001,width*21.)));
  vec2 drift=waSolar.zw;
  vec4 lens=waSample(foot-drift,waLightA,waTiles.x,max(.0,lod-1.8));
  vec4 lensB=waLightRipples(foot,entry.xy,lod+.16);
  vec4 detail=vec4(0.);
  if(waTiles.z>.0)detail=waSample(foot+drift*.13+waGrain.xy,waLightC,waTiles.z,max(.68,log2(max(.001,width*83.))));
  else detail=waSample(foot*2.83+drift*.96+waGrain.zw,waLightB,waTiles.y,lod+.72);
  float broad=waterBedFocus(vec2(lens.w,lensB.w),lengthIn,1.);
  float narrow=waterBedFocus(vec2(1.,detail.w),lengthIn,1.);
  float light=(.81*broad+.37*narrow+.16*broad*narrow+.33*max(.0,narrow-.41))*waOpt.z;
  if(waPool.z>.0){
    vec3 still=refract(-waSun.xyz,vec3(0.,1.,0.),.7501875);
    vec2 plain=receiver.xz-still.xz*(depth/max(.38,-still.y));
    vec2 uv=(plain-waPool.xy)*waPool.z;
    vec2 hit=(foot-waPool.xy)*waPool.z;
    vec4 initial=read_waRays(uv,.0);
    float d=waBundleDepth(depth);
    vec4 rays=read_waRays(hit,.0);
    float softness=.09+width*9.2+.067*waMotion.z;
    float glow=waBundle(rays,d,softness)+.066;
    glow=mix(glow,waBundle(initial,d,softness+.11)+.10,.25);
    float trust=waMargin(hit)*waMargin(uv)*smoothstep(.0,.13,depth)*(1.-smoothstep(.68,1.64,depth));
    light=mix(light,waOpt.z*(.51*broad+.11*narrow+.72*glow),trust*.89);
  }
  return clamp(light,-.82,4.2)*min(1.,sun*entry.a)*(1.-smoothstep(.056,.139,width))*smoothstep(.002,.17,waOpt.y);
}
float waIrradiance(vec3 receiver,float lightLevel,float width){
  return waIrradianceAt(receiver,waEntry(receiver,lightLevel),lightLevel,width);
}
vec3 waExtinction(){
  return vec3(.32,.107,.079)+vec3(.82,.5,.49)*waTone.w;
}
${`
float waAirIntegral(float u){
  float s=u*u;
  return u*(1.+s*(-.6666667+.2*s));
}
vec2 waAirJet(vec3 eye,vec3 ray,float path,float station,vec4 jet,float above){
  if(jet.w<.0001)return vec2(.0);
  vec3 size=vec3(waPlumeBox.w*mix(1.,.73,above),jet.z,jet.y);
  vec3 centre=vec3(waPlume.x+station*waPlume.y,waPlume.z+mix(-.21,.36,above)*jet.z,jet.x);
  vec3 a=(eye-centre)/size;
  vec3 d=ray/size;
  float dd=dot(d,d);
  float nearT=-dot(a,d)/dd;
  vec3 foot=a+d*nearT;
  float peak=1.-dot(foot,foot);
  if(peak<=.0)return vec2(.0);
  float radius=sqrt(peak/dd);
  float lo=max(.0,nearT-radius);
  float hi=min(path,nearT+radius);
  if(hi<=lo)return vec2(.0);
  float integral=waAirIntegral((hi-nearT)/radius)-waAirIntegral((lo-nearT)/radius);
  float weight=jet.w*peak*peak*radius*integral;
  return vec2(weight,weight*clamp(nearT,lo,hi));
}
// Airborne droplets occupy a different volume from the bubbles below
// the impact. Clip to the first opaque or water surface along this ray.
vec3 waMistLight(vec3 rgb,vec3 eye,vec3 sight,vec2 uv){
  vec3 ray=normalize(sight);
  float d=read_waSheetDepth(uv);
  if(waOpt.w>.5)d=1.-d;
  float path=min(waDistance(uv),waClip.x/((1.-d)+d*(waClip.x/waClip.y)));
  float reach=min(23.,length(sight)*path);
  vec3 end=eye+reach*ray;
  if(min(eye.z,end.z)>waMistBox.y||max(eye.z,end.z)<waMistBox.x||
      min(eye.y,end.y)>waMistBox.z||max(eye.y,end.y)<waPlume.z)return rgb;
  if(ray.y<-.00001)reach=min(reach,(waPlume.z-eye.y)/ray.y);
  float mass=.0;
  float sheen=.0;
  float clock=waChart.y;
  for(int j=0;j<int(waInside.z);j++){
    vec4 jet=waMist0;
    ${Array.from({length:7},(e,t)=>`if(j==`+(t+1)+`)jet=waMist`+(t+1)+`;`).join(`
    `)}
    float weight=waAirJet(eye,ray,reach,float(j),jet,1.).x;
    if(weight>.0001){
      // A surface's silhouette can split the path. Do not drag a noise
      // sample between disjoint puffs or along the clipped water depth.
      vec3 centre=vec3(waPlume.x+float(j)*waPlume.y,waPlume.z+.36*jet.z,jet.x);
      float t=max(.17,length(centre-eye));
      vec3 p=eye+ray*t;
      float lod=max(.0,log2(max(.001,t*waClip.w*137./waLens.y)));
      vec3 drift=vec3(.09,.54,.32);
      vec3 q=p-drift*clock;
      float a=read_waNoise(q.xy*1.35,lod).a;
      float b=read_waNoise(q.zy*1.93,lod+.4).a;
      vec3 chart=q+vec3(.076*(a-.5),.084*(b-.5),.071*(a-b));
      float foam=read_waNoise(chart.xz*3.13,lod+1.12).a;
      float veil=read_waNoise(vec2(chart.x-.51*chart.z,chart.y+.26*chart.z)*6.63,lod+2.4).a;
      float fine=read_waNoise(vec2(chart.z+.24*chart.y,chart.y-.51*chart.x)*11.19,lod+3.1).a;
      float stock=max(.0,.49+1.15*(a-.5)+1.2*(b-.5)+.78*(foam-.5)+.76*(veil-.5)+.43*(fine-.5));
      mass+=weight*stock;
      sheen+=weight*stock*veil;
    }
  }
  if(mass<.0001)return rgb;
  float opacity=.86*(1.-exp(-mass*waChart.z));
  float back=pow(max(.0,dot(ray,waSun.xyz)),4.);
  vec3 light=waSky.rgb*(.43+.32*sheen/mass)+waLight.rgb*(.39+.51*back)*min(1.2,waSun.w);
  return mix(rgb,light,opacity);
}
vec3 waAerated(vec3 rgb,vec3 eye,vec3 ray,float path,float pixel){
  if(waPlume.w<.001||path<.001||waVolume.w<=.0)return rgb;
  float reach=min(14.,path);
  vec3 end=eye+ray*reach;
  if(min(eye.z,end.z)>waPlumeBox.y||max(eye.z,end.z)<waPlumeBox.x||
      max(eye.y,end.y)<waPlumeBox.z||min(eye.y,end.y)>waPlume.z)return rgb;
  // Free air above the basin contributes no bubble extinction.
  vec3 beginAt=eye;
  float skip=.0;
  if(eye.y>waPlume.z){
    if(ray.y>=-.00001)return rgb;
    skip=(waPlume.z-eye.y)/ray.y;
    beginAt=eye+skip*ray;
    reach-=skip;
  }else if(ray.y>.00001)reach=min(reach,(waPlume.z-eye.y)/ray.y);
  if(reach<=.0)return rgb;
  vec2 air=vec2(.0);
  for(int j=0;j<int(waInside.z);j++){
    vec4 jet=waJet0;
    ${Array.from({length:7},(e,t)=>`if(j==`+(t+1)+`)jet=waJet`+(t+1)+`;`).join(`
    `)}
    air+=waAirJet(beginAt,ray,reach,float(j),jet,.0);
  }
  if(air.x<=.0001)return rgb;
  float t=air.y/air.x+skip;
  vec3 p=eye+ray*t;
  float lod=max(.0,log2(max(.001,t*pixel*123.)));
  vec2 q=vec2(p.x+.66*p.z,p.y-.32*p.z);
  float warp=read_waNoise(q*.47-vec2(.04,.11)*waClock.x,lod).a;
  vec2 chart=q+vec2(.27,.18)*(warp-.5);
  float core=read_waNoise(chart*1.13+vec2(-.02,.36)*waClock.x,lod+.41).a;
  float g=read_waNoise(chart*4.8-vec2(.0,.68)*waClock.x,lod+1.15).a;
  float flecks=read_waNoise(chart*17.4-vec2(.1,2.4)*waClock.x,lod+1.62).a;
  float opacity=1.-exp(-air.x*max(.1,.53+1.91*(core-.5)+.74*g+.41*(flecks-.5))*waVolume.w);
  float depth=max(.0,waPlume.z-p.y);
  vec3 illumination=waSky.rgb*(.24+.29*waSun.w)*exp(-depth*1.44);
  vec3 glow=mix(waTone.rgb,illumination,.74+.25*g)+waSky.rgb*.42*smoothstep(.64,.84,flecks);
  vec3 loss=exp(-waExtinction()*t);
  return mix(rgb,glow*loss+waTone.rgb*(vec3(1.)-loss)*.81,opacity);
}
`}
// Light reaching a submerged receiver relative to its dry opaque colour.
// The direct share waTransit.x passes the entry with the Fresnel
// transmission waTransit.y, is extinguished along the refracted sun leg,
// can be blocked and is the only share that caustics modulate. The diffuse
// share follows the depth with an average cosine of about 0.83.
vec3 waLightLeg(vec3 r,vec2 entry,float level,float open,float focus){
  float d=max(.0,level-r.y);
  float leg=length(vec3(entry.x-r.x,d,entry.y-r.z));
  vec3 loss=waExtinction();
  float k=waTransit.x;
  vec3 gain=max(vec3(.0),vec3(1.)+vec3(1.,.987,.85)*(focus/max(.2,k)));
  return exp(-loss*(d*1.2))*(1.-k)+exp(-loss*leg)*gain*(k*waTransit.y*open);
}
vec3 waColumn(vec3 rgb,float path,float towardLight){
  vec3 loss=waExtinction();
  vec3 ambient=waTone.rgb*(.55+.58*towardLight);
  return mix(ambient,rgb,exp(-loss*path));
}
// Scatter sunlight along the actual submerged segment, stopping at
// either the opaque receiver or the first interface. The entry points
// sample the same canopy visibility and ray bundles as the bed lighting.
vec3 waScatter(vec3 eye,vec3 view,float path){
  float sun=waSun.w*smoothstep(.02,.42,waSun.y)*(1.-.91*waMotion.w);
  if(sun<=.001||path<.038||waVolume.w<=.0)return vec3(.0);
  vec3 incoming=refract(-waSun.xyz,vec3(.0,1.,.0),.7501875);
  float alignment=clamp(-dot(view,incoming),.0,1.);
  float phase=.47+.79*alignment+3.1*pow(alignment,14.);
  float span=min(3.9,path);
  if(waPool.z<=.0){
    if(waMedium.w<.5&&waSection.w<.5)return vec3(.0);
    // Closed-form single scattering for views without a light atlas.
    // Cover above the camera and along the ray attenuates incident sun.
    float depth=max(.0,waMedium.x-eye.y);
    float attenuation=.77+.38*max(.0,-view.y);
    float integral=(1.-exp(-attenuation*span))/attenuation;
    float exposure=waSite(eye.xz+view.xz*span*.42).a;
    return waLight.xyz*vec3(.39,.92,.99)*(.086*phase*integral*exp(-.51*depth)*min(sun,1.52)*exposure*waVolume.w);
  }
  float integral=.0;
  float jitter=read_waNoise(view.xy*.43+view.z*vec2(.17,.61),.0).x;
  for(int i=0;i<8;i++){
    float s=(float(i)+.45+.10*jitter)*.125;
    float t=s*s*span;
    vec3 at=eye+view*t;
    float d=max(.0,waMedium.x-at.y);
    vec2 foot=at.xz-incoming.xz*(d/max(.40,-incoming.y));
    vec2 uv=(foot-waPool.xy)*waPool.z;
    vec4 ray=read_waRays(uv,.0);
    float flux=1.+.42*waMargin(uv)*waBundle(ray,waBundleDepth(d),.24);
    float gate=waSite(foot).a;
    // Shafts start only where declared occluders leave the entry sunlit.
    if(waOccU0.w>.5)gate*=waSunOpen(vec3(foot.x,waMedium.x,foot.y),waSun.xyz,.0005,80.,.004);
    integral+=2.*s*gate*flux*exp(-.80*t-.44*d);
  }
  vec3 colour=waLight.xyz*vec3(.46,.93,.91);
  return colour*(integral*span*.125*.055*phase*min(sun,1.52)*waVolume.w);
}
// Sparse suspended flecks. Intersect two stacks of world-aligned planes
// and integrate each tiny grain over the pixel, fading out at both ends.
// No screen-space dust or history follows a rotating camera.
float waFlecks(vec3 start,vec3 ray,float path,float pixel){
  float nz=abs(ray.z);
  if(nz<.24)return 0.;
  float stride=sign(ray.z);
  float tile=floor(start.z/.288)+(.5+.5*stride);
  float sum=.0;
  for(int i=0;i<7;i++){
    float slice=tile+float(i)*stride;
    float t=(slice*.288-start.z)/ray.z;
    if(t>=min(1.69,path))break;
    vec2 p=(start.xy+ray.xy*t)*9.4;
    p+=vec2(.159*sin(1.13097336*waClock.x+slice),.118*cos(.81681409*waClock.x+slice*3.1));
    vec4 r=read_waNoise((floor(p)+vec2(53.,79.)*slice+vec2(.5))*.00390625,.0);
    if(r.z<.68)continue;
    vec2 offset=(fract(p)-vec2(.13)-r.xy*.74)/9.4;
    float size=(.00046+.00104*r.y*r.y)*waTransit.z;
    float footprint=max(.00035,t*pixel*.72);
    float radius=size*size+footprint*footprint+.000009*(1.-smoothstep(.0,.45,t));
    float bright=exp(-dot(offset,offset)/radius)*size*size/radius;
    float fade=smoothstep(.04,.31,t)*(1.-smoothstep(1.07,1.69,t))*smoothstep(.0,.056,path-t);
    sum+=fade*bright*(.33+.67*r.a);
  }
  return sum*smoothstep(.24,.75,nz);
}
vec3 waSuspended(vec3 eye,vec3 view,float path,float pixel){
  if(waOptions.w<=.0||waPort.x<=.0||path<.055)return vec3(.0);
  vec3 start=eye-vec3(waClock.z,0.,waClock.w*4.6);
  float motes=waFlecks(start,view,path,pixel)+waFlecks(start.zyx,view.zyx,path,pixel);
  // The vertical ray misses both upright stacks. Fade in horizontal
  // slices for the close-up lens as the shot turns towards the sky.
  if(waTransit.z>1.&&abs(view.y)>.48){
    float k=smoothstep(.48,.91,abs(view.y))*smoothstep(1.,1.6,waTransit.z);
    motes+=k*waFlecks(start.xzy,view.xzy,path,pixel);
  }
  return vec3(.82,.99,.87)*(.22*waOptions.w*motes)*(.42+.58*min(waSun.w,1.));
}
// In a falling sheet or a turning lip air is carried *above* pool
// level. Bound the cloud by the first exit, then hand off to waAerated.
vec3 waFilmAir(vec3 rgb,vec3 eye,vec3 ray,float path,float pixel){
  if(waWashState.z<=.003||waVolume.w<=.0||waChart.z<=.0||path<.012)return rgb;
  float fall=1.-step(1.5,waChart.x);
  float load=waWashState.z*waChart.z*smoothstep(.0,.11,eye.y-waPlume.z);
  load*=mix(.45+.55*smoothstep(.1,1.3,waWashState.w),smoothstep(.18,1.1,waWashState.w),fall);
  if(load<=.002)return rgb;
  float reach=min(.57,path);
  if(ray.y<-.001)reach=min(reach,(waPlume.z-eye.y)/ray.y);
  if(reach<=.01)return rgb;
  // Two decorrelated projections move with the stream. The short
  // optical path limits the parallax error near a disintegrating edge.
  float t=waClock.x;
  vec3 p=eye+ray*(.49*reach);
  vec2 q=vec2(p.x-.32*p.z,p.y-.58*p.z);
  float lod=max(.0,log2(max(.001,pixel*reach*236.)));
  float mass=read_waNoise(q*1.82+vec2(.13,.96+2.42*fall)*t,lod).a;
  vec2 u=vec2(p.x+.69*p.y,p.z-.41*p.y)+vec2(.06,.12)*(mass-.5);
  float foam=read_waNoise(u*4.8+vec2(.57*fall,-2.61)*t,lod+1.).a;
  float air=read_waNoise(q*16.1+vec2(.38,3.54+2.41*fall)*t,lod+2.35).a;
  float volume=max(.17,.95+2.38*(mass-.5)+1.35*(foam-.5)+.57*(air-.5));
  float opacity=1.-exp(-load*waVolume.w*reach*mix(2.9,8.5,fall)*volume);
  vec3 light=mix(waTone.rgb,waSky.rgb,.23+.24*foam+.16*smoothstep(.57,.76,air));
  return mix(rgb,light*(.42+.59*min(1.2,waSun.w)),opacity);
}
vec3 waBedLight(vec3 rgb,vec3 point,float width){
  vec2 entry=waEntry(point,waMedium.x);
  float open=waSunReachAt(point,entry,waMedium.x,width);
  float focus=waIrradianceAt(point,entry,waMedium.x,width)*open;
  return rgb*waLightLeg(point,entry,waMedium.x,open,focus);
}
float waInterfaceDepth(vec2 uv){
  float d=read_waSheetDepth(uv);
  if(waOpt.w>.5)d=1.-d;
  return waPort.x/((1.-d)+d*(waPort.x/waClip.y));
}
vec3 waDive(vec3 eye,vec3 view,float distanceToBed,vec3 opaque,float exitDistance,float mode,vec2 filmUV){
  float path=distanceToBed;
  vec3 colour=opaque;
  float pixel=waClip.w/max(.001,waLens.y);
  float towardLight=clamp(dot(view,waSun.xyz),.0,1.);
  // Receiver weights for the optical diagnostics: window to the air,
  // resolved reflection (screen, survey) and the probe or column miss.
  float wWindow=.0;
  float wScreen=1.;
  float wSurvey=.0;
  float wProbe=.0;
  if(exitDistance<distanceToBed&&exitDistance<waClip.y*.996){
    path=exitDistance;
    vec3 surface=eye+view*path;
    vec2 p=surface.xz;
    float width=path*pixel/max(.09,abs(view.y));
    float lod=clamp(log2(max(.001,width*21.)),.0,6.);
    vec4 field=waSite(p);
    vec4 weather=waLocalWeather(p);
    vec2 slope=waWindBand(p-waPhase.zw,waBandA,waTiles.x,max(.0,lod-1.8),waTurnA).xy*(.26+.57*weather.x);
    slope+=waMoving(p,field.xy+waInside.xy,lod).xy*(.49+.76*weather.y);
    if(waTiles.z>.0)slope+=waSample(p+waPhase.zw*.13+waGrain.xy,waBandC,waTiles.z,max(.0,log2(max(.001,width*83.)))).xy*.135;
    vec2 q=(p-waBounds.xy)*waBounds.zw;
    vec4 history=vec4(0.);
    if(waDynamics.x>.0){
      vec2 dx=vec2(waDynamics.x,.0);
      vec2 dz=vec2(.0,waDynamics.y);
      float ax=read_waHistory(q+dx,0.).x-read_waHistory(q-dx,0.).x;
      float az=read_waHistory(q+dz,0.).x-read_waHistory(q-dz,0.).x;
      slope+=vec2(ax,az)*waDynamics.zw*(.5*waMargin(q));
      history=read_waHistory(q,0.)*waMargin(q);
    }
    vec4 bank=waBeach(p);
    slope*=mix(.48,1.,smoothstep(.0,.32,bank.x));
    vec2 streak=waTraces(p,width);
    slope+=waContactSlope(p,bank,width,field,streak);
    vec3 n=normalize(vec3(slope.x*waOpt.y+waSection.x,-1.,slope.y*waOpt.y+waSection.y));
    float entrained=.0;
    float folded=.0;
    float spraySide=.0;
    float chute=.0;
    vec4 skin=vec4(.0);
    if(waMedium.w>.5&&waChart.x>.5){
      vec4 data=waReadSheet(filmUV);
      vec2 oct=data.xy*2.-vec2(1.);
      float ny=1.-abs(oct.x)-abs(oct.y);
      if(ny<.0)oct=(vec2(1.)-abs(oct.yx))*(step(vec2(0.),oct)*2.-1.);
      vec3 surfaceN=normalize(vec3(oct.x,ny,oct.y));
      if(dot(surfaceN,view)>.0)surfaceN=-surfaceN;
      n=normalize(surfaceN+vec3(slope.x,.0,slope.y)*.71);
      entrained=data.z*waChart.z;
      if(waChart.x>1.5&&waChart.x<2.5){
        // The face seen from the pocket carries the same stretched
        // patches of foam as its top. A vertical fold needs its own UV.
        folded=1.;
        float arc=waChart.w>1.5?data.w:data.w*10.-7.;
        vec2 st=vec2(p.x,arc);
        float footprint=path*pixel/max(.12,abs(dot(surfaceN,view)));
        skin=waRollFilm(st,entrained,footprint);
        vec2 wrinkles=read_waNoise(st*1.76,max(0.,log2(max(.001,footprint*343.)))).xy-vec2(.5);
        vec3 tangent=normalize(vec3(1.,.0,.0)-surfaceN*surfaceN.x+vec3(.0,.0001,.0));
        vec3 perturb=tangent*wrinkles.x+cross(surfaceN,tangent)*wrinkles.y;
        spraySide=clamp(entrained*(.55+.86*skin.x),.0,1.);
        n=normalize(n+perturb*(.18+.53*spraySide));
      }else if(waChart.x<1.5&&data.w<.65){
        entrained=max(.0,(data.z-.37)/.63)*waChart.z;
        float travel=(data.w-.15)/.62;
        chute=smoothstep(-.02,.08,travel);
        vec2 st=vec2(p.x,travel-waChart.y);
        float footprint=path*pixel/max(.12,abs(dot(surfaceN,view)));
        float filterLod=max(.0,log2(max(.001,footprint*365.)));
        float tongue=read_waNoise(st*vec2(.61,.44),filterLod).a-.5;
        vec2 slip=st+vec2(.13,.082)*tongue;
        float fibre=read_waNoise(slip*vec2(2.74,.94),filterLod+.3).a;
        float stria=read_waNoise(slip*vec2(6.6,2.1),filterLod+.78).a;
        vec2 ripple=read_waNoise(slip*vec2(9.2,4.1),filterLod+1.5).xy-vec2(.5);
        vec3 tangent=normalize(vec3(1.,.0,.0)-surfaceN*surfaceN.x+vec3(.0,.0001,.0));
        n=normalize(n+chute*(tangent*(.43*(fibre-.5)+.2*tongue+.19*ripple.x)+
          cross(surfaceN,tangent)*(.32*(stria-.5)+.27*ripple.y)));
        spraySide=clamp(entrained*(.65+.86*fibre+.85*(stria-.5)),.0,1.)*chute;
      }
    }
    float cosI=clamp(dot(-view,n),0.,1.);
    float k=1.-1.776889*(1.-cosI*cosI);
    float snellWindow=smoothstep(.0,max(.0023,pixel*2.15)+.115*spraySide,k);
    float f=waFresnel(sqrt(max(.0,k)));
    vec3 across=refract(view,n,1.333);
    vec3 outside=vec3(0.);
    if(k>.0){
      outside=waCanopy(across,lod);
      if(chute>.0){
        // A shelf a few centimetres beyond the rear face hides the
        // distant environment. Trace the exit ray on the dry capture.
        float gap=-dot(view,waFrame[2])*(path-distanceToBed);
        vec4 dry=waRefract(surface,across,surface.y+5.,min(1.5,distanceToBed),gap);
        vec3 seen=read_waColour(dry.xy,.0).rgb;
        float above=smoothstep(-.21,.17,across.y);
        vec3 fallback=mix(waTone.rgb+waSky.rgb*.093,outside,above);
        float confidence=waMargin(filmUV)*smoothstep(.0,.19,-dot(across,waFrame[2]));
        float local=1.-smoothstep(.28,1.72,distanceToBed);
        fallback=mix(fallback,opaque,.54*local);
        outside=mix(outside,mix(fallback,seen,dry.w*confidence),chute);
      }
      if(folded>.5){
        // Rays leaving a falling lip downward re-enter the pool. The
        // far-side radiance is limited by the water below the cavity.
        float opening=smoothstep(-.19,.26,across.y);
        vec3 pool=waTone.rgb*(.82+.63*field.a)+waSky.rgb*(.045+.13*skin.w);
        outside=mix(pool,outside,opening);
      }
      float disc=pow(max(.0,dot(across,waSun.xyz)),3400.);
      float open=1.;
      if(waOccU0.w>.5)open=waSunOpen(surface,waSun.xyz,.0005,80.,width);
      outside+=waLight.xyz*(disc*waSun.w*field.a*6.*open);
    }
    // Total internal reflection beyond the window: march the reflected
    // ray to the opaque layer, then the survey, then the local probe.
    vec3 bounce=reflect(view,n);
    float floorGuess=.34/max(.06,-bounce.y);
    float facing=-dot(view,waFrame[2]);
    vec4 hit=waRefract(surface,bounce,waMedium.x,floorGuess,facing*(path-distanceToBed));
    vec2 screen=hit.xy;
    vec3 floorPoint=eye+waView(screen)*hit.z;
    float valid=hit.w;
    if(valid<=.0)floorPoint=surface+bounce*floorGuess;
    vec3 bed=read_waColour(screen,0.).rgb;
    float viaSurvey=.0;
    if(waVolume.x>.0&&valid<.999){
      vec4 bedHit=waBedHit(surface,bounce,floorGuess);
      if(bedHit.w>.001){
        // A rejected screen ray can point beyond the far plane. Never
        // blend that invalid position into a valid partial survey return.
        float before=valid;
        valid=mix(valid,1.,bedHit.w);
        float weight=bedHit.w*(1.-before)/max(.001,valid);
        bed=mix(bed,read_waBed(waBedUV(bedHit.xz),0.).rgb,weight);
        floorPoint=mix(floorPoint,bedHit.xyz,weight);
        viaSurvey=weight*valid;
      }
    }
    float travel=length(surface-floorPoint);
    vec3 reflected=waColumn(waBedLight(bed,floorPoint,(travel+path)*pixel),travel,.3);
    float towardBed=smoothstep(.018,.19,-bounce.y);
    vec3 miss=waTone.rgb*.87;
    if(waMedium.w>.5){
      float reach=min(5.,.53/max(.09,-bounce.y));
      miss+=waScatter(surface,bounce,reach);
    }
    float probe=.0;
    if(waPort.y>.5&&valid<.999&&towardBed>.001){
      float leg=.43/max(.1,-bounce.y);
      vec3 returned=waCanopy(bounce,lod)*exp(-waExtinction()*.2);
      miss=mix(miss,waColumn(returned,leg,.3),towardBed);
      probe=towardBed;
    }
    reflected=mix(miss,reflected,valid*towardBed);
    wWindow=(1.-f)*snellWindow;
    colour=mix(reflected,outside,wWindow);
    float resolved=valid*towardBed*(1.-wWindow);
    wSurvey=min(resolved,viaSurvey*towardBed*(1.-wWindow));
    wScreen=resolved-wSurvey;
    wProbe=(1.-valid*towardBed)*probe*(1.-wWindow);
    // Floating leaves sit a few millimetres above the interface. In that
    // thin layer the original camera ray gives better parallax than the
    // distant canopy probe. Reuse the opaque hit, including its silhouette.
    if(view.y>.0&&folded<.5&&chute<.001){
      float gap=distanceToBed-path;
      float touch=1.-smoothstep(.001,.006,gap);
      float nearAir=1.-smoothstep(.012,.036,gap);
      float cover=max(touch,nearAir*wWindow);
      colour=mix(colour,opaque,cover);
      wWindow*=1.-cover;
      wScreen=mix(wScreen,1.,cover);
      wSurvey*=1.-cover;
      wProbe*=1.-cover;
    }
    float foam=waShoreFoam(p,field,history,bank,streak,width,lod).x;
    if(folded>.5){
      foam=max(foam,clamp(.19*entrained+.94*skin.x,.0,1.));
      vec3 scatter=waTone.rgb+waSky.rgb*(.095+.23*skin.y);
      colour=mix(colour,scatter,spraySide*.63);
    }else if(entrained>.0){
      float air=read_waNoise(p*.79+vec2(.0,.13)*waClock.x,lod).a;
      foam=max(foam,smoothstep(.15,.83,entrained*.69+air*.27));
      foam=max(foam,.77*spraySide);
    }
    if(mode==13.)return vec3(streak.r,streak.g,streak.r);
    vec3 underFilm=waSky.rgb*(.13+.34*field.a);
    if(folded>.5)underFilm*=.47+.57*skin.y;
    colour=mix(colour,underFilm,foam*.86);
    if(mode==8.)return vec3(foam);
    if(mode==9.)return vec3(1.-(1.-f)*snellWindow);
    if(mode==2.)return vec3(.5)+.5*n;
  }else{
    vec3 point=eye+view*distanceToBed;
    float width=distanceToBed*pixel;
    if(mode==7.)return vec3(.32+.29*waIrradiance(point,waMedium.x,width));
    colour=waBedLight(opaque,point,width);
    if(waDynamics.x>.0&&waOptions.w>.0){
      vec2 soil=(point.xz-waBounds.xy)*waBounds.zw;
      float dust=read_waHistory(soil,0.).w*waMargin(soil);
      colour=mix(colour,vec3(.21,.15,.077),dust*waOptions.w);
    }
  }
  if(mode==6.)return vec3(path*.37);
  if(mode==18.)return vec3(1.-wScreen-wSurvey-wWindow-wProbe,wScreen+wSurvey+wProbe*.5,wWindow);
  if(mode==19.)return waRamp(path/1.2);
  if(mode==20.){
    // Same categorical colours as above the surface: screen green, survey
    // blue, probe magenta, sky cyan; the window shows probe or sky.
    vec3 id=vec3(.0,1.,.0);
    float best=wScreen;
    if(wSurvey>best){best=wSurvey;id=vec3(.0,.0,1.);}
    if(wProbe>best){best=wProbe;id=vec3(1.,.0,1.);}
    if(wWindow>best){best=wWindow;id=waPort.y>.5?vec3(1.,.0,1.):vec3(.0,1.,1.);}
    float rest=1.-wScreen-wSurvey-wWindow-wProbe;
    if(rest>best)id=vec3(.04,.12,.14);
    return id;
  }
  vec3 water=waColumn(colour,path,towardLight)+waScatter(eye,view,path)+waSuspended(eye,view,path,pixel);
  if(waOptions.w>.0&&waMedium.z>.0){
    float s=.0;
    for(int j=0;j<int(waInside.w);j++){
      vec4 hit=waHitA;
      vec4 lift=waLift0;
      float bed=waSoilA.x;
      if(j==1){hit=waHitB;lift=waLift1;bed=waSoilA.y;}
      if(j==2){hit=waHitC;lift=waLift2;bed=waSoilA.z;}
      if(j==3){hit=waHitD;lift=waLift3;bed=waSoilB.x;}
      if(j==4){hit=waHitE;lift=waLift4;bed=waSoilB.y;}
      if(j==5){hit=waHitF;lift=waLift5;bed=waSoilB.z;}
      s+=waCloud(eye,view,path,hit,lift,bed);
    }
    vec3 dust=vec3(.22,.15,.077)*(.58+.42*waSun.w);
    water=mix(water,dust,waOptions.w*(1.-exp(-2.2*s)));
  }
  water=waFilmAir(water,eye,view,path,pixel);
  return waAerated(water,eye,view,path,pixel);
}
`,R=`
vec2 waTraces(vec2 p,float width){
  if(waDrift.x<=.0||width>.15)return vec2(.0);
  vec2 q=(p-waBounds.xy)*waBounds.zw;
  float level=max(.0,log2(max(.001,width*waDrift.x*.91)));
  return read_waSheet(q,level).rg*waMargin(q);
}
vec2 waContactSlope(vec2 p,vec4 bank,float width,vec4 field,vec2 traces){
  float d=bank.x;
  if(waPort.w<=.0||d<-.095||width>.18)return vec2(.0);
  float t=waClock.x;
  vec2 normal=bank.yz;
  float a=3.51858377*t+7.82*d+p.x*1.76-p.y*.57;
  float b=4.71238898*t+11.7*d-p.x*2.15+p.y*1.61;
  vec2 ripple=.66*cos(a)*(normal*7.82+vec2(1.76,-.57));
  ripple+=.34*cos(b)*(normal*11.7+vec2(-2.15,1.61));
  ripple*=(.005+.019*waMotion.z)*(1.-smoothstep(.064,.51,d));
  float lip=.137*exp(-abs(d)/.021)*(1.-smoothstep(.006,.048,width));
  float force=smoothstep(.05,.81,length(field.xy));
  float bow=sin(37.*d+.72*sin(a))*exp(-abs(d)*13.)*(.041*bank.a+.027*force);
  vec2 edge=ripple*.71-normal*(lip+bow);
  float roll=waDrift.w*smoothstep(.0,.48,field.z);
  if(waDrift.z>.5&&(d<.62||roll>.001)&&width<.087){
    vec2 h=vec2(.036,.0);
    vec2 east=waSite(p+h).xy;
    vec2 west=waSite(p-h).xy;
    vec2 south=waSite(p+h.yx).xy;
    vec2 north=waSite(p-h.yx).xy;
    vec2 gradient=vec2(waHead(east)-waHead(west),waHead(south)-waHead(north))/.072;
    float curl=(east.y-west.y-south.x+north.x)/.072;
    vec2 radial=vec2(field.y,-field.x);
    vec2 swirl=radial*(.083*clamp(curl*.24,-1.,1.));
    float extent=max(roll,1.-smoothstep(.19,.62,d));
    edge+=(gradient*.89+swirl*(1.+.45*roll))*extent*(1.-smoothstep(.023,.087,width));
  }
  // A low, broad shoulder in the reflection follows the same passing
  // streak as the air cells. Leave the open-water spectrum untouched.
  if(waDrift.x>.0&&traces.y>.001){
    vec2 side=vec2(-field.y,field.x)/max(.1,length(field.xy));
    edge+=side*.018*traces.y*sin(p.x*13.7+p.y*17.3+t*1.32);
  }
  return waPort.w*edge*(1.-smoothstep(.027,.16,width));
}
// Follow a local arc over a short interval, then blend two staggered
// origins. This moves the fine pores with the long-lived pathline, even
// while it rounds a stone. Only the larger structures use a global atlas.
vec2 waCellOrigin(vec2 p,vec2 velocity,float dt,float drift){
  vec2 travel=velocity;
  if(drift>.5)travel=mix(velocity,waSite(p-velocity*(.5*dt)).xy,.91);
  return p-travel*dt;
}
vec3 waShoreFoam(vec2 p,vec4 field,vec4 history,vec4 bank,vec2 traces,float width,float lod){
  if(waPort.z<=0.||width>.16||bank.x<-.19)return vec3(.0);
  float d=bank.x;
  if(d>.34&&traces.y+traces.x<.004)return vec3(.0);
  float drift=step(.5,waDrift.x);
  float speed=length(field.xy);
  float force=smoothstep(.04,.77,speed);
  float t=waClock.x;
  vec2 normal=bank.yz;
  vec2 tangent=vec2(normal.y,-normal.x);
  float wash=waWash(p,d);
  float surge=.5+.5*sin(3.51858377*t+7.82*d+p.x*1.76-p.y*.57);
  float shelter=read_waNoise(p*.21+normal*.037,.0).a;
  vec2 stream=field.xy;
  if(drift<.5)stream=.58*(field.xy-normal*dot(normal,field.xy)*.79)+.017*tangent;
  float a=fract(t*1.12);
  float b=fract(a+.5);
  float ease=abs(2.*a-1.);
  float blend=ease*ease*(3.-2.*ease);
  vec2 offset=normal*(wash*.73)+tangent*(.009*sin(2.513274*t+p.x*2.7-p.y*3.1));
  float contact=1.-smoothstep(.0,.143,abs(d));
  vec2 anchor=p-offset*contact*(1.-.77*drift);
  vec2 first=waCellOrigin(anchor,stream,(a-.5)*.892857,drift);
  vec2 second=waCellOrigin(anchor,stream,(b-.5)*.892857,drift);
  float fineLod=max(.0,log2(max(.001,width*1210.)));
  float islands=read_waNoise(p*.44+offset*.53,lod).a;
  vec2 primary=vec2(read_waNoise(first*1.31,lod).a,read_waNoise(first*4.83,fineLod+.58).a);
  vec2 secondary=vec2(read_waNoise(second*1.31,lod).a,read_waNoise(second*4.83,fineLod+.58).a);
  vec2 pattern=mix(primary,secondary,blend);
  float clump=pattern.x;
  float grain=pattern.y;
  // A broken film clings to the contour, with a much wider apron on
  // the shoulders and intermittent swash in quiet coves.
  float wet=d+wash*1.16+.034*(clump-.5)+.015*(grain-.5);
  float pocket=smoothstep(.34,.69,mix(shelter,islands,.57)+.076*bank.w);
  float impact=clamp(bank.w*.91+force*.33+drift*field.z*.38,.0,1.);
  float energy=.22+.41*waMotion.z+.45*impact+.27*surge;
  float reach=.005+(.021+.038*energy+.036*impact)*pocket+.028*history.z;
  reach*=mix(.82,1.,smoothstep(.07,.46,impact));
  float swash=1.-smoothstep(.001,reach+.009,abs(wet-.009));
  float rim=1.-smoothstep(.0,.0045+width*.47,abs(wet-.009-.68*reach));
  float neck=1.-smoothstep(.001,.012+width*.37,abs(wet-.004));
  float stock=swash*(.012+.32*pocket+.28*energy)+rim*.20*energy+neck*.15;
  stock+=contact*(.17*history.z+.105*impact);
  stock*=.63+.37*smoothstep(.27,.69,.46*islands+.54*clump+.13*impact);
  float knots=(clump-.5)*.56+(grain-.5)*.54+(islands-.5)*.36;
  float deposit=smoothstep(.125,.74,stock+knots)*smoothstep(.015,.22,stock);
  // Preserve the small separated islands after leaving the bank. The
  // second channel records the softer envelope around the tracked air.
  float veil=traces.y;
  float loose=waDrift.w*smoothstep(.08,.38,d);
  float cluster=clamp((.74+.11*loose)*traces.x+(.26+.085*loose)*veil,.0,1.);
  float scatter=smoothstep(.008,.22,cluster);
  float moving=clamp(cluster*(.58+.97*grain)+scatter*(.42*(grain-.5)+.28*(clump-.5)),.0,1.);
  float turning=smoothstep(.026,.37,field.z);
  moving*=1.-loose*(1.-turning)*(.12+.32*(1.-smoothstep(.32,.68,clump)));
  float cover=deposit+(1.-deposit)*moving;
  if(cover<.001)return vec3(.0);
  // Resolve bubble walls only where their projected size is legible.
  // Stretch small gaps along the film. Advect each offset with its own
  // parcel before blending, so there is no seam when a phase restarts.
  float cellScale=5.84+waDrift.w*5.61;
  float cellLod=fineLod+waDrift.w*.91;
  vec2 warp=vec2(.198,.088)*waDrift.w;
  vec2 firstCell=first*cellScale+(primary-vec2(.5))*warp;
  vec2 secondCell=second*cellScale+(secondary-vec2(.5))*warp;
  vec4 cells=mix(read_waBubbles(firstCell,cellLod),read_waBubbles(secondCell,cellLod),blend);
  float pores=.89-1.08*cells.x+.60*cells.y+.21*(cells.z-.5)+.31*(cells.w-.5);
  float dust=smoothstep(.22,.72,grain+.46*(cells.z-.5)+.25*(cells.w-.5));
  float lace=clamp(pores*(.54+.62*dust+.19*grain),.0,1.);
  // Fibres tear in patches as the roll unwinds. Retain the filtered
  // base film inside individual gaps, even as the edges disintegrate.
  float threads=smoothstep(.22,.74,.62*grain+.38*clump);
  lace=mix(lace,lace*(.64+.24*threads)+.12*threads,waDrift.w);
  cover*=1.-waDrift.w*(1.-threads)*(.18+.29*loose);
  float airy=cover*(.45+.70*lace);
  float broken=mix(cover*lace,airy,.35*smoothstep(.23,.82,cover));
  float mask=clamp(broken*waPort.z,.0,.98)*(1.-smoothstep(.032,.15,width));
  return vec3(mask,lace,clamp(.59*stock+.48*veil,.0,1.));
}
float waWetMask(vec3 p,vec4 bank,float grain){
  // The newly exposed strip stays wet through the retreat of the wash.
  float rise=waWash(p.xz,bank.x);
  float phase=3.51858377*waClock.x+7.82*bank.x+p.x*1.76-p.z*.57;
  float pulse=4.71238898*waClock.x+11.7*bank.x-p.x*2.15+p.z*1.61;
  float height=(.005+.019*waMotion.z)*waPort.w;
  float lag=(.66*sin(phase-.91)+.34*sin(pulse-1.22))*height;
  float earlier=(.66*sin(phase-1.83)+.34*sin(pulse-2.45))*height;
  float held=max(rise,max(lag-.0019,earlier-.0047));
  float stop=.025+.061*grain+.039*bank.a;
  return (1.-smoothstep(.003,stop+.029,p.y-waEye.w-held))*(1.-smoothstep(.15,.43,abs(bank.x)));
}
// Shore memory (shore-memory.js): seconds since the last wetting in 16
// height bins, the highest run-up and up to four retained hollows.
float waShoreAge(float i){
  vec4 q=waShore0;
  if(i>3.5)q=waShore1;
  if(i>7.5)q=waShore2;
  if(i>11.5)q=waShore3;
  float j=i-4.*floor(i*.25+.01);
  float a=q.x;
  if(j>.5)a=q.y;
  if(j>1.5)a=q.z;
  if(j>2.5)a=q.w;
  return a;
}
// x: film fraction with the CPU life time, y: freshness of the film.
vec2 waMemoryFilm(vec3 p,float grain,float speck){
  if(waShoreState.x<.5||p.y>waShoreRange.z+.006)return vec2(.0);
  float u=clamp((p.y-waShoreRange.x)*waShoreRange.y,.0,15.);
  float b=min(14.,floor(u));
  float age=mix(waShoreAge(b),waShoreAge(b+1.),u-b);
  float porosity=.55+.55*speck+.35*grain;
  float life=waShoreRange.w*porosity*(1.+2.5*exp(-max(.0,p.y-waEye.w)/waShoreState.y));
  float cap=1.-smoothstep(waShoreRange.z-.004,waShoreRange.z+.006,p.y);
  return vec2(exp(-age/life)*cap,exp(-age/.8)*cap);
}
float waRim(vec3 p,vec4 shape,vec4 water){
  if(water.z<.5)return .0;
  vec2 e=(p.xz-shape.xy)*shape.zw;
  float inside=1.-smoothstep(.82,1.07,max(abs(e.x),abs(e.y)));
  return inside*(1.-smoothstep(water.x+.002,water.x+.016,p.y));
}
float waHollowRim(vec3 p){
  return max(max(waRim(p,waHollow0,waHollowLevel0),waRim(p,waHollow1,waHollowLevel1)),
    max(waRim(p,waHollow2,waHollowLevel2),waRim(p,waHollow3,waHollowLevel3)));
}
vec3 waWetGround(vec3 rgb,vec3 p,vec3 view){
  float memory=step(.5,waShoreState.x);
  float top=max(.24,(waShoreRange.z-waEye.w+.01)*memory);
  if(waBankBounds.z<=0.||p.y-waEye.w>top||p.y-waEye.w<-.055)return rgb;
  vec4 bank=waBeach(p.xz);
  float band=step(-.48,bank.x)*step(bank.x,.42);
  if(band<.5&&memory<.5)return rgb;
  float grain=read_waNoise(p.xz*.87+vec2(p.y*.54),.45).a;
  float film=.0;
  if(band>.5)film=waWetMask(p,bank,grain);
  float fresh=.0;
  if(memory>.5){
    // Never wet above the highest run-up. Retained film dries per cell
    // with its porosity, so the dark edge breaks up instead of sliding.
    film*=1.-smoothstep(waShoreRange.z-.002,waShoreRange.z+.008,p.y);
    float speck=read_waNoise(p.xz*.195,.0).r;
    vec2 held=waMemoryFilm(p,grain,speck);
    float ragged=smoothstep(.17,.43,held.x+.22*(grain-.5)+.12*(speck-.5));
    float rim=waHollowRim(p);
    film=max(film,max(ragged*(.62+.38*held.x),rim));
    fresh=max(held.y*ragged,rim*.6);
  }
  if(waOptions.y==15.)return vec3(film);
  float side=clamp(-dot(view.xz,bank.yz),.0,1.);
  float toe=1.-smoothstep(.0,.034,abs(p.y-waEye.w-waWash(p.xz,bank.x)));
  float gloss=pow(1.-side,4.)*(.009+.026*toe)*grain;
  vec3 dark=rgb*(.45+.29*grain-.094*toe);
  if(memory>.5){
    // A fresh film is a thin mirror at grazing angles; old damp gravel is matte.
    // Water in the pores: darker and more saturated than dry gravel.
    float luma=dot(dark,vec3(.3,.59,.11));
    dark=max(vec3(.0),mix(vec3(luma),dark,1.2))*.86;
    vec3 shine=waSkyLight(reflect(view,vec3(.0,1.,.0)),2.5);
    float glancing=pow(1.-clamp(-view.y,.0,1.),3.);
    dark=mix(dark,dark*.8+shine*.42*glancing,fresh*(.35+.65*grain));
  }
  return mix(rgb,dark+waSky.rgb*gloss,film);
}
`,z=`
vec3 waPondHit(vec3 start,vec3 sight,vec3 base,float z,vec4 shape,vec4 water){
  if(water.z<.5||base.y>=water.x||sight.y>=-.00001)return vec3(.0);
  float travel=(start.y-water.x)/(-sight.y);
  if(travel<=.0||travel>=z)return vec3(.0);
  vec3 at=start+sight*travel;
  vec2 e=(at.xz-shape.xy)*shape.zw;
  vec2 f=(base.xz-shape.xy)*shape.zw;
  vec2 extent=max(abs(e),abs(f));
  float bound=max(extent.x,extent.y);
  if(bound>=1.)return vec3(.0);
  return vec3(travel,water.x,bound);
}
// All hollows share one set of optical calculations. Select the first
// valid surface before tracing a reflection or evaluating the ripples.
vec4 waPonds(vec3 colour,vec3 start,vec3 sight,vec3 view,vec3 base,float z){
  vec3 hit=waPondHit(start,sight,base,z,waHollow0,waHollowLevel0);
  if(hit.x<=.0)hit=waPondHit(start,sight,base,z,waHollow1,waHollowLevel1);
  if(hit.x<=.0)hit=waPondHit(start,sight,base,z,waHollow2,waHollowLevel2);
  if(hit.x<=.0)hit=waPondHit(start,sight,base,z,waHollow3,waHollowLevel3);
  if(hit.x<=.0)return vec4(colour,.0);
  float travel=hit.x;
  vec3 at=start+travel*sight;
  float bound=hit.z;
  float depth=hit.y-base.y;
  float width=min(.85,travel*waClip.w/(max(.04,-view.y)*waLens.y));
  float lod=max(.0,log2(max(.001,width*21.)));
  // Sheltered: only the short wind ripples, strongly damped.
  vec4 ripple=waSample(at.xz*1.9+waPhase.zw*.21,waBandB,waTiles.y,lod+.4);
  vec2 slope=ripple.xy*(.045+.15*waMotion.z)*(1.-smoothstep(.02,.2,width));
  if(waMotion.w>.001&&width<.063){
    vec3 drops=waDrops(at.xz*2.75,waClock.x*1.83,width);
    slope+=drops.xy*waMotion.w*.4;
  }
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 mirror=reflect(view,normal);
  float fresnel=waFresnel(clamp(dot(-view,normal),.0,1.));
  vec3 sky=waSkyLight(mirror,min(4.,.4+.85*lod));
  vec4 local=waTrace(at,mirror,travel,hit.y);
  vec3 reflection=mix(sky,local.rgb,local.a);
  vec3 down=refract(view,normal,.7501875);
  float path=depth/max(.3,-down.y);
  vec3 trans=exp(-waExtinction()*path*1.6);
  // Fines settle in a still hollow: a soft, slightly lighter silt floor.
  float settle=smoothstep(.004,.03,depth)*(.45+.4*read_waNoise(base.xz*1.7,lod).a);
  vec3 floorColour=mix(colour,vec3(.16,.13,.085)*(.35+.65*waSun.w*smoothstep(.0,.2,waSun.y)),settle*.55);
  vec3 bed=floorColour*trans*.9+waTone.rgb*(1.-exp(-path*(waTone.a+.57)))*.55;
  float direct=clamp(waSun.w*smoothstep(.0,.08,waSun.y)*(1.-.91*waMotion.w),.0,1.);
  float cosine=clamp(dot(mirror,waSun.xyz),.0,1.);
  float spec=pow(cosine,1900.)*.72+pow(cosine,16000.)*9.;
  vec3 lit=mix(bed,reflection,fresnel)+waLight.xyz*spec*direct*.6*(1.-.87*local.a);
  // The meniscus where the pond thins out on the gravel: a dark wetted
  // line with a thin bright skin of sky just inside it.
  float edge=1.-smoothstep(.0,.0022+.4*width,depth);
  float bend=(depth-.0035-.6*width)/(.0018+.4*width);
  float skin=exp(-bend*bend);
  lit=mix(lit,colour*.55,edge*.5)+sky*.05*skin*(1.-edge);
  float cover=smoothstep(.0,.0009+.1*width,depth)*(1.-smoothstep(.88,1.,bound));
  return vec4(mix(colour,lit,cover),cover);
}
`,B=`varying vec2 waCoord; void main(){waCoord=uv;gl_Position=vec4(position.xy,0.,1.);}`,V=.18,H=.3,U=64,W=3.2,G=(e,t=0,n=1)=>Math.max(t,Math.min(e,n)),K=e=>{let t=G(e);return t*t*(3-2*t)};function q(e){let t=[e+`Touch`];for(let n=0;n<4;n++)t.push(e+`Body`+n,e+`Move`+n);return t}function J(e){return`
float ${e}Foot(vec2 d,vec4 body){
  float r=length(d)/max(.001,body.z);
  return body.w*(1.-smoothstep(.42,1.18,r));
}
// The column displaced now, minus the previous one at the departure point
// of the solver's own transport. The excess over the footprint is then
// carried exactly, including around the hull and through the stone wake.
float ${e}Source(vec2 at,vec2 departure,vec4 body,vec4 pace,vec4 last){
  if(pace.w<=.0)return .0;
  float now=${e}Foot(at-body.xy,body);
  float then=${e}Foot(departure-last.xy,vec4(body.xyz,last.z));
  return now-then;
}
// Potential flow past an immersed sphere, sliced at its symmetry plane.
// stream is the water relative to the hull; inside, water moves with it.
vec2 ${e}Around(vec2 at,vec4 body,vec4 pace){
  if(pace.w<=.0)return vec2(.0);
  vec2 d=at-body.xy;
  float r=max(length(d),.0001);
  float radius=max(.001,body.z);
  vec2 n=d/r;
  vec2 stream=-pace.xy;
  float s=radius/max(r,radius);
  vec2 outside=.5*s*s*s*(stream-3.*dot(stream,n)*n);
  float inside=1.-smoothstep(.82*radius,1.02*radius,r);
  float blockage=clamp(body.w/(.45*radius),.0,1.)*pace.w;
  return mix(outside,pace.xy,inside)*blockage*(1.-smoothstep(3.*radius,5.*radius,r));
}
// Bernoulli head of that flow relative to the free stream, metres:
// a bulge at the bow and a drawdown on the flanks (1/2g = 0.051 s²/m).
// The flow separates in the lee: a weak base suction replaces the
// symmetric stern bulge of the ideal flow.
float ${e}Head(vec2 at,vec4 body,vec4 pace){
  if(pace.w<=.0)return .0;
  vec2 d=at-body.xy;
  float radius=max(.001,body.z);
  float r=max(length(d),radius);
  vec2 n=d/max(length(d),.0001);
  vec2 stream=-pace.xy;
  float s=radius/r;
  vec2 local=stream+.5*s*s*s*(stream-3.*dot(stream,n)*n);
  float speed2=dot(stream,stream);
  float ideal=speed2-dot(local,local);
  float lee=smoothstep(.1,.7,dot(n,stream)/max(.001,sqrt(speed2)));
  float base=-.3*speed2*s*s;
  float immersion=clamp(body.w/(.45*radius),.0,1.)*pace.w;
  // Under the hull the angular pattern fades as r², so its Laplacian
  // stays bounded instead of growing as 1/r² towards the centre.
  float inner=min(1.,dot(d,d)/(radius*radius));
  return mix(ideal,min(ideal,base),lee)*.051*immersion*inner*(1.-smoothstep(3.*radius,5.*radius,r));
}
float ${e}Inside(vec2 at,vec4 body,vec4 pace){
  if(pace.w<=.0)return .0;
  return (1.-smoothstep(.78*body.z,1.04*body.z,length(at-body.xy)))*pace.w;
}
`}var ee=Object.fromEntries([`ctArea`,`ctMap`,`ctFlow`,`ctGrid`,...q(`ct`)].map(e=>[e,`vec4`])),te={ctPast:`colour`,ctField:`map`,ctWet:`map`},ne=`
${J(`ct`)}
vec4 ctAdd(vec4 s,vec2 at,vec4 body,vec4 pace,float dt){
  if(pace.w<=.0)return s;
  float radius=max(.001,body.z);
  float speed=length(pace.xy);
  vec2 d=at-body.xy;
  float r=length(d);
  vec2 n=d/max(r,.0001);
  float immersion=clamp(body.w/(.45*radius),.0,1.)*pace.w;
  float gap=max(.0,r-radius)/radius;
  float near=exp(-gap*gap*2.78);
  float inside=1.-smoothstep(.78*radius,1.04*radius,r);
  float pull=1.-exp(-dt*6.5*near*immersion);
  vec2 drag=s.xy+(pace.xy-s.xy)*pull;
  float facing=dot(n,pace.xy/max(.001,speed));
  float shoulder=1.-facing*facing;
  float band=(r-1.06*radius)/(.34*radius);
  float shell=exp(-band*band);
  float lee=(1.-smoothstep(-.6,.1,facing))*exp(-gap*gap*.69);
  float shear=smoothstep(.07,.45,speed)*(.12*shell+.9*shoulder*shoulder*shell+.3*lee);
  float plunge=smoothstep(.03,.32,abs(pace.z))*shell;
  float air=s.z+dt*5.4*(shear+plunge)*immersion*(1.-inside);
  air*=1.-inside*immersion;
  float clear=max(s.w,inside*immersion);
  return vec4(drag,air,clear);
}
vec4 ctStep(vec2 q){
  float depth=read_ctWet(q,0.).r;
  if(depth<=0.||ctTouch.y<.5)return vec4(0.);
  vec2 at=ctArea.xy+q*ctArea.zw;
  float dt=ctTouch.x;
  vec2 fq=ctMap.xy+q*(vec2(1.)-2.*ctMap.xy);
  vec2 base=ctFlow.xy+(read_ctField(fq,0.).xy*255.-vec2(128.))*ctFlow.z;
  vec2 around=${Array.from({length:4},(e,t)=>`ctAround(at,ctBody`+t+`,ctMove`+t+`)`).join(`+`)};
  vec4 here=read_ctPast(q,0.)*ctTouch.z;
  vec2 upstream=q-(base+here.xy+around)*dt/ctArea.zw;
  upstream=mix(q,upstream,smoothstep(.0,.013,read_ctWet(upstream,0.).r));
  vec2 dx=vec2(ctGrid.x,.0);
  vec2 dz=vec2(.0,ctGrid.y);
  vec4 past=read_ctPast(upstream,0.);
  vec4 ring=read_ctPast(upstream+dx,0.)+read_ctPast(upstream-dx,0.)+read_ctPast(upstream+dz,0.)+read_ctPast(upstream-dz,0.);
  past=mix(past,ring*.25,ctGrid.z)*ctTouch.z;
  vec4 s=vec4(past.xy*exp(-dt*ctGrid.w),past.z*exp(-dt*.95),past.w*exp(-dt*.62));
  ${((e,t,n)=>Array.from({length:4},(e,r)=>t(`ctBody`+r,`ctMove`+r,n)).join(`
  `))(`ct`,(e,t)=>`s=ctAdd(s,at,`+e+`,`+t+`,dt);`)}
  float shore=smoothstep(.0,.02,depth);
  return vec4(clamp(s.xy,vec2(-2.),vec2(2.))*shore,clamp(s.z,.0,1.)*shore,clamp(s.w,.0,1.));
}
`;function re(e){if(!e||typeof e!=`object`)throw TypeError(`Expected a contact state or null`);for(let t of Object.keys(e))if(![`x`,`z`,`radius`,`depth`].includes(t))throw TypeError(`Unknown contact field: `+t);let{x:t,z:n,radius:r=.1,depth:i=r*.5}=e;if(![t,n,r,i].every(Number.isFinite)||r<.005||r>2||i<0||i>3)throw RangeError(`Expected finite x, z, radius 0.005–2 m and depth 0–3 m`);return{x:t,z:n,radius:r,depth:i}}function ie(e){let t=Array.from({length:4},()=>({id:null})),n=Array.from({length:U},()=>({time:-1/0})),r={},i={x:0,z:0,depth:0},a={x:0,z:0,depth:0},o=0,s=-1/0,c=0,l=0,u=0,d=new Float32Array(16),f=new Float32Array(16),p=new Float32Array(16);function m(e){return t.find(t=>t.id===e)}function h(e){d.fill(0,e,e+4),f.fill(0,e,e+4),p.fill(0,e,e+4)}function g(e,t,n){let r=4*n;if(!f[r+3])return 0;let i=e-d[r],a=t-d[r+1],o=Math.max(.001,d[r+2]),s=Math.max(Math.hypot(i,a),1e-4),c=Math.max(s,o),l=i/s,u=a/s,p=-f[r],m=-f[r+1],h=o/c,g=p*l+m*u,_=p+.5*h**3*(p-3*g*l),v=m+.5*h**3*(m-3*g*u),y=p*p+m*m,b=y-_*_-v*v,x=K((g/Math.max(.001,Math.sqrt(y))-.1)/.6),S=-.3*y*h*h,C=G(d[r+3]/(.45*o))*f[r+3],w=Math.min(1,(i*i+a*a)/(o*o));return(b+(Math.min(b,S)-b)*x)*.051*C*w*(1-K((c-3*o)/(2*o)))}function _(e,t,n){let r=e.time-e.ptime,i=r>1e-9?G((t-e.ptime)/r):1;n.x=e.px+(e.x-e.px)*i,n.z=e.pz+(e.z-e.pz)*i,n.depth=e.pdepth+(e.depth-e.pdepth)*i;let a=K((t-e.born)/V)*(1-K((t-e.released)/H));return n.depth*=a,n.gain=a,n}function v(e,t,n,r){Object.assign(e,{id:t,x:n.x,z:n.z,px:n.x,pz:n.z,radius:n.radius,depth:n.depth,pdepth:n.depth,time:r,ptime:r,born:r,released:1/0,travel:0,mark:null})}return{body:d,move:f,past:p,set(e,n,r){if(!Number.isFinite(r))throw RangeError(`Expected finite elapsed seconds`);if(typeof e!=`string`&&!Number.isInteger(e))throw TypeError(`Expected a string or integer contact id`);let i=m(e);if(n===null){i&&i.released===1/0&&(i.released=Math.max(r,i.time));return}let a=re(n);if(!i){if(i=t.find(e=>e.id===null),!i)throw RangeError(`At most 4 contacts can be live`);v(i,e,a,r);return}let o=r-i.time,s=Math.hypot(a.x-i.x,a.z-i.z);o<-1e-9||s>.75||o>1e-9&&s/o>8||o<=1e-9&&s>.05?(c++,v(i,e,a,r)):(o>1e-9&&(i.px=i.x,i.pz=i.z,i.pdepth=i.depth,i.ptime=i.time),i.x=a.x,i.z=a.z,i.depth=a.depth,i.radius=a.radius,i.time=r,i.released!==1/0&&(i.released=1/0))},state(n,o=1/60){let s=0;l=0;for(let c=0;c<4;c++){let u=t[c],m=4*c;if(u.id===null||n<u.born-1e-9||(_(u,n,i),_(u,n-o,a),i.gain<=0&&a.gain<=0)){h(m);continue}e(i.x,i.z,r,n);let g=n-o<u.born?0:(i.x-a.x)/o,v=n-o<u.born?0:(i.z-a.z)/o,y=g-r.x,b=v-r.z,x=(i.depth-a.depth)/o;d[m]=i.x,d[m+1]=i.z,d[m+2]=u.radius,d[m+3]=i.depth,f[m]=y,f[m+1]=b,f[m+2]=x,f[m+3]=Math.max(i.gain,1e-4),p[m]=a.x,p[m+1]=a.z,p[m+2]=a.depth,p[m+3]=0,l+=2*u.radius*i.depth*Math.hypot(y,b)+Math.PI*u.radius*u.radius*Math.abs(x),s++}return s},advance(i,a=1/60){if(i<s-1e-9)for(let e of n)e.time=-1/0;s=i;let c=this.state(i,a);for(let s=0;s<4;s++){let c=t[s],l=4*s;if(c.id!==null&&i>=c.released+H+4*a-1e-9){c.id=null,u++,h(l);continue}if(!f[l+3])continue;let p=f[l],m=f[l+1],g=Math.hypot(p,m);c.travel+=g*a;let _=.5*c.radius,v=0;for(;c.travel>=_&&v<8;){c.travel-=_;let t=c.travel/Math.max(g,1e-6),a=n[o];o=(o+1)%U,e(d[l],d[l+1],r,i),Object.assign(a,{x:d[l]-(f[l]+r.x)*t,z:d[l+1]-(f[l+1]+r.z)*t,ux:r.x,uz:r.z,vx:p,vz:m,radius:c.radius,strength:G(d[l+3]/(.45*c.radius))*f[l+3],time:i-t}),v++}}return c},perturb(e,t,r,i){let a=0,o=0,s=0;for(let n=0;n<4;n++){let r=4*n;if(!f[r+3])continue;let i=e-d[r],s=t-d[r+1],c=d[r+2],l=Math.max(Math.hypot(i,s),1e-4),u=i/l,p=s/l,m=-f[r],h=-f[r+1],g=c/Math.max(l,c),_=.5*g*g*g,v=m*u+h*p,y=1-K((l-.82*c)/(.2*c)),b=G(d[r+3]/(.45*c))*f[r+3]*(1-K((l-3*c)/(2*c)));a+=((m-3*v*u)*_*(1-y)+f[r]*y)*b,o+=((h-3*v*p)*_*(1-y)+f[r+1]*y)*b}for(let i of n){let n=r-i.time;if(!(n>0&&n<W))continue;let c=i.x+i.ux*n,l=i.z+i.uz*n,u=i.radius*(1.1+.9*n),d=i.strength*Math.exp(-n*.62-((e-c)**2+(t-l)**2)/(u*u))*.32/(1+n);a+=i.vx*d,o+=i.vz*d,s=Math.max(s,d*Math.hypot(i.vx,i.vz)*3)}return i.x+=a,i.z+=o,i.foam=Math.max(i.foam??0,G(s)),i},height(e,t){let n=0;for(let r=0;r<4;r++)n+=g(e,t,r);return G(n,-.03,.03)},clear(){for(let e of t)e.id=null;for(let e of n)e.time=-1/0;d.fill(0),f.fill(0),p.fill(0),s=-1/0,l=0},get live(){return t.some(e=>e.id!==null)},get stats(){return{sources:t.filter(e=>e.id!==null).length,limit:4,flux:l,jumps:c,lifted:u,trail:n.filter(e=>e.time>s-W).length}},ids(){return t.filter(e=>e.id!==null).map(e=>e.id)}}}function ae(n,i,o,c,l,f){let{minX:p,minZ:m,maxX:g,maxZ:_,width:v,height:y,range:b}=c,x=g-p,S=_-m,C=Math.max(8,Math.round(l*x/Math.max(x,S))),w=Math.max(8,Math.round(l*S/Math.max(x,S))),T=1/60,E=[0,1].map(()=>new h(C,w,{type:a,minFilter:t,magFilter:t,depthBuffer:!1,generateMipmaps:!1}));for(let e of E)e.texture.name=`WateryJS contact momentum and air`;let D={ctPast:{value:E[0].texture},ctField:{value:i},ctWet:{value:o}};for(let e of Object.keys(ee))D[e]={value:new r};D.ctArea.value.set(p,m,x,S),D.ctMap.value.set(.5/v,.5/y,0,0),D.ctGrid.value.set(1/C,1/w,.09,.62);let O=new s,k=n?n.createContactPass(D):new e({uniforms:D,depthWrite:!1,depthTest:!1,vertexShader:B,fragmentShader:[`varying vec2 waCoord;`,...Object.keys(ee).map(e=>`uniform vec4 `+e+`;`),...Object.keys(te).map(e=>`uniform sampler2D `+e+`; vec4 read_`+e+`(vec2 q,float m){return textureLod(`+e+`,q,m);}`),ne,`void main(){gl_FragColor=ctStep(waCoord);}`].join(`
`)}),A=new d(new u(2,2),k);A.frustumCulled=!1,n&&(A.onBeforeRender=k.userData.sync),O.add(A);let j,M=0,N=0,P=-1/0,F=!1;return{texture:E[0].texture,get running(){return F},advance(e,t,n,r){let i=Math.floor(n*60+1e-6),a=j===void 0||i<j||i-j>6,o=a?i:Math.max(j+1,i-2);D.ctFlow.value.set(...r.current,b*r.flow/127,0);let s=!1;for(let n=o;n<=i;n++){let r=n/60,i=f.advance(r,T);if(i&&(P=r),!i&&r-P>4.5)F&&(F=!1,M=0),j=n;else{D.ctTouch.value.set(T,1,a&&n===o||!F?0:1,0);for(let e=0;e<4;e++)D[`ctBody`+e].value.fromArray(f.body,4*e),D[`ctMove`+e].value.fromArray(f.move,4*e);D.ctPast.value=E[M].texture,M=1-M,e.setRenderTarget(E[M]),e.render(O,t),F=!0,s=!0,j=n,N++}}return!s&&a&&(j=i),this.texture=E[M].texture,F},clear(){j=void 0,P=-1/0,F=!1,M=0},get stats(){return{width:C,height:w,steps:N,running:F,bytes:2*C*w*8}},dispose(){for(let e of E)e.dispose();k.dispose(),A.geometry.dispose(),o.dispose()}}}function oe(e){let n=e.depth?new o(e.depth,e.width,e.height,g):new o(new Uint8Array([255]),1,1,g);return n.minFilter=n.magFilter=t,n.needsUpdate=!0,n}var se={...F,waSoilA:`vec4`,waSoilB:`vec4`,...Object.fromEntries(Array.from({length:6},(e,t)=>[`waLift`+t,`vec4`])),...M,...Object.fromEntries(q(`wa`).map(e=>[e,`vec4`])),waDrift:`vec4`,waFilter:`vec4`,waPhase:`vec4`,waTiles:`vec4`,waBedTexel:`vec4`,waPool:`vec4`,waBankBounds:`vec4`,waPort:`vec4`,waDynamics:`vec4`,waSurvey:`vec4`,waVolume:`vec4`,waOptions:`vec4`,waMedium:`vec4`,waBox0:`vec4`,waBox1:`vec4`,waBox2:`vec4`,waBox3:`vec4`,waPlane0:`vec4`,waPlane1:`vec4`,waPlane2:`vec4`,waPlane3:`vec4`,waReservoirDepth:`vec4`,waCurrent0:`vec4`,waCurrent1:`vec4`,waCurrent2:`vec4`,waCurrent3:`vec4`,waOrigin:`vec4`,waGrain:`vec4`,waSection:`vec4`,waInside:`vec4`,waCut0:`vec4`,waCut1:`vec4`,waCut2:`vec4`,waCut3:`vec4`,waCutBed:`vec4`,waEye:`vec4`,waLens:`vec4`,waClip:`vec4`,waFrame:`mat3`,waSun:`vec4`,waTone:`vec4`,waSky:`vec4`,waLight:`vec4`,waAir:`vec4`,waOpt:`vec4`,waMotion:`vec4`,waClock:`vec4`,waBounds:`vec4`,waMap:`vec4`,waBandA:`vec4`,waBandB:`vec4`,waBandC:`vec4`,waHitA:`vec4`,waHitB:`vec4`,waHitC:`vec4`,waHitD:`vec4`,waHitE:`vec4`,waHitF:`vec4`,waShore0:`vec4`,waShore1:`vec4`,waShore2:`vec4`,waShore3:`vec4`,waShoreRange:`vec4`,waShoreState:`vec4`,waHollow0:`vec4`,waHollow1:`vec4`,waHollow2:`vec4`,waHollow3:`vec4`,waHollowLevel0:`vec4`,waHollowLevel1:`vec4`,waHollowLevel2:`vec4`,waHollowLevel3:`vec4`,waOccC0:`vec4`,waOccU0:`vec4`,waOccV0:`vec4`,waOccC1:`vec4`,waOccU1:`vec4`,waOccV1:`vec4`,waTransit:`vec4`,waInspect:`vec4`,waChart:`vec4`,waWashBox:`vec4`,waWashState:`vec4`,waFetch:`vec4`,waTurnA:`vec4`,waTurnB:`vec4`},ce={waRays:`colour`,waBubbles:`map`,waBank:`map`,waAirProbe:`colour`,waColour:`colour`,waMirror:`colour`,waHistory:`colour`,waBed:`colour`,waBedDepth:`depth`,waSheet:`colour`,waSheetDepth:`depth`,waDepth:`depth`,waField:`map`,waEnv:`map`,waNoise:`map`,waAtlas:`array`};function le(e,t,n,r){let i=_[n],a=(e%i.period+i.period)%i.period*i.frames/i.period,o=Math.round(a);t.set(r+(o-1+i.frames)%i.frames,r+o%i.frames,r+(o+1)%i.frames,a-o)}var ue=b.slice(b.indexOf(`float waterBedFocus(`)),de=(e,t)=>t===`array`?`vec4 read_`+e+`(vec2 q,float layer,float level){return textureLod(`+e+`,vec3(q,layer),level);}`:t===`depth`?`float read_`+e+`(vec2 q){return textureLod(`+e+`,q,0.).x;}`:`vec4 read_`+e+`(vec2 q,float level){return textureLod(`+e+`,q,level);}`,fe=`
${ue}

float waDistance(vec2 q){
  float d=read_waDepth(q);
  if(waOpt.w>.5)d=1.-d;
  return waClip.x/((1.-d)+d*(waClip.x/waClip.y));
}
vec3 waView(vec2 q){
  return waFrame*vec3((q-waLens.zw)/waLens.xy,-1.);
}
vec2 waProject(vec3 p){
  vec3 v=transpose(waFrame)*(p-waEye.xyz);
  return waLens.zw+waLens.xy*v.xy/max(.0001,-v.z);
}
float waMargin(vec2 q){
  vec2 k=min(q,vec2(1.)-q);
  return smoothstep(.001,.043,min(k.x,k.y));
}
${j}
${N}
vec3 waSkyLight(vec3 d,float level){
  vec3 direction=normalize(vec3(d.x,max(.0002,d.y),d.z));
  vec3 c=mix(waSky.rgb,waAir.rgb,smoothstep(.04,.83,direction.y));
  if(waSky.w>0.){
    vec2 uv=vec2(atan(direction.x,-direction.z)*.159154943+.5,asin(direction.y)*.318309886+.5);
    vec3 env=read_waEnv(uv,level).rgb;
    c=mix(c,env,waSky.w);
  }
  return c;
}
vec2 waPulse(vec2 p,vec4 hit,float width){
  if(hit.z<0.||hit.z>3.1)return vec2(0.);
  vec2 delta=p-hit.xy;
  float r=max(length(delta),.0001);
  float age=hit.z;
  float k=r-age*.71;
  float envelope=exp(-k*k/(.004+.041*age)-age*1.3);
  float phase=k*(51.-6.*age)-age*4.;
  float fade=(1.-smoothstep(.012,.065,width))*smoothstep(.001,.064,r);
  return delta*(sin(phase)*envelope*hit.w*fade*.19/r);
}
vec3 waDrops(vec2 p,float t,float width){
  vec4 seed=read_waNoise((floor(p)+vec2(.5))*.00390625,0.);
  float epoch=floor(t+seed.z);
  vec2 jitter=fract(seed.xy+vec2(.47540984,.73224044)*epoch);
  vec2 delta=fract(p)-mix(vec2(.343),vec2(.657),jitter);
  float r=length(delta);
  float age=fract(t+seed.z);
  float k=r-.439*age;
  float wave=(sin(94.*k)+.38*sin(148.*k))*exp(-378.*k*k-2.54*age);
  float visibility=smoothstep(.0,.038,age)*(1.-smoothstep(.77,1.,age))*(1.-smoothstep(.009,.034,width));
  float azimuth=dot(delta,vec2(.51,-.86))/max(.001,r);
  float lobe=.18+.82*azimuth*azimuth;
  float rim=exp(-3720.*k*k-2.17*age)*visibility*lobe;
  rim+=.65*exp(-700.*r*r-14.*age)*visibility;
  vec2 slope=delta*(wave*smoothstep(.004,.056,r)*(1.-smoothstep(.264,.344,r))/
     (max(.006,r)*(1.+13.*width)));
  return vec3(slope*visibility,rim);

}
// A projected step can cross the receiver and the edge of the frame
// together. Clip the last bracket in homogeneous space before discarding
// the ray. This also handles off-centre lenses and reflections.
float waLastVisible(vec3 origin,vec3 ray,float distanceLimit){
  vec3 o=transpose(waFrame)*(origin-waEye.xyz);
  vec3 v=transpose(waFrame)*ray;
  vec2 low=waLens.zw-waClip.zw*.25;
  vec2 high=vec2(1.)-waLens.zw-waClip.zw*.25;
  vec2 a=waLens.xy*o.xy;
  vec2 b=waLens.xy*v.xy;
  vec2 nearEdge=(a-low*o.z)/max(vec2(.0000001),low*v.z-b);
  vec2 farEdge=(-a-high*o.z)/max(vec2(.0000001),high*v.z+b);
  vec2 edge=min(nearEdge,farEdge);
  return clamp(min(edge.x,edge.y),.0,distanceLimit);
}
// Resolve only geometry above the plane. Misses and occluded samples
// fade to the host's environment rather than picking up the river bed.
vec4 waTrace(vec3 origin,vec3 ray,float travel,float waterLevel){
  vec3 eyeRay=transpose(waFrame)*ray;
  if(eyeRay.z>.55||ray.y<.012||waOpt.x<.5)return vec4(0.);
  float d=.057+.006*travel;
  float last=.005;
  for(int j=0;j<13;j++){
    vec3 p=origin+ray*d;
    vec2 q=waProject(p);
    bool clipped=min(min(q.x,q.y),min(1.-q.x,1.-q.y))<=.0;
    if(clipped){
      d=waLastVisible(origin,ray,d);
      if(d<=last)break;
      q=waProject(origin+ray*d);
    }
    float z=waDistance(q);
    float gap=travel-eyeRay.z*d-z;
    if(gap>0.&&z<waClip.y*.996){
      float a=last;
      float b=d;
      for(int k=0;k<4;k++){
        float mid=.5*(a+b);
        vec2 uv=waProject(origin+ray*mid);
        if(travel-eyeRay.z*mid>waDistance(uv))b=mid;
        else a=mid;
      }
      vec2 uv=waProject(origin+ray*b);
      float depth=waDistance(uv);
      float actual=waEye.y+waView(uv).y*depth-waterLevel;
      float error=abs(travel-eyeRay.z*b-depth);
      float ok=(1.-smoothstep(.064,.39+.075*b,error))*smoothstep(-.004,.027,actual);
      return vec4(read_waColour(uv,0.).rgb,ok*waMargin(uv));
    }
    if(clipped)break;
    last=d;
    d=1.47*d+.037;
  }
  return vec4(0.);
}
float waFresnel(float incident){
  float t=sqrt(1.-(1.-incident*incident)*.56278136);
  float a=(incident-1.333*t)/(incident+1.333*t);
  float b=(1.333*incident-t)/(1.333*incident+t);
  return .5*(a*a+b*b);
}
// Host-declared sun occluder: a rectangle with centre c and half axes u, v
// (u.w>.5 when active). Fraction of the solar disc hidden along o+s*t for
// lo<t<hi. The finite disc widens the edge with distance; same terms as
// shadeCover in transit.js.
float waBlock(vec3 o,vec3 s,vec4 c,vec4 u,vec4 v,float lo,float hi,float blur){
  if(u.w<.5)return 0.;
  vec3 n=normalize(cross(u.xyz,v.xyz));
  float facing=dot(s,n);
  if(abs(facing)<.000001)return 0.;
  float t=dot(c.xyz-o,n)/facing;
  if(t<=lo||t>=hi)return 0.;
  vec3 h=o+s*t-c.xyz;
  float lu=length(u.xyz);
  float lv=length(v.xyz);
  float w=.0047*t/max(.2,abs(facing))+blur+.0002;
  return smoothstep(-w,w,lu-abs(dot(h,u.xyz))/lu)*smoothstep(-w,w,lv-abs(dot(h,v.xyz))/lv);
}
float waSunOpen(vec3 o,vec3 s,float lo,float hi,float blur){
  float a=waBlock(o,s,waOccC0,waOccU0,waOccV0,lo,hi,blur);
  float b=waBlock(o,s,waOccC1,waOccU1,waOccV1,lo,hi,blur);
  return (1.-a)*(1.-b);
}
// Remove the blocked direct share from a receiver's opaque radiance.
vec3 waShaded(vec3 c,float open){
  return c*(1.-waTransit.x*(1.-open));
}
// Optical diagnostics (confidence, path, receiverId) show dry pixels as a
// dim grey copy of the scene.
vec3 waDry(vec3 c,float mode){
  if(mode>17.5)return vec3(dot(c,vec3(.3,.59,.11))*.3);
  return c;
}
vec3 waRamp(float x){
  float t=clamp(x,.0,1.);
  return clamp(vec3(1.5-abs(4.*t-3.),1.5-abs(4.*t-2.),1.5-abs(4.*t-1.)),vec3(.0),vec3(1.));
}

// Intersect each surveyed patch in its own local frame. Taking the nearest
// positive hit avoids sorting or compositing full-screen layers per pond.
vec4 waBody(vec3 eye,vec3 sight,vec4 box,vec4 plane,vec4 stream,float id,vec4 best){
  vec2 rel=eye.xz-box.xy;
  float drop=dot(sight.xz,plane.yz)-sight.y;
  if(drop<=.00001)return best;
  float distanceToPlane=(eye.y-waEye.w-plane.x-dot(rel,plane.yz))/drop;
  if(distanceToPlane<=0.||distanceToPlane>=best.x)return best;
  vec2 r=rel+sight.xz*distanceToPlane;
  vec2 at=vec2(stream.z*r.x+stream.w*r.y,stream.z*r.y-stream.w*r.x)*box.zw;
  float radial=max(abs(at.x),abs(at.y));
  if(plane.w>.5)radial=dot(at,at);
  if(radial>1.)return best;
  return vec4(distanceToPlane,plane.yz,id);
}
vec4 waInterface(vec3 start,vec3 sight){
  vec4 best=vec4(waClip.y+1.,0.,0.,-1.);
  if(waOptions.x<-.5){
    if(sight.y<-.00001)best=vec4((start.y-waEye.w)/(-sight.y),0.,0.,-1.);
    return best;
  }
  if(waOptions.x>.5)best=waBody(start,sight,waBox0,waPlane0,waCurrent0,0.,best);
  if(waOptions.x>1.5)best=waBody(start,sight,waBox1,waPlane1,waCurrent1,1.,best);
  if(waOptions.x>2.5)best=waBody(start,sight,waBox2,waPlane2,waCurrent2,2.,best);
  if(waOptions.x>3.5)best=waBody(start,sight,waBox3,waPlane3,waCurrent3,3.,best);
  return best;
}
// When the transmitted ray runs out of screen, a reservoir still knows
// its supporting plane. Require agreement with the visible opaque bed.
// The measured colour stays with the host. Extend only the light path.
vec4 waFloorHit(vec3 origin,vec3 ray,vec3 base,vec4 box,vec4 plane,vec4 stream,float depth){
  float floorY=waEye.w+plane.x-depth;
  float error=abs(base.y-floorY-dot(base.xz-box.xy,plane.yz));
  float drop=dot(ray.xz,plane.yz)-ray.y;
  if(depth<=.0||error>.026||drop<.1)return vec4(.0);
  float span=(origin.y-floorY-dot(origin.xz-box.xy,plane.yz))/drop;
  if(span<=.0||span>7.)return vec4(.0);
  vec3 hit=origin+ray*span;
  vec2 rel=hit.xz-box.xy;
  vec2 p=vec2(stream.z*rel.x+stream.w*rel.y,stream.z*rel.y-stream.w*rel.x)*box.zw;
  float radius=max(abs(p.x),abs(p.y));
  if(plane.w>.5)radius=dot(p,p);
  return vec4(hit,(1.-smoothstep(.004,.026,error))*(1.-smoothstep(.94,1.,radius)));
}
float waMud(vec2 p,vec2 flow,vec4 hit,vec4 lift){
  if(hit.z<.0||lift.w<=.0)return 0.;
  float age=hit.z;
  float slip=.142*(1.-exp(-4.6*age));
  vec2 d=p-hit.xy-flow*(age*.51)-slip*lift.xy;
  float r=.62*lift.z+.168*sqrt(age);
  float stretch=1.+.8*min(1.,length(lift.xy));
  float along=dot(d,lift.xy)/max(.0001,length(lift.xy));
  float d2=dot(d,d)+along*along*(1./(stretch*stretch)-1.);
  return hit.w*lift.w*exp(-d2/(r*r)-.87*age)*smoothstep(.0,.11,age)*(1.-smoothstep(2.2,3.1,age));
}
float waBedDust(vec2 p,vec2 flow){
  float dust=waMud(p,flow,waHitA,waLift0)+waMud(p,flow,waHitB,waLift1)+waMud(p,flow,waHitC,waLift2);
  return dust+waMud(p,flow,waHitD,waLift3)+waMud(p,flow,waHitE,waLift4)+waMud(p,flow,waHitF,waLift5);
}
// A near-bed lens through suspended grains. Projection is clipped at
// the solid hit. The coarser Eulerian field carries the dispersed tail.
float waCloud(vec3 eye,vec3 ray,float path,vec4 hit,vec4 lift,float bed){
  if(hit.z<.0||lift.w<=.0||bed>=waMedium.x)return .0;
  float age=hit.z;
  float rise=(.031+.15*hit.w)*(1.-exp(-5.3*age))*exp(-.51*age);
  vec2 flow=waSite(hit.xy).xy;
  vec2 mid=hit.xy+flow*(age*.51)+lift.xy*(.142*(1.-exp(-4.6*age)));
  vec3 centre=vec3(mid.x,bed+.71*rise,mid.y);
  float w=.62*lift.z+.168*sqrt(age);
  vec3 unit=vec3(w,max(.022,rise*1.14),w);
  vec3 v=ray/unit;
  float t=clamp(dot((centre-eye)/unit,v)/dot(v,v),.0,path);
  vec3 p=eye+ray*t;
  float d=(p.y-centre.y)/unit.y;
  float detail=read_waNoise(vec2(p.x+.51*p.z,p.y+.36*p.z)*2.1-vec2(.0,.13)*age,.72).a;
  return waMud(p.xz,flow,hit,lift)*exp(-d*d)*(.64+detail)*smoothstep(.0,.026,path);
}
${J(`wc`)}
// Steady head of the flow past every hull, metres. Same terms as the CPU.
float wcRest(vec2 p){
  return ${Array.from({length:4},(e,t)=>`wcHead(p,waBody`+t+`,waMove`+t+`)`).join(`+`)};
}
// Can a refracted ray leaving p reach an immersed hull before it passes
// beneath its draught? Miss distance of the hull axis from the horizontal
// track of the ray, with a margin for a bulging or leaning hull.
float wcReach(vec2 p,vec3 ray,vec4 body,vec4 pace){
  if(pace.w<=.0)return .0;
  float run=length(ray.xz);
  vec2 track=ray.xz/max(.0001,run);
  float span=body.w*run/max(.05,-ray.y);
  vec2 d=body.xy-p;
  float along=clamp(dot(d,track),.0,span);
  float miss=length(d-track*along);
  return 1.-smoothstep(body.z+.02,1.5*body.z+.06+.12*body.w,miss);
}
float wcCover(vec2 p,vec3 ray){
  return max(max(wcReach(p,ray,waBody0,waMove0),wcReach(p,ray,waBody1,waMove1)),max(wcReach(p,ray,waBody2,waMove2),wcReach(p,ray,waBody3,waMove3)));
}
// Capillary slope, newly entrained air and contact occlusion. Foam
// forms on the shoulders where the incident flow separates. Detached
// parcels continue in the advected contact field after the hull passes.
vec4 waHull(vec2 p,vec4 body,vec4 pace,float width){
  vec2 d=p-body.xy;
  float r=max(length(d),.0001);
  float gap=r-body.z;
  if(gap>.2||gap<-.012)return vec4(.0);
  vec2 n=d/r;
  float speed=length(pace.xy);
  float facing=dot(n,pace.xy)/max(.001,speed);
  float immersion=clamp(body.w/(.3*body.z),.0,1.)*pace.w;
  float climb=exp(-gap*gap*16000.)*.42;
  float lead=smoothstep(.05,.38,speed)*(.18+.82*smoothstep(-.35,.85,facing));
  float phase=gap*(330.+120.*(1.-facing*facing))+facing*1.3;
  float ripple=sin(phase)*exp(-gap*21.)*smoothstep(.0,.012,gap)*lead*.2;
  ripple*=1.-smoothstep(.005,.024,width);
  float band=clamp(.19*body.z,.006,.029);
  float seal=exp(-abs(gap)/(.57*band+width*.62));
  float flanks=1.-facing*facing;
  float shear=smoothstep(.094,.61,speed)*(.23+.35*max(.0,facing)+.62*flanks);
  float air=shear+.76*smoothstep(.05,.46,abs(pace.z));
  float apron=(gap-.38*band)/(band+width+.55*band*flanks);
  float stock=air*exp(-apron*apron)*(1.-smoothstep(.007,.041,width));
  return vec4(-n*(climb-ripple),stock,seal)*immersion;
}
// Deep-water ship waves behind a hull, metres. Transverse crests with
// k = g/U², curved by stationary phase, inside the 19.5° Kelvin wedge and
// damped with distance. The 3.4 cm shallow-water grid cannot carry them.
float wcKelvin(vec2 p,vec4 body,vec4 pace){
  float speed=length(pace.xy);
  if(pace.w<=.0||speed<.1)return .0;
  vec2 s=-pace.xy/speed;
  vec2 d=p-body.xy;
  float along=dot(d,s);
  float side=dot(d,vec2(-s.y,s.x));
  float radius=body.z;
  if(along<.3*radius||along>1.2)return .0;
  float k=9.81/(speed*speed);
  float ratio=abs(side)/along;
  float wedge=1.-smoothstep(.27,.37,ratio);
  float transverse=sin(k*(along+.5*side*side/along));
  float divergent=sin(k*1.9*(abs(side)-.16*along))*smoothstep(.12,.33,ratio);
  float immersion=clamp(body.w/(.45*radius),.0,1.)*pace.w;
  float amplitude=.07*body.w*min(1.,speed*speed/.16)*immersion;
  float decay=exp(-along/(.18+.5*speed))*smoothstep(.3*radius,1.4*radius,along);
  return (transverse*.7+divergent*.55)*wedge*decay*amplitude;
}
vec4 waHullResponse(vec2 p,float width){
  vec4 result=vec4(.0);
  for(int i=0;i<int(waTouch.x);i++){
    vec4 body=waBody0;
    vec4 pace=waMove0;
    ${Array.from({length:3},(e,t)=>`if(i==`+(t+1)+`){body=waBody`+(t+1)+`;pace=waMove`+(t+1)+`;}`).join(`
    `)}
    if(pace.w<=.0)continue;
    vec2 d=p-body.xy;
    float r=length(d);
    vec4 local=vec4(.0);
    if(width<.05&&r<body.z+.20)local=waHull(p,body,pace,width);
    if(r<5.*body.z+.008){
      vec2 e=vec2(.008,.0);
      vec2 head=vec2(wcHead(p+e,body,pace)-wcHead(p-e,body,pace),
                     wcHead(p+e.yx,body,pace)-wcHead(p-e.yx,body,pace));
      local+=vec4(head/.016,.0,.0);
    }
    // Outside the wedge all four derivative taps are zero. Test the
    // support including the stencil radius before tracing either crest.
    float speed=length(pace.xy);
    if(width<.03&&speed>=.1&&r<1.29){
      vec2 s=-pace.xy/speed;
      float along=dot(d,s);
      float side=abs(dot(d,vec2(-s.y,s.x)));
      if(along>.3*body.z-.004&&along<1.204&&side<.37*along+.006){
        vec2 e=vec2(.004,.0);
        vec2 wave=vec2(wcKelvin(p+e,body,pace)-wcKelvin(p-e,body,pace),
                       wcKelvin(p+e.yx,body,pace)-wcKelvin(p-e.yx,body,pace));
        float wavelength=.64049*speed*speed;
        float filterWeight=1.-smoothstep(.12,.42,width/wavelength);
        local+=vec4(wave*((1.-smoothstep(.008,.03,width))*filterWeight/.008),.0,.0);
      }
    }
    result=vec4(result.xy+local.xy,max(result.zw,local.zw));
  }
  return result;
}
vec2 waBedUV(vec2 p){
  vec2 q=(p-waSurvey.xy)*waSurvey.zw;
  return vec2(q.x,1.-q.y);
}
// Depth loads are unfiltered on both backends. Interpolate the height
// inside a continuous patch, while preserving discontinuities at rocks.
float waBedDepthAt(vec2 uv){
  vec2 grid=uv*waBedTexel.zw-vec2(.5);
  vec2 base=(floor(grid)+vec2(.5))*waBedTexel.xy;
  vec2 f=fract(grid);
  float a=read_waBedDepth(base);
  float b=read_waBedDepth(base+vec2(waBedTexel.x,.0));
  float c=read_waBedDepth(base+vec2(.0,waBedTexel.y));
  float d=read_waBedDepth(base+waBedTexel.xy);
  float range=max(max(a,b),max(c,d))-min(min(a,b),min(c,d));
  vec2 side=step(vec2(.5),f);
  float centre=mix(mix(a,b,side.x),mix(c,d,side.x),side.y);
  float filtered=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
  return mix(filtered,centre,smoothstep(.03,.085,range*waVolume.x));
}
// Solve for the height of the actual topmost submerged receiver. Distinct
// camera and survey projections keep offscreen rays in the same world.
vec4 waBedHit(vec3 at,vec3 ray,float initial){
  if(waVolume.x<=0.||ray.y>=-.025)return vec4(0.);
  float travel=initial;
  vec3 hit=at+ray*travel;
  float trust=0.;
  for(int i=0;i<3;i++){
    vec2 uv=waBedUV(hit.xz);
    float d=waBedDepthAt(uv);
    if(waOpt.w>.5)d=1.-d;
    if(d>.9999)return vec4(0.);
    float y=waVolume.y-d*waVolume.x;
    float error=abs(y-hit.y);
    trust=waMargin(uv)*(1.-smoothstep(.032,.21,error))*smoothstep(.001,.024,at.y-y);
    travel=(at.y-y)/(-ray.y);
    hit=at+ray*travel;
  }
  return vec4(hit,trust*waMargin(waBedUV(hit.xz)));
}
// In a plunge pool the straight view often sees the side of a boulder
// while the transmitted ray misses it completely. Start from the water,
// never from that silhouette. Refine the first crossing of the bed.
vec4 waPoolHit(vec3 at,vec3 ray){
  if(ray.y>=-.025)return vec4(.0);
  float lo=.0;
  float limit=min(3.2,(waVolume.x+max(.0,at.y-waVolume.y))/(-ray.y));
  for(int i=1;i<=10;i++){
    float fi=float(i)*.1;
    float hi=limit*fi*fi;
    vec3 p=at+ray*hi;
    vec2 uv=waBedUV(p.xz);
    if(waMargin(uv)<=.0)return vec4(.0);
    float d=read_waBedDepth(uv);
    if(waOpt.w>.5)d=1.-d;
    float h=waVolume.y-d*waVolume.x;
    if(d<.9999&&p.y<=h){
      for(int k=0;k<6;k++){
        float mid=(lo+hi)*.5;
        vec3 q=at+ray*mid;
        float depth=waBedDepthAt(waBedUV(q.xz));
        if(waOpt.w>.5)depth=1.-depth;
        if(q.y<=waVolume.y-depth*waVolume.x)hi=mid;
        else lo=mid;
      }
      vec3 hit=at+ray*hi;
      return vec4(hit,waMargin(waBedUV(hit.xz))*smoothstep(.0,.017,hi));
    }
    lo=hi;
  }
  return vec4(.0);
}
// Refracted or reflected receiver on the opaque layer. March the metric ray
// from a surface point with quadratic spacing, refine the first crossing of
// the depth layer on its local tangent (secant) and keep it only where the
// sign below the level, the clip range, the foreground, the thickness of the
// overshoot and the depth residual agree. gap is the eye depth of the
// surface point minus the opaque depth behind it (negative in front).
// Returns receiver UV, its eye distance and the confidence.
vec4 waRefract(vec3 at,vec3 ray,float level,float path,float gap){
  if(gap>=.0)return vec4(.0);
  vec3 back=waFrame[2];
  float lastS=.0;
  float lastGap=gap;
  float reach=clamp(2.8*path,.05,4.);
  for(int i=0;i<6;i++){
    float f=(float(i)+1.)*.16666667;
    float s=reach*f*f;
    vec3 x=at+ray*s;
    vec2 q=waProject(x);
    bool clipped=min(min(q.x,q.y),min(1.-q.x,1.-q.y))<=.0;
    if(clipped){
      s=waLastVisible(at,ray,s);
      if(s<=lastS)return vec4(.0);
      x=at+ray*s;
      q=waProject(x);
    }
    float sceneZ=waDistance((floor(q/waClip.zw)+vec2(.5))*waClip.zw);
    float now=-dot(x-waEye.xyz,back)-sceneZ;
    if(now>.0){
      // A ray almost parallel to the layer cannot locate its crossing.
      if((now-lastGap)/max(.00001,s-lastS)<.03)return vec4(.0);
      float overshoot=now;
      float a=lastS;
      float ga=lastGap;
      float b=s;
      float gb=now;
      float hitS=s;
      vec2 hq=q;
      float hz=sceneZ;
      float residual=now;
      float kept=.0;
      // Regula falsi on the bracket: each step reuses the local tangent.
      // The Illinois weight stops one end from stalling on a curved layer;
      // the best evaluated point is kept.
      for(int k=0;k<5;k++){
        float trial=(a*gb-b*ga)/max(.00001,gb-ga);
        vec3 y=at+ray*trial;
        vec2 tq=waProject(y);
        float tz=waDistance((floor(tq/waClip.zw)+vec2(.5))*waClip.zw);
        float g=-dot(y-waEye.xyz,back)-tz;
        if(abs(g)<residual){residual=abs(g);hitS=trial;hq=tq;hz=tz;}
        if(g<.0){
          a=trial;ga=g;
          if(kept<.0)gb*=.5;
          kept=-1.;
        }else{
          b=trial;gb=g;
          if(kept>.0)ga*=.5;
          kept=1.;
        }
      }
      vec3 receiver=waEye.xyz+waView((floor(hq/waClip.zw)+vec2(.5))*waClip.zw)*hz;
      // Depth texels are point samples: allow their own footprint.
      float tolerance=.012+.035*hitS+2.*hz*waClip.w/max(.05,waLens.y);
      float trust=waMargin(hq)*smoothstep(.0,.015,level-receiver.y)*(1.-step(waClip.y*.995,hz));
      trust*=1.-smoothstep(tolerance,3.*tolerance,residual);
      // Overshooting far behind the layer means a thin foreground occluder.
      trust*=1.-smoothstep(.12+.4*s,.3+.8*s,overshoot)*smoothstep(.5*tolerance,2.*tolerance,residual);
      return vec4(hq,hz,trust);
    }
    if(clipped)return vec4(.0);
    lastS=s;
    lastGap=now;
  }
  return vec4(.0);
}
${R}
// Foam grows into connected rafts first. Tiny caps break the film only
// where it is thinning. Average the radiance of two advected films rather
// than smearing cell coordinates across a chart reset or a steep roller.
vec4 waRollScales(vec2 q,float m){
  float raft=read_waNoise(q*vec2(.48,.35),max(.0,m-1.42)).a;
  vec2 u=vec2(.78*q.x+.626*q.y,.78*q.y-.626*q.x);
  float thread=read_waNoise(u*vec2(1.37,2.24),max(.0,m+.59)).a;
  vec2 skin=q+vec2(.023*(thread-.5),.037*(raft-.5));
  float lace=read_waNoise(skin*4.68,max(.0,m+1.91)).a;
  return vec4(raft,thread,lace,.0);
}
vec4 waRollPores(vec2 q,vec4 s,float m){
  vec2 skin=q+vec2(.023*(s.y-.5),.037*(s.x-.5));
  return read_waBubbles(skin*6.13,max(.0,m+2.49));
}
vec4 waRollCover(vec4 s,vec4 pores,float air){
  float raft=s.x;
  float thread=s.y;
  float lace=s.z;
  float cracks=(raft-.5)*1.24+(thread-.5)*.88+(lace-.5)*.54;
  float stock=air*.84+cracks;
  float islands=smoothstep(.22,.82,stock);
  float ends=smoothstep(.15,.55,stock+.54*(lace-.5));
  float opacity=mix(.26*ends,.928,islands);
  float hole=pores.r*(1.-.43*smoothstep(.45,1.16,stock))*(.71+.67*thread);
  float bubbles=clamp(1.-.87*hole+.14*pores.g+.085*(pores.a-.5),.0,1.);
  float cover=smoothstep(.006,.22,air)*opacity*bubbles;
  float scatter=.56+.32*raft+.32*thread+.35*lace+.21*pores.g-.18*hole;
  return vec4(cover,scatter,thread,lace);
}
vec4 waRollFilm(vec2 q,float air,float pixel){
  float m=log2(max(.001,pixel*256.));
  vec4 s=waRollScales(q,m);
  return waRollCover(s,waRollPores(q,s,m),air);
}
// Exchange two material charts in the structure, ahead of the thresholds.
// A mix of finished films shows both at once and reads as a frame step.
vec4 waRollPair(vec2 q,vec2 r,float w,float air,float pixel){
  float m=log2(max(.001,pixel*256.));
  float v=1.-w;
  float norm=1./sqrt(w*w+v*v);
  vec4 a=waRollScales(q,m);
  vec4 b=waRollScales(r,m);
  vec4 mean=vec4(.5);
  vec4 s=mean+((a-mean)*w+(b-mean)*v)*norm;
  vec4 centre=vec4(.28,.231,.231,.569);
  vec4 pores=centre+((waRollPores(q,a,m)-centre)*w+(waRollPores(r,b,m)-centre)*v)*norm;
  return waRollCover(s,clamp(pores,vec4(.0),vec4(1.)),air);
}
// The HDR sheet stores a quarter-metre sector alongside the aeration.
// The small remainder has enough precision even at a submerged lens.
vec4 waReadSheet(vec2 uv){
  if(waChart.x>1.5&&waChart.x<2.5&&waChart.w>1.5){
    vec2 sampleUV=(floor(uv/waClip.zw)+vec2(.5))*waClip.zw;
    vec4 hit=read_waSheet(sampleUV,.0);
    float tile=floor(hit.z);
    return vec4(hit.xy,clamp((hit.z-tile)/.875,.0,1.),hit.w+.25*tile);
  }
  return read_waSheet(uv,.0);
}
${L}
${z}
vec2 waWashUV(vec2 tile){
  return vec2(tile.x,(clamp(tile.y,.0,1.)*waWashState.x+1.)/(2.*waWashState.x+4.));
}
vec3 waComposite(vec2 uv,float wetSide,float crossing,float mode){
  vec3 start=waEye.xyz;
  vec3 sight=waView(uv);
  vec3 view=normalize(sight);
  float z=waDistance(uv);
  vec3 opaque=read_waColour(uv,0.).rgb;
  vec3 base=start+sight*z;
  if(wetSide>.5){
    float exitDistance=crossing*length(sight);
    if(waPort.x<=0.){
      exitDistance=waClip.y+1.;
      float rise=view.y-dot(view.xz,waSection.xy);
      if(rise>.00001)exitDistance=max(.0,(waMedium.x-start.y)/rise);
      if(waMedium.w>.5&&waChart.x>.5){
        float surfaceZ=read_waSheetDepth(uv);
        if(waOpt.w>.5)surfaceZ=1.-surfaceZ;
        exitDistance=length(sight)*waClip.x/((1.-surfaceZ)+surfaceZ*(waClip.x/waClip.y));
      }
    }
    return waDive(start,view,z*length(sight),opaque,exitDistance,mode,uv);
  }
  // A dry receiver sees declared occluders along the straight sun path.
  // Submerged receivers are lit through their refracted entry below.
  if(waOccU0.w>.5&&z<waClip.y*.99&&base.y>=waEye.w)
    opaque=waShaded(opaque,waSunOpen(base,waSun.xyz,.0005,80.,z*waClip.w*2.));
  opaque=waWetGround(opaque,base,view);
  if(waShoreState.x>.5){
    // A retained pond lies above the stream level: it is hit first and
    // hides the stream plane below its own surface.
    // A descending ray always meets the higher pond plane first.
    vec4 pond=waPonds(opaque,start,sight,view,base,z);
    if(pond.a>.0)return pond.rgb;
  }
  vec4 interfaceHit=waInterface(start,sight);
  float level=waEye.w;
  if(interfaceHit.w>=.0)level=start.y+interfaceHit.x*sight.y;
  float range=interfaceHit.x;
  vec3 up=normalize(vec3(-interfaceHit.y,1.,-interfaceHit.z));
  float density=waTone.a;
  float aeration=0.;
  float masked=0.;
  float materialUV=1.;
  float innerExit=.0;
  float exitTrust=.0;
  if(waPort.x>.0){
    range=crossing;
    if(range>=z||range>=waClip.y*.995)return waDry(opaque,mode);
    level=start.y+range*sight.y;
  }
  if(waMedium.w>.5){
    float d=read_waSheetDepth(uv);
    if(waOpt.w>.5)d=1.-d;
    float sheetRange=waClip.x/((1.-d)+d*(waClip.x/waClip.y));
    if(d<1.&&(waMedium.w>1.5||waOptions.x<-.5||sheetRange<range)){
      masked=1.;
      range=sheetRange;
      if(range>=z){
        if(waVolume.z>.5){
          float gap=base.y-waEye.w;
          float wet=1.-smoothstep(.0,.24,gap);
          if(waWashBox.z>.0){
            vec2 tile=(base.xz-waWashBox.xy)*waWashBox.zw;
            vec4 film=read_waBank(waWashUV(tile),.0);
            wet=mix(wet,film.b,waMargin(tile));
          }
          vec3 shine=waSkyLight(reflect(view,vec3(0.,1.,0.)),2.);
          float glancing=waFresnel(clamp(-view.y,.0,1.));
          return mix(opaque,mix(opaque*.51,shine,glancing*.71),wet);
        }
        return opaque;
      }
      level=start.y+range*sight.y;
      vec4 encoded=waReadSheet(uv);
      materialUV=encoded.w;
      vec2 oct=encoded.xy*2.-vec2(1.);
      float ny=1.-abs(oct.x)-abs(oct.y);
      if(ny<0.)oct=(vec2(1.)-abs(oct.yx))*(step(vec2(0.),oct)*2.-1.);
      up=normalize(vec3(oct.x,ny,oct.y));
      // The interpolated normal can turn away slightly before the
      // triangle at a silhouette. Flipping it then exposes a streak
      // of the dark underside of the wave against the bright horizon.
      float away=dot(up,view);
      if(away>.0){
        if(waChart.x>1.5&&waChart.x<2.5&&away<.64)up=normalize(up-view*away);
        else up=-up;
      }
      aeration=encoded.z;
      if(waChart.x>1.5&&waChart.x<2.5&&waChart.w>.5){
        float rearRange=.0;
        if(waChart.w>1.5){
          vec4 rear=read_waRays(uv,.0);
          rearRange=rear.x;
          // The back intersection disappears at a tangent. Fade the
          // chord there so a silhouette cannot slice through the tube.
          exitTrust=smoothstep(.03,.38,rear.y)*smoothstep(.75,1.,-rear.w);
        }
        else{
          exitTrust=1.;
          float rearDepth=read_waBedDepth(uv);
          if(waOpt.w>.5)rearDepth=1.-rearDepth;
          if(rearDepth<1.)rearRange=waClip.x/((1.-rearDepth)+rearDepth*(waClip.x/waClip.y));
        }
        if(rearRange>range+.002&&rearRange<z){
          innerExit=length(sight)*(rearRange-range);
          float rearY=start.y+sight.y*rearRange;
          exitTrust*=smoothstep(-.06,.12,min(rearY,level)-waEye.w)*
            smoothstep(.002,.045,innerExit)*(1.-smoothstep(.38,1.63,innerExit));
        }else exitTrust=.0;
      }
    }else if(waMedium.w>1.5)return opaque;
  }
  if(range>waClip.y||range>z+.08)return waDry(opaque,mode);
  vec3 at=start+sight*range;
  vec2 p=at.xz;
  float width=min(.85,range*waClip.w/(max(.04,-view.y)*waLens.y));
  float lod=max(0.,log2(max(.001,width*21.)));
  vec4 field=waSite(p);
  vec2 flow=field.xy;
  if(interfaceHit.w>=.0&&(masked<.5||waChart.x<1.5)){
    if(interfaceHit.w<.5)flow+=waCurrent0.xy;
    else if(interfaceHit.w<1.5)flow+=waCurrent1.xy;
    else if(interfaceHit.w<2.5)flow+=waCurrent2.xy;
    else flow+=waCurrent3.xy;
  }
  float speed=length(flow);
  vec4 weather=waLocalWeather(p);
  float wind=weather.x;
  float rain=weather.z;
  float t=waClock.x;
  float curtain=.0;
  float curtainCover=1.;
  float poolFilm=.0;
  float curl=.0;
  float beach=.0;
  vec4 parcels=vec4(.0);
  float travel=.0;
  vec2 materialPoint=p;
  if(masked>.5&&waChart.x>.5){
    // On a falling jet this coordinate is the time since launch. On
    // a breaker it is the unrolled station along the folded face.
    if(waChart.x<1.5){
      travel=(materialUV-.15)/.62;
      if(materialUV<.65){
        curtainCover=min(1.,aeration/.37);
        aeration=max(.0,(aeration-.37)/.63);
        curtain=smoothstep(-.04,.134,travel);
        materialPoint=mix(p,vec2(p.x,1.92*travel-.20),smoothstep(-.16,.0,travel));
      }else poolFilm=1.;
    }else if(waChart.x<2.5){
      curl=1.;
      materialPoint=vec2(p.x,waChart.w>1.5?materialUV:materialUV*10.-7.);
      if(waWashBox.z>.0){
        vec2 tile=(p-waWashBox.xy)*waWashBox.zw;
        beach=waMargin(tile)*smoothstep(.0,.12,tile.y);
        vec2 st=waWashUV(tile);
        flow=vec2(flow.x,mix(flow.y,read_waBank(st,.0).a*.23,beach));
        parcels=read_waBank(st+vec2(.0,.5),.0);
      }
    }
    float projected=range*waClip.w/(max(.18,abs(dot(up,view)))*waLens.y);
    width=mix(width,projected,max(curtain,curl));
    lod=max(.0,log2(max(.001,width*21.)));
  }
  vec2 drift=waPhase.zw;
  float calm=.0;
  if(waPort.x>.0)calm=1.-smoothstep(.045,.65,abs(view.y));
  // Integrate unresolved slopes before they can fling the reflected
  // direction between opposite sides of a tree against a bright sky.
  float shortLod=lod;
  if(waPort.x>.0)shortLod=max(lod,.14+.39*calm);
  vec4 swell=waWindBand(materialPoint-drift,waBandA,waTiles.x,max(.04*calm,lod-1.8),waTurnA);
  vec4 ripple=waMoving(materialPoint,flow,shortLod);
  float arcCover=.0;
  if(curl>.5){
    arcCover=max(1.-smoothstep(.37,.95,abs(up.y)),smoothstep(.12,.48,at.y-waEye.w))*(1.-beach);
    swell=mix(waSample(p-drift,waBandA,waTiles.x,max(.0,lod-1.8)),swell,arcCover);
    ripple=mix(waMoving(p,flow,shortLod),ripple,arcCover);
  }
  // The straight ray can cross the horizon halfway up an overturned
  // face. Its sky depth is not a shore. Let waves attenuate only where
  // the actual sheet approaches solid geometry.
  float clearance=level-base.y;
  if(curl>.5)clearance=max(clearance,(z-range)*.23);
  float shore=smoothstep(.0,.13,clearance);
  vec4 history=vec4(0.);
  vec2 response=vec2(0.);
  vec2 hUV=(p-waBounds.xy)*waBounds.zw;
  float available=waMargin(hUV);
  if(waDynamics.x>.0&&available>.0){
    history=read_waHistory(hUV,0.)*available;
    vec2 dx=vec2(waDynamics.x,.0);
    vec2 dz=vec2(.0,waDynamics.y);
    float ax=read_waHistory(hUV+dx,0.).x-read_waHistory(hUV-dx,0.).x;
    float az=read_waHistory(hUV+dz,0.).x-read_waHistory(hUV-dz,0.).x;
    response=vec2(ax,az)*waDynamics.zw*(.5*available);
  }
  float hullRest=.0;
  if(waTouch.x>.5&&(waPort.x<=.0||mode==1.||mode==17.))hullRest=wcRest(p);
  float height=history.x+hullRest+(swell.z*(.00032+.00038*wind)+ripple.z*.00012)*waOpt.y*shore;
  float shift=clamp(height/min(-.012,dot(sight,up)),-.32,.32);
  if(waPort.x<=.0)range+=shift*(1.-masked);
  at=start+sight*range;
  float raw=at.y-base.y;
  if(waPort.x>.0){
    float wall=smoothstep(.02,.24,z-range);
    raw=max(raw,.23*wall*(1.-smoothstep(.0,.24,-view.y)));
    shore=smoothstep(.0,.13,raw);
  }
  if(masked>.5)raw=max(raw,(z-range)*.23);
  if(raw<-.008)return waDry(opaque,mode);
  p=at.xz;
  float broken=max(aeration,smoothstep(.22,1.14,speed));
  float agitation=weather.y+rain*.34+.47*broken;
  vec2 slope=swell.xy*(.26+.57*wind)+ripple.xy*(.49+.76*agitation);
  if(waPort.x>.0)slope=mix(slope,swell.xy*(.255+.36*wind)+ripple.xy*(.42+.41*agitation),.5+.47*calm);
  float microLod=max(.0,log2(max(.001,width*83.)));
  if(curl>.5)microLod=max(microLod,.54);
  if(waPort.x>.0)microLod=max(microLod,.4+calm*.58);
  vec4 fine=vec4(0.);
  if(waTiles.z>0.)fine=waSample(materialPoint+drift*.13+waGrain.xy,waBandC,waTiles.z,microLod);
  else fine=waSample(materialPoint*2.83+drift*.96+waGrain.zw,waBandB,waTiles.y,lod+.72);
  float fineGain=.125+.24*agitation;
  if(waPort.x>.0)fineGain*=.72-.33*calm;
  slope+=fine.xy*(fineGain*(1.-smoothstep(.013,.083,width)));
  if(waFetch.z>.0)slope*=.31+.83*smoothstep(.0,1.08,weather.y+.28*rain);
  if(curl>.5){
    float ridge=read_waNoise(materialPoint*vec2(1.05,.74),lod+.29).a;
    float fold=read_waNoise(vec2(materialPoint.y+.38*materialPoint.x,-materialPoint.x)*1.28,lod+.34).a;
    slope=slope*(1.15+.19*aeration)+vec2(ridge-.5,fold-.5)*(.105+.29*aeration)*arcCover;
  }
  float rainRim=0.;
  float falling=curtain;
  vec2 chute=vec2(p.x,travel-waChart.y);
  float veilNoise=0.;
  float atomized=.0;
  float strands=.0;
  if(falling>.001){
    float tongue=read_waNoise(chute*vec2(.61,.44),lod).a-.5;
    vec2 slip=chute+vec2(.13*tongue,.082*tongue+.024*ripple.x);
    float fibre=read_waNoise(slip*vec2(2.74,.94),lod+.3).a;
    float tear=read_waNoise(vec2(.84*slip.x+.29*slip.y,slip.y-.21*slip.x)*2.12,lod+.24).a;
    veilNoise=clamp(.24*tongue+.66*fibre+.34*tear,.0,1.);
    strands=read_waNoise(slip*vec2(6.6,2.1),lod+.78).a;
    float breaks=smoothstep(.22,.79,.43*fibre+.37*tear+.32*strands+.23*tongue);
    curtainCover=smoothstep(.02,.94,curtainCover+(breaks-.57)*4.*curtainCover*(1.-curtainCover));
    atomized=smoothstep(.26,1.02,.52*aeration+.38*veilNoise+.22*tear+.21*tongue+.19*(strands-.44));
    slope=mix(slope,vec2(.42*(fibre-.5)+.22*tongue,.19*(tear-.5))+ripple.xy*.24,falling);
  }
  if(width<.063&&(rain>.001||waMedium.z>.5)){
    vec2 rings=waPulse(p,waHitA,width)+waPulse(p,waHitB,width)+waPulse(p,waHitC,width);
    rings+=waPulse(p,waHitD,width)+waPulse(p,waHitE,width)+waPulse(p,waHitF,width);
    if(waDynamics.x>0.)rings*=1.-.32*available;
    if(rain>.001){
      vec3 wet=waDrops(p*2.75,t*1.83,width);
      wet+=waDrops(vec2(.6*p.x+.8*p.y,.8*p.x-.6*p.y)*4.7,t*2.24,width);
      rings+=wet.xy*rain*.52;
      rainRim=wet.z*rain;
    }
    slope+=rings;
  }
  slope+=response;
  vec4 hull=vec4(.0);
  if(waTouch.x>.5)hull=waHullResponse(p,width);
  slope+=hull.xy;
  float cap=1.-smoothstep(.023,.38,width);
  slope*=mix(.32,1.,cap)*mix(.21,1.,shore);
  vec4 bank=waBeach(p);
  slope*=mix(.48,1.,smoothstep(.0,.32,bank.x));
  float foamPixel=min(width,range*waClip.w*3.1);
  vec2 streak=waTraces(p,foamPixel);
  slope+=waContactSlope(p,bank,width,field,streak);
  float rimAir=hull.z*smoothstep(-.005,.014,raw);
  streak=max(streak,vec2(.87,.64)*rimAir);
  vec3 wrinkle=vec3(slope.x,0.,slope.y);
  if(waChart.x>.5&&masked>.5){
    vec3 along=normalize(vec3(.00001,-up.z,up.y));
    vec3 across=cross(up,along);
    wrinkle=across*slope.x+along*slope.y;
  }
  vec3 normal=normalize(up-wrinkle*waOpt.y);
  vec3 mirror=reflect(view,normal);
  float face=clamp(dot(-view,normal),.0,1.);
  vec3 down=refract(view,normal,.7501875);
  // Metric search for the refracted receiver on the opaque layer. Where it
  // fails, the offset is withdrawn to the pixel's own submerged point;
  // positions are never interpolated towards a dry foreground.
  float depth=clamp(raw,.0,7.);
  if(exitTrust>.0)depth=mix(depth,min(depth,innerExit*max(.37,-down.y)),exitTrust);
  float path=depth/max(.37,-down.y);
  vec4 seen=waRefract(at,down,level,path,range-z);
  vec2 bent=seen.xy;
  float trust=seen.w*smoothstep(.0,.052,raw);
  vec3 receiver=base;
  float hitDepth=depth;
  float extent=.0;
  if(seen.w>.0){
    vec3 hit=start+waView(bent)*seen.z;
    receiver=mix(base,hit,smoothstep(.0,.35,seen.w));
    hitDepth=at.y-hit.y;
    extent=length(bent-uv);
  }else bent=uv;
  // A refracted screen sample on the far side of the silhouette can
  // jump between the rock face and the gravel. Reject that colour
  // according to its world distance from the transmitted ray.
  float contactZone=.0;
  if(waBankBounds.z>.0&&bank.x<.49){
    contactZone=1.-smoothstep(.07,.49,abs(bank.x));
    float miss=length(receiver-at-down*(hitDepth/max(.37,-down.y)));
    float feasible=1.-smoothstep(.021+.029*path,.078+.19*path,miss);
    trust*=mix(1.,feasible,contactZone*smoothstep(.04,.16,abs(view.y)));
  }
  vec3 bed=mix(opaque,read_waColour(bent,0.).rgb,trust);
  depth=mix(depth,hitDepth,trust);
  path=depth/max(.37,-down.y);
  // The search validates its receiver, so a long screen offset stays usable.
  float lightingTrust=trust*(1.-smoothstep(.45,.6,extent));
  float viaSurvey=.0;
  // A lower pool can use the bed survey below the sill. The free nappe
  // and its elevated approach see the exposed ledge instead.
  bool suspended=masked>.5&&waChart.x>.5&&waChart.x<1.5&&poolFilm<.5;
  if(waVolume.x>.0&&lightingTrust<.999&&depth<3.6&&!suspended){
    vec4 survey;
    if(poolFilm>.5)survey=waPoolHit(at,down);
    else survey=waBedHit(at,down,path);
    float blend=survey.w*(1.-lightingTrust);
    // The bed survey predates moving contacts. Where a refracted ray can
    // reach an immersed hull, keep the colour the camera actually saw.
    if(waTouch.x>.5)blend*=1.-wcCover(at.xz,down);
    blend*=mix(1.,smoothstep(.013,.083,raw),contactZone);
    if(blend>.0){
      bed=mix(bed,read_waBed(waBedUV(survey.xz),0.).rgb,blend);
      depth=mix(depth,at.y-survey.y,blend);
      path=depth/max(.37,-down.y);
      if(blend>.5){
        receiver=survey.xyz;
        hitDepth=at.y-survey.y;
      }
      lightingTrust=max(lightingTrust,blend);
      viaSurvey=blend;
    }
  }
  float floorLight=lightingTrust;
  if(waReservoirDepth.x>.0&&interfaceHit.w>=.0&&lightingTrust<.999&&!suspended){
    vec4 floorHit=vec4(.0);
    if(interfaceHit.w<.5)floorHit=waFloorHit(at,down,base,waBox0,waPlane0,waCurrent0,waReservoirDepth.x);
    else if(interfaceHit.w<1.5)floorHit=waFloorHit(at,down,base,waBox1,waPlane1,waCurrent1,waReservoirDepth.y);
    else if(interfaceHit.w<2.5)floorHit=waFloorHit(at,down,base,waBox2,waPlane2,waCurrent2,waReservoirDepth.z);
    else floorHit=waFloorHit(at,down,base,waBox3,waPlane3,waCurrent3,waReservoirDepth.w);
    float fill=floorHit.w*(1.-lightingTrust);
    receiver=mix(receiver,floorHit.xyz,fill);
    path=mix(path,length(floorHit.xyz-at),fill);
    floorLight+=fill;
  }
  // Occluders shade the glint and the sunlit upper water column here.
  float openAt=1.;
  if(waOccU0.w>.5)openAt=waSunOpen(at,waSun.xyz,.0005,80.,width);
  float direct=clamp(waSun.w*field.a*smoothstep(.0,.08,waSun.y)*(1.-.91*rain),.0,1.)*openAt*weather.w;
  float lightLevel=level;
  if(waPort.x>.0)lightLevel=waEye.w;
  float footprint=min(width,(range+path)*waClip.w*1.6);
  // Sunlight is traced back from the actual receiver to its own entry.
  // Visibility, caustics and the extinction of both legs share that point.
  vec2 entry=waEntry(receiver,lightLevel);
  float open=waSunReachAt(receiver,entry,lightLevel,footprint);
  float focus=waIrradianceAt(receiver,entry,lightLevel,footprint)*floorLight*cap*open;
  vec3 loss=waExtinction();
  vec3 trans=exp(-loss*path)*waLightLeg(receiver,entry,lightLevel,open,focus);
  vec3 veil=waTone.rgb*(.43+.64*field.a*openAt)*(1.-exp(-path*(density+.57)));
  vec3 inside=bed*trans+veil;
  if(curl>.5){
    // At the lip, the straight-ahead background can be tens of metres
    // away in air. Fade that fallback into scattered light as the trace
    // leaves valid seabed pixels. Keep real refractions at full weight.
    float elevated=smoothstep(.018,.28,at.y-waEye.w);
    float horizonMiss=(1.-lightingTrust)*smoothstep(.72,2.4,z-range);
    float throughAir=horizonMiss*elevated;
    vec3 fill=waTone.rgb*(.82+.53*openAt*field.a);
    inside=mix(inside,fill,throughAir);
  }
  if(waPlume.w>.001&&falling<.1)inside=waAerated(inside,at,down,path,waClip.w/max(.001,waLens.y));
  if(exitTrust>.0){
    // A plunging tip can end in air before reaching the seabed. Integrate
    // extinction to that exit and light the thin sheet from behind.
    float thickness=innerExit*max(.24,abs(dot(up,view)));
    vec3 through=exp(-loss*thickness);
    vec3 skylit=waSky.rgb*(.18+.32*max(.0,dot(-up,waSun.xyz)));
    vec3 glass=through*mix(skylit,waTone.rgb,.51)+(vec3(1.)-through)*waTone.rgb;
    inside=mix(inside,glass,.82*exitTrust*(1.-smoothstep(.25,1.8,thickness)));
    path=mix(path,min(path,innerExit),exitTrust);
  }
  float silt=0.;
  if(waOptions.w>0.&&waMedium.z>0.){
    vec2 soil=mix(base.xz,receiver.xz,trust);
    float grit=read_waNoise(soil*.59-flow*.02,lod).a;
    float dust=waBedDust(soil,flow);
    silt=(1.-exp(-dust*(.84+2.6*grit)))*waOptions.w;
    inside=mix(inside,vec3(.22,.15,.074)*(.43+.69*direct),silt);
  }
  float fresnel=waFresnel(face);
  vec3 sky=waSkyLight(mirror,min(4.,.27+.85*lod+.2*wind));
  float reflectLod=.31+.76*calm+.49*lod;
  float nearby=waPort.y>.5?smoothstep(.075,.21,start.y-waEye.w):1.;
  float probeShare=.0;
  float localShare=.0;
  if(waPort.y>.5){
    vec3 aerial=normalize(vec3(mirror.x,.5*(mirror.y+sqrt(mirror.y*mirror.y+.00081)),mirror.z));
    probeShare=1.-smoothstep(.13,.41,abs(start.y-waEye.w));
    sky=mix(sky,waCanopy(aerial,reflectLod),probeShare);
  }
  vec3 reflection=sky;
  float occlusion=0.;
  if(waOptions.z>.5){
    // Project the specular ray into the reflected camera. Estimate a
    // shorter lever arm beside nearby banks than on the open lake.
    float mirrorLength=min(16.,(.62+.52*range)/max(.23,mirror.y));
    vec3 destination=at+mirror*mirrorLength;
    destination=vec3(destination.x,2.*waEye.w-destination.y,destination.z);
    vec2 q=waProject(destination);
    float cover=waMargin(q)*smoothstep(-.13,.027,mirror.y);
    cover*=nearby;
    // A reflected camera clipped at mean level cannot see through the
    // next crest. Resolve grazing rays against the filtered sky instead
    // of flashing a row of exposed seabed across the horizon.
    if(curl>.5)cover*=smoothstep(.012,.148,mirror.y)*(1.-smoothstep(12.,38.,range));
    float levelOfDetail=.0;
    if(waFilter.w>.0&&(waPort.x>.0||curl>.5))levelOfDetail=clamp(reflectLod+.58*log2(waFilter.w/395.),.97,4.2);
    vec3 shoreLight=read_waMirror(vec2(q.x,1.-q.y),levelOfDetail).rgb;
    reflection=mix(sky,shoreLight,cover);
    occlusion=cover*(1.-smoothstep(.04,.37,dot(shoreLight,vec3(.25,.65,.1))));
    localShare=cover;
  }else if(nearby>.0){
    vec4 local=waTrace(at,mirror,range,level);
    float weight=local.a*nearby;
    reflection=mix(sky,local.rgb,weight);
    occlusion=weight;
    localShare=weight;
  }
  float cosine=clamp(dot(mirror,waSun.xyz),.0,1.);
  // Convolve bright highlights with the angular footprint. Preserve
  // integrated energy when broadening subpixel sun glints.
  float variance=.0;
  if(waPort.x>.0||curl>.5)variance=.000025+.000046*calm+.00039*smoothstep(.006,.091,width);
  float broad=910./(.45+agitation);
  float sharp=6700./(.38+agitation);
  float aWidth=1./(1.+broad*variance);
  float bWidth=1./(1.+sharp*variance);
  float spec=pow(cosine,broad*aWidth)*(.72*aWidth)+pow(cosine,sharp*bWidth)*(9.*bWidth);
  vec3 lit=mix(inside,reflection,fresnel);
  if(curl>.5){
    // Rays reflected down by an overturned sheet see the inner face and
    // the pool. Occluded light is strongest inside the hollow.
    float back=smoothstep(.035,.34,at.y-waEye.w)*(1.-smoothstep(.0,.69,normal.y));
    float lower=1.-smoothstep(-.47,.015,mirror.y);
    vec3 shaded=inside*(1.-.33*back)+waTone.rgb*(.056+.19*max(.0,dot(-normal,waSun.xyz)));
    vec3 underside=mix(waTone.rgb*.49,inside,.49)*(1.-.51*back);
    lit=mix(shaded,mix(reflection,underside,lower),fresnel);
  }
  lit+=waLight.xyz*spec*direct*(.58+.33*agitation)*(1.-.87*occlusion);
  if(waDynamics.x>.0&&waOptions.w>0.){
    vec2 sampleUV=(receiver.xz-waBounds.xy)*waBounds.zw;
    float cloud=read_waHistory(sampleUV,0.).w*waMargin(sampleUV)*waOptions.w;
    lit=mix(lit,vec3(.21,.135,.062)*(.5+.75*direct),cloud*(1.-fresnel));
    silt=max(cloud,silt);
  }
  lit=mix(lit,waSky.rgb*.43+reflection*.48,clamp(rainRim*.26,.0,.41)*shore);
  if(falling>.0){
    vec3 stream=mix(waTone.rgb*(.69+atomized),reflection,.095+.14*veilNoise);
    vec3 behind=read_waColour(bent,0.).rgb;
    float voidSide=1.-smoothstep(.42,.93,abs(up.y));
    float gauge=mix(.32,.68,voidSide);
    // At grazing angles a stream sees the dark, turbulent underside
    // of its own lip. The background horizon must not cut through it.
    vec3 thin=mix(behind*vec3(.62,.85,.85),stream,min(1.,gauge+.43*aeration));
    float flash=smoothstep(.39,.89,.54*strands+.38*veilNoise+.36*atomized);
    lit=mix(lit,thin+waSky.rgb*(.023+.32*flash),falling*.87);
  }
  float white=min(1.,max(aeration,max(field.b*.83,history.z*(.66+.75*smoothstep(.03,.38,field.b)))));
  if(waChart.x>.5&&masked>.5)white=aeration;
  if(waDrift.x>.0||waDrift.z>.5)white=history.z*smoothstep(.35,.91,history.z);
  float foam=0.;
  if(white>.003&&curl<.5){
    // Three drifting samples whose weights keep a constant sum and energy.
    // With two, both are stretched halfway through every change and the
    // thresholds below turn that into a pulse of the whole tongue. Each
    // pass reads a fresh piece of the pattern, or the foam plays a loop.
    vec3 at=vec3(waClock.y)+vec3(.0,.33333333,.66666667);
    vec3 turn=floor(at);
    vec3 age=at-turn;
    vec3 id=3.*(turn-128.*floor(turn/128.))+vec3(.0,1.,2.);
    vec3 share=(vec3(1.)-cos(6.2831853*age))*.33333333;
    float still=exp(-8.*dot(flow,flow));
    vec2 warp=materialPoint+vec2(ripple.x,ripple.y)*.13;
    vec2 first=warp-flow*((age.x-.5)*.81)+(1.-still)*(fract(id.x*vec2(.7548777,.5698403))-vec2(.5));
    vec2 second=warp-flow*((age.y-.5)*.81)+(1.-still)*(fract(id.y*vec2(.7548777,.5698403))-vec2(.5));
    vec2 third=warp-flow*((age.z-.5)*.81)+(1.-still)*(fract(id.z*vec2(.7548777,.5698403))-vec2(.5));
    vec2 gain=inversesqrt(vec2(.5)+.5*still*exp(-length(flow)*vec2(3.4,14.3)));
    float clump=dot(share,vec3(read_waNoise(first*.57,lod).a,read_waNoise(second*.57,lod).a,read_waNoise(third*.57,lod).a));
    float bubbles=dot(share,vec3(read_waNoise(first*2.4,lod+1.).a,read_waNoise(second*2.4,lod+1.).a,read_waNoise(third*2.4,lod+1.).a));
    clump=.493+gain.x*(clump-.493);
    bubbles=.493+gain.y*(bubbles-.493);
    float crest=clamp(.5+.011*ripple.z,.0,1.);
    foam=smoothstep(.56,.94,white*.56+clump*.37+bubbles*.29+crest*.12)*min(1.,white*3.4);
    if(falling>.0)foam=mix(foam,atomized*min(1.,white*2.9),falling);
    if(waVolume.z>.5)foam=max(foam,smoothstep(.35,.91,white*.61+clump*.3+bubbles*.26)*.8);
    foam*=smoothstep(.0,.026,raw)*(.57+.43*bubbles);
    foam=max(foam,smoothstep(.57,1.,aeration)*(.41+.49*bubbles)*(1.-falling));
    foam*=waChart.z;
    vec3 milky=waSky.rgb*(.13+.21*bubbles+.13*falling)+waLight.xyz*(.09+.62*direct);
    if(waChart.x>.5&&waChart.x<1.5){
      float churn=poolFilm*white;
      lit=mix(lit,waTone.rgb*1.38+waSky.rgb*(.072+.21*clump),churn*.78);
      foam=max(foam,waChart.z*churn*smoothstep(.29,.64,.41*bubbles+.38*clump+.29*white));
      milky=mix(milky,waSky.rgb*(.24+.29*veilNoise)+waLight.xyz*(.12+.35*atomized),falling);
      milky*=.66+.23*bubbles+.19*strands;
    }
    lit=mix(lit,milky,foam);
  }
  if(white>.003&&curl>.5){
    float a=fract(waClock.y);
    float b=fract(a+.5);
    // Blend complete sheets at the boundary. Interpolating a metre of
    // parcel drift into a 40 cm strip can invert the material gradient.
    float steep=1.-smoothstep(.26,.9,abs(up.y));
    vec4 film=vec4(.0);
    if(beach<1.){
      float crown=max(arcCover,steep);
      if(crown<1.){
        float turn=floor(waClock.y);
        float later=floor(waClock.y+.5);
        vec2 fresh=3.*fract(turn*vec2(.7548777,.5698403));
        vec2 shift=vec2(.717,1.212)+3.*fract(later*vec2(.5698403,.7548777));
        vec4 oldA=waRollFilm(p-flow*((a-.5)*.81)+fresh,white,width);
        vec4 oldB=waRollFilm(p-flow*((b-.5)*.81)+shift,white,width);
        film=mix(oldA,oldB,abs(2.*a-1.));
      }
      if(crown>.0)film=mix(film,waRollFilm(materialPoint,white,width),crown);
    }
    if(beach>.0){
      vec4 raft=waRollPair(p+parcels.xy,p+parcels.zw+vec2(.717,1.212),waWashState.y,white,width);
      if(steep>.0){
        vec2 lip=vec2(p.x,.27*p.y-(at.y-waEye.w));
        raft=mix(raft,waRollFilm(lip,white,width),steep);
      }
      film=mix(film,raft,beach);
    }
    foam=clamp(waChart.z*film.x*smoothstep(.0,.013,raw),.0,1.);
    float faceLight=clamp(.39+.61*dot(normal,waSun.xyz),.0,1.);
    vec3 milk=(waSky.rgb*(.25+.16*film.w)+waLight.xyz*(.13+.61*faceLight)*direct)*film.y;
    vec3 emulsion=waTone.rgb*1.14+vec3(.039,.1,.11)*(.46+film.z);
    lit=mix(lit,emulsion,white*.41*waChart.z);
    lit=mix(lit,milk,foam);
  }
  vec3 froth=waShoreFoam(p,field,history,bank,streak,foamPixel,lod);
  lit*=1.-.25*hull.w*(1.-fresnel);
  float shelf=froth.x;
  vec3 bubbles=waSky.rgb*(.17+.083*field.a)+waLight.xyz*(.048+.34*direct);
  bubbles*=.64+.26*froth.y+.18*shelf+.17*shore;
  // The broken film shades the bright gravel through the water.
  // Leave the sky reflection and clear gaps between filaments legible.
  if(waDrift.w>.5&&streak.y>.006){
    float shade=streak.y*(.15+.28*field.a)*(1.-fresnel);
    lit*=1.-shade*(1.-.81*shelf);
    bubbles+=waLight.xyz*(.13+.28*direct)*smoothstep(.05,.4,bank.x);
  }
  lit*=1.-.16*froth.z*(1.-shelf);
  lit=mix(lit,bubbles,shelf*(1.-foam));
  foam=max(foam,shelf);
  float waMode=mode;
  if(waMode>17.5){
    // Receiver weights: transmitted (own pixel with the offset withdrawn,
    // screen, survey) and reflected (planar mirror or local trace, local
    // probe, sky). Fresnel splits the pixel between both sides.
    float wSurvey=viaSurvey;
    float wScreen=trust*(1.-wSurvey);
    float wOwn=(1.-trust)*(1.-wSurvey);
    float wLocal=localShare;
    float wProbe=(1.-localShare)*probeShare;
    float wSky=(1.-localShare)*(1.-probeShare);
    float tr=1.-fresnel;
    float covered=smoothstep(-.001,.008,raw);
    vec3 dry=waDry(opaque,mode)*(1.-covered);
    if(waMode==18.)return dry+vec3(wOwn*tr,(wScreen+wSurvey)*tr,fresnel*(.3+.7*(wLocal+wProbe)))*covered;
    if(waMode==19.)return dry+waRamp(path/1.2)*(.25+.75*smoothstep(.0,.02,path))*covered;
    vec3 id=vec3(1.,.0,.0)*wOwn*tr;
    float best=wOwn*tr;
    if(wScreen*tr>best){best=wScreen*tr;id=vec3(.0,1.,.0);}
    if(wSurvey*tr>best){best=wSurvey*tr;id=vec3(.0,.0,1.);}
    if(wLocal*fresnel>best){best=wLocal*fresnel;id=vec3(1.,1.,.0);}
    if(wProbe*fresnel>best){best=wProbe*fresnel;id=vec3(1.,.0,1.);}
    if(wSky*fresnel>best){best=wSky*fresnel;id=vec3(.0,1.,1.);}
    return dry+id*covered;
  }
  if(waMode==13.)return vec3(streak.r,streak.g,streak.r);
  if(waMode==14.)return vec3(field.b,bank.w,.0);
  if(waMode==16.){
    vec2 h=vec2(.032,.0);
    float curl=(waSite(p+h).y-waSite(p-h).y-waSite(p+h.yx).x+waSite(p-h.yx).x)*1.04;
    return vec3(max(.0,curl),abs(curl)*.15,max(.0,-curl));
  }
  if(waMode==17.){
    float lift=(history.x+hullRest)*70.;
    return vec3(max(.0,lift),.55*history.z+.2*length(field.xy),max(.0,-lift))+vec3(.03);
  }
  if(waMode==15.)return vec3(.0);
  if(waMode==12.)return vec3(shelf);
  if(waMode==1.)return vec3(.45+height*12.);
  if(waMode==2.)return vec3(.5)+normal*.5;
  if(waMode==3.)return vec3(.28+.26*flow.x,white,.28+.26*flow.y);
  if(waMode==4.)return reflection;
  if(waMode==5.)return vec3(1.-trust,trust,lightingTrust*.4);
  if(waMode==6.)return vec3(path*.37);
  if(waMode==7.)return vec3(.32+.29*focus);
  if(waMode==8.)return vec3(foam);
  if(waMode==9.)return vec3(fresnel);
  if(waMode==10.)return vec3(silt);
  if(waVolume.z>.5){
    float facing=clamp(dot(up,waSun.xyz),.0,1.);
    float lipShade=smoothstep(.09,.58,at.y-waEye.w)*(1.-foam);
    vec3 scatter=waTone.rgb*(1.19+1.86*facing)+vec3(.007,.032,.038);
    lit=mix(lit,scatter,lipShade*.18);
  }
  float haze=1.-exp(-waAir.w*range);
  lit=mix(lit,waSky.rgb,haze);
  float rim=1.-smoothstep(.0,.053,max(.0,raw));
  float film=smoothstep(-.001,.008,raw);
  film*=curtainCover;
  float skim=smoothstep(-.003,.003,raw)*(1.-smoothstep(.002,.009+.23*foamPixel,raw));
  vec3 blended=mix(opaque,lit*(1.-.205*rim),film);
  if(waBankBounds.z>.0)blended+=waSky.rgb*(.035+.041*field.a)*skim*(1.-shelf);
  return blended;
}
vec3 waShadeView(vec2 uv,float mode){
  vec3 sight=waView(uv);
  float wet=waMedium.y;
  float crossing=0.;
  float pixel=0.;
  float gap=1.;
  if(waPort.x>.0){
    vec3 port=waEye.xyz+sight*waPort.x;
    gap=port.y-waEye.w;
    if(abs(gap)<.19)gap=port.y-waWaterY(port.xz);
    pixel=waPort.x*waClip.w/max(.01,waLens.y);
    wet=1.-smoothstep(-pixel*.87,pixel*.87,gap);
    crossing=waInterfaceDepth(uv);
  }else if(waSection.w>1.5){
    vec2 grid=uv*3.;
    vec4 row=mix(waCut0,waCut1,clamp(grid.y,.0,1.));
    row=mix(row,waCut2,clamp(grid.y-1.,.0,1.));
    row=mix(row,waCut3,clamp(grid.y-2.,.0,1.));
    gap=mix(row.x,row.y,clamp(grid.x,.0,1.));
    gap=mix(gap,row.z,clamp(grid.x-1.,.0,1.));
    gap=mix(gap,row.w,clamp(grid.x-2.,.0,1.));
    if(waSection.w>2.5){
      vec3 port=waEye.xyz+sight*waSection.z;
      vec2 tile=(port.xz-waWashBox.xy)*waWashBox.zw;
      float bed=mix(mix(waCutBed.x,waCutBed.y,uv.x),mix(waCutBed.z,waCutBed.w,uv.x),uv.y);
      float depth=read_waBank(waWashUV(tile),.0).r;
      float weight=smoothstep(.0,.095,min(tile.x,1.-tile.x))*smoothstep(.0,.14,tile.y)*(1.-smoothstep(.92,1.,tile.y));
      float shallow=port.y-waMedium.x-depth;
      gap=max(bed-port.y,waSection.w>3.5?shallow:mix(gap,shallow,weight));
    }
    pixel=waSection.z*waClip.w/max(.01,waLens.y);
    wet=1.-smoothstep(-pixel,pixel,gap);
  }else if(waSection.z>.0){
    gap=waEye.y-waMedium.x+waSection.z*(sight.y-dot(sight.xz,waSection.xy));
    pixel=waSection.z*waClip.w/max(.01,waLens.y);
    wet=1.-smoothstep(-pixel*.87,pixel*.87,gap);
  }
  // surfaceVariant() turns these into one side of the water line.
  if(wet<-7.){discard;return vec3(.0);}
  float side=wet;
  if(mode==11.)return vec3(.025+.02*wet,.07+.72*wet,.13+.75*wet);
  vec2 lensUV=uv;
  if(waPort.x>.0&&abs(gap)<.00128){
    // Refraction at the film on a flat camera window bends the view
    // outwards on either side. Use the actual roll of the lens.
    vec2 vertical=vec2(waFrame[0].y,waFrame[1].y)/waLens.xy;
    float bend=gap*.48*(1.-smoothstep(.0,.00128,abs(gap)));
    lensUV=clamp(uv+vertical*(bend/(waPort.x*max(.36,dot(vertical,vertical)))),vec2(.0),vec2(1.));
    crossing=waInterfaceDepth(lensUV);
  }
  vec3 colour=waComposite(lensUV,side,crossing,mode);
  if(waMistBox.w>.001&&wet<.5&&mode==.0&&waChart.z>.0)
    colour=waMistLight(colour,waEye.xyz,sight,lensUV);
  // Narrow refracting lip at the glass. Its support is in sensor metres,
  // not a screen-wide colour grade or a fixed horizontal split.
  float lip=max(pixel*1.26,waSection.w>1.5?.00009:.00053);
  float dark=1.-smoothstep(.0,lip*1.48,abs(gap));
  float bright=1.-smoothstep(.0,lip*.61,abs(gap-lip*.81));
  return colour*(1.-dark*.43)+waSky.rgb*(.062*bright);
}
// Diagnostic inset: a minified copy of the whole frame in another mode.
// slot counts from the right edge; returns local UV, rim and coverage.
vec4 waPanel(vec2 uv,float slot,float kind){
  if(kind<.0)return vec4(.0);
  float s=waInspect.w;
  vec2 margin=waClip.zw*8.;
  vec2 corner=vec2(1.-(slot+1.)*(s+margin.x),margin.y);
  vec2 local=(uv-corner)/s;
  if(local.x<.0||local.y<.0||local.x>1.||local.y>1.)return vec4(.0);
  vec2 edge=min(local,vec2(1.)-local)*s/waClip.zw;
  return vec4(local,1.-smoothstep(1.,2.,min(edge.x,edge.y)),1.);
}
vec3 waShade(vec2 uv){
  float mode=waOptions.y;
  vec2 q=uv;
  float rim=.0;
  if(waInspect.w>.0){
    vec4 a=waPanel(uv,.0,waInspect.x);
    vec4 b=waPanel(uv,1.,waInspect.y);
    vec4 c=waPanel(uv,2.,waInspect.z);
    if(a.w>.0){q=a.xy;mode=waInspect.x;rim=a.z;}
    if(b.w>.0){q=b.xy;mode=waInspect.y;rim=b.z;}
    if(c.w>.0){q=c.xy;mode=waInspect.z;rim=c.z;}
  }
  return mix(waShadeView(q,mode),vec3(.9),rim);
}
`,Y=`varying vec2 waCoord; void main(){waCoord=uv;gl_Position=vec4(position.xy,0.,1.);}`,pe=(e=null,t=[])=>[`varying vec2 waCoord;`,...Object.entries(se).map(([e,t])=>`uniform `+t+` `+e+`;`),...Object.entries(ce).map(([e,t])=>`uniform highp sampler2D`+(t===`array`?`Array`:``)+` `+e+`;`),...Object.entries(ce).map(([e,t])=>de(e,t)),O(fe,e,t),`void main(){gl_FragColor=vec4(waShade(waCoord),1.);`,`#include <tonemapping_fragment>`,`#include <colorspace_fragment>`,`}`].join(`
`);pe();var me=[20,40,60],X=60,Z=288,Q=(e,t=0,n=1)=>Math.max(t,Math.min(e,n)),$=e=>{let t=Q(e);return t*t*(3-2*t)},he=(e,t)=>(e%t+t)%t;function ge(e){let t=e.width,n=e.height,r=(t-1)/(e.maxX-e.minX),i=(n-1)/(e.maxZ-e.minZ),a=e.data;return(o,s)=>{let c=(o-e.minX)*r,l=(s-e.minZ)*i;if(c<0||l<0||c>=t-1||l>=n-1)return-1;let u=Math.floor(c),d=Math.floor(l),f=c-u,p=l-d,m=4*(u+t*d);return((1-p)*((1-f)*a[m]+f*a[m+4])+p*((1-f)*a[m+4*t]+f*a[m+4*t+4])-128)/127}}function _e(e,t,n,r,i,a,o,s,c){let{ax:l,az:u,r:d,drive:f}=e,p=d*(.397+.16*r())*t,m=d*(.16+.14*r()),h=e.x+u*p+l*m,g=e.z-l*p+u*m,_=Q(.92*d,.083,.46)*(.91+.15*r()),v=f*o+l*s[0]+u*s[1];if(a(h,g)<.24*_||v<.048)return null;for(let e=0;e<8;e++){let e=l*_*.059,t=u*_*.059;if(a(h-e,g-t)<.44*_)break;h-=e,g-=t}let y=t*e.strength*c*Q((1.13+.47*r())*v/(_*.226),2.6,11.8),b=Math.floor(n*X),x=new Float32Array(b*12),C=n*(.128+r()*.082),w=.7+.21*r(),T=b,E=l*v,D=u*v,O={},k={},A={};for(let e=0;e<b;e++){let r=e/X,c=r/n,d=.105*$(r/C)+.895*$((r-C)/(.31+.105*n)),f=a(h,g);if(f<.055*_){T=e;break}S(i,h,g,O),S(i,h+u*_*.85,g-l*_*.85,A),S(i,h-u*_*.85,g+l*_*.85,k);let p=(.5*O.x+.25*(k.x+A.x))*o+s[0],m=(.5*O.z+.25*(k.z+A.z))*o+s[1],b=.41+.55*$(c*1.72),j=(1-b)*l*v+b*p,M=(1-b)*u*v+b*m,N=v*(.77-.43*c),P=Math.max(0,N-(j*l+M*u));if(j+=l*P,M+=u*P,f<_*.7){let e=a(h+.025,g)-a(h-.025,g),t=a(h,g+.025)-a(h,g-.025),n=Math.max(.001,Math.hypot(e,t)),r=Math.max(0,-(j*e+M*t)/n+.115*v)*$((.7-f/_)/.46);j+=e*r/n,M+=t*r/n}E+=(j-E)*.082,D+=(M-D)*.082;let F=E*d*w,I=D*d*w,L=.75+.31*$(c/.48)+.22*c,R=_*L,z=$(r/Math.max(.35,C))*(1-$((c-.44)/.56))*$((f/_-.055)/.32),B=12*e;x[B]=h,x[B+1]=g,x[B+2]=1/(R*R),x[B+3]=y*z/(L*L),x[B+4]=F,x[B+5]=I,x[B+6]=z,x[B+7]=t;let V=Q(((A.x-k.x)*l+(A.z-k.z)*u)*o/v,-1,1),H=.085+.18*c+.071*Math.abs(V),U=.17*V+.095*t*Math.sin(r*1.72),W=u*u-l*l,G=2*l*u;x[B+8]=W*H+G*U,x[B+9]=W*U-G*H,x[B+10]=1-.33*$((c-.31)/.52),h+=F/X,g+=I/X}if(T<X*1.65)return null;if(T<b)for(let e=0;e<T;e++){let t=$((T-1-e)/(.5*T));x[e*12+3]*=t,x[e*12+6]*=t}return{track:x,end:T,detach:C}}function ve({field:e,bank:t,flow:n=1,current:r=[0,0],seed:i=0,period:a=20}){if(!me.includes(a))throw RangeError(`Wake period must be 20, 40 or 60 s`);if(!e?.shedding?.length||!t||n<=0)return null;let o=X*a,s=a/20,c=ge(t),l=e.shedding.slice().sort((e,t)=>t.drive*t.r-e.drive*e.r),u=new Float32Array(o*Z),d=[],f=0,p=0;for(let t of l){if(f>=8)break;let a=i^Math.round(t.x*37271)^Math.round(t.z*17839)^3698794833,l=()=>(a=Math.imul(a,1664525)+1013904223>>>0)/4294967296,m=t.r/(t.drive*n)>.83?8:10,h=m*s,g=20/m,_=l()*g,v=l()<.5?1:-1,y=[],b=s>1?Array.from({length:s},()=>l()*2*Math.PI):null;for(let i=0;i<h;i++){let a=i%2?-v:v,o=b?.5:.24,s=Math.round((i*g+_+(l()-.5)*o*g)*X),u=g*(2.15+.49*l()),d=b?b[Math.floor(i/m)]:_*.32,f=_e(t,a,u,l,e,c,n,r,.47+.53*$(.71+.69*Math.cos(i*2*Math.PI/m+d)));f&&y.push({pulse:f,sign:a,start:s})}if(y.length){for(let{pulse:e,sign:n,start:r}of y){let{track:i,end:a,detach:s}=e,c=-1;for(let e=0;e<24;e++){let t=e*12,n=!1;for(let e=-1;e<=a;e++)if(u[he(r+e,o)*Z+t+2]){n=!0;break}if(!n){c=t;break}}if(!(c<0)){p=Math.max(p,1+c/12);for(let e=0;e<a;e++)u.set(i.subarray(e*12,(e+1)*12),he(r+e,o)*Z+c);d.push({site:t,sign:n,start:r/X,duration:a/X,detach:s,slot:c/12})}}f++}}if(!f)return null;let m=new Uint32Array(o*48),h=24/(e.maxX-e.minX),g=24/(e.maxZ-e.minZ);for(let t=0;t<o;t++)for(let n=0;n<p;n++){let r=t*Z+n*12;if(!u[r+6])continue;let i=u[r]-e.minX,a=u[r+1]-e.minZ,o=Math.sqrt(1.75/u[r+2]),s=Math.max(0,Math.floor((i-o)*h)),c=Math.min(23,Math.floor((i+o)*h)),l=Math.max(0,Math.floor((a-o)*g)),d=Math.min(23,Math.floor((a+o)*g));for(let e=s;e<=c;e++)m[t*48+e]|=1<<n;for(let e=l;e<=d;e++)m[t*48+24+e]|=1<<n}let _=new Float32Array(Z),v;function y(e){if(v===e)return _;let t=he(e,a)*X,n=Math.floor(t),r=t-n,i=n%o*Z,s=(n+1)%o*Z;for(let e=0;e<12*p;e+=12)if(!u[i+e+2]||!u[s+e+2]){let t=u[i+e+2]?i:s;for(let n=0;n<12;n++)_[e+n]=u[t+e+n];let n=t===i?1-r:r;_[e+3]*=n,_[e+6]*=n}else for(let t=0;t<12;t++){let n=u[i+e+t];_[e+t]=n+(u[s+e+t]-n)*r}return v=e,_}function b(t,n,r,i,a=!1){let s=0,l=(1<<p)-1;if(a){let a=he(Math.round(r*X),o),c=Q(Math.floor((t-e.minX)*h),0,23),u=Q(Math.floor((n-e.minZ)*g),0,23);if(l=m[a*48+c]&m[a*48+24+u],!l)return i;s=a*Z}let d=a?u:y(r),f=i.x,_=i.z,v=0,b=0,x=0;for(;l;){let e=s+(31-Math.clz32(l&-l))*12;if(l&=l-1,!d[e+6])continue;let r=t-d[e],i=n-d[e+1],a=d[e+2];if((r*r+i*i)*a>1.75)continue;let o=r*(1+d[e+8])+i*d[e+9],c=i*(1-d[e+8])+r*d[e+9],u=1-(r*o+i*c)*a;if(u<=0)continue;let p=u*u*d[e+6],m=u*u*u*d[e+3],h=p*d[e+10];v+=(d[e+4]-f)*h-c*m,b+=(d[e+5]-_)*h+o*m,x=Math.max(x,p)}if(x){let e=$(c(t,n)/.056);i.x+=v*e,i.z+=b*e,i.foam=Math.max(i.foam,x*e)}return i}return{used:p,events:d,state:y,perturb:b,period:a}}var ye=Array.from({length:24},(e,t)=>t),be=new Float32Array(16),xe=Object.fromEntries([`wkArea`,`wkMap`,`wkFlow`,`wkBankRect`,`wkTouchArea`,...ye.flatMap(e=>[`wkCore`+e,`wkMotion`+e,`wkStrain`+e]),...q(`wk`)].map(e=>[e,`vec4`])),Se={wkBase:`map`,wkBank:`map`,wkContact:`colour`},Ce=`
vec3 wkAdd(vec3 sum,vec2 p,vec2 v,vec4 core,vec4 motion,vec4 strain){
  vec2 rel=p-core.xy;
  vec2 gradient=rel+vec2(rel.x*strain.x+rel.y*strain.y,rel.x*strain.y-rel.y*strain.x);
  float q=1.-dot(rel,gradient)*core.z;
  if(q<=.0||motion.z<=.0)return sum;
  float gain=q*q*motion.z;
  float spin=q*q*q*core.w;
  vec2 delta=(motion.xy-v)*(gain*strain.z)+vec2(-gradient.y,gradient.x)*spin;
  return vec3(sum.xy+delta,max(sum.z,gain));
}
${J(`wk`)}
vec4 wkField(vec2 coord){
  vec2 uv=coord;
  if(wkMap.w>.5)uv=vec2(uv.x,1.-uv.y);
  vec4 base=read_wkBase(uv,.0);
  vec2 p=wkArea.xy+(uv-wkMap.xy)*wkArea.zw;
  float d=1.;
  if(wkBankRect.z>.0){
    vec2 bankUV=(p-wkBankRect.xy)*wkBankRect.zw;
    if(min(bankUV.x,bankUV.y)<.0||max(bankUV.x,bankUV.y)>1.)return base;
    d=(read_wkBank(bankUV,.0).x*255.-128.)/127.;
  }
  if(d<=.0)return base;
  vec2 v=wkFlow.xy+(base.xy*255.-vec2(128.))*wkFlow.z;
  vec3 sum=vec3(.0);
  ${ye.map(e=>`sum=wkAdd(sum,p,v,wkCore`+e+`,wkMotion`+e+`,wkStrain`+e+`);`).join(`
  `)}
  float shore=smoothstep(.0,.056,d);
  sum*=shore;
  vec2 velocity=base.xy+sum.xy*wkFlow.w;
  float energy=max(base.z,sum.z);
  if(wkTouch.x>.5){
    vec2 extra=${Array.from({length:4},(e,t)=>`wkAround(p,wkBody`+t+`,wkMove`+t+`)`).join(`+`)};
    float air=.0;
    if(wkTouch.y>.5){
      vec4 left=read_wkContact((p-wkTouchArea.xy)/wkTouchArea.zw,.0);
      extra+=left.xy;
      air=left.z;
    }
    velocity+=extra*shore*wkFlow.w;
    energy=max(energy,air*shore);
  }
  return vec4(velocity,energy,base.w);
}
`;function we(n,i,o,c,l,f,p=null){let{minX:m,minZ:g,maxX:_,maxZ:v,width:y,height:b,range:x}=c,S=.5/y,C=.5/b,w=x*f.flow/127,T={wkBase:{value:i},wkBank:o,wkContact:{value:i}};for(let e of Object.keys(xe))T[e]={value:new r};T.wkArea.value.set(m,g,(_-m)/(1-2*S),(v-g)/(1-2*C)),T.wkMap.value.set(S,C,l?.used??0,Number(!!n)),T.wkFlow.value.set(...f.current,w,1/(255*w)),T.wkTouchArea.value.set(m,g,_-m,v-g);let E=f.bank;if(E){let e=(E.maxX-E.minX)/(E.width-1),t=(E.maxZ-E.minZ)/(E.height-1);T.wkBankRect.value.set(E.minX-.5*e,E.minZ-.5*t,1/(e*E.width),1/(t*E.height))}let D=ye.flatMap(e=>[T[`wkCore`+e].value,T[`wkMotion`+e].value,T[`wkStrain`+e].value]),O=Array.from({length:4},(e,t)=>[T[`wkBody`+t].value,T[`wkMove`+t].value]),k=new h(y,b,{type:a,depthBuffer:!1,minFilter:t,magFilter:t,generateMipmaps:!1});k.texture.name=`WateryJS instantaneous current`;let A=n?n.createWakePass(T):new e({uniforms:T,vertexShader:Y,depthTest:!1,depthWrite:!1,toneMapped:!1,fragmentShader:[`varying vec2 waCoord;`,...Object.keys(xe).map(e=>`uniform vec4 `+e+`;`),...Object.keys(Se).map(e=>`uniform sampler2D `+e+`; vec4 read_`+e+`(vec2 p,float m){return textureLod(`+e+`,p,m);}`),Ce,`void main(){gl_FragColor=wkField(waCoord);}`].join(`
`)}),j=new s,M=new d(new u(2,2),A);M.frustumCulled=!1,n&&(M.onBeforeRender=A.userData.sync),j.add(M);let N,P,F=!1;return{project(e,t,n,r=n){let a=!!p?.contacts.live,o=!!p?.field?.running;if(N!==n||P!==r||a||o||F){if(P=r,l){let e=l.state(r);for(let t=0;t<3*l.used;t++)D[t].fromArray(e,t*4)}let s=a&&p.contacts.state(n)>0;T.wkTouch.value.set(s||o?1:0,+!!o,0,0),T.wkContact.value=o?p.field.texture:i;for(let e=0;e<4;e++)O[e][0].fromArray(p?.contacts.body??be,s?4*e:0),O[e][1].fromArray(p?.contacts.move??be,s?4*e:0),s||(O[e][1].w=0);F=s||o,e.setRenderTarget(k),e.render(j,t),N=n}return k.texture},dispose(){k.dispose(),M.geometry.dispose(),A.dispose()}}}var Te=(e,t=0,n=1)=>Math.max(t,Math.min(e,n));function Ee({field:e,bank:t,wake:n,count:r=1024,seed:i=1,flow:a=1,current:o=[0,0]}){if(!Number.isInteger(r)||r<1||r>4096||!Number.isFinite(a)||a<0||!Number.isFinite(o[0])||!Number.isFinite(o[1])||!e?.data||!t?.data)throw RangeError(`Invalid foam transport`);let s=i^3801709923,c=()=>(s=Math.imul(s,1664525)+1013904223>>>0)/4294967296,{minX:l,minZ:u,maxX:d,maxZ:f,width:p,height:m}=e,h=(d-l)/(p-1),g=(f-u)/(m-1),_=e.data,v=ge(t),y=n?.period??20,b=n?4*y/20:1,x=[],C=[],w=0;for(let t=1;t<m-1;t++)for(let n=1;n<p-1;n++){let r=t*p+n,i=r*4;if(_[i+2]<4||e.depth?.[r]===0)continue;let s=v(l+n*h,u+t*g);if(s<.009||s>.74)continue;let c=(_[i]-128)*e.range*a/127+o[0],d=(_[i+1]-128)*e.range*a/127+o[1],f=Math.hypot(c,d);f<.037||(w+=Math.min(.76,f+.07)*(_[i+2]/255)**1.55,x.push(r),C.push(w))}if(!w)return null;let T=new Float32Array(r*b*65*4),E=new Float32Array(r*4),D={},O={},k=(e,t)=>e>l&&t>u&&e<d&&t<f&&v(e,t)>.003,A=(t,r,i,s)=>{S(e,t,r,s),s.x=a*s.x+o[0],s.z=a*s.z+o[1],n&&n.perturb(t,r,i,s,!0)},j=0,M=0;for(let e=0;e<r;e++){let t=w*(e+c())/r;for(;M<C.length-1&&C[M]<t;)M++;let i=x[M],a=l+(i%p+c()-.5)*h,o=u+(Math.floor(i/p)+c()-.5)*g;if(!k(a,o))continue;let s=n?y/b:1800/Math.round(1800/(2.65+c()*2.68)),d=s/64,f=c(),m=.0065+c()**2*.028,_=j*4*b*65,v=0;for(let e=0;e<b;e++){let t=s*(e-f),n=a,r=o;for(let e=0;e<=64;e++){let i=t+d*e;if(A(n,r,i,D),T[_++]=n,T[_++]=r,T[_++]=D.x,T[_++]=D.z,e===64)break;let a=Te(Math.ceil(Math.hypot(D.x,D.z)*d/.029),1,6),o=d/a;for(let e=0;e<a;e++){e>0&&A(n,r,i+e*o,D),A(n+D.x*o*.5,r+D.z*o*.5,i+(e+.5)*o,O);let t=n+o*O.x,a=r+o*O.z;if(!k(t,a))break;n=t,r=a,v+=Math.hypot(O.x,O.z)*o}}}v<.075*b||(E.set([f,s,j,m],j*4),j++)}if(!j)return null;for(let e=2;e<j*4;e+=4)E[e]=(E[e]+.5)/j;return{paths:T.subarray(0,j*4*b*65),seeds:E.subarray(0,j*4),count:j,cycles:b}}var De=Object.fromEntries([`drSeed`,`drClock`,`drArea`,...q(`dr`)].map(e=>[e,`vec4`])),Oe=`
vec2 drPart(vec2 w,vec4 body,vec4 pace){
  if(pace.w<=.0)return w;
  vec2 d=w-body.xy;
  float r=max(length(d),.0001);
  float radius=body.z*clamp(body.w/(.3*body.z),.0,1.)*pace.w;
  float pushed=sqrt(r*r+1.12*radius*radius);
  float fade=1.-smoothstep(2.5*body.z,4.*body.z,r);
  return body.xy+d*mix(1.,pushed/r,fade);
}
vec4 drPosition(vec2 coord){
  float t=drClock.x*drSeed.y+drSeed.x;
  float age=fract(t);
  float spinSeed=.5+.5*sin(93.7*drSeed.x);
  float old=smoothstep(.22,.91,age)*step(1.5,drClock.w);
  float span=(.166+drSeed.w*6.2+.102*spinSeed)*(1.-old*(.26+.54*spinSeed));
  float phase=clamp(age+(coord.x-.5)*span*drSeed.y,.0,1.);
  float lane=fract(floor(t)/drClock.w);
  vec2 texel=vec2(lane+(.5+phase*64.)/(65.*drClock.w),drSeed.z);
  vec4 point=read_drPaths(texel,0.);
  float speed=length(point.zw);
  vec2 perp=vec2(-point.w,point.z)/max(.032,speed);
  float size=drSeed.w*(.51+.49*smoothstep(.0,.23,phase))*(1.-.33*old);
  vec2 pos=point.xy+perp*drClock.yz*((coord.y*2.-1.)*size);
  float life=smoothstep(.0,.092,age)*(1.-smoothstep(.42,.99,age));
  // Release several neighbouring trails together. A cluster retains
  // its source strength as it separates, travels and curls back.
  float born=drClock.x-age/drSeed.y;
  vec2 origin=read_drPaths(vec2(lane+.5/(65.*drClock.w),drSeed.z),0.).xy;
  float release=sin(2.984513021*born+origin.x*31.+origin.y*24.);
  float beat=sin(1.462585913*born+origin.y*49.-origin.x*13.);
  float pulse=.39+.61*smoothstep(-1.08,.87,release+.77*beat);
  float sway=sin(1.790707812*drClock.x+point.y*39.+point.x*28.);
  pos+=perp*drClock.yz*(.009*life*sway*age);
  float breakup=1.-old*(.17+.59*(.5+.5*sin(drSeed.x*136.1+born*.41887902)));
  float opacity=life*pulse*breakup*smoothstep(.028,.102,speed);
  if(drTouch.x>.5){
    vec2 world=drArea.xy+(pos*.5+vec2(.5))*drArea.zw;
    if(drTouch.z>.5){
      vec4 left=read_drContact(pos*.5+vec2(.5),0.);
      world+=left.xy*drTouch.y;
      opacity*=1.-.82*left.w;
    }
    ${Array.from({length:4},(e,t)=>`world=drPart(world,drBody`+t+`,drMove`+t+`);`).join(`
    `)}
    pos=(world-drArea.xy)/drArea.zw*2.-vec2(1.);
  }
  return vec4(pos,opacity,drSeed.x);
}
`,ke=`
vec4 drInk(vec2 coord){
  vec2 q=coord*2.-vec2(1.);
  float seed=drMask.w;
  vec2 offset=vec2(seed*1.7,seed*25.1);
  vec2 uv=coord*vec2(.389,.153)+offset;
  float tuft=read_drNoise(uv,.72).a;
  float grain=read_drNoise(uv*2.56,1.2).a;
  float taper=1.-q.x*q.x;
  float lateral=q.y+(tuft-.5)*.57;
  float body=taper-lateral*lateral*1.56;
  float rough=body*.60+1.02*(tuft-.5)+.57*(grain-.5);
  float soft=smoothstep(-.07,.83,body)*smoothstep(.0,.35,taper);
  float fringe=smoothstep(.18,.66,rough)*soft;
  vec4 cells=read_drCells(uv*.82,1.32);
  float flecks=1.-cells.r*1.35+cells.g*.86+(cells.b-.5)*.33;
  return vec4(drMask.z*vec2(fringe*flecks, .37*soft),.0,1.);
}
`;function Ae(t){let n=e=>`uniform sampler2D `+e+`; vec4 read_`+e+`(vec2 p,float m){return textureLod(`+e+`,p,m);}`;return new e({uniforms:t,vertexShader:[`attribute vec4 drSeed; varying vec4 drMask;`,...Object.keys(De).filter(e=>e!==`drSeed`).map(e=>`uniform vec4 `+e+`;`),n(`drPaths`),n(`drContact`),Oe,`void main(){vec4 pose=drPosition(uv);drMask=vec4(uv,pose.zw);gl_Position=vec4(pose.xy,0.,1.);}`].join(`
`),fragmentShader:[`varying vec4 drMask;`,n(`drNoise`),n(`drCells`),ke,`void main(){gl_FragColor=drInk(drMask.xy);}`].join(`
`)})}function je(e,l,g,_,v,y=null,b=.55){let{field:x,bank:S,flow:C,current:w}=g,T=Ee({field:x,bank:S,flow:C,current:w,wake:v,count:g.foamDrift,seed:_});if(!T)return null;let{paths:E,seeds:D,count:O,cycles:k}=T,A=x.maxX-x.minX,j=x.maxZ-x.minZ,M=g.foamDrift<=1024?1024:2048,N=Math.max(16,Math.round(M*A/Math.max(A,j))),P=Math.max(16,Math.round(M*j/Math.max(A,j))),F=new Uint16Array(E.length);for(let e=0;e<E.length;e+=4)F[e]=i.toHalfFloat((E[e]-x.minX)*2/A-1),F[e+1]=i.toHalfFloat((E[e+1]-x.minZ)*2/j-1),F[e+2]=i.toHalfFloat(E[e+2]),F[e+3]=i.toHalfFloat(E[e+3]);for(let e=1;e<D.length;e+=4)D[e]=1/D[e];let I=new o(F,65*k,O);I.type=a,I.minFilter=I.magFilter=t,I.needsUpdate=!0,I.name=`WateryJS foam paths`;let L=new h(N,P,{format:f,depthBuffer:!1,minFilter:m,magFilter:t,generateMipmaps:!0});L.texture.name=`WateryJS foam density and wake`;let R=new r(0,2/A,2/j,k),z={drClock:{value:R},drPaths:{value:I},drNoise:l.waNoise,drCells:l.waBubbles,drContact:{value:I}};for(let e of Object.keys(De))e!==`drSeed`&&e!==`drClock`&&(z[e]={value:new r});z.drArea.value.set(x.minX,x.minZ,A,j);let B=Array.from({length:4},(e,t)=>[z[`drBody`+t].value,z[`drMove`+t].value]),V=!1,H=new u(1,1,6,1),U=new c;U.setIndex(H.index),U.setAttribute(`position`,H.attributes.position),U.setAttribute(`uv`,H.attributes.uv),U.setAttribute(`drSeed`,new n(D,4)),U.instanceCount=O;let W=e?e.driftMaterial(z):Ae(z);Object.assign(W,{transparent:!0,blending:5,blendSrc:201,blendDst:201,blendEquation:100,depthWrite:!1,depthTest:!1,side:2,forceSinglePass:!0,toneMapped:!1});let G=new d(U,W);G.frustumCulled=!1,e&&(G.onBeforeRender=W.userData.sync);let K=new s;K.background=new p(0),K.add(G);let q,J;return{density:N/A,count:O,project(e,t,n,r=n){let i=!!y?.contacts.live,a=!!y?.field?.running;if(n!==q||r!==J||i||a||V){J=r;let o=i&&y.contacts.state(n)>0;z.drTouch.value.set(o||a?1:0,b,+!!a,0),z.drContact.value=a?y.field.texture:I;for(let e=0;e<4;e++)o?(B[e][0].fromArray(y.contacts.body,4*e),B[e][1].fromArray(y.contacts.move,4*e)):B[e][1].w=0;V=o||a,R.x=r%1800,e.setRenderTarget(L),e.render(K,t),q=n}return L.texture},dispose(){L.dispose(),I.dispose(),U.dispose(),W.dispose()}}}var Me=Object.fromEntries([`dsBankRect`,`dsWetEdge`,`dsArea`,`dsGrid`,`dsFlow`,`dsClock`,`dsA`,`dsB`,`dsC`,`dsD`,`dsE`,`dsF`,...q(`ds`),...Array.from({length:4},(e,t)=>`dsLast`+t)].map(e=>[e,`vec4`])),Ne={dsBank:`map`,dsPast:`colour`,dsField:`map`,dsWet:`map`,dsNoise:`map`,dsContact:`colour`},Pe=e=>Array.from({length:4},(t,n)=>e(`dsBody`+n,`dsMove`+n,`dsLast`+n)).join(``),Fe=`
float dsImpulse(vec2 p,vec4 hit){
  if(hit.z<=0.)return 0.;
  vec2 d=p-hit.xy;
  float r=dot(d,d)/(.0023+.0017*hit.z);
  return hit.z*exp(-r)*(1.-r);
}
${J(`ds`)}
float dsHeight(vec2 p,float middle){
  float wet=read_dsWet(p,0.).r;
  return mix(middle,read_dsPast(p,0.).r,smoothstep(.0,.017,wet));
}
vec4 dsStep(vec2 q){
  vec2 bottom=read_dsWet(q,0.).rg;
  float depth=bottom.r;
  if(depth<=0.)return vec4(0.);
  vec2 p=dsArea.xy+q*dsArea.zw;
  vec3 field=read_dsField(q,0.).xyz;
  vec2 velocity=dsFlow.xy+(field.xy*255.-vec2(128.))*dsFlow.z;
  // Waves travel in the undisturbed current. The flow around a hull and
  // the momentum it leaves are not divergence-free on this grid.
  if(dsTouch.x>.5){
    velocity-=${Pe((e,t)=>`dsAround(p,`+e+`,`+t+`)+`)}vec2(.0);
    if(dsTouch.z>.5)velocity-=read_dsContact(q,0.).xy;
  }
  float dt=dsClock.x;
  vec4 bank=vec4(0.);
  float coast=0.;
  float wash=0.;
  if(dsBankRect.z>.0){
    vec2 bankUV=(p-dsBankRect.xy)*dsBankRect.zw;
    vec2 sides=min(bankUV,vec2(1.)-bankUV);
    vec4 code=read_dsBank(bankUV,0.);
    bank=vec4((code.xyz*255.-vec3(128.))/127.,code.w);
    coast=(1.-smoothstep(.04,.31,bank.x))*smoothstep(-.05,.006,bank.x)*smoothstep(.0,.018,min(sides.x,sides.y));
    float phase=3.51858377*dsClock.w+7.82*bank.x+p.x*1.76-p.y*.57;
    wash=cos(phase);
    vec2 tangent=vec2(bank.z,-bank.y);
    velocity+=coast*dsWetEdge.z*(bank.yz*(.09-.13*wash)+tangent*(.09*sin(phase+p.y*5.7)));
  }
  vec2 upstream=q-velocity*dt/dsArea.zw;
  float energy=field.z*dsFlow.w*(1.-dsWetEdge.w);
  vec2 dx=vec2(dsGrid.x,.0);
  vec2 dz=vec2(.0,dsGrid.y);
  vec4 past=vec4(0.);
  float laplace=0.;
  if(dsClock.y>.5){
    float wet=read_dsWet(upstream,0.).r;
    upstream=mix(q,upstream,smoothstep(.0,.013,wet));
    past=read_dsPast(upstream,0.);
    float xx=dsHeight(upstream+dx,past.x)+dsHeight(upstream-dx,past.x)-2.*past.x;
    float zz=dsHeight(upstream+dz,past.x)+dsHeight(upstream-dz,past.x)-2.*past.x;
    laplace=xx*dsGrid.z+zz*dsGrid.w;
  }
  float c2=min(dsClock.z,depth*9.81);
  vec3 abc=vec3(dsImpulse(p,dsA),dsImpulse(p,dsB),dsImpulse(p,dsC));
  vec3 def=vec3(dsImpulse(p,dsD),dsImpulse(p,dsE),dsImpulse(p,dsF));
  float kick=dot(abc+def,vec3(1.));
  float stir=dot(abs(abc),vec3(dsA.w,dsB.w,dsC.w))+dot(abs(def),vec3(dsD.w,dsE.w,dsF.w));
  vec2 edge=min(q,vec2(1.)-q)*dsArea.zw;
  float damping=mix(.69,.981,smoothstep(.0,.27,min(edge.x,edge.y)));
  float touch=.0;
  float hull=.0;
  float entrained=.0;
  // The steady hull pressure (bow bulge, flank drawdown) is drawn
  // analytically by the surface. On this grid its Laplacian is too stiff;
  // the solver only carries the displaced volume and the waves it sheds.
  float v=(past.y+dt*c2*laplace)*damping;
  if(dsTouch.x>.5){
    vec2 departure=dsArea.xy+upstream*dsArea.zw;
    touch=${Pe((e,t,n)=>`dsSource(p,departure,`+e+`,`+t+`,`+n+`)+`)}.0;
    hull=max(max(dsInside(p,dsBody0,dsMove0),dsInside(p,dsBody1,dsMove1)),max(dsInside(p,dsBody2,dsMove2),dsInside(p,dsBody3,dsMove3)));
    touch=max(touch*dsTouch.y,-.35*depth);
    if(dsTouch.z>.5)entrained=read_dsContact(q,0.).z;
  }
  float h=(past.x+v*dt-.043*kick+touch)*damping;
  float jet=read_dsNoise(p*.63-vec2(.0,dsClock.w*.19),0.).a;
  float air=clamp((energy-.14)*1.32,.0,1.)*smoothstep(.31,.77,jet);
  // Entrained air stays below saturation, so the surface shader breaks
  // it into lace and bubbles instead of an opaque white blanket.
  air=max(air,min(.7,entrained*(.62+.38*jet)));
  float foam=max(past.z*exp(-dt*1.67),air)+.48*abs(kick);
  if(coast>.0){
    float receive=smoothstep(.16,.88,jet+.19*bank.w);
    float swash=clamp(.11+bank.w*.62+dsWetEdge.y*.49+.2*max(.0,wash),.0,.91);
    float source=coast*swash*receive*min(1.,dsWetEdge.x);
    if(dsWetEdge.w>.5)source*=.48*(1.-smoothstep(.02,.086,bank.x));
    foam=max(foam,max(past.z*exp(-dt*(1.34-coast*.88)),source));
  }
  float settled=0.;
  if(dsClock.y>.5){
    // Near-bottom turbidity travels more slowly than surface foam.
    settled=read_dsPast(mix(q,upstream,.51),.0).w*exp(-dt*(.49+.049/max(.032,depth)));
  }
  float mud=settled+(.99*stir+2.*abs(touch)*bottom.g)*(1.-smoothstep(.23,.94,depth));
  foam*=1.-hull;
  return vec4(clamp(h,-.12,.12),clamp(v,-3.,3.),min(foam,1.),min(mud,1.));
}
`;function Ie(n,i,o,c,l,f=null,p=.62){let{minX:m,minZ:g,maxX:_,maxZ:v,range:y}=c,b=_-m,x=v-g,S=Math.max(8,Math.round(l*b/Math.max(b,x))),C=Math.max(8,Math.round(l*x/Math.max(b,x))),w=(S/b)**2,T=(C/x)**2,E=1/60,D=Math.min(1.44,.85/(E*E*(w+T))),O=[0,1].map(()=>new h(S,C,{type:a,minFilter:t,magFilter:t,depthBuffer:!1,generateMipmaps:!1})),k={dsBank:i.waBank,dsPast:{value:O[0].texture},dsField:i.waField,dsWet:{value:o},dsNoise:i.waNoise,dsContact:{value:o}};for(let e of Object.keys(Me))k[e]={value:new r};let A=Array.from({length:4},(e,t)=>[k[`dsBody`+t].value,k[`dsMove`+t].value,k[`dsLast`+t].value]);k.dsArea.value.set(m,g,b,x),k.dsGrid.value.set(1/S,1/C,w,T);let j=[`dsA`,`dsB`,`dsC`,`dsD`,`dsE`,`dsF`].map(e=>k[e].value),M=new s,N=n?n.createStep(k):new e({uniforms:k,depthWrite:!1,depthTest:!1,vertexShader:Y,fragmentShader:[`varying vec2 waCoord;`,...Object.keys(Me).map(e=>`uniform vec4 `+e+`;`),...Object.keys(Ne).map(e=>`uniform sampler2D `+e+`; vec4 read_`+e+`(vec2 q,float m){return textureLod(`+e+`,q,m);}`),Fe,`void main(){gl_FragColor=dsStep(waCoord);}`].join(`
`)}),P=new d(new u(2,2),N);P.frustumCulled=!1,n&&(P.onBeforeRender=N.userData.sync),M.add(P);let F,I=0,L=0;return{advance(e,t,n,r,a){let s=Math.floor(n*60+1e-6),c=F===void 0||s<F||s-F>6,l=c?s:Math.max(F+1,s-2);k.dsBankRect.value.copy(i.waBankBounds.value),k.dsWetEdge.value.set(a.bank?a.shoreFoam:0,a.wind,a.runup,Number((a.foamDrift>0||!!a.field?.stoneFlow)&&!a.sheet&&!!a.bank)),k.dsFlow.value.set(...a.current,y*a.flow/127,a.flow);let u=f?.field?.running?f.field.texture:null;k.dsContact.value=u??o;for(let n=l;n<=s;n++){k.dsClock.value.set(E,+!c,D,n%6e3/60);let i=f?.contacts.live?f.contacts.state(n/60,E):0;k.dsTouch.value.set(i||u?1:0,p,+!!u,0);for(let e=0;e<4;e++)i?(A[e][0].fromArray(f.contacts.body,4*e),A[e][1].fromArray(f.contacts.move,4*e),A[e][2].fromArray(f.contacts.past,4*e)):A[e][1].w=0;for(let e=0;e<j.length;e++){let t=r[e],i=Math.ceil(t.time*60-1e-6),a=i<=n&&i>=(c?n:F-1)&&!t.applied;j[e].set(t.x,t.z,a?t.strength:0,a?t.silt??1:0),a&&(t.applied=!0)}k.dsPast.value=O[I].texture,I=1-I,e.setRenderTarget(O[I]),e.render(M,t),F=n,L++}i.waHistory.value=O[I].texture,i.waDynamics.value.set(1/S,1/C,S/b,C/x)},clear(){F=void 0},get stats(){return{width:S,height:C,steps:L,bytes:S*C*16}},dispose(){for(let e of O)e.dispose();N.dispose(),P.geometry.dispose(),o.dispose()}}}var Le={...k,...M,waSun:`vec4`,waBandC:`vec4`,waPool:`vec4`},Re=A,ze=j+N+`
vec2 waBend(vec2 p,vec2 flow){
  vec4 weather=waLocalWeather(p);
  float wind=weather.x;
  float agitation=weather.y+weather.z*.34+.47*smoothstep(.22,1.14,length(flow));
  vec2 slope=waWindBand(p-waSolar.zw,waLightA,waTiles.x,.0,waTurnA).xy*(.26+.57*wind);
  slope+=waLightRipples(p,flow,.21).xy*(.49+.76*agitation);
  if(waTiles.z>.0)slope+=waSample(p+waSolar.zw*.13+waGrain.xy,waLightC,waTiles.z,.72).xy*(.086+.12*agitation);
  if(waDynamics.x>.0){
    vec2 uv=(p-waBounds.xy)*waBounds.zw;
    vec2 edge=min(uv,vec2(1.)-uv);
    vec2 dx=vec2(waDynamics.x,.0);
    vec2 dz=vec2(.0,waDynamics.y);
    float x=read_waHistory(uv+dx,.0).x-read_waHistory(uv-dx,.0).x;
    float z=read_waHistory(uv+dz,.0).x-read_waHistory(uv-dz,.0).x;
    slope+=vec2(x,z)*(.5*waDynamics.zw)*smoothstep(.0,.04,min(edge.x,edge.y));
  }
  vec3 n=normalize(vec3(-slope.x*waOpt.y,1.,-slope.y*waOpt.y));
  vec3 ray=refract(-waSun.xyz,n,.7501875);
  return ray.xz/max(.38,-ray.y);
}
vec4 waLightField(vec2 uv){
  vec2 p=waPool.xy+uv/waPool.z;
  float h=max(.016,.85*waPool.w);
  vec2 flow=waSite(p).xy;
  vec2 ax=waBend(p+vec2(h,.0),flow);
  vec2 bx=waBend(p-vec2(h,.0),flow);
  vec2 az=waBend(p+vec2(.0,h),flow);
  vec2 bz=waBend(p-vec2(.0,h),flow);
  vec2 x=(ax-bx)*(.5/h);
  vec2 z=(az-bz)*(.5/h);
  vec3 base=refract(-waSun.xyz,vec3(.0,1.,.0),.7501875);
  vec2 offset=(ax+bx+az+bz)*.25-base.xz/max(.38,-base.y);
  return vec4(offset,x.x+z.y,x.x*z.y-x.y*z.x);
}
`;function Be(n,r){let i=new h(1,1,{type:a,minFilter:t,magFilter:t,depthBuffer:!1});i.texture.name=`WateryJS refracted sun rays`;let o=n?n.createLightPass(r):new e({uniforms:r,depthWrite:!1,depthTest:!1,vertexShader:Y,toneMapped:!1,fragmentShader:[`varying vec2 waCoord;`,...Object.keys(Le).map(e=>`uniform vec4 `+e+`;`),...Object.entries(Re).map(([e,t])=>t===`array`?`uniform highp sampler2DArray `+e+`; vec4 read_`+e+`(vec2 q,float i,float m){return textureLod(`+e+`,vec3(q,i),m);}`:`uniform highp sampler2D `+e+`; vec4 read_`+e+`(vec2 q,float m){return textureLod(`+e+`,q,m);}`),ze,`void main(){gl_FragColor=waLightField(waCoord);}`].join(`
`)}),c=new s,l=new d(new u(2,2),o);l.frustumCulled=!1,n&&(l.onBeforeRender=o.userData.sync),c.add(l);let f,p,m;return{invalidate(){f=void 0},project(e,t,n,a){let o=5.76/a,s=r.waEye.value,l=(Math.round(s.x/o)-a*.5)*o,u=(Math.round(s.z/o)-a*.5)*o;return r.waPool.value.set(l,u,1/5.76,o),(n!==f||p!==l||m!==u||i.width!==a)&&(i.setSize(a,a),e.setRenderTarget(i),e.render(c,t),f=n,p=l,m=u),i.texture},dispose(){l.geometry.dispose(),o.dispose(),i.dispose()}}}export{O as A,oe as C,k as D,A as E,x as M,S as N,D as O,ee as S,P as T,se as _,Ne as a,ie as b,De as c,xe as d,me as f,ce as g,pe as h,Ie as i,C as j,E as k,we as l,le as m,Re as n,Me as o,ve as p,Le as r,je as s,Be as t,Se as u,Y as v,I as w,te as x,ae as y};