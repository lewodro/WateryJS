export const light=`
uniform sampler2D grain;
uniform float time;
uniform float tube;
uniform float speed;
varying vec3 world;
float n(vec2 p){return texture2D(grain,p/256.).r;}
float fb(vec2 p){
  return
  #ifdef LITE
    .65*n(p)+.35*n(p*2.13)
  #else
    .54*n(p)+.27*n(p*2.13)+.13*n(p*4.3)+.06*n(p*8.9)
  #endif
  ;
}
vec3 sky(vec3 d){
  float h=max(0.,d.y);
  vec3 c=mix(vec3(.81,.89,.94),vec3(.18,.55,.88),smoothstep(.0,.68,h));
  vec2 p=d.xz/(h+.13)*4.7;
  c=mix(c,vec3(.98),.66*smoothstep(.555,.76,fb(p))*smoothstep(.02,.2,h));
  float a=atan(d.z,d.x);
  float q=abs(a+1.99);
  if(tube>.5)q=abs(a+1.32);
  float ridge=(.083+.095*fb(vec2(a*17.,2.)))*(1.-smoothstep(.04,.53,q));
  if(d.y<0.)c=vec3(.66,.8,.88);
  if(d.y<ridge&&ridge>.001&&d.y>-.009){
    float slope=fb(vec2(42.*a+18.*h,62.*h));
    c=mix(vec3(.12,.27,.36),vec3(.45,.71,.29),smoothstep(.25,1.,h/ridge)*slope);
    c=mix(c,vec3(.55,.73,.81),.11);
  }
  return c;
}
`
export const water=light+`
varying vec3 N;
varying float arc;
varying float depthM;
void main(){
  vec3 eye=normalize(cameraPosition-world);
  vec3 normal=normalize(N);
  float high=smoothstep(2.15,4.4,world.y);
  float curl=1.-smoothstep(3.,5.,world.x);
  vec2 p=vec2(world.z-speed*time,arc-3.1*time);
  p+=.19*vec2(fb(p*3.),fb(p*3.+18.));
  float lines=fb(p*vec2(45.,6.));
  vec2 w=world.xz*vec2(17.,8.)+vec2(time*6.,-time*7.);
  vec2 rip=vec2(fb(w),fb(w+41.))-.5;
  normal=normalize(normal+vec3(rip.x*.21,(lines-.5)*.11,rip.y*.16+(lines-.5)*.19*curl));
  float fres=pow(1.-clamp(dot(normal,eye),0.,1.),4.);
  vec3 refl=reflect(-eye,normal);
  // Spectral attenuation through the actual folded section.
  vec3 trans=exp(-vec3(2.35,.93,1.18)*depthM);
  float veil=fb(p*vec2(4.,1.7));
  float under=max(0.,-normal.y);
  float sun=clamp(dot(normal,normalize(vec3(.4,.8,-.25))),0.,1.);
  vec3 base=mix(vec3(.009,.20,.27),vec3(.01,.47,.45),high);
  base=mix(base,vec3(.035,.38,.43),smoothstep(3.2,6.,world.x));
  base+=vec3(.08,.14,.12)*sun;
  base+=vec3(.47,.37,.38)*trans*(.56+.68*veil)*(.64+.36*under);
  base+=vec3(.35,.22,.2)*under*tube*(.27+veil);
  base+=vec3(.0,.045,.045)*tube*curl;
  base+=vec3(.18,.22,.2)*(veil-.5)*curl*(1.-.59*tube);
  base+=vec3(.125,.153,.14)*(lines-.5)*curl;
  base+=vec3(.1,.13,.13)*rip.x;
  base+=vec3(.03,.07,.07)*curl*tube*high;
  base*=1.-.23*curl*(1.-high)*(1.-tube);
  vec3 skyLight=mix(vec3(.06,.32,.4),vec3(.72,.86,.96),smoothstep(-.04,.45,refl.y));
  skyLight=mix(skyLight,sky(refl),.36*sun*high*smoothstep(.04,.3,refl.y));
  vec3 c=mix(base,skyLight,.036+.44*fres+.27*sun*high);
  c+=vec3(.17,.24,.28)*pow(max(0.,dot(refl,normalize(vec3(-.6,.24,-.76)))),510.);
  vec2 lace=p*vec2(5.,4.);
  float fine=fb(lace*2.);
  float vein=abs(fb(lace+fine*2.)-.49);
  float foam=(1.-smoothstep(.009,.051,vein))*smoothstep(.44,.67,fb(p*1.65)+.13*fine);
  float wash=smoothstep(-1.9,.45,world.z)*(1.-smoothstep(4.,7.,world.x))*(1.-high);
  float mask=max(wash,.49*curl*(1.-high)+.07);
  c=mix(c,vec3(.82,.95,1.),foam*mask*mix(.82,.14,tube));
  float churn=(1.-smoothstep(.2,1.15,abs(world.z-.25)))*smoothstep(3.65,4.35,world.x)
             *(1.-smoothstep(4.5,5.55,world.x))*(1.-smoothstep(2.12,2.52,world.y));
  c=mix(c,vec3(.69,.85,.88),churn*(.36+.6*veil));
  float spent=smoothstep(-.32,.95,world.z)*(1.-smoothstep(2.9,4.38,world.y));
  float trail=spent*smoothstep(3.,4.7,world.x)*(1.-smoothstep(5.,7.,world.x));
  c=mix(c,vec3(.73,.88,.92),spent*(.07+.20*veil)+trail*(.1+.58*foam+.18*fine));
  float glint=pow(max(0.,dot(refl,normalize(vec3(.24,.08,-1.)))),15.);
  c+=tube*glint*vec3(.33,.37,.38)*smoothstep(.49,.81,rip.x+.5)*smoothstep(.08,.84,normal.y)*(1.-high);
  float distanceToSea=length(world.xz);
  c=mix(c,vec3(.56,.71,.83),.39*tube*smoothstep(4.,12.,distanceToSea)*(1.-high));
  c=mix(c,vec3(.66,.8,.88),smoothstep(7.,46.,distanceToSea));
  vec3 shoulder=max(c-.64,0.);
  c=min(c,.64)+.345*(1.-exp(-shoulder/.345));
  gl_FragColor=vec4(c,1.);
}`
