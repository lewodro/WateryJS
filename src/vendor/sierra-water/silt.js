// Sierra Water (MIT) · Rehan and Sierra Water contributors. See LICENSE.
// A stone lifts a ring of bed material while a diver sweeps it forward.
// Split the impulse, not the mass. Each lobe entrains only the grains
// available under its footprint and keeps its own trajectory and settling.
export function stirPatch(sim,x,z,energy=1,atBed=false,dx=0,dz=0){
  const q=sim.sample(x,z);
  if(!atBed&&q.depth>2.4)return sim.stir(x,z,energy);
  const angle=atBed?Math.atan2(dx,dz):Math.atan2(q.vx,q.vz);
  const twist=2.81*Math.sin(.37*x+.88*z);
  const lobes=atBed?6:5;
  const scale=atBed?.65:.55;
  let hit=sim.stir(x,z,(1-scale)*energy,0,0,atBed);
  for(let i=0;i<lobes;i++){
    const jitter=Math.sin(1.47+i*2.399+twist);
    const phi=angle+(atBed?.62*(i-2.5)+.21*jitter:1.257*i+twist);
    const u=Math.sin(phi),v=Math.cos(phi);
    const radius=.081+.032*jitter;
    const kick=(atBed?1.61:1.05)+.68*jitter;
    const lifted=sim.stir(x+radius*u,z+radius*v,scale*energy/lobes,kick*u,kick*v,atBed);
    hit||=lifted;
  }
  return hit;
}
