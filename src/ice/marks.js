import {randomStream,ramp} from './fracture.js'

// A pressure envelope controls both blade contact and the one-sided burr.
// Inverse CDF of a bounded r^-2 distribution keeps most crumbs fine.
export function scoreIce(marks,r,x,z,u,v,phase,load,double=false,gouge=false){
  const pressure=load*ramp(0,.09,phase)*ramp(1,.86,phase)
  if(pressure<.075||r()>.64+pressure)return
  const dx=u-x,dz=v-z,angle=Math.atan2(dz,dx),nx=-Math.sin(angle),nz=Math.cos(angle)
  const width=gouge?Math.min(.025,.002+.023*pressure*(.7+.6*r()))
    :Math.min(.015,.002+.011*pressure*(.6+.6*r()))
  marks.cuts.push([x,z,u,v,width])
  if(double){
    const shift=width*.6+.003
    marks.cuts.push([x+nx*shift,z+nz*shift,u+nx*shift,v+nz*shift,.002])
  }
  const brake=pressure>1
  for(let k=0;k<Math.floor(pressure*(gouge?13:6))+(brake?16:0);k++){
    const t=r(),side=width*.36+r()**3*(brake?.144:.012+.028*pressure)
    const radius=(gouge?.00092:.00048)*(.34+.68*pressure)/(1-.95*r())
    marks.chips.push([x+t*dx+side*nx,z+t*dz+side*nz,radius,angle+.36+.9*r()])
  }
}

/** Metres, surface at y=0. Each sheet segment retains the signed path direction. */
export function iceMarks({seed=6138,thickness=.15}={}){
  if(!Number.isFinite(seed)||!(thickness>.02&&thickness<2))throw RangeError('Invalid ice column')
  const r=randomStream(seed),chips=[],air=[],faults=[],cuts=[]
  const marks={thickness,chips,air,faults,cuts}
  for(let i=0;i<240;i++){
    const x=r()*14-7,z=r()*20-15,size=.001+.019*r()**5
    const n=r()<.13?6:1
    for(let j=0;j<n;j++){
      const radius=size*(.5+r()*.5)
      const depth=n===1?.15+.7*r():.1+.15*j
      air.push([x+j*.0006,-thickness*depth,z,radius,Math.min(thickness*.04,radius*(n===1?.55:.14))])
    }
  }
  for(let i=0;i<30;i++){
    const cut=i<18,angle=r()*6.28,turn=(cut?.18+r()*.35:i%2?.006:.75)*(r()<.5?-1:1)
    let x=r()*10-5,z=r()*17-13,a=angle
    for(let j=0;j<110;j++){
      const u=x,v=z
      a+=turn*.07+(cut?0:(r()-.5)*.032)
      const dx=Math.cos(a),dz=Math.sin(a)
      x+=dx*.07;z+=dz*.07
      if(!cut){
        faults.push([u,v,x,z])
        continue
      }
      const load=.36+.33*Math.sin(j*.21+i)+.18*Math.cos(j*.57)
      scoreIce(marks,r,u,v,x,z,j/109,load,i%5===0)
    }
  }
  for(let i=0;i<1100;i++)chips.push([r()*12-6,r()*20-15,.0004+.004*r()**8,r()*6.28])
  for(let i=0;i<720;i++){
    const radius=.00035+.00165*r()**3
    air.push([r()*7-3.5,-thickness*(.12+.76*r()),r()*14-11,radius,radius*.7])
  }
  // Fine ice dust accumulates unevenly around the traffic corridor.
  for(let i=0;i<5100;i++){
    const z=r()*16-13,x=(r()+r()-1)*4.8+.46*Math.sin(z*.7)
    chips.push([x,z,.00033+.0028*r()**5,r()*6.28])
  }
  for(let i=0;i<18;i++){
    const x=r()*12-6,z=r()*18-14,radius=.01+.14*r()**3
    for(let j=0;j<5;j++){
      const a=radius*(1-.18*j)
      air.push([x+j*.004,-thickness*(.17+.16*j),z-j*.002,a,Math.min(.025*thickness,.055*a)])
    }
  }
  return marks
}
