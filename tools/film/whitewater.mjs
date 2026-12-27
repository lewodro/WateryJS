import {seabed} from '../barrel/flip.mjs'

// World-space metres, solver axes. Records are XYZ, velocity XYZ,
// radius, lifetime, phase and remaining launch steps and a transported erosion sample.
export function whitewater({r,width=16,seed,bed,peel},capacity){
  const bottom=seabed(r,width,false,bed)
  const nx=20*r,ny=8*r,plane=nx*ny
  const data=new Float32Array(11*capacity)
  const ids=peel?new Uint32Array(capacity):null
  const sources=new Uint32Array(plane*12*r)
  const weights=new Float32Array(sources.length)
  let count=0,state=seed>>>0
  function random(){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  function floor(x,z){
    return bottom[Math.floor(x*r)+42*r*Math.floor(z*r)]/r
  }
  function advance({mass,u,v,w,origin,lateral,vent},frame){
    let n=0
    for(let j=0;j<count*11;j+=11){
      let x=data[j],y=data[j+1],z=data[j+2]
      let vx=data[j+3],vy=data[j+4],vz=data[j+5]
      const radius=data[j+6],life=data[j+7]-1/24
      const a=Math.floor(x*r)-origin,b=Math.floor(y*r)-3*r,c=Math.floor(z*r)-lateral
      if(life<=0||a<1||a>=nx-1||b<0||c<1||c>=12*r-1)continue
      const i=a+nx*b+plane*c
      const wet=b<ny?mass[i]:0
      const phase=data[j+9]>0||wet<.16?0:wet<.73?1:2
      if(phase===0){
        const drag=.006+.015/(.6+radius*1000)
        vx+=(-3.2-4*Math.min(1,Math.max(0,y-6.8))-vx)*drag
        vy-=(9.81/24+vy*drag)
        vz+=(1.2-vz)*drag
      }else{
        const drag=phase===1?.57:.38
        vx+=(u[i]-vx)*drag
        vy+=(v[i]+(phase===2?.62:.08)-vy)*drag
        vz+=(w[i]-vz)*drag
      }
      x+=vx/24;y+=vy/24;z+=vz/24
      if(x<.1||x>=41.9||z<.1||z>=width-.1||y<floor(x,z)+radius+.0001)continue
      const k=n++*11
      if(ids)ids[k/11]=ids[j/11]
      data[k]=x;data[k+1]=y;data[k+2]=z
      data[k+3]=vx;data[k+4]=vy;data[k+5]=vz
      data[k+6]=radius;data[k+7]=life;data[k+8]=phase
      data[k+10]=data[j+10]
      data[k+9]=Math.max(0,data[j+9]-1)
    }
    const survivors=n
    let size=0,total=0
    for(let k=1;k<12*r-1;k++)for(let y=Math.floor(1.95*r);y<5.5*r;y++){
      for(let x=9*r;x<16*r;x++){
        const i=x+y*nx+k*plane,m=mass[i]
        if(m<.13||m>.89)continue
        const speed=Math.sqrt(u[i]**2+v[i]**2+w[i]**2)
        if(speed<2.6)continue
        const bend=Math.max(0,6*m-mass[i-1]-mass[i+1]-mass[i-nx]-mass[i+nx]-mass[i-plane]-mass[i+plane])
        const closing=mass[i+nx]>.16&&mass[i-nx]>.16?Math.max(0,v[i-nx]-v[i+nx]):0
        const falling=Math.max(0,-v[i]-.7)
        const contact=Math.min(1,Math.max(0,3.38-y/r))
        const impact=contact*(falling+.7*closing+vent[k]*1.6)
        const crest=y>3.9*r&&mass[i+nx]<.28?bend*.1:0
        const rate=(speed-2.6)**2*(impact+.055*falling*bend+crest)
        if(rate<.04)continue
        sources[size]=i
        // Negative sign identifies an entraining impact.
        total+=rate
        weights[size++]=impact>.26?-total:total
      }
    }
    // Stratify the entire front before allocating the emission budget.
    // A dense patch must not starve the far end of the crest.
    const births=Math.min(capacity-n,Math.round(capacity*.135*Math.min(1,total/(360*r*r))))
    let s=0
    for(let j=0;j<births;j++){
      const target=(j+random())*total/births
      while(s<size-1&&Math.abs(weights[s])<target)s++
      const i=sources[s],impact=weights[s]<0
      const k=Math.floor(i/plane)
      const x=(i%nx+origin+random())/r,y=3+(Math.floor(i/nx)%ny+random())/r
      const z=(k+lateral+random())/r
      if(z<.1||z>=width-.1||x>=41.9)continue
      // Inverse CDF for dN/dr proportional to r^-2.
      const radius=.0003/(1-.98*random())
      if(y<floor(x,z)+radius+.0001)continue
      const lip=Math.sqrt(u[i]**2+v[i]**2+w[i]**2)
      const curl=Math.sin(z*4.3+frame*.16+Math.sin(x*2.7))*.6+Math.sin(z*9.3-frame*.24)*.4
      const jet=impact&&random()<.69
      // Neighbouring launch sites share a fan direction for several frames.
      const rope=Math.sin(13*z+frame*.12+curl*2)
      const spread=.32+.68*(1-Math.max(0,rope))
      const side=random()<.19?-1:1
      const crest=!impact&&y>6.85
      const d=n++*11
      if(ids)ids[d/11]=frame*capacity+j
      data[d]=x;data[d+1]=y;data[d+2]=z
      data[d+3]=jet?.96*u[i]+side*(2.6+1.9*curl+random()*1.45*spread):u[i]+(random()-.5)*2-(crest?5:0)
      data[d+4]=jet?lip*(.8+.14*curl+.12*(random()-.5)):v[i]+(crest?random()*3.6:random()*1.25)
      data[d+5]=w[i]+(jet?curl*2+1.7*spread*(random()-.5)+2*((vent[k-1]||0)-(vent[k+1]||0)):random()-.5)
      data[d+6]=radius
      data[d+7]=impact?.95+random()*.92:.18+random()*.43
      data[d+8]=jet||mass[i]<.26?0:mass[i]<.7?1:2
      // Sample at birth in metres, then carry all three bands with the parcel.
      const a=x-frame*.012,b=y+.031*Math.sin(13*z),c=z+.027*Math.sin(18*x)
      data[d+10]=.46*Math.sin(a*15.708+c*4)*Math.cos(b*15.708-c*9)+
        .32*Math.cos(c*52.36+b*12)*Math.sin(a*52.36-b*23)+
        .22*Math.sin(b*157.08-a*53)*Math.cos(c*157.08+a*37)
      data[d+9]=jet?(rope>.62?11:5):0
    }
    const expired=count-survivors
    count=n
    return {count,born:n-survivors,expired}
  }
  function restore(array,randomState){
    if(array.length%11||array.length>data.length)throw Error('Invalid particle checkpoint')
    data.set(array);count=array.length/11;state=randomState>>>0
  }
  return {advance,restore,floor,ids,get particles(){return data.subarray(0,count*11)},get state(){return state}}
}
