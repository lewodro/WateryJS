import * as T from 'three'

// Two low fans peel off the bow shoulders. The stem throws one sheet of water
// for just under half a second, then rests. A point of the sheet is named by the
// moment it left the hull (u) and how hard it was thrown (v), so its place is
// closed-form in time and the few drops ride on the same arcs as the sheet.
const PERIOD=1.6,G=9.81
const hash=(k,n)=>{const x=Math.sin(k*127.1+n*311.7)*43758.5453;return x-Math.floor(x)}
/** Start, duration, strength and seed of the latest burst on a side (0 port, 1 starboard). */
export function burst(t,side,out=new T.Vector4()){
 const off=side*.57-1.1,k=Math.floor((t-off)/PERIOD),h=n=>hash(k+side*57,n)
 return out.set(off+k*PERIOD+.42*h(1),.4+.14*h(2),.9+.2*h(3),h(4)*40)
}
const fling=`
uniform float uTime,lift;
uniform vec4 bursts[2];
// age: seconds in the air, flight: share of the arc already flown
vec3 fling(float u,float v,float side,out float age,out float flight,out float seed){
 vec4 b=bursts[int(side)];
 float left=b.x+u*b.y,way=side*2.-1.;
 seed=b.w;
 age=max(0.,uTime-left);
 float t0=min(left,uTime),yaw=.104*cos(.36*t0);
 // The throw swells and fades within a burst, which bends the lip to a crescent.
 float push=b.z*(.5+.5*smoothstep(0.,.3,u)*(1.-.5*smoothstep(.6,1.,u)));
 float up=(1.25+2.2*v)*push;
 vec2 from=vec2(way*(.56+.06*v),-1.42);
 vec3 at=vec3(1.2*sin(.36*t0)+from.x-yaw*from.y,lift,14.-4.05*t0+from.y+yaw*from.x);
 flight=age*${G}/(2.*up);
 // Outward it must outrun the flare of the hull that follows it.
 return at+vec3((way*(1.4+1.6*v)*push+.432*cos(.36*t0))*age,up*age-${G/2}*age*age,-.8*age);
}`
export function bowSpray(uniforms,common){
 uniforms.bursts={value:[new T.Vector4(),new T.Vector4()]}
 uniforms.lift={value:0}
 const group=new T.Group(),U=30,V=7,at=[],side=[],index=[]
 for(const s of [0,1]){
  const base=at.length/3
  for(let i=0;i<=U;i++)for(let j=0;j<=V;j++){at.push(i/U,j/V,0);side.push(s)}
  for(let i=0;i<U;i++)for(let j=0;j<V;j++){const a=base+i*(V+1)+j,b=a+V+1;index.push(a,b,a+1,a+1,b,b+1)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(at,3))
 g.setAttribute('side',new T.Float32BufferAttribute(side,1));g.setIndex(index)
 const hidden=`float ground=texture2D(depthMap,gl_FragCoord.xy/res).r;if(ground<gl_FragCoord.z)discard;`
 const film=new T.Mesh(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:fling+`attribute float side;varying vec3 p;varying vec4 f;varying float seed;void main(){
   float age,flight;p=fling(position.x,position.y,side,age,flight,seed);f=vec4(position.xy,age,flight);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:common+`uniform sampler2D depthMap;uniform vec2 res;varying vec3 p;varying vec4 f;varying float seed;
  float soft(vec2 q){return texture2D(grain,(q+.5)/512.).r;}
  void main(){
   ${hidden}
   // Ribs run along the arcs, wander a little and end in unequal fingers.
   float wide=soft(vec2(f.x*5.+seed,seed+f.y*.7)),rib=soft(vec2(f.x*23.+seed*3.+f.y*1.3,seed+f.y*2.3));
   float lip=1.16-.44*wide-.28*rib-.1*f.z,edge=lip-f.y;
   float a=smoothstep(0.,.24,edge)*smoothstep(0.,.1,f.x)*(1.-smoothstep(.84,1.,f.x));
   a*=1.-smoothstep(.55,.95,f.w);
   // Water thins as the sheet spreads, so it opens between the ribs before it lands.
   float body=wide*.35+rib*.65;
   a*=smoothstep(.0,.3,body+.22-f.z*.95)*(.2+.5*smoothstep(.32,.68,body));
   float rim=(1.-smoothstep(.04,.25,edge))*.6+.4*smoothstep(.45,.7,rib),lit=sunVisibility(p);
   vec3 c=mix(vec3(.36,.39,.36),lightTint*(.86+.28*lit),.4+.38*rim);
   gl_FragColor=vec4(c,a);}`}))
 const drop=[],dropSide=[]
 for(const s of [0,1])for(let i=0;i<11;i++){drop.push(.18+.62*(i+hash(i,s+5)*1.6)/11,.66+.38*hash(i,s+9),.011+.015*hash(i,s+3)**2);dropSide.push(s)}
 const d=new T.BufferGeometry()
 d.setAttribute('position',new T.Float32BufferAttribute(drop,3));d.setAttribute('side',new T.Float32BufferAttribute(dropSide,1))
 const drops=new T.Points(d,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:fling+`uniform vec2 res;attribute float side;varying float a;void main(){
   float age,flight,seed;vec3 p=fling(position.x,position.y,side,age,flight,seed);
   vec4 eye=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
   float px=position.z*projectionMatrix[1][1]*res.y/-eye.z;
   gl_PointSize=clamp(px,2.,9.);
   // They leave the lip once it tears and go before they touch the water.
   a=smoothstep(.08,.2,age)*(1.-smoothstep(.66,.97,flight))*smoothstep(.7,2.,px);}`,
  fragmentShader:`uniform sampler2D depthMap;uniform vec2 res;uniform vec3 lightTint;varying float a;void main(){
   ${hidden}
   gl_FragColor=vec4(mix(vec3(.6),lightTint,.6)*1.05,a*.7*(1.-smoothstep(.3,.5,length(gl_PointCoord-.5))));}`}))
 film.frustumCulled=drops.frustumCulled=false;group.add(film,drops)
 return {group,update(t,lift){
  for(const s of [0,1])burst(t,s,uniforms.bursts.value[s])
  uniforms.lift.value=lift
 }}
}
