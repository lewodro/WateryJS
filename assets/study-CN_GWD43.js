const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./wgsl-x3z7udFz.js","./preload-helper-HclGiUj8.js"])))=>i.map(i=>d[i]);
import{d as e,f as t,l as n,n as r,p as i,t as a,u as o}from"./solver-CyUxpUMe.js";import{n as s,t as c}from"./waves-CulksS8Y.js";import{n as l,t as u}from"./splash-DiPj1JJk.js";import{B as d,Co as f,Dr as p,Fo as m,Fs as h,Gi as g,Ht as _,Is as v,It as y,Nn as b,Pn as x,Ps as S,Pt as C,R as w,So as T,Ts as E,V as D,Wt as O,Zi as k,Zr as A,ba as j,bo as M,do as N,et as P,jn as F,jr as I,lo as ee,oi as L,pn as R}from"./three.core-BkCwB-2w.js";import{n as te,t as ne}from"./microstructure-DpWbTdMt.js";import{t as z}from"./column-CTqqd2q6.js";import{t as re}from"./preload-helper-HclGiUj8.js";var B=Array.from({length:16},(e,t)=>`swStone`+t),ie=Object.fromEntries([`swEye`,`swRight`,`swUp`,`swBack`,`swLens`,`swClip`,`swSun`,`swSunColor`,`swSkyA`,`swSkyB`,`swHemiSky`,`swHemiGround`,`swDomain`,`swGrid`,`swFar`,`swWater`,...B].map(e=>[e,`vec4`])),ae={swColor:`colour`,swDepth:`depth`,swFlow:`map`,swMem:`map`,swCoord:`map`,swFarWave:`map`,swNoise:`map`,swGrain:`map`,swCaps:`map`},oe=`
${z}
float swSat(float x){return clamp(x,0.,1.);}
float swLinear(float d){return swClip.x/((1.-d)+d*(swClip.x/swClip.y));}
vec3 swRayAt(vec2 uv){
  vec2 s=(uv-swLens.zw)/swLens.xy;
  return swRight.xyz*s.x+swUp.xyz*s.y-swBack.xyz;
}
vec2 swProject(vec3 p){
  vec3 d=p-swEye.xyz;
  float z=max(.0001,-dot(d,swBack.xyz));
  return swLens.zw+swLens.xy*vec2(dot(d,swRight.xyz),dot(d,swUp.xyz))/z;
}
float swViewZ(vec3 p){return -dot(p-swEye.xyz,swBack.xyz);}
vec3 swPos(vec2 uv){return swEye.xyz+swRayAt(uv)*swLinear(read_swDepth(uv));}

vec3 swSky(vec3 d){
  float y=clamp(d.y,-.3,1.);
  vec3 c=mix(swSkyA.rgb,swSkyB.rgb,pow(swSat(y),.45));
  c=mix(c,swSkyA.rgb*vec3(.9,.92,.93),swSat(-y*4.));
  float mu=swSat(dot(d,swSun.xyz));
  float mu2=mu*mu;
  float mu8=mu2*mu2*mu2*mu2;
  c+=swSunColor.rgb*(.12*mu8+.5*pow(mu,90.));
  return c;
}

float swValue(vec2 p){return read_swNoise((p+.5)*.00390625,0.).r;}
vec4 swDetail(vec2 p,float fp){
  return read_swGrain(p,max(0.,log2(max(.0001,fp)*256.)));
}

// Two alternating advected charts carry material through the changing
// velocity field. Use the same coordinates for raft breakup and air caps.
vec2 swFoamWarp(vec2 X,float fp){
  vec4 raft=swDetail(X*.47,fp*.47);
  return X+vec2(raft.x-.5,raft.y-.5)*.009;
}
// Raft, island and dust density, with the island pores in w.
vec4 swFoamScales(vec2 X,float fp){
  vec2 U=swFoamWarp(X,fp);
  vec2 across=vec2(.76*U.x+.65*U.y,.76*U.y-.65*U.x);
  vec4 raft=swDetail(X*.47,fp*.47);
  vec4 islands=swDetail(across*1.52,fp*1.52);
  vec4 dust=swDetail(across*6.48,fp*6.48);
  return vec4(raft.b,islands.b,dust.b,.43*islands.a+.57*dust.a);
}
vec4 swFoamCaps(vec2 X,float fp){
  return read_swCaps(swFoamWarp(X,fp)*2.35,max(0.,log2(max(.00001,fp)*1105.)));
}
vec4 swFoamCover(vec4 s,vec4 caps,float dens){
  float patches=.49*s.x+.32*s.y+.19*s.z;
  float thick=clamp(dens,0.,1.4);
  float gaps=(patches-.5)*1.59+.12*(s.w-.43);
  float rafts=smoothstep(.22,.62,thick+gaps);
  float thin=smoothstep(.045,.275,thick);
  float pore=caps.x*(1.-.42*smoothstep(.51,1.42,thick))*(.49+.66*s.x);
  float ends=(1.-rafts)*smoothstep(.42,.88,s.w+gaps);
  float cover=thin*(rafts*clamp(.65+.25*thick+.14*(s.w-.42)-.86*pore,0.,1.)+.38*ends);
  float relief=.728+.39*patches+.31*(caps.y-caps.z)-.22*caps.x;
  return vec4(swSat(cover),relief,caps.y*thin,patches);
}
vec4 swFoamPattern(vec2 X,float dens,float fp){
  return swFoamCover(swFoamScales(X,fp),swFoamCaps(X,fp),dens);
}
// Hand over between the charts in the structure, before any threshold.
// Rafts then close and open in place of a double exposure. Dividing by the
// norm of the weights keeps the contrast of two independent samples, so
// the coverage does not breathe with the cycle.
vec4 swBubbles(vec2 p,vec4 co,float density,float fp){
  vec2 A=p+vec2(co.x,co.y);
  vec2 B=p+vec2(co.z,co.w)+vec2(.917,2.185);
  float wa=swGrid.y;
  float wb=1.-wa;
  float norm=1./sqrt(wa*wa+wb*wb);
  vec4 mean=vec4(.5,.5,.5,.446);
  vec4 s=mean+((swFoamScales(A,fp)-mean)*wa+(swFoamScales(B,fp)-mean)*wb)*norm;
  vec4 centre=vec4(.28,.231,.231,.569);
  vec4 caps=clamp(centre+((swFoamCaps(A,fp)-centre)*wa+(swFoamCaps(B,fp)-centre)*wb)*norm,vec4(0.),vec4(1.));
  return swFoamCover(s,caps,density);
}

// Sum of short capillary-gravity waves: slope (xy) and Laplacian (z).
vec3 swWave(vec2 X,float t,vec2 dir,float len,float phase){
  float k=6.2831853/len;
  float om=sqrt(9.81*k+.0000743*k*k*k);
  float s=dot(dir,X)*k-om*t+phase;
  float a=.055/k;
  return vec3(dir*(a*k*cos(s)),-a*k*k*sin(s));
}
vec3 swRipples(vec2 X,float t,float size,float fp){
  vec3 r=vec3(0.);
  float l=size;
  r+=swWave(X,t,vec2(.81,.59),l,.3)*(1.-smoothstep(l*.12,l*.4,fp));
  l=size*.71;
  r+=swWave(X,t,vec2(-.45,.89),l,1.7)*(1.-smoothstep(l*.12,l*.4,fp));
  l=size*.53;
  r+=swWave(X,t,vec2(.97,-.24),l,4.1)*(1.-smoothstep(l*.12,l*.4,fp));
  l=size*.41;
  r+=swWave(X,t,vec2(.2,.98),l,2.6)*(1.-smoothstep(l*.12,l*.4,fp));
  l=size*.31;
  r+=swWave(X,t,vec2(-.88,.47),l,5.3)*(1.-smoothstep(l*.12,l*.4,fp));
  l=size*.23;
  r+=swWave(X,t,vec2(.6,-.8),l,.9)*(1.-smoothstep(l*.12,l*.4,fp));
  return r;
}

float swInside(vec2 xz){
  vec2 q=(xz-swDomain.xy)*swDomain.zw;
  float mx=min(q.x,1.-q.x)/swDomain.z;
  float mz=xz.y-swDomain.y;
  float top=(1.-q.y)/swDomain.w;
  return swSat(min(min(mx/.25,mz/.55),top/.2));
}
float swFarEta(vec2 xz){
  vec2 q=vec2((xz.x-swFar.x)*swFar.y,(swFar.w-xz.y)*swFar.z);
  return swGrid.w+read_swFarWave(q,0.).r*(1.-smoothstep(.85,1.,q.y));
}
// Quadratic B-spline over the solver cells. Straight interpolation lets a
// front race through the thin part of a cell, then wait for the next one
// to fill. A pair of cells costs one filtered tap, so 3x3 cells cost four.
vec4 swTaps(vec2 q){
  vec2 texel=swGrid.x*swDomain.zw;
  vec2 g=q/texel;
  vec2 c=floor(g);
  vec2 f=g-c;
  vec2 far=.5*f*f;
  vec2 mid=.5+f-f*f;
  return vec4((c-.5+mid/(1.-far))*texel,(c+1.5)*texel);
}
vec2 swTapShare(vec2 q){
  vec2 g=q/(swGrid.x*swDomain.zw);
  vec2 f=g-floor(g);
  return .5*f*f;
}
vec4 swSmoothFlow(vec2 q){
  vec4 t=swTaps(q);
  vec2 s=swTapShare(q);
  return mix(mix(read_swFlow(t.xy,0.),read_swFlow(t.zy,0.),s.x),mix(read_swFlow(t.xw,0.),read_swFlow(t.zw,0.),s.x),s.y);
}
vec4 swSmoothMem(vec2 q){
  vec4 t=swTaps(q);
  vec2 s=swTapShare(q);
  return mix(mix(read_swMem(t.xy,0.),read_swMem(t.zy,0.),s.x),mix(read_swMem(t.xw,0.),read_swMem(t.zw,0.),s.x),s.y);
}
vec4 swSmoothCoord(vec2 q){
  vec4 t=swTaps(q);
  vec2 s=swTapShare(q);
  return mix(mix(read_swCoord(t.xy,0.),read_swCoord(t.zy,0.),s.x),mix(read_swCoord(t.xw,0.),read_swCoord(t.zw,0.),s.x),s.y);
}
// Film thickness at its edge. The root of the depth rises steadily while a
// cell fills, so its spline gives the edge an even speed.
float swFilm(vec2 q){
  vec2 texel=swGrid.x*swDomain.zw;
  vec2 g=q/texel;
  vec2 c=floor(g);
  vec2 f=g-c;
  vec3 wx=vec3(.5*(1.-f.x)*(1.-f.x),.5+f.x-f.x*f.x,.5*f.x*f.x);
  vec3 wy=vec3(.5*(1.-f.y)*(1.-f.y),.5+f.y-f.y*f.y,.5*f.y*f.y);
  vec2 o=c+.5;
  vec3 a=sqrt(max(vec3(0.),vec3(read_swFlow((o+vec2(-1.,-1.))*texel,0.).y,read_swFlow((o+vec2(0.,-1.))*texel,0.).y,read_swFlow((o+vec2(1.,-1.))*texel,0.).y)));
  vec3 b=sqrt(max(vec3(0.),vec3(read_swFlow((o+vec2(-1.,0.))*texel,0.).y,read_swFlow(o*texel,0.).y,read_swFlow((o+vec2(1.,0.))*texel,0.).y)));
  vec3 d=sqrt(max(vec3(0.),vec3(read_swFlow((o+vec2(-1.,1.))*texel,0.).y,read_swFlow((o+vec2(0.,1.))*texel,0.).y,read_swFlow((o+vec2(1.,1.))*texel,0.).y)));
  float e=dot(wy,vec3(dot(a,wx),dot(b,wx),dot(d,wx)));
  return e*e;
}
float swSurface(vec2 xz){
  float wgt=swInside(xz);
  float far=swFarEta(xz);
  if(wgt<=0.){
    return far;
  }
  float sim=swSmoothFlow((xz-swDomain.xy)*swDomain.zw).r;
  return mix(far,sim,wgt);
}

// First crossing of the view ray into water, before the opaque hit.
vec2 swTrace(vec3 V,float tEnd){
  float hi=swGrid.w+.62;
  float lo=swGrid.w-.45;
  float ey=swEye.y;
  if(V.y>-.00001&&ey>hi){
    return vec2(-1.,0.);
  }
  float t0=0.;
  if(ey>hi){
    t0=(ey-hi)/(-V.y);
  }
  float t1=tEnd;
  if(V.y<0.){
    t1=min(t1,(ey-lo)/(-V.y));
  }
  if(t1<=t0){
    return vec2(-1.,0.);
  }
  float span=t1-t0;
  float farness=smoothstep(6.,60.,span);
  float steps=10.+floor(18.*smoothstep(.6,6.,span));
  float prev=t0;
  float found=-1.;
  for(int i=1;i<=28;i++){
    if(float(i)>steps){break;}
    float f=float(i)/steps;
    float tt=t0+span*mix(f,f*f,farness);
    vec3 p=swEye.xyz+V*tt;
    if(p.y<swSurface(vec2(p.x,p.z))){
      found=tt;
      break;
    }
    prev=tt;
  }
  if(found<0.){
    return vec2(-1.,0.);
  }
  float a=prev;
  float b=found;
  for(int k=0;k<7;k++){
    float m=.5*(a+b);
    vec3 p=swEye.xyz+V*m;
    if(p.y<swSurface(vec2(p.x,p.z))){
      b=m;
    }else{
      a=m;
    }
  }
  return vec2(b,1.);
}

// Analytic sun occlusion and reflection hits by the near stones.
float swBlock(vec3 P,vec3 dir,vec4 S){
  if(S.w<=0.){
    return 0.;
  }
  vec3 d=S.xyz-P;
  float a=dot(d,dir);
  if(a<=0.||length(d)<S.w*1.02){
    return 0.;
  }
  float m=length(d-dir*a);
  return 1.-smoothstep(S.w*.78,S.w*1.05+a*.01,m);
}
float swStones(vec3 P,vec3 dir){
  float s=0.;
${(e=>B.map(e).join(`
`))(e=>`  s=max(s,swBlock(P,dir,${e}));`)}
  return s;
}

vec3 swAmbient(vec3 n){
  return mix(swHemiGround.rgb,swHemiSky.rgb,.5+.5*n.y)*swHemiSky.w;
}
float swSpecular(vec3 N,vec3 V,float a){
  vec3 H=normalize(swSun.xyz-V);
  float nh=swSat(dot(N,H));
  float a2=a*a;
  float dd=nh*nh*(a2-1.)+1.;
  float D=a2/(3.14159*dd*dd);
  float nl=swSat(dot(N,swSun.xyz));
  float nv=max(.12,dot(N,-V));
  return min(D*nl*.25/(nv*.5+.5),40.);
}
vec3 swFoamLight(vec3 N,float vis){
  float wrap=swSat(dot(N,swSun.xyz)*.55+.45);
  vec3 sun=swSunColor.rgb*swSun.w*wrap*vis;
  return vec3(.84,.85,.84)*(sun+swAmbient(N))*.3183;
}
vec3 swBody(vec3 silt,vec3 cdom){
  vec3 sc=silt+vec3(.035,.05,.055);
  vec3 alb=sc/(sc+lakeAbsorption+cdom+.015);
  vec3 e=swSunColor.rgb*swSun.w*max(.15,swSun.y)*.8+swAmbient(vec3(0.,1.,0.))*3.14159;
  return e*alb*vec3(.035,.076,.083);
}

vec3 swScene(vec2 uv,float z){
  vec3 c=read_swColor(uv,0.).rgb;
  vec2 px=swClip.zw;
  float zl=swLinear(read_swDepth(uv-vec2(px.x,0.)));
  float zr=swLinear(read_swDepth(uv+vec2(px.x,0.)));
  float zd=swLinear(read_swDepth(uv-vec2(0.,px.y)));
  float zu=swLinear(read_swDepth(uv+vec2(0.,px.y)));
  float edge=max(max(abs(zl-z),abs(zr-z)),max(abs(zd-z),abs(zu-z)))/z;
  float e=smoothstep(.015,.07,edge);
  if(e<=0.){
    return c;
  }
  vec3 s=read_swColor(uv+vec2(px.x*.7,0.),0.).rgb+read_swColor(uv-vec2(px.x*.7,0.),0.).rgb+
    read_swColor(uv+vec2(0.,px.y*.7),0.).rgb+read_swColor(uv-vec2(0.,px.y*.7),0.).rgb;
  return mix(c,s*.25,e*.55);
}
vec3 swNormal(vec2 uv,vec3 G,vec3 V){
  vec2 px=swClip.zw;
  vec3 pr=swPos(uv+vec2(px.x,0.));
  vec3 pl=swPos(uv-vec2(px.x,0.));
  vec3 pu=swPos(uv+vec2(0.,px.y));
  vec3 pd=swPos(uv-vec2(0.,px.y));
  vec3 ax=pr-G;
  if(length(G-pl)<length(ax)){
    ax=G-pl;
  }
  vec3 ay=pu-G;
  if(length(G-pd)<length(ay)){
    ay=G-pd;
  }
  vec3 n=normalize(cross(ax,ay)+vec3(0.,.000001,0.));
  if(dot(n,V)>0.){
    n=-n;
  }
  return n;
}

// Opaque ground: wet darkening, glassy sheen after the backwash, stranded foam.
vec3 swGround(vec3 base,vec3 G,vec3 V,vec3 Ng,float fp,float vis){
  float inside=swInside(vec2(G.x,G.z));
  vec2 q=(vec2(G.x,G.z)-swDomain.xy)*swDomain.zw;
  vec4 mem=swSmoothMem(q)*inside;
  vec4 hydraulics=swSmoothFlow(q);
  float above=G.y-hydraulics.x+hydraulics.y;
  float lift=smoothstep(.024,.043,above)*inside;
  float wetStone=1.-smoothstep(mem.w-.004,mem.w+.01,G.y);
  float wetIn=mix(mem.y,max(wetStone*.85,mem.y*.4),lift);
  float splash=(1.-smoothstep(swGrid.w+.02,swGrid.w+.5,G.y))*.85;
  float W=mix(splash,wetIn,inside);
  float gloss=mem.z*(1.-.6*lift);
  vec2 groundXZ=vec2(G.x,G.z);
  vec4 wetDetail=swDetail(groundXZ*1.22,fp*1.22);
  W=swSat(W+.16*(wetDetail.b-.5)*W);
  vec3 c=base*mix(vec3(1.),vec3(.42,.415,.41),W);
  // Raised foam edge self-shadows the thin sheet beyond the moving front.
  vec2 towards=vec2(swSun.x,swSun.z)*.035*swDomain.zw;
  vec4 up=read_swFlow(q+towards,0.);
  float lip=smoothstep(.002,.026,up.x-G.y)*smoothstep(.001,.02,up.y);
  c*=1.-.48*lip*inside*(1.-smoothstep(.002,.014,hydraulics.y));
  float cosv=max(.03,dot(Ng,-V));
  float fr=waterFresnel(cosv);
  vec3 R0=reflect(V,Ng);
  vec3 R=vec3(R0.x,abs(R0.y),R0.z);
  vec3 env=swSky(R)*(1.-.72*swStones(G,R));
  c+=env*fr*(.35*W*W+.78*gloss);
  float rough=mix(.32,.07,gloss);
  c+=swSunColor.rgb*swSun.w*swSpecular(Ng,V,rough)*fr*(.25*W*W+.74*gloss)*vis;
  float F=mem.x;
  if(F>.045&&hydraulics.y<.009){
    float stranded=1.-smoothstep(.001,.009,hydraulics.y);
    vec4 fa=swFoamPattern(groundXZ,F*swWater.y*.56,fp);
    vec3 fl=swFoamLight(Ng,vis);
    c=mix(c,fl*fa.y,fa.x*.81*stranded*(1.-lift)*smoothstep(.52,.9,Ng.y));
  }
  return c;
}

vec3 swShade(vec2 uv){
  vec3 ray=swRayAt(uv);
  float rl=length(ray);
  vec3 V=ray/rl;
  float depth=read_swDepth(uv);
  bool sky=depth>.9999995;
  float vz=swLinear(depth);
  if(sky){
    vz=swClip.y*4.;
  }
  vec3 G=swEye.xyz+ray*vz;
  float tG=vz*rl;
  float fpp=swSunColor.w;
  vec3 col=swSky(V);
  vec3 Ng=vec3(0.,1.,0.);
  float visG=1.;
  if(!sky){
    Ng=swNormal(uv,G,V);
    visG=1.-swStones(G,swSun.xyz);
    float fpG=tG*fpp/max(.15,abs(dot(Ng,V)));
    col=swGround(swScene(uv,vz),G,V,Ng,fpG,visG);
  }
  vec2 tr=swTrace(V,tG);
  float dist=tG;
  if(tr.y>.5){
    vec3 P=swEye.xyz+V*tr.x;
    dist=tr.x;
    vec2 xz=vec2(P.x,P.z);
    float inside=swInside(xz);
    vec2 q=(xz-swDomain.xy)*swDomain.zw;
    vec4 flow=swSmoothFlow(q);
    vec4 mem=swSmoothMem(q);
    vec4 co=swSmoothCoord(q);
    vec2 vel=vec2(flow.z,flow.w)*inside;
    float F=mem.x*inside;
    vec2 X=xz+mix(vec2(co.z,co.w),vec2(co.x,co.y),swGrid.y)*inside;
    float fp=tr.x*fpp/max(.08,-V.y);
    float e=max(swGrid.x*.7,tr.x*.01);
    float s1=swSurface(xz+vec2(e,0.));
    float s2=swSurface(xz-vec2(e,0.));
    float s3=swSurface(xz+vec2(0.,e));
    float s4=swSurface(xz-vec2(0.,e));
    float s0=swSurface(xz);
    vec2 slope=vec2(s1-s2,s3-s4)/(2.*e);
    float sl=length(slope);
    if(sl>.4){
      slope*=.4/sl;
    }
    float waterDepth=8.;
    if(!sky){
      waterDepth=max(0.,P.y-G.y);
    }
    float speed=length(vel);
    // Viscosity damps capillary ripples in a film of a few millimetres;
    // the wave field is patchy, never a regular grating.
    float turb=(.18+speed*.29+F*.19)*smoothstep(.002,.03,waterDepth)*(.35+.9*swValue(X*2.7+vec2(swEye.w*.21,3.)));
    vec4 fine=swDetail(xz*.68-vec2(.024,.043)*swEye.w,fp*.68);
    vec4 chop=swDetail(vec2(.8*xz.x+.6*xz.y,.8*xz.y-.6*xz.x)*.27+vec2(.019,-.05)*swEye.w,fp*.27);
    vec3 nearR=swRipples(xz,swEye.w*.28,.69,fp)*.32*min(turb,1.3)*swWater.z;
    nearR+=vec3((vec2(fine.x,fine.y)-.5)*.092+(vec2(chop.x,chop.y)-.5)*.145,0.)*swWater.z*smoothstep(.002,.054,waterDepth);
    vec3 farR=swRipples(xz*.5+vec2(swEye.w*.05,0.),swEye.w*.48,2.4,fp*.5)*.64;
    farR+=vec3((vec2(chop.x,chop.y)-.5)*.19,0.);
    // The shallow spectrum keeps definition out to the edge of the
    // simulated cove. Vary direction over the swell to avoid parallel bands.
    vec4 breeze=swDetail(vec2(xz.x+.14*chop.x,xz.y*.56)-vec2(.014,.019)*swEye.w,.79*fp);
    vec3 rip=mix(farR,nearR,inside);
    vec2 gust=vec2(breeze.x-.5,breeze.y-.5);
    rip+=vec3(gust*.12+(vec2(fine.x,fine.y)-.5)*.043,0.)*smoothstep(.085,.44,waterDepth)*swWater.z;
    slope+=vec2(rip.x,rip.y);
    vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
    float cosv=max(.02,dot(N,-V));
    float fr=waterFresnel(cosv);
    float vis=1.-swStones(P,swSun.xyz);
    // Refraction to the bed, rejected where the sample lies in front of the film.
    vec3 T=refract(V,N,.7502);
    float drop=max(.0004,waterDepth);
    vec3 B=P+T*(drop/max(.22,-T.y));
    vec2 ub=swProject(B);
    float db=read_swDepth(ub);
    float ok=step(swViewZ(P)-.005,swLinear(db))*step(.001,ub.x)*step(ub.x,.999)*step(.001,ub.y)*step(ub.y,.999);
    vec2 us=mix(uv,ub,ok);
    float bedSky=step(.9999995,read_swDepth(us));
    vec3 bed=read_swColor(us,0.).rgb*vec3(.45,.46,.48)*(1.-bedSky);
    // Caustics: focusing by the surface curvature over the bed depth.
    vec3 Ls=refract(-swSun.xyz,vec3(0.,1.,0.),.7502);
    float lap=rip.z+(s1+s2+s3+s4-4.*s0)/(e*e)*.26;
    float focus=1./max(.28,1.+.25*drop*lap*swWater.w);
    float caustic=clamp(focus-1.,-.55,2.2)*smoothstep(.002,.025,drop)*(1.-smoothstep(.8,3.,drop));
    // Foam above the bed throws small shadows along the refracted sun.
    vec2 entry=xz-vec2(Ls.x,Ls.z)*(drop/max(.3,-Ls.y));
    vec2 qe=(entry-swDomain.xy)*swDomain.zw;
    float shade=swSat(read_swMem(qe,0.).x*swInside(entry)*(.55+.6*swValue(entry*30.)));
    // A broad caustic caul in the clear shallows. Its footprint grows
    // with distance, and suspended foam attenuates the focused sunlight.
    vec4 fold=swDetail(entry*.57+vec2(-.011,.019)*swEye.w,fp*.57);
    vec4 fold2=swDetail(entry*.48+vec2(.017,-.008)*swEye.w+vec2(fold.x,fold.y)*.055,fp*.48);
    float caul=abs(fold.b+fold2.b-.995);
    float lines=(1.-smoothstep(.009,.058,caul))*.47-.075;
    caustic+=lines*smoothstep(.09,.4,drop)*(1.-smoothstep(1.,2.,drop))*(1.-smoothstep(.005,.025,fp));
    bed*=(1.+caustic*vis)*(1.-.5*shade);
    float path=length(B-P);
    float incoming=drop/max(.3,-Ls.y);
    float stir=swSat(speed*.55+F*.6);
    // Suspended sand scatters; dissolved and living matter absorb blue, which
    // turns the deeper water of the cove green-teal over the pale bed.
    vec3 silt=vec3(.52,.63,.64)*(swWater.x*(.17+.85*stir)*smoothstep(0.,.04,drop)+.08);
    vec3 cdom=vec3(.78,.21,.115)+vec3(.03,.07,.26)*swWater.x;
    vec3 under=waterColumnLight(bed,swBody(silt,cdom),silt+cdom,path,incoming,drop);
    vec3 R0=reflect(V,N);
    vec3 R=vec3(R0.x,abs(R0.y)+.002,R0.z);
    vec3 refl=swSky(normalize(R));
    refl=mix(refl,refl*.12,swStones(P,normalize(R)));
    float rough=.045+.08*min(1.,turb)*inside+.03*(1.-inside)+min(.25,fp*.6);
    vec3 spec=swSunColor.rgb*swSun.w*swSpecular(N,V,rough)*fr*vis;
    vec3 water=under*(1.-fr)+refl*fr+spec;
    // Foam, carried by the flow.
    if(F>.045){
      float froth=F*swWater.y*(1.-.79*smoothstep(.055,.218,flow.y));
      // Include the distance travelled during a short shutter interval
      // in the footprint. A fast sheet carries rafts, not strobing pores.
      float shutter=min(.018,speed*.006);
      vec4 fa=swBubbles(xz,co,froth,sqrt(fp*fp+shutter*shutter));
      vec3 fl=swFoamLight(N,vis);
      float cover=fa.x*smoothstep(0.,.0018,waterDepth+.0005);
      float volume=.58+.42*smoothstep(.001,.031,flow.y);
      fl*=fa.y*volume*(.78+.32*fa.w);
      water=mix(water,fl,cover*.95);
      water+=fl*fa.z*.24*cover;
    }
    // Film edge on the ground under this pixel, broken by the material texture.
    float thick=1.;
    if(!sky){
      thick=swSurface(vec2(G.x,G.z))-G.y;
      thick+=(fine.b-.5)*.0024*(1.-smoothstep(.003,.012,thick));
    }
    float film=smoothstep(0.,.0028,thick)*mix(1.,smoothstep(.0006,.0024,swFilm(q)),inside);
    col=mix(col,water,film);
  }
  float haze=1.-exp(-dist*swSkyA.w);
  if(sky&&tr.y<.5){
    haze=0.;
  }
  return mix(col,swSkyA.rgb*.94,haze);
}
`,se=`varying vec2 swCoordUV; void main(){swCoordUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,V={colour:e=>`vec4 read_${e}(vec2 q,float m){return textureLod(${e},q,m);}`,map:e=>`vec4 read_${e}(vec2 q,float m){return textureLod(${e},q,m);}`,depth:e=>`float read_${e}(vec2 q){return textureLod(${e},q,0.).x;}`},ce=[`varying vec2 swCoordUV;`,...Object.entries(ie).map(([e,t])=>`uniform ${t} ${e};`),...Object.keys(ae).map(e=>`uniform highp sampler2D ${e};`),...Object.entries(ae).map(([e,t])=>V[t](e)),oe,`void main(){gl_FragColor=vec4(swShade(swCoordUV),1.);`,`#include <tonemapping_fragment>`,`#include <colorspace_fragment>`,`}`].join(`
`),le=e=>new Uint16Array(e);async function H({renderer:e,swash:t,offshore:n,stones:r=[],sun:i=[-.38,.62,-.69],sunlight:a=[1,.955,.9],intensity:o=2.7,horizon:s=[.63,.68,.73],zenith:c=[.29,.42,.6],haze:l=.0042,hemiSky:u=[.62,.68,.76],hemiGround:d=[.42,.39,.35],ambient:m=1.05,turbidity:h=1,foam:x=1.05,ripples:w=1,caustics:D=1}={}){if(!e?.isWebGPURenderer&&!e?.isWebGLRenderer)throw TypeError(`Expected a Three.js renderer`);let O=t?.backend===`webgpu`;if(O&&t.renderer!==e)throw TypeError(`Swash and renderer must share a device`);if(!t||!O&&typeof t.pack!=`function`||!n?.update)throw TypeError(`Expected a swash solver and an offshore field`);let M=!!e.isWebGPURenderer;if(M&&(await e.init(),!e.backend?.isWebGPUBackend))throw TypeError(`Use WebGLRenderer for WebGL 2`);let P=M||e.extensions.has(`EXT_color_buffer_float`)||e.extensions.has(`EXT_color_buffer_half_float`),F=new ee(1,1,{type:P?b:E,depthTexture:new _(1,1),minFilter:p,magFilter:p,generateMipmaps:!1});F.texture.name=`Swash opaque colour`;let{nx:I,nz:L}=t,R=O?null:{flow:new Float32Array(4*I*L),mem:new Float32Array(4*I*L),coord:new Float32Array(4*I*L)},z=(e,t,n)=>{let r=new C(le(4*e*t),e,t,j,b);return r.minFilter=r.magFilter=p,r.generateMipmaps=!1,r.name=n,r.needsUpdate=!0,r},[B,V,H]=O?t.maps:[z(I,L,`Swash flow`),z(I,L,`Swash memory`),z(I,L,`Swash material`)];function U(e,t){let n=e.image.data;if(typeof Float16Array==`function`)new Float16Array(n.buffer).set(t);else for(let e=0;e<t.length;e++)n[e]=y.toHalfFloat(t[e]);e.needsUpdate=!0}let W=z(n.columns,n.rows,`Swash offshore`),G=new Uint8Array(262144),K=2654435769^t.nx*7919;for(let e=0;e<G.length;e++)K^=K<<13,K^=K>>>17,K^=K<<5,G[e]=K>>>0&255;let q=new C(G,256,256,j,E);q.wrapS=q.wrapT=N,q.minFilter=q.magFilter=p,q.generateMipmaps=!1,q.needsUpdate=!0;let ue=te(37921),J=ne(),Y={};for(let e of Object.keys(ie))Y[e]={value:new v};let de={swColor:F.texture,swDepth:F.depthTexture,swFlow:B,swMem:V,swCoord:H,swFarWave:W,swNoise:q,swGrain:ue,swCaps:J};for(let[e,t]of Object.entries(de))Y[e]={value:t};let X={sun:i,sunlight:a,intensity:o,horizon:s,zenith:c,haze:l,hemiSky:u,hemiGround:d,ambient:m,turbidity:h,foam:x,ripples:w,caustics:D};function fe(e={}){for(let[t,n]of Object.entries(e)){if(!Object.hasOwn(X,t))throw TypeError(`Unknown swash water setting: `+t);if(Array.isArray(X[t])?!(Array.isArray(n)&&n.length===3&&n.every(Number.isFinite)):!Number.isFinite(n))throw RangeError(`Invalid `+t);X[t]=Array.isArray(n)?[...n]:n}Y.swSun.value.set(...X.sun,0).normalize().w=X.intensity,Y.swSunColor.value.set(...X.sunlight,Y.swSunColor.value.w),Y.swSkyA.value.set(...X.horizon,X.haze),Y.swSkyB.value.set(...X.zenith,0),Y.swHemiSky.value.set(...X.hemiSky,X.ambient),Y.swHemiGround.value.set(...X.hemiGround,0),Y.swWater.value.set(X.turbidity,X.foam,X.ripples,X.caustics)}fe(),Y.swDomain.value.set(t.minX,t.minZ,1/(t.maxX-t.minX),1/(t.maxZ-t.minZ)),Y.swGrid.value.set(t.cell,1/I,1/L,t.level),Y.swFar.value.set(n.minX,1/(n.maxX-n.minX),1/n.distance,n.edge);let pe=[...r].sort((e,t)=>t.r-e.r).slice(0,16);pe.forEach((e,t)=>Y[`swStone`+t].value.set(e.x,e.y+e.ry*.25,e.z,Math.cbrt(e.rx*e.ry*e.rz)*1.05));let Z;if(M){let{createGpuPass:e}=await re(async()=>{let{createGpuPass:e}=await import(`./wgsl-x3z7udFz.js`);return{createGpuPass:e}},__vite__mapDeps([0,1]),import.meta.url);Z=await e(Y,{inputs:ie,images:ae,body:oe,entry:`swShade`})}else Z=new f({name:`WateryJS swash`,uniforms:Y,vertexShader:se,fragmentShader:ce,depthTest:!1,depthWrite:!1});let me=new A(new k(2,2),Z);me.frustumCulled=!1,M&&(me.onBeforeRender=Z.userData.sync);let he=new T;he.add(me);let ge=new g(-1,1,1,-1,0,2),_e=new S,ve=-1,ye=NaN,be=0,xe=0,Q=!1,Se=0;function Ce(e){let r=t.displayClock??t.clock??e;(ve!==t.tick||ye!==r)&&(ve=t.tick,ye=r,Y.swGrid.value.y=t.displayBlend??t.blend,O||(t.pack(R.flow,R.mem,R.coord),U(B,R.flow),U(V,R.mem),U(H,R.coord)),U(W,n.update(r)),Se++)}let $=null;async function we(e){if($?.object?.removeFromParent(),$=null,!e)return;let t=e.object??await e.prepare(F.depthTexture);Q||(he.add(t),$=e)}function Te(n,r,i,a=null){if(Q||t.disposed)throw Error(`Swash water has been disposed`);if(!Number.isFinite(i))throw RangeError(`Expected finite seconds`);if(!r?.isPerspectiveCamera)throw TypeError(`Expected a perspective camera`);xe=i,Ce(i),a?_e.set(a.width,a.height):e.getDrawingBufferSize(_e);let o=Math.max(1,_e.x),s=Math.max(1,_e.y);F.setSize(o,s),r.updateMatrixWorld();let c=r.matrixWorld.elements,l=r.projectionMatrix.elements;Y.swEye.value.set(c[12],c[13],c[14],i),Y.swRight.value.set(c[0],c[1],c[2],0),Y.swUp.value.set(c[4],c[5],c[6],0),Y.swBack.value.set(c[8],c[9],c[10],0),Y.swLens.value.set(.5*l[0],.5*l[5],.5-.5*l[8],.5-.5*l[9]),Y.swClip.value.set(r.near,r.far,1/o,1/s),Y.swSunColor.value.w=2/(l[5]*s),$?.frame(r,i,F.depthTexture,null,s);let u=e.getRenderTarget(),d=e.autoClear,f=e.getActiveCubeFace?.()??0,p=e.getActiveMipmapLevel?.()??0;try{e.autoClear=!0,e.setRenderTarget(F),e.render(n,r),a===u?e.setRenderTarget(a,f,p):e.setRenderTarget(a),e.render(he,ge)}finally{e.setRenderTarget(u,f,p),e.autoClear=d}be++}function Ee(){if(!Q){if(Q=!0,$?.object?.removeFromParent(),F.dispose(),!O)for(let e of[B,V,H])e.dispose();for(let e of[W,q,ue,J])e.dispose();me.geometry.dispose(),Z.dispose()}}return{set:fe,setSplash:we,render:Te,dispose:Ee,material:Z,measure:e=>t.measure(e),get stats(){return{renderer:M?`webgpu`:`webgl2`,hdr:P,cells:I*L,cell:t.cell,rate:t.rate,simulation:t.backend,simulationBytes:t.bytes,width:F.width,height:F.height,frame:be,time:xe,uploads:Se,stones:pe.length,disposed:Q}}}}function U(e,t,n,r,i,a){let o=[],s=Math.round((t-e)/n);for(let n=0;n<=s;n++)o.push(e+(t-e)*n/s);let c=[],l=[];for(let e=n,r=t;r<i;)e*=a,r=Math.min(i,r+e),c.push(r);for(let t=n,i=e;i>r;)t*=a,i=Math.max(r,i-t),l.push(i);return[...l.reverse(),...o,...c]}function W(t,n=512){let r=new Float32Array(n*n),i=new Uint8Array(n*n*4),a=new Uint8Array(n*n*4),o=e=>(e+n)%n;for(let i=0;i<n;i++)for(let a=0;a<n;a++){let o=i*n+a,s=0;for(let[r,o]of[[8,.45],[32,.3],[128,.25]]){let c=a*r/n,l=i*r/n,u=Math.floor(c),d=Math.floor(l),f=c-u,p=l-d,m=(n,i)=>e(t+r,(n%r+r)%r,(i%r+r)%r),h=f*f*(3-2*f),g=p*p*(3-2*p);s+=o*(m(u,d)*(1-h)*(1-g)+m(u+1,d)*h*(1-g)+m(u,d+1)*(1-h)*g+m(u+1,d+1)*h*g)}r[o]=s}let s=Math.round(n*n*.06);for(let i=0;i<s;i++){let a=e(t^81,i,1)*n,s=e(t^81,i,2)*n,c=.7+1.6*e(t^81,i,3)**2,l=.35+.5*e(t^81,i,4);for(let e=-3;e<=3;e++)for(let t=-3;t<=3;t++){let i=Math.hypot(t+a%1-.5,e+s%1-.5);i<c&&(r[o(Math.floor(s)+e)*n+o(Math.floor(a)+t)]+=l*Math.sqrt(1-(i/c)**2)*.5)}}for(let s=0;s<n;s++)for(let c=0;c<n;c++){let l=s*n+c,u=4*l,d=e(t^119,c,s),f=.86+.22*(r[l]-.5);d<.035?f*=.45+6*d:d>.975&&(f*=1.22);let p=e(t^153,c>>1,s>>1);i[u]=Math.min(255,255*f*(1+.04*(p-.5))),i[u+1]=Math.min(255,255*f),i[u+2]=Math.min(255,255*f*(1-.05*(p-.5))),i[u+3]=255;let m=r[s*n+o(c+1)]-r[s*n+o(c-1)],h=r[o(s+1)*n+c]-r[o(s-1)*n+c],g=2.2,_=Math.hypot(m*g,h*g,1);a[u]=128+127*(-m*g/_),a[u+1]=128+127*(-h*g/_),a[u+2]=128+127/_,a[u+3]=255}let c=(e,t)=>{let r=new C(e,n,n,j,E);return r.wrapS=r.wrapT=N,r.magFilter=p,r.minFilter=I,r.generateMipmaps=!0,r.anisotropy=8,t&&(r.colorSpace=M),r.needsUpdate=!0,r};return{map:c(i,!0),normalMap:c(a,!1)}}function G(e,n){let r=U(-4.7,4.7,.022,-150,150,1.115),i=U(-4.9,4.6,.022,-230,45,1.115),a=r.length,s=i.length,c=new Float32Array(a*s*3),l=new Float32Array(a*s*3),u=new Float32Array(a*s*2),f={};for(let d=0;d<s;d++)for(let s=0;s<a;s++){let p=r[s],m=i[d],h=d*a+s;e.surface(p,m,f);let g=f.y;c[3*h]=p,c[3*h+1]=g,c[3*h+2]=m,u[2*h]=p/.55,u[2*h+1]=m/.55;let _=p*p+m*m<2500,v=_?o(n+3,p*.35,m*.35,3):.5,y=_?t(n+7,p*3.1,m*3.1):.5,b=Math.exp(-Math.max(0,g-e.level)/.5),x=.635*(.8+.4*v)*(1-.12*b),S=.492*(.78+.44*v)*(1-.1*b),C=.363*(.75+.5*v)*(1-.06*b),w=_?o(n+9033,p*8+1.8*v,m*2.3+y*.78,4):.5,T=(.92+.16*y)*(.79+.42*w);if(Math.abs(p)<4.5&&Math.abs(m)<4.5)for(let t of e.stones){let e=p-t.x,n=m-t.z,r=t.r+.004;e*e+n*n>r*r*4||(T*=1-.42*Math.exp(-2.2*Math.max(0,(e*e+n*n)/(r*r)-.76)))}x*=T,S*=T,C*=T;let E=Math.max(f.rock,Math.min(1,Math.max(0,(g-e.level-2.5)/4)));if(E>0){let e=.78+.32*o(n+19,p*.6+g*1.7,m*.6,3),t=[.27*e,.262*e,.25*e];x+=(t[0]-x)*E,S+=(t[1]-S)*E,C+=(t[2]-C)*E}if(g<e.level-.3){let t=Math.min(1,(e.level-.3-g)/2);x*=1-.25*t,S*=1-.2*t,C*=1-.15*t}l[3*h]=x,l[3*h+1]=S,l[3*h+2]=C}let p=new Uint32Array((a-1)*(s-1)*6),m=0;for(let e=0;e<s-1;e++)for(let t=0;t<a-1;t++){let n=e*a+t,r=n+1,i=n+a,o=i+1;t+e&1?(p[m++]=n,p[m++]=i,p[m++]=r,p[m++]=r,p[m++]=i,p[m++]=o):(p[m++]=n,p[m++]=i,p[m++]=o,p[m++]=n,p[m++]=o,p[m++]=r)}let h=new D;return h.setAttribute(`position`,new d(c,3)),h.setAttribute(`color`,new d(l,3)),h.setAttribute(`uv`,new d(u,2)),h.setIndex(new d(p,1)),h.computeVertexNormals(),h.computeBoundingSphere(),h}function K(e){let n=[];for(let r of e.stones){let e=r.r>.12,a=new m(1,e?56:26,e?40:18),s=a.attributes.position,c=s.count,l=new Float32Array(c*3),u=Math.cos(r.yaw),f=Math.sin(r.yaw);for(let e=0;e<c;e++){let n=s.getX(e),a=s.getY(e),c=s.getZ(e),d=i(r,n,a,c)*(1+.012*(t(r.shape,n*6+3,c*6+a*4)-.5)),p=n*r.rx*d,m=a*r.ry*d,h=c*r.rz*d;s.setXYZ(e,r.x+p*u-h*f,r.y+m,r.z+p*f+h*u);let g=(.74+.36*t(r.shape+5,n*9+1,c*9+a*7))*(.79+.26*o(r.shape+4,n*5+c*4,a*14-n*6+c*2,3))*(.64+.5*Math.min(1,Math.max(0,a)));l[3*e]=r.tone[0]*g,l[3*e+1]=r.tone[1]*g,l[3*e+2]=r.tone[2]*g}a.setAttribute(`color`,new d(l,3)),a.deleteAttribute(`uv`),a.computeVertexNormals(),n.push(a)}let r=0,a=0;for(let e of n)r+=e.attributes.position.count,a+=e.index.count;let s=new Float32Array(r*3),c=new Float32Array(r*3),l=new Float32Array(r*3),u=new Uint32Array(a),f=0,p=0;for(let e of n){s.set(e.attributes.position.array,f*3),c.set(e.attributes.normal.array,f*3),l.set(e.attributes.color.array,f*3);for(let t=0;t<e.index.count;t++)u[p++]=e.index.array[t]+f;f+=e.attributes.position.count,e.dispose()}let h=new D;h.setAttribute(`position`,new d(s,3)),h.setAttribute(`normal`,new d(c,3));let g=new Float32Array(2*r);for(let e=0;e<r;e++)g[2*e]=(s[e*3]+.69*s[e*3+1])/.68,g[2*e+1]=(s[e*3+2]-.87*s[e*3+1])/.68;return h.setAttribute(`uv`,new d(g,2)),h.setAttribute(`color`,new d(l,3)),h.setIndex(new d(u,1)),h.computeBoundingSphere(),h}function q(e,t,n){let r=[],i=[];for(let i=0;i<=18;i++){let a=i/18,o=(a-.5)*e,s=Math.sin(Math.PI*Math.min(1,a*1.08+.02))**.6,c=a>.8?(a-.8)/.2:0,l=t*.5*s*(1-.65*c*c),u=n*(1+.35*c*c);for(let e=0;e<=14;e++){let t=Math.PI*e/14,i=-Math.sin(t)*n*(1-.3*c)+u*.55;r.push(o,i,Math.cos(t)*l)}}for(let e=0;e<18;e++)for(let t=0;t<14;t++){let n=e*15+t,r=n+14+1;i.push(n,r,n+1,n+1,r,r+1)}let a=new D;return a.setAttribute(`position`,new R(r,3)),a.setIndex(i),a.computeVertexNormals(),a}function ue(e,t,{seed:n,sun:r,sunlight:i,intensity:a,hemiSky:s,hemiGround:c,ambient:l}){let u=new F;u.name=`Swash cove`,e.add(u);let d=W(n),f=new L({vertexColors:!0,map:d.map,normalMap:d.normalMap,roughness:.94,metalness:0});f.normalScale.set(.55,.55);let p=new A(G(t,n),f);p.receiveShadow=!0,p.castShadow=!0,p.name=`Cove terrain`,u.add(p);let m=new L({vertexColors:!0,map:d.map,normalMap:d.normalMap,normalScale:new S(.56,.56),roughness:.72,metalness:0}),g=new A(K(t),m);g.castShadow=g.receiveShadow=!0,g.name=`Pebbles`,u.add(g);let _=new L({color:new P(.5,.5,.49),roughness:.55,side:2}),v=new L({color:new P(.11,.125,.14),roughness:.6,side:2}),y=new L({color:new P(.3,.29,.27),roughness:.8}),b=[];for(let[e,t,n,r,i]of[[-8.5,-27,.5,4.4,_],[9.5,-41,-.3,5.2,v],[-21,-63,.9,6,_]]){let a=new F,o=new A(q(r,r*.36,r*.13),i);o.castShadow=!0,a.add(o);let s=new A(new w(r*.32,r*.05,r*.3),y);s.position.set(-r*.05,r*.07,0),a.add(s);let c=new A(new w(r*.14,r*.13,r*.12),i===_?v:_);c.position.set(r*.12,r*.12,0),a.add(c),a.position.set(e,0,t),a.rotation.y=n,a.userData={x:e,z:t,yaw:n,length:r},u.add(a),b.push(a)}let C=[],T=new D,E=[];for(let e=0;e<=120;e++){let t=-700+900*e/120,r=Math.max(0,34*o(n+61,e*.07,2,4)-9)*Math.sin(Math.PI*e/120)**.5;C.push(r),E.push(t,-3,-420-40*Math.sin(e*.05),t,r,-420-40*Math.sin(e*.05)+18)}let k=[];for(let e=0;e<120;e++)k.push(2*e,2*e+2,2*e+1,2*e+1,2*e+2,2*e+3);T.setAttribute(`position`,new R(E,3)),T.setIndex(k),T.computeVertexNormals();let j=new A(T,new L({color:new P(.2,.205,.21),roughness:1,side:2}));u.add(j);let M=new h(...r).normalize(),N=new O(new P(...i),a);N.position.copy(M).multiplyScalar(30).add(new h(0,0,1)),N.target.position.set(0,0,1),N.castShadow=!0,N.shadow.mapSize.set(2048,2048);let I=N.shadow.camera;I.left=-6.5,I.right=6.5,I.top=6.5,I.bottom=-6.5,I.near=5,I.far=60,N.shadow.bias=-45e-6,N.shadow.normalBias=.003,N.shadow.autoUpdate=!1,N.shadow.needsUpdate=!0,u.add(N,N.target);let ee=new x(new P(...s),new P(...c),l);u.add(ee);function te(){u.removeFromParent(),u.traverse(e=>{e.geometry?.dispose(),e.material&&e.material.dispose()}),d.map.dispose(),d.normalMap.dispose(),N.shadow.map?.dispose?.()}return{group:u,ground:p,stones:g,boats:b,light:N,dispose:te}}var J={sun:[-.93,.475,-.118],sunlight:[1,.945,.86],intensity:4.65,hemiSky:[.62,.68,.76],hemiGround:[.42,.39,.35],ambient:.73,turbidity:.42,horizon:[.54,.62,.72],zenith:[.15,.29,.47]},Y={cove:{eye:[-1.97,1.72,2.99],target:[.26,.035,.66],drift:.04},macro:{eye:[-.32,1.65,2.45],target:[.05,.09,1.52],drift:.025},profile:{eye:[-2.64,.48,1.73],target:[.25,.085,.9],drift:.02}};async function de({r:e,scene:t,camera:i,params:o,seed:d,fixed:f,inputs:p,invalidate:m}){let g=n({seed:d}),_=s({seed:d,anchor:6,depth:.4}),v=await r({renderer:e,backend:o.get(`solver`)??`auto`,beach:g,waves:_}),y=c({train:_,profile:e=>g.profileAt(0,e)-g.level,edge:v.minZ}),b=ue(t,g,{seed:d,...J}),x=await H({renderer:e,swash:v,offshore:y,stones:g.stones,...J}),S=o.get(`spray`)===`0`?null:await l({renderer:e,seed:d,level:g.level-.4,sun:J.sun,diffuse:J.sunlight.map(e=>e*1.9),ambient:[.78,.79,.8],budget:6e3,source:u(a({beach:g,waves:_,cell:.14,rate:60}))});await x.setSplash(S),i.near=.03,i.far=900,i.updateProjectionMatrix();let C={yaw:0,pitch:0,zoom:1,view:null},w=new h,T=new h,E=new h,D=0;function O(e,t,n){let r=Y[n]??Y.cove;C.view!==n&&Object.assign(C,{yaw:0,pitch:0,zoom:1,view:n});let a=p.keys,o=Math.min(.1,Math.max(0,t));a.has(`ArrowLeft`)&&(C.yaw+=.8*o),a.has(`ArrowRight`)&&(C.yaw-=.8*o),a.has(`ArrowUp`)&&(C.pitch+=.5*o),a.has(`ArrowDown`)&&(C.pitch-=.5*o),(a.has(`Equal`)||a.has(`NumpadAdd`))&&(C.zoom*=Math.exp(-.9*o)),(a.has(`Minus`)||a.has(`NumpadSubtract`))&&(C.zoom*=Math.exp(.9*o)),C.zoom=Math.min(2.6,Math.max(.4,C.zoom)),T.fromArray(r.target),E.fromArray(r.eye).sub(T);let s=E.length(),c=Math.atan2(E.x,E.z),l=Math.asin(E.y/s);c+=r.drift*Math.sin(e*.11+.4)+(p.yaw||0)+C.yaw,l+=.4*r.drift*Math.sin(e*.083)+(p.pitch||0)*.6+C.pitch;let u=Math.max(0,1-i.aspect);s*=(p.zoom||1)*C.zoom*(1+.85*u),l=Math.min(1.45,Math.max(.02,l+.1*u)),w.set(Math.sin(c)*Math.cos(l),Math.sin(l),Math.cos(c)*Math.cos(l)).multiplyScalar(s).add(T);let d=g.bed(w.x,w.z)+.06;w.y<d&&(w.y=d),Number.isFinite(p.height)&&(w.y=Math.max(d,p.height)),i.position.copy(w),i.lookAt(T),i.updateMatrixWorld()}function k(e){for(let t of b.boats){let{x:n,z:r,yaw:i,length:a}=t.userData,o=Math.cos(i)*a*.4,s=-Math.sin(i)*a*.4,c=y.heightAt(n+o,r+s,e),l=y.heightAt(n-o,r-s,e),u=y.heightAt(n-s*.4,r+o*.4,e),d=y.heightAt(n+s*.4,r-o*.4,e);t.position.y=g.level+.25*(c+l+u+d)-a*.02,t.rotation.set(Math.atan2(d-u,a*.32)*.8,i,Math.atan2(c-l,a*.8)*.8,`YXZ`)}}function A(e,n,r){if(!Number.isFinite(e))throw RangeError(`Expected finite time`);v.advance(Math.max(0,e)),D=e,O(e,n,r),k(v.displayClock),x.render(t,i,e)}async function j(){let e=await v.measure();return{study:`swash`,value:Math.round(e.front*1e4)/1e4,unit:`m`,quantity:`Auflaufzunge: Wasserfront vor der Ruhewasserlinie (Mittel über 6 m Strand)`,wetArea:e.wetArea,volume:e.volume,foamArea:e.foamArea,reach:e.reach,speed:e.speed,time:e.time}}function M(){v.reset(),D=0}function N(){x.dispose(),S?.dispose(),v.dispose?.(),b.dispose()}return{water:x,draw:A,proof:j,dispose:N,reset:M,resize(){m?.()},hint:`Drag or use arrows to look · Scroll to zoom`,get time(){return D}}}export{de as build};