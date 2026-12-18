// Piecewise water volume carrying impact air. A station is an ellipsoid
// with compact support. Its extinction profile is (1 - radius²)². Integrate
// analytically between the eye, first bed and first exit, in world metres.
export const airCount=8
export const airInputs=Object.fromEntries(['waPlume','waPlumeBox','waMistBox',...Array.from({length:airCount},(_,i)=>['waJet'+i,'waMist'+i]).flat()].map(k=>[k,'vec4']))

export function createEntrainment(centre,width,level,station){
  const pitch=width/airCount,left=centre-width*.5+pitch*.5
  const cells=new Float32Array(airCount*4),work={}
  const span=[left,pitch,0,0],bounds=[0,0,0,0]
  const mist=new Float32Array(airCount*4),mistBounds=[0,0,0,0]
  let last
  function update(t){
    if(last===t)return
    let min=Infinity,max=-Infinity,bottom=0,strength=0
    span[2]=level(t)
    let lo=Infinity,hi=-Infinity,top=0,peak=0
    for(let i=0;i<airCount;i++){
      const x=left+i*pitch,k=i*4
      work.mist=0
      station(t,x,work)
      const depth=Math.max(.012,work.depth),radius=Math.max(.018,work.radius)
      const air=Math.max(0,work.density)
      cells[k]=work.z;cells[k+1]=radius;cells[k+2]=depth;cells[k+3]=air
      min=Math.min(min,work.z-radius);max=Math.max(max,work.z+radius)
      bottom=Math.max(bottom,depth);strength=Math.max(strength,air)
      const h=Math.max(.012,work.lift??0),r=Math.max(.018,work.spread??0),z=work.front??work.z
      mist[k]=z;mist[k+1]=r;mist[k+2]=h;mist[k+3]=Math.max(0,work.mist)
      lo=Math.min(lo,z-r);hi=Math.max(hi,z+r)
      top=Math.max(top,h);peak=Math.max(peak,mist[k+3])
    }
    bounds[0]=min;bounds[1]=max;bounds[2]=span[2]-bottom*1.21;bounds[3]=pitch*1.73
    mistBounds[0]=lo;mistBounds[1]=hi;mistBounds[2]=span[2]+1.36*top;mistBounds[3]=peak
    span[3]=strength
    last=t
  }
  function densityAt(x,y,z,t){
    update(t)
    if(y>span[2]||y<bounds[2]||z<bounds[0]||z>bounds[1])return 0
    let extinction=0
    for(let i=0;i<airCount;i++){
      const k=4*i,u=(x-left-i*pitch)/bounds[3],v=(y-span[2])/cells[k+2]+.21,w=(z-cells[k])/cells[k+1]
      const d=Math.max(0,1-u*u-v*v-w*w)
      extinction+=d*d*cells[k+3]
    }
    return extinction
  }
  return {update,densityAt,cells,span,bounds,mist,mistBounds}
}

export const plumeShader=/*glsl*/`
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
    ${Array.from({length:airCount-1},(_,i)=>'if(j=='+(i+1)+')jet=waMist'+(i+1)+';').join('\n    ')}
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
    ${Array.from({length:airCount-1},(_,i)=>'if(j=='+(i+1)+')jet=waJet'+(i+1)+';').join('\n    ')}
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
`
