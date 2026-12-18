import {stirPatch} from './vendor/sierra-water/silt.js';
import {smooth,clamp} from './vendor/sierra-water/world.js';

// A short history attached to a patch of bed. Accumulate Sierra's lifted
// lobes in two lateral groups per contact. Preserve both the combined
// impulse and the centroid. Individual strokes settle after the actor
// leaves. The renderer only reads the compacted visible packets.
export const puffLimit=18;
export const settleTime=4.2;
// Instantaneous compact source. Initial relative momentum decays quickly,
// while the slow current near the bottom keeps carrying the fine fraction.
export function sedimentTrace(event,x,z,t,ux=0,uz=0){
  const age=t-event.time
  if(age<0||age>=3.1||!(event.silt>0))return 0
  const slip=.142*(1-Math.exp(-4.6*age))
  const vx=event.vx??0,vz=event.vz??0
  const dx=x-event.x-age*.51*ux-slip*vx,dz=z-event.z-age*.51*uz-slip*vz
  const stretch=1+.8*Math.min(1,Math.hypot(vx,vz))
  const d=(dx*vx+dz*vz)/Math.max(.0001,Math.hypot(vx,vz))
  const r=.62*(event.radius??.085)+.168*Math.sqrt(age)
  return event.strength*event.silt*Math.exp(-(dx*dx+dz*dz+d*d*(1/(stretch*stretch)-1))/(r*r)-.87*age)*
    smooth(0,.11,age)*(1-smooth(2.2,3.1,age))
}
export function bedSediment(){
  const clouds=new Float32Array(puffLimit*4);
  const count={value:0},uniforms={siltClouds:{value:clouds},siltCount:count};
  const packets=Array.from({length:puffLimit},()=>({mass:0}));
  const lobes=[{},{}],local={depth:0};
  let dx=0,dz=0,cursor=0,steps=0,travel=0;
  const bed={sample:()=>local,stir(x,z,mass,u=0,v=0){
    const l=lobes[u*dz-v*dx<0?0:1];
    l.x+=x*mass;l.z+=z*mass;l.u+=u*mass;l.v+=v*mass;l.mass+=mass;
    return true;
  }};
  function clear(){
    for(const p of packets)p.mass=0;
    count.value=cursor=steps=travel=0;
    clouds.fill(0);
  }
  function lift(x,z,t,mass){
    for(const l of lobes)l.x=l.z=l.u=l.v=l.mass=0;
    stirPatch(bed,x,z,mass,true,dx,dz);
    for(const l of lobes)if(l.mass>0){
      const p=packets[cursor];
      cursor=(cursor+1)%puffLimit;
      p.x=l.x/l.mass;p.z=l.z/l.mass;p.u=l.u/l.mass;p.v=l.v/l.mass;p.mass=l.mass;p.start=t;
    }
  }
  function stir(now,dt,mode,speed,depth,submerged,from,to,forward){
    if(!(dt>0))return;
    if(speed<.1||depth<.03){travel=0;return;}
    const walk=mode==='walk',boat=mode==='boat';
    const gap=walk?depth:boat?depth-.31:depth-submerged;
    const touch=walk?1-smooth(.6,.95,gap):boat?1-smooth(.22,.85,gap):1-smooth(.46,.93,gap);
    const strength=touch*clamp(speed*(boat?.19:.54),0,1)*smooth(.03,.16,depth);
    if(strength<.01){travel=0;return;}
    const sx=to.x-from.x,sz=to.y-from.y;
    const advance=Math.hypot(sx,sz)/(boat?.96:walk?.69:.64);
    if(advance<1e-8)return;
    local.depth=depth;dx=forward.x;dz=forward.y;
    travel+=advance;
    while(travel>=1-1e-8){
      travel=Math.max(0,travel-1);
      const back=travel/advance,side=boat?0:(steps%2?1:-1)*(walk?.115:.18);
      const trail=boat?1.39:walk?.073:.51;
      lift(to.x-sx*back-dx*trail-dz*side,to.y-sz*back-dz*trail+dx*side,now-back*dt,strength);
      steps++;
    }
  }
  function update(now){
    let n=0;
    for(const p of packets)if(p.mass>0){
      const age=Math.max(0,now-p.start);
      if(age>=settleTime){p.mass=0;continue;}
      // Drag arrests the initial impulse, then local current advects
      // the plume. Evaluating by age keeps cuts and slow frames stable.
      const distance=.216*(1-Math.exp(-4.3*age));
      const i=n++*4;
      clouds[i]=p.x+p.u*distance;clouds[i+1]=p.z+p.v*distance;
      clouds[i+2]=age;clouds[i+3]=p.mass;
    }
    count.value=n;
  }
  return {uniforms,clear,stir,update,breakTrack(){travel=0;},stats:()=>({steps,puffs:count.value})};
}

export const sedimentGLSL=/* glsl */`
uniform int siltCount;
uniform vec4 siltClouds[${puffLimit}];
float bedLoad(vec2 p,vec2 velocity,float pixel,float grit){
  float dust=0.;
  for(int i=0;i<${puffLimit};i++){
    if(i>=siltCount)break;
    vec4 cloud=siltClouds[i];
    float age=cloud.z;
    vec2 d=p-cloud.xy-velocity*age*.37;
    float spread=.064+.201*sqrt(age);
    float r2=dot(d,d)/(spread*spread+pixel*pixel);
    if(r2>5.5)continue;
    float settle=exp(-age*.716)*smoothstep(.0,.112,age)
      *(1.-smoothstep(2.44,${settleTime},age));
    dust+=cloud.w*settle*exp(-r2*(.85+.86*grit));
  }
  return 1.-exp(-2.87*dust);
}
`;
