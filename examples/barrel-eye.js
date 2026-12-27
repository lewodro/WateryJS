// Cache coordinates, in metres. Score a small sphere around the lens and
// the air corridor ahead. Prefer the nominal track to reduce jitter.
export function tubeEye(volume,R,x0,z0,frame){
  const closing=Math.max(0,Math.min(1,(frame-61)/10))
  const nx=20*R,plane=nx*8*R
  const rho=(a,b,c)=>volume[4*(a+b*nx+c*plane)]
  // Test interpolated density as sampled by the browser. At preview
  // resolution the nearest voxel can be dry inside a wet interpolation.
  function density(x,y,z){
    const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
    const u=x-a,v=y-b,w=z-c
    return ((1-u)*rho(a,b,c)+u*rho(a+1,b,c))*(1-v)*(1-w)+
      ((1-u)*rho(a,b+1,c)+u*rho(a+1,b+1,c))*v*(1-w)+
      ((1-u)*rho(a,b,c+1)+u*rho(a+1,b,c+1))*(1-v)*w+
      ((1-u)*rho(a,b+1,c+1)+u*rho(a+1,b+1,c+1))*v*w
  }
  let best=-Infinity,X=x0,Y=2.85,Z=z0,clearance=0
  for(let k=-3;k<=3;k++)for(let j=-6;j<=6;j++)for(let i=-9;i<=9;i++){
    const x=x0+i*.13,y=2.85+j*.13,z=z0+k*.19
    const Xr=(x+10)*R-.5,Yr=y*R-.5,Zr=z*R-.5
    let blocked=0
    for(let n=0;n<9;n++){
      const depth=n*.14*R
      const value=density(Xr,Yr,Zr-depth)
      blocked+=Math.max(0,value-14)/(n+1)
    }
    const a=Math.round((x+10)*R-.5),b=Math.round(y*R-.5),c=Math.round(z*R-.5)
    let d2=Math.ceil(.42*R)**2,open=0
    const radius=Math.sqrt(d2)
    for(let dz=-radius;dz<=radius;dz++)for(let dy=-radius;dy<=radius;dy++)
      for(let dx=-radius;dx<=radius;dx++){
        const d=dx*dx+dy*dy+dz*dz
        if(d<d2&&rho(a+dx,b+dy,c+dz)>40)d2=d
      }
    for(;open<3*R&&rho(a,b,c-open)<48;open++);
    const d=Math.sqrt(d2)/R
    // Follow the lower air corridor instead of jumping to clear sky
    // above the collapsing roof as the upper cavity opens.
    const score=Math.min(.29,d)*5+open/R*.045-blocked*.026-.075*Math.hypot(i+3*closing,j+2*closing,k*1.6)
    if(score>best){X=x;Y=y;Z=z;best=score;clearance=d}
  }
  return [X,Y,Z,clearance]
}
