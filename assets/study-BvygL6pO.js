const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./wgsl-x3z7udFz.js","./preload-helper-HclGiUj8.js"])))=>i.map(i=>d[i]);
import{c as e,d as t,l as n,s as r,t as i,u as a}from"./solver-C0jOAlSN.js";import{n as o,t as s}from"./waves-DsSxeqm_.js";import{B as c,Co as l,Dr as u,Fo as d,Fs as f,Gi as p,Ht as m,Is as h,It as g,Nn as _,Pn as v,Ps as y,Pt as b,R as x,So as S,Ts as C,V as w,Wt as T,Zi as E,Zr as D,ba as O,bo as k,do as A,et as j,jn as M,jr as N,lo as ee,oi as P,pn as F}from"./three.core-BkCwB-2w.js";import{n as I,t as L}from"./microstructure-DpWbTdMt.js";import{t as R}from"./column-CTqqd2q6.js";import{t as te}from"./preload-helper-HclGiUj8.js";var z=Array.from({length:16},(e,t)=>`swStone`+t),ne=Object.fromEntries([`swEye`,`swRight`,`swUp`,`swBack`,`swLens`,`swClip`,`swSun`,`swSunColor`,`swSkyA`,`swSkyB`,`swHemiSky`,`swHemiGround`,`swDomain`,`swGrid`,`swFar`,`swWater`,...z].map(e=>[e,`vec4`])),re={swColor:`colour`,swDepth:`depth`,swFlow:`map`,swMem:`map`,swCoord:`map`,swFarWave:`map`,swNoise:`map`,swGrain:`map`,swCaps:`map`},ie=`
${R}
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
vec4 swFoamPattern(vec2 X,float dens,float fp){
  vec4 raft=swDetail(X*.47,fp*.47);
  vec2 U=X+vec2(raft.x-.5,raft.y-.5)*.009;
  vec2 across=vec2(.76*U.x+.65*U.y,.76*U.y-.65*U.x);
  vec4 islands=swDetail(across*1.52,fp*1.52);
  vec4 dust=swDetail(across*6.48,fp*6.48);
  vec4 caps=read_swCaps(U*2.35,max(0.,log2(max(.00001,fp)*1105.)));
  float patches=.49*raft.b+.32*islands.b+.19*dust.b;
  float thick=clamp(dens,0.,1.4);
  float gaps=(patches-.5)*1.59+.12*(islands.a-.43);
  float rafts=smoothstep(.22,.62,thick+gaps);
  float thin=smoothstep(.045,.275,thick);
  float pore=caps.x*(1.-.42*smoothstep(.51,1.42,thick))*(.49+.66*raft.b);
  float ends=(1.-rafts)*smoothstep(.42,.88,.57*dust.a+.43*islands.a+gaps);
  float cover=thin*(rafts*clamp(.65+.25*thick+.14*(dust.a-.42)-.86*pore,0.,1.)+.38*ends);
  float relief=.728+.39*patches+.31*(caps.y-caps.z)-.22*caps.x;
  return vec4(swSat(cover),relief,caps.y*thin,patches);
}
vec4 swBubbles(vec2 p,vec4 co,float density,float fp){
  vec4 a=swFoamPattern(p+vec2(co.x,co.y),density,fp);
  vec4 b=swFoamPattern(p+vec2(co.z,co.w)+vec2(.917,2.185),density,fp);
  float blend=smoothstep(.11,.89,swGrid.y);
  return mix(b,a,blend);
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
float swSurface(vec2 xz){
  float wgt=swInside(xz);
  float far=swFarEta(xz);
  if(wgt<=0.){
    return far;
  }
  float sim=read_swFlow((xz-swDomain.xy)*swDomain.zw,0.).r;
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
${(e=>z.map(e).join(`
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
  vec4 mem=read_swMem(q,0.)*inside;
  vec4 hydraulics=read_swFlow(q,0.);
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
    vec4 flow=read_swFlow(q,0.);
    vec4 mem=read_swMem(q,0.);
    vec4 co=read_swCoord(q,0.);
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
    float film=smoothstep(0.,.0028,thick)*mix(1.,smoothstep(.00035,.002,flow.y),inside);
    col=mix(col,water,film);
  }
  float haze=1.-exp(-dist*swSkyA.w);
  if(sky&&tr.y<.5){
    haze=0.;
  }
  return mix(col,swSkyA.rgb*.94,haze);
}
`,ae=`varying vec2 swCoordUV; void main(){swCoordUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,B={colour:e=>`vec4 read_${e}(vec2 q,float m){return textureLod(${e},q,m);}`,map:e=>`vec4 read_${e}(vec2 q,float m){return textureLod(${e},q,m);}`,depth:e=>`float read_${e}(vec2 q){return textureLod(${e},q,0.).x;}`},oe=[`varying vec2 swCoordUV;`,...Object.entries(ne).map(([e,t])=>`uniform ${t} ${e};`),...Object.keys(re).map(e=>`uniform highp sampler2D ${e};`),...Object.entries(re).map(([e,t])=>B[t](e)),ie,`void main(){gl_FragColor=vec4(swShade(swCoordUV),1.);`,`#include <tonemapping_fragment>`,`#include <colorspace_fragment>`,`}`].join(`
`),se=e=>new Uint16Array(e);async function V({renderer:e,swash:t,offshore:n,stones:r=[],sun:i=[-.38,.62,-.69],sunlight:a=[1,.955,.9],intensity:o=2.7,horizon:s=[.63,.68,.73],zenith:c=[.29,.42,.6],haze:d=.0042,hemiSky:f=[.62,.68,.76],hemiGround:v=[.42,.39,.35],ambient:x=1.05,turbidity:w=1,foam:T=1.05,ripples:k=1,caustics:j=1}={}){if(!e?.isWebGPURenderer&&!e?.isWebGLRenderer)throw TypeError(`Expected a Three.js renderer`);let M=t?.backend===`webgpu`;if(M&&t.renderer!==e)throw TypeError(`Swash and renderer must share a device`);if(!t||!M&&typeof t.pack!=`function`||!n?.update)throw TypeError(`Expected a swash solver and an offshore field`);let N=!!e.isWebGPURenderer;if(N&&(await e.init(),!e.backend?.isWebGPUBackend))throw TypeError(`Use WebGLRenderer for WebGL 2`);let P=N||e.extensions.has(`EXT_color_buffer_float`)||e.extensions.has(`EXT_color_buffer_half_float`),F=new ee(1,1,{type:P?_:C,depthTexture:new m(1,1),minFilter:u,magFilter:u,generateMipmaps:!1});F.texture.name=`Swash opaque colour`;let{nx:R,nz:z}=t,B=M?null:{flow:new Float32Array(4*R*z),mem:new Float32Array(4*R*z),coord:new Float32Array(4*R*z)},V=(e,t,n)=>{let r=new b(se(4*e*t),e,t,O,_);return r.minFilter=r.magFilter=u,r.generateMipmaps=!1,r.name=n,r.needsUpdate=!0,r},[H,U,W]=M?t.maps:[V(R,z,`Swash flow`),V(R,z,`Swash memory`),V(R,z,`Swash material`)];function G(e,t){let n=e.image.data;if(typeof Float16Array==`function`)new Float16Array(n.buffer).set(t);else for(let e=0;e<t.length;e++)n[e]=g.toHalfFloat(t[e]);e.needsUpdate=!0}let K=V(n.columns,n.rows,`Swash offshore`),q=new Uint8Array(262144),J=2654435769^t.nx*7919;for(let e=0;e<q.length;e++)J^=J<<13,J^=J>>>17,J^=J<<5,q[e]=J>>>0&255;let Y=new b(q,256,256,O,C);Y.wrapS=Y.wrapT=A,Y.minFilter=Y.magFilter=u,Y.generateMipmaps=!1,Y.needsUpdate=!0;let ce=I(37921),le=L(),X={};for(let e of Object.keys(ne))X[e]={value:new h};let ue={swColor:F.texture,swDepth:F.depthTexture,swFlow:H,swMem:U,swCoord:W,swFarWave:K,swNoise:Y,swGrain:ce,swCaps:le};for(let[e,t]of Object.entries(ue))X[e]={value:t};let Z={sun:i,sunlight:a,intensity:o,horizon:s,zenith:c,haze:d,hemiSky:f,hemiGround:v,ambient:x,turbidity:w,foam:T,ripples:k,caustics:j};function de(e={}){for(let[t,n]of Object.entries(e)){if(!Object.hasOwn(Z,t))throw TypeError(`Unknown swash water setting: `+t);if(Array.isArray(Z[t])?!(Array.isArray(n)&&n.length===3&&n.every(Number.isFinite)):!Number.isFinite(n))throw RangeError(`Invalid `+t);Z[t]=Array.isArray(n)?[...n]:n}X.swSun.value.set(...Z.sun,0).normalize().w=Z.intensity,X.swSunColor.value.set(...Z.sunlight,X.swSunColor.value.w),X.swSkyA.value.set(...Z.horizon,Z.haze),X.swSkyB.value.set(...Z.zenith,0),X.swHemiSky.value.set(...Z.hemiSky,Z.ambient),X.swHemiGround.value.set(...Z.hemiGround,0),X.swWater.value.set(Z.turbidity,Z.foam,Z.ripples,Z.caustics)}de(),X.swDomain.value.set(t.minX,t.minZ,1/(t.maxX-t.minX),1/(t.maxZ-t.minZ)),X.swGrid.value.set(t.cell,1/R,1/z,t.level),X.swFar.value.set(n.minX,1/(n.maxX-n.minX),1/n.distance,n.edge);let fe=[...r].sort((e,t)=>t.r-e.r).slice(0,16);fe.forEach((e,t)=>X[`swStone`+t].value.set(e.x,e.y+e.ry*.25,e.z,Math.cbrt(e.rx*e.ry*e.rz)*1.05));let Q;if(N){let{createGpuPass:e}=await te(async()=>{let{createGpuPass:e}=await import(`./wgsl-x3z7udFz.js`);return{createGpuPass:e}},__vite__mapDeps([0,1]),import.meta.url);Q=await e(X,{inputs:ne,images:re,body:ie,entry:`swShade`})}else Q=new l({name:`WateryJS swash`,uniforms:X,vertexShader:ae,fragmentShader:oe,depthTest:!1,depthWrite:!1});let $=new D(new E(2,2),Q);$.frustumCulled=!1,N&&($.onBeforeRender=Q.userData.sync);let pe=new S;pe.add($);let me=new p(-1,1,1,-1,0,2),he=new y,ge=-1,_e=NaN,ve=0,ye=0,be=!1,xe=0;function Se(e){let r=t.displayClock??t.clock??e;(ge!==t.tick||_e!==r)&&(ge=t.tick,_e=r,X.swGrid.value.y=t.displayBlend??t.blend,M||(t.pack(B.flow,B.mem,B.coord),G(H,B.flow),G(U,B.mem),G(W,B.coord)),G(K,n.update(r)),xe++)}function Ce(n,r,i,a=null){if(be||t.disposed)throw Error(`Swash water has been disposed`);if(!Number.isFinite(i))throw RangeError(`Expected finite seconds`);if(!r?.isPerspectiveCamera)throw TypeError(`Expected a perspective camera`);ye=i,Se(i),a?he.set(a.width,a.height):e.getDrawingBufferSize(he);let o=Math.max(1,he.x),s=Math.max(1,he.y);F.setSize(o,s),r.updateMatrixWorld();let c=r.matrixWorld.elements,l=r.projectionMatrix.elements;X.swEye.value.set(c[12],c[13],c[14],i),X.swRight.value.set(c[0],c[1],c[2],0),X.swUp.value.set(c[4],c[5],c[6],0),X.swBack.value.set(c[8],c[9],c[10],0),X.swLens.value.set(.5*l[0],.5*l[5],.5-.5*l[8],.5-.5*l[9]),X.swClip.value.set(r.near,r.far,1/o,1/s),X.swSunColor.value.w=2/(l[5]*s);let u=e.getRenderTarget(),d=e.autoClear,f=e.getActiveCubeFace?.()??0,p=e.getActiveMipmapLevel?.()??0;try{e.autoClear=!0,e.setRenderTarget(F),e.render(n,r),a===u?e.setRenderTarget(a,f,p):e.setRenderTarget(a),e.render(pe,me)}finally{e.setRenderTarget(u,f,p),e.autoClear=d}ve++}function we(){if(!be){if(be=!0,F.dispose(),!M)for(let e of[H,U,W])e.dispose();for(let e of[K,Y,ce,le])e.dispose();$.geometry.dispose(),Q.dispose()}}return{set:de,render:Ce,dispose:we,material:Q,measure:e=>t.measure(e),get stats(){return{renderer:N?`webgpu`:`webgl2`,hdr:P,cells:R*z,cell:t.cell,rate:t.rate,simulation:t.backend,simulationBytes:t.bytes,width:F.width,height:F.height,frame:ve,time:ye,uploads:xe,stones:fe.length,disposed:be}}}}function H(e,t,n,r,i,a){let o=[],s=Math.round((t-e)/n);for(let n=0;n<=s;n++)o.push(e+(t-e)*n/s);let c=[],l=[];for(let e=n,r=t;r<i;)e*=a,r=Math.min(i,r+e),c.push(r);for(let t=n,i=e;i>r;)t*=a,i=Math.max(r,i-t),l.push(i);return[...l.reverse(),...o,...c]}function U(e,t=512){let r=new Float32Array(t*t),i=new Uint8Array(t*t*4),a=new Uint8Array(t*t*4),o=e=>(e+t)%t;for(let i=0;i<t;i++)for(let a=0;a<t;a++){let o=i*t+a,s=0;for(let[r,o]of[[8,.45],[32,.3],[128,.25]]){let c=a*r/t,l=i*r/t,u=Math.floor(c),d=Math.floor(l),f=c-u,p=l-d,m=(t,i)=>n(e+r,(t%r+r)%r,(i%r+r)%r),h=f*f*(3-2*f),g=p*p*(3-2*p);s+=o*(m(u,d)*(1-h)*(1-g)+m(u+1,d)*h*(1-g)+m(u,d+1)*(1-h)*g+m(u+1,d+1)*h*g)}r[o]=s}let s=Math.round(t*t*.06);for(let i=0;i<s;i++){let a=n(e^81,i,1)*t,s=n(e^81,i,2)*t,c=.7+1.6*n(e^81,i,3)**2,l=.35+.5*n(e^81,i,4);for(let e=-3;e<=3;e++)for(let n=-3;n<=3;n++){let i=Math.hypot(n+a%1-.5,e+s%1-.5);i<c&&(r[o(Math.floor(s)+e)*t+o(Math.floor(a)+n)]+=l*Math.sqrt(1-(i/c)**2)*.5)}}for(let s=0;s<t;s++)for(let c=0;c<t;c++){let l=s*t+c,u=4*l,d=n(e^119,c,s),f=.86+.22*(r[l]-.5);d<.035?f*=.45+6*d:d>.975&&(f*=1.22);let p=n(e^153,c>>1,s>>1);i[u]=Math.min(255,255*f*(1+.04*(p-.5))),i[u+1]=Math.min(255,255*f),i[u+2]=Math.min(255,255*f*(1-.05*(p-.5))),i[u+3]=255;let m=r[s*t+o(c+1)]-r[s*t+o(c-1)],h=r[o(s+1)*t+c]-r[o(s-1)*t+c],g=2.2,_=Math.hypot(m*g,h*g,1);a[u]=128+127*(-m*g/_),a[u+1]=128+127*(-h*g/_),a[u+2]=128+127/_,a[u+3]=255}let c=(e,n)=>{let r=new b(e,t,t,O,C);return r.wrapS=r.wrapT=A,r.magFilter=u,r.minFilter=N,r.generateMipmaps=!0,r.anisotropy=8,n&&(r.colorSpace=k),r.needsUpdate=!0,r};return{map:c(i,!0),normalMap:c(a,!1)}}function W(t,n){let r=H(-4.7,4.7,.022,-150,150,1.115),i=H(-4.9,4.6,.022,-230,45,1.115),o=r.length,s=i.length,l=new Float32Array(o*s*3),u=new Float32Array(o*s*3),d=new Float32Array(o*s*2),f={};for(let c=0;c<s;c++)for(let s=0;s<o;s++){let p=r[s],m=i[c],h=c*o+s;t.surface(p,m,f);let g=f.y;l[3*h]=p,l[3*h+1]=g,l[3*h+2]=m,d[2*h]=p/.55,d[2*h+1]=m/.55;let _=p*p+m*m<2500,v=_?e(n+3,p*.35,m*.35,3):.5,y=_?a(n+7,p*3.1,m*3.1):.5,b=Math.exp(-Math.max(0,g-t.level)/.5),x=.635*(.8+.4*v)*(1-.12*b),S=.492*(.78+.44*v)*(1-.1*b),C=.363*(.75+.5*v)*(1-.06*b),w=_?e(n+9033,p*8+1.8*v,m*2.3+y*.78,4):.5,T=(.92+.16*y)*(.79+.42*w);if(Math.abs(p)<4.5&&Math.abs(m)<4.5)for(let e of t.stones){let t=p-e.x,n=m-e.z,r=e.r+.004;t*t+n*n>r*r*4||(T*=1-.42*Math.exp(-2.2*Math.max(0,(t*t+n*n)/(r*r)-.76)))}x*=T,S*=T,C*=T;let E=Math.max(f.rock,Math.min(1,Math.max(0,(g-t.level-2.5)/4)));if(E>0){let t=.78+.32*e(n+19,p*.6+g*1.7,m*.6,3),r=[.27*t,.262*t,.25*t];x+=(r[0]-x)*E,S+=(r[1]-S)*E,C+=(r[2]-C)*E}if(g<t.level-.3){let e=Math.min(1,(t.level-.3-g)/2);x*=1-.25*e,S*=1-.2*e,C*=1-.15*e}u[3*h]=x,u[3*h+1]=S,u[3*h+2]=C}let p=new Uint32Array((o-1)*(s-1)*6),m=0;for(let e=0;e<s-1;e++)for(let t=0;t<o-1;t++){let n=e*o+t,r=n+1,i=n+o,a=i+1;t+e&1?(p[m++]=n,p[m++]=i,p[m++]=r,p[m++]=r,p[m++]=i,p[m++]=a):(p[m++]=n,p[m++]=i,p[m++]=a,p[m++]=n,p[m++]=a,p[m++]=r)}let h=new w;return h.setAttribute(`position`,new c(l,3)),h.setAttribute(`color`,new c(u,3)),h.setAttribute(`uv`,new c(d,2)),h.setIndex(new c(p,1)),h.computeVertexNormals(),h.computeBoundingSphere(),h}function G(n){let r=[];for(let i of n.stones){let n=i.r>.12,o=new d(1,n?56:26,n?40:18),s=o.attributes.position,l=s.count,u=new Float32Array(l*3),f=Math.cos(i.yaw),p=Math.sin(i.yaw);for(let n=0;n<l;n++){let r=s.getX(n),o=s.getY(n),c=s.getZ(n),l=t(i,r,o,c)*(1+.012*(a(i.shape,r*6+3,c*6+o*4)-.5)),d=r*i.rx*l,m=o*i.ry*l,h=c*i.rz*l;s.setXYZ(n,i.x+d*f-h*p,i.y+m,i.z+d*p+h*f);let g=(.74+.36*a(i.shape+5,r*9+1,c*9+o*7))*(.79+.26*e(i.shape+4,r*5+c*4,o*14-r*6+c*2,3))*(.64+.5*Math.min(1,Math.max(0,o)));u[3*n]=i.tone[0]*g,u[3*n+1]=i.tone[1]*g,u[3*n+2]=i.tone[2]*g}o.setAttribute(`color`,new c(u,3)),o.deleteAttribute(`uv`),o.computeVertexNormals(),r.push(o)}let i=0,o=0;for(let e of r)i+=e.attributes.position.count,o+=e.index.count;let s=new Float32Array(i*3),l=new Float32Array(i*3),u=new Float32Array(i*3),f=new Uint32Array(o),p=0,m=0;for(let e of r){s.set(e.attributes.position.array,p*3),l.set(e.attributes.normal.array,p*3),u.set(e.attributes.color.array,p*3);for(let t=0;t<e.index.count;t++)f[m++]=e.index.array[t]+p;p+=e.attributes.position.count,e.dispose()}let h=new w;h.setAttribute(`position`,new c(s,3)),h.setAttribute(`normal`,new c(l,3));let g=new Float32Array(2*i);for(let e=0;e<i;e++)g[2*e]=(s[e*3]+.69*s[e*3+1])/.68,g[2*e+1]=(s[e*3+2]-.87*s[e*3+1])/.68;return h.setAttribute(`uv`,new c(g,2)),h.setAttribute(`color`,new c(u,3)),h.setIndex(new c(f,1)),h.computeBoundingSphere(),h}function K(e,t,n){let r=[],i=[];for(let i=0;i<=18;i++){let a=i/18,o=(a-.5)*e,s=Math.sin(Math.PI*Math.min(1,a*1.08+.02))**.6,c=a>.8?(a-.8)/.2:0,l=t*.5*s*(1-.65*c*c),u=n*(1+.35*c*c);for(let e=0;e<=14;e++){let t=Math.PI*e/14,i=-Math.sin(t)*n*(1-.3*c)+u*.55;r.push(o,i,Math.cos(t)*l)}}for(let e=0;e<18;e++)for(let t=0;t<14;t++){let n=e*15+t,r=n+14+1;i.push(n,r,n+1,n+1,r,r+1)}let a=new w;return a.setAttribute(`position`,new F(r,3)),a.setIndex(i),a.computeVertexNormals(),a}function q(t,n,{seed:r,sun:i,sunlight:a,intensity:o,hemiSky:s,hemiGround:c,ambient:l}){let u=new M;u.name=`Swash cove`,t.add(u);let d=U(r),p=new P({vertexColors:!0,map:d.map,normalMap:d.normalMap,roughness:.94,metalness:0});p.normalScale.set(.55,.55);let m=new D(W(n,r),p);m.receiveShadow=!0,m.castShadow=!0,m.name=`Cove terrain`,u.add(m);let h=new P({vertexColors:!0,map:d.map,normalMap:d.normalMap,normalScale:new y(.56,.56),roughness:.72,metalness:0}),g=new D(G(n),h);g.castShadow=g.receiveShadow=!0,g.name=`Pebbles`,u.add(g);let _=new P({color:new j(.5,.5,.49),roughness:.55,side:2}),b=new P({color:new j(.11,.125,.14),roughness:.6,side:2}),S=new P({color:new j(.3,.29,.27),roughness:.8}),C=[];for(let[e,t,n,r,i]of[[-8.5,-27,.5,4.4,_],[9.5,-41,-.3,5.2,b],[-21,-63,.9,6,_]]){let a=new M,o=new D(K(r,r*.36,r*.13),i);o.castShadow=!0,a.add(o);let s=new D(new x(r*.32,r*.05,r*.3),S);s.position.set(-r*.05,r*.07,0),a.add(s);let c=new D(new x(r*.14,r*.13,r*.12),i===_?b:_);c.position.set(r*.12,r*.12,0),a.add(c),a.position.set(e,0,t),a.rotation.y=n,a.userData={x:e,z:t,yaw:n,length:r},u.add(a),C.push(a)}let E=[],O=new w,k=[];for(let t=0;t<=120;t++){let n=-700+900*t/120,i=Math.max(0,34*e(r+61,t*.07,2,4)-9)*Math.sin(Math.PI*t/120)**.5;E.push(i),k.push(n,-3,-420-40*Math.sin(t*.05),n,i,-420-40*Math.sin(t*.05)+18)}let A=[];for(let e=0;e<120;e++)A.push(2*e,2*e+2,2*e+1,2*e+1,2*e+2,2*e+3);O.setAttribute(`position`,new F(k,3)),O.setIndex(A),O.computeVertexNormals();let N=new D(O,new P({color:new j(.2,.205,.21),roughness:1,side:2}));u.add(N);let ee=new f(...i).normalize(),I=new T(new j(...a),o);I.position.copy(ee).multiplyScalar(30).add(new f(0,0,1)),I.target.position.set(0,0,1),I.castShadow=!0,I.shadow.mapSize.set(2048,2048);let L=I.shadow.camera;L.left=-6.5,L.right=6.5,L.top=6.5,L.bottom=-6.5,L.near=5,L.far=60,I.shadow.bias=-45e-6,I.shadow.normalBias=.003,I.shadow.autoUpdate=!1,I.shadow.needsUpdate=!0,u.add(I,I.target);let R=new v(new j(...s),new j(...c),l);u.add(R);function te(){u.removeFromParent(),u.traverse(e=>{e.geometry?.dispose(),e.material&&e.material.dispose()}),d.map.dispose(),d.normalMap.dispose(),I.shadow.map?.dispose?.()}return{group:u,ground:m,stones:g,boats:C,light:I,dispose:te}}var J={sun:[-.93,.475,-.118],sunlight:[1,.945,.86],intensity:4.65,hemiSky:[.62,.68,.76],hemiGround:[.42,.39,.35],ambient:.73,turbidity:.42,horizon:[.54,.62,.72],zenith:[.15,.29,.47]},Y={cove:{eye:[-1.97,1.72,2.99],target:[.26,.035,.66],drift:.04},macro:{eye:[-.32,1.65,2.45],target:[.05,.09,1.52],drift:.025},profile:{eye:[-2.64,.48,1.73],target:[.25,.085,.9],drift:.02}};async function ce({r:e,scene:t,camera:n,params:a,seed:c,fixed:l,inputs:u,invalidate:d}){let p=r({seed:c}),m=o({seed:c,anchor:6,depth:.4}),h=await i({renderer:e,backend:a.get(`solver`)??`auto`,beach:p,waves:m}),g=s({train:m,profile:e=>p.profileAt(0,e)-p.level,edge:h.minZ}),_=q(t,p,{seed:c,...J}),v=await V({renderer:e,swash:h,offshore:g,stones:p.stones,...J});n.near=.03,n.far=900,n.updateProjectionMatrix();let y={yaw:0,pitch:0,zoom:1,view:null},b=new f,x=new f,S=new f,C=0;function w(e,t,r){let i=Y[r]??Y.cove;y.view!==r&&Object.assign(y,{yaw:0,pitch:0,zoom:1,view:r});let a=u.keys,o=Math.min(.1,Math.max(0,t));a.has(`ArrowLeft`)&&(y.yaw+=.8*o),a.has(`ArrowRight`)&&(y.yaw-=.8*o),a.has(`ArrowUp`)&&(y.pitch+=.5*o),a.has(`ArrowDown`)&&(y.pitch-=.5*o),(a.has(`Equal`)||a.has(`NumpadAdd`))&&(y.zoom*=Math.exp(-.9*o)),(a.has(`Minus`)||a.has(`NumpadSubtract`))&&(y.zoom*=Math.exp(.9*o)),y.zoom=Math.min(2.6,Math.max(.4,y.zoom)),x.fromArray(i.target),S.fromArray(i.eye).sub(x);let s=S.length(),c=Math.atan2(S.x,S.z),l=Math.asin(S.y/s);c+=i.drift*Math.sin(e*.11+.4)+(u.yaw||0)+y.yaw,l+=.4*i.drift*Math.sin(e*.083)+(u.pitch||0)*.6+y.pitch;let d=Math.max(0,1-n.aspect);s*=(u.zoom||1)*y.zoom*(1+.85*d),l=Math.min(1.45,Math.max(.02,l+.1*d)),b.set(Math.sin(c)*Math.cos(l),Math.sin(l),Math.cos(c)*Math.cos(l)).multiplyScalar(s).add(x);let f=p.bed(b.x,b.z)+.06;b.y<f&&(b.y=f),Number.isFinite(u.height)&&(b.y=Math.max(f,u.height)),n.position.copy(b),n.lookAt(x),n.updateMatrixWorld()}function T(e){for(let t of _.boats){let{x:n,z:r,yaw:i,length:a}=t.userData,o=Math.cos(i)*a*.4,s=-Math.sin(i)*a*.4,c=g.heightAt(n+o,r+s,e),l=g.heightAt(n-o,r-s,e),u=g.heightAt(n-s*.4,r+o*.4,e),d=g.heightAt(n+s*.4,r-o*.4,e);t.position.y=p.level+.25*(c+l+u+d)-a*.02,t.rotation.set(Math.atan2(d-u,a*.32)*.8,i,Math.atan2(c-l,a*.8)*.8,`YXZ`)}}function E(e,r,i){if(!Number.isFinite(e))throw RangeError(`Expected finite time`);h.advance(Math.max(0,e)),C=e,w(e,r,i),T(h.displayClock),v.render(t,n,e)}async function D(){let e=await h.measure();return{study:`swash`,value:Math.round(e.front*1e4)/1e4,unit:`m`,quantity:`Auflaufzunge: Wasserfront vor der Ruhewasserlinie (Mittel über 6 m Strand)`,wetArea:e.wetArea,volume:e.volume,foamArea:e.foamArea,reach:e.reach,speed:e.speed,time:e.time}}function O(){h.reset(),C=0}function k(){v.dispose(),h.dispose?.(),_.dispose()}return{water:v,draw:E,proof:D,dispose:k,reset:O,resize(){d?.()},hint:`Drag or use arrows to look · Scroll to zoom`,get time(){return C}}}export{ce as build};