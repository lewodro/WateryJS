// Each measured connection feeds a train of launches on the travelling
// break. Stratify a full second per train, including the previous cycle.
export function launches(wave,lite){
  const n=wave.sources.length/5
  const per=Math.floor((lite?10000:40000)/n)
  const count=n*per,records=new Float32Array(count*4),origins=new Float32Array(count*3)
  const motion=new Float32Array(count*4)
  let seed=812
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  for(let i=0;i<count;i++){
    const k=5*(i%n),j=Math.floor(i/n)
    const phase=(j+rand())/per
    const fan=phase*2*Math.PI+2*k
    records[4*i]=wave.sources[k]+phase
    records[4*i+1]=wave.sources[k+3]+.15*Math.sin(5*fan)+.29*rand()
    records[4*i+2]=rand()
    records[4*i+3]=rand()
    origins[3*i]=wave.sources[k+1]+.095*Math.cos(4*fan)
    origins[3*i+1]=wave.sources[k+2]
    const speed=wave.sources[k+4]
    origins[3*i+2]=speed
    // A low fan runs towards the open face. Taller plumes travel back
    // over the spent shoulder. Both start at the same measured bridge.
    const crown=j%5===0
    const a=records[4*i+2],b=records[4*i+3]
    motion[4*i]=crown?1.8+a*2.7:1+a*2.5
    motion[4*i+1]=crown?1.1+.18*speed+b:.39*speed+2.35*b+.68*Math.sin(fan*4)
    motion[4*i+2]=crown?-.65-1.6*a:1.65+2.7*a+.48*Math.cos(3*fan)
    motion[4*i+3]=crown?.42:.82
  }
  return {count,records,origins,motion}
}

export const sprayVertex=`
  uniform float time;
  attribute vec4 launch;
  attribute vec4 motion;
  varying float distanceM;
  attribute vec3 source;
  varying vec2 coord;
  varying float opacity;
  varying float shade;
  void main(){
    float t=fract(time-launch.x);
    float a=launch.z,b=launch.w;

    vec3 velocity=motion.xyz;
    vec3 p=vec3(source.xy,launch.y)+velocity*t;
    p.y-=4.905*t*t;
    velocity.y-=9.81*t;
    vec4 v=viewMatrix*vec4(p,1.);
    distanceM=-v.z;
    vec2 speed=(viewMatrix*vec4(velocity,0.)).xy;
    vec2 dir=normalize(speed+vec2(.0001));
    float size=.006/(1.-.78*fract(a*123.));
    bool mist=fract(b*45.)<.08;
    if(mist)size=.24+.37*a;
    #ifdef LITE
      size*=1.78;
    #endif
    v.xy+=dir*position.y*(size+.011*length(speed))+vec2(dir.y,-dir.x)*position.x*size;
    coord=uv*2.-1.;
    float age=t/motion.w;
    opacity=(mist ? .041 : .59)*smoothstep(0.,.09,age)*(1.-smoothstep(.62,1.,age))*smoothstep(1.94,2.25,p.y);
    float roll=sin(7.*p.z+3.*p.y-6.283*time)*cos(6.*p.x-12.566*time);
    shade=smoothstep(1.79,3.44,p.y+.59*roll+.26*a);
    gl_Position=projectionMatrix*v;
  }`
export const sprayFragment=`
  uniform sampler2D waterDepth;
  uniform vec2 inverseSize;
  varying float distanceM;
  varying vec2 coord;
  varying float opacity;
  varying float shade;
  void main(){
    float r=dot(coord,coord);
    if(r>1.||opacity<.001)discard;
    float depth=texture2D(waterDepth,gl_FragCoord.xy*inverseSize).r;
    float gap=.025*500./(500.-depth*(500.-.025))-distanceM;
    float contact=smoothstep(0.,.14,gap);
    float light=clamp(shade+.18*coord.y+.17*r,0.,1.);
    vec3 c=mix(vec3(.55,.74,.8),vec3(.96,.98,.99),light);
    gl_FragColor=vec4(c,contact*opacity*(1.-r));
  }`
