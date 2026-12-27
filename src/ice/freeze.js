import {randomStream,ramp} from './fracture.js'
import {makeWaterGrain} from '../microstructure.js'

// Periodic spectral noise. Bilinear reconstruction keeps the larger
// wavelengths continuous across the pixel grid.
export function freezeNoise(seed){
  const g=makeWaterGrain(seed,256)
  const at=(x,y)=>g[4*((x&255)+256*(y&255))+2]/255-.5
  return (x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
  }
}

// Red and green encode extinction and scattering of trapped air.
// Draw successive bursts at the same site, staggered as the front falls.
export const vesselGasExtent=.74

export function gasLayers(seed,n,count,vessel){
  const layers=Array.from({length:count},()=>new Uint8ClampedArray(n*n*2))
  const r=randomStream(seed)
  function lens(k,x,y,a,b,t,shaft=false){
    // Concentrate the atlas on the wetted interior. Preserve a gutter
    // around the meniscus and keep physical lengths in sheet units.
    if(vessel){
      x=(x-n*.5)/vesselGasExtent+n*.5
      y=(y-n*.5)/vesselGasExtent+n*.5
      a/=vesselGasExtent
      b/=vesselGasExtent
    }
    const p=layers[k],c=Math.cos(t),s=Math.sin(t)
    const needle=shaft||vessel&&a>b*3
    const margin=needle?b*1.65+1:b
    const w=Math.ceil(Math.abs(c)*a+margin),h=Math.ceil(Math.abs(s)*a+margin)
    const phase=r()*6
    for(let j=Math.max(0,Math.floor(y-h));j<Math.min(n,y+h);j++)
      for(let i=Math.max(0,Math.floor(x-w));i<Math.min(n,x+w);i++){
        const u=((i-x)*c+(j-y)*s)/a,v=((j-y)*c-(i-x)*s)/b
        if(needle&&(Math.abs(u)>1||Math.abs(v)>2.1+.63/b))continue
        // One end of a needle pinches off as dissolved gas is exhausted.
        const taper=shaft?1:.82-.36*u+.16*Math.sin(phase+u*8)
        const transverse=shaft?v:needle?(v-.29*Math.sin(phase+u*4)-.2*u*u)/taper:v
        const d=Math.hypot(u,transverse)+.06*Math.sin(phase+u*5+v*2)
        const id=(j*n+i)*2,f=Math.min(1,b)
        if(needle){
          // Integrate the tapered section over a texel, including narrow
          // tips whose centre line falls between adjacent rows.
          if(Math.abs(u)>1)continue
          const radius=shaft?b:Math.sqrt(1-u*u)*b*taper
          const offset=transverse*b*taper
          const lower=Math.max(-radius,offset-.63),upper=Math.min(radius,offset+.63)
          if(upper<=lower)continue
          const coverage=(upper-lower)/1.26
          const wall=coverage*(.86+.14*Math.sin(phase+u*19))
          const bright=ramp(-.35,.49,(upper+lower)*.5/Math.max(radius,.01))
          p[id]=Math.max(p[id],wall*147)
          p[id+1]=Math.max(p[id+1],wall*(56+bright*165))
          continue
        }
        if(d>1.3)continue
        // The meniscus occupies a smaller fraction of a broad disc.
        // Preserve the integrated rim energy on subpixel inclusions.
        const width=vessel?.31:Math.min(.36,.085+.95/b)
        p[id]=Math.max(p[id],255*f*ramp(1,.98-width,d))
        // Transform the elliptical rim back to sheet coordinates so every
        // gas disc catches the same raking sun, regardless of its rotation.
        const along=.25*(u*c-v*s)+.966*(u*s+v*c)
        const caustic=Math.max(0,along)**5
        const glow=vessel?.52+.45*v:.12+.54*Math.max(0,along)+.47*caustic
        const edge=ramp(.94-width,.96,d)*ramp(.97+width,.97,d)
        p[id+1]=Math.max(p[id+1],255*f*edge*glow)
      }
  }
  for(let i=0;i<(vessel?18800:3800);i++){
    const x=r()*n,y=r()*n,a=n*(.00048+(vessel?.0028:.0048)*r()**12)*(vessel?.61:1)
    const stack=r()<.17,start=Math.floor(count*r())
    for(let k=0;k<count;k++)if(k===start||stack&&r()<.74){
      const size=a*(.6+.6*r())
      lens(k,x+k*.3,y+k*.14,size,size*(vessel?.89:.82),r()*6)
    }
  }
  if(!vessel){
    // Slow vents repeatedly freeze over at the same bed location.
    // The projected separation is mostly from refraction through depth.
    const vent=randomStream(seed+433)
    for(const [x,y] of [[.426,.517],[.602,.413],[.392,.459],[.517,.572]]){
      const size=n*(.0032+vent()*.0021)
      const tilt=vent()*Math.PI
      for(let k=0;k<count;k++){
        const radius=size*(.57+.33*vent()+.29*k/count)
        lens(k,n*x+size*.22*vent(),n*y+size*.22*vent(),radius,radius*.79,tilt)
      }
    }
    // Intermittent vents shed small satellites along a slanted column.
    // Successive discs lose volume and wander with the current.
    for(let i=0;i<92;i++){
      let x=r()*n,y=r()*n,a=n*(.002+.005*r())
      const angle=r()*6.28,dx=Math.cos(angle),dy=Math.sin(angle)
      for(let k=count-1;k>=0;k--){
        x+=dx*a*.64;y+=dy*a*.64
        lens(k,x,y,a,a*(.61+.28*r()),angle)
        for(let j=0;j<7;j++){
          const side=(r()-.5)*a*2.7,d=a*(1+3*r()),b=a*(.07+.24*r())
          lens(k,x+dx*d-dy*side,y+dy*d+dx*side,b,b*.81,angle+r())
        }
        a*=.52+.39*r()
      }
    }
  }
  // Needles advance in rows from competing fronts. A grain boundary
  // terminates one family and admits the next at a different angle.
  if(vessel){
    // Each freeze front starts on the wetted rim. Integrate along a
    // gently turning axis and keep daughter arms on the parent plane.
    const stream=randomStream(seed+372)
    function stroke(layer,x,y,a,length,width,shaft=false){
      const half=length*.5
      lens(layer,(x+Math.cos(a)*half)*n,(y+Math.sin(a)*half)*n,
        (half+width*.52)*n,width*n,a,shaft)
    }
    for(const [angle,arc,reach,turn] of [
      [-1.76,.49,.414,.17],[-.42,.64,.27,.25],[.92,.56,.38,.26],
      [2.91,.73,.24,.14],[-2.52,.23,.12,-.36],[1.92,.18,.1,.25]
    ]){
      for(let j=0;j<39;j++){
        const f=stream()-.5,t=angle+f*arc
        const layer=Math.floor(stream()*count)
        const span=reach*(.32+.67*stream())*(1-2.1*f*f)
        const breadth=.00072+.00107*stream()**2
        let x=.5+.351*Math.cos(t),y=.5+.351*Math.sin(t)
        const steps=Math.ceil(span/.013)
        for(let i=0;i<steps;i++){
          const u=i/steps
          const a=t+Math.PI+turn*u-f*arc*.67+.018*Math.sin(9*u+3*t)
          const length=span/steps,w=breadth*(1-.63*u)
          stroke(layer,x,y,a,length,w,i<steps-1)
          if(stream()<.78){
            const side=stream()<.5?-1:1
            const arm=a+side*(.29+.48*stream())
            const l=(.006+.033*stream()**2)*(1-.68*u)
            stroke(layer,x,y,arm,l,w*.71)
            if(l>.016)for(let k=1;k<5;k++){
              const d=k*l*.18
              stroke(layer,x+Math.cos(arm)*d,y+Math.sin(arm)*d,
                arm+side*.51,l*(.28-.038*k),w*.42)
            }
          }
          x+=Math.cos(a)*length
          y+=Math.sin(a)*length
        }
      }
    }
    const boundary=freezeNoise(seed+88)
    const families=[[.07,.21,-.05,1.33],[.57,-.24,1.25,1.93],[1.13,.37,2.1,3.55]]
    for(let i=0;i<families.length;i++){
      const [x,y,start,end]=families[i]
      for(let t=start;t<end;t+=.0018+r()*.004){
        const layer=Math.floor(r()*count)
        const density=.47+.31*Math.sin(t*21)+.16*Math.sin(66*t)
        for(let d=.16+r()*.03;d<1;d+=.008+.021*r()){
          const bend=.018*Math.sin(d*12+4*t)
          const u=x+d*Math.cos(t+bend),v=y+d*Math.sin(t+bend)
          const wobble=boundary(u*18,v*18)
          const front=u-.06*Math.sin(v*13)-v*.29+.16*wobble
          const margin=Math.min(Math.abs(front-.26),Math.abs(front-.51))
          const zone=front<.26?0:front<.51?1:2
          if(i!==zone||Math.hypot(u-.5,v-.5)>.36)continue
          // Pulses of rejected gas affect neighbouring rows together.
          // A quiet interval leaves clear film between the fans.
          const pulse=boundary(d*35+t*3,t*6)+.52*boundary(d*72,t*11)
          const supply=ramp(-.26,.21,pulse)
          const envelope=ramp(.004,.061,margin)
          if(r()>density*(.07+.24*supply)*(.38+.62*envelope))continue
          const length=.0017+r()**1.5*.018*(.55+.83*supply)*envelope
          const deflect=(1-envelope)*(.32+.45*wobble)*(i===1?-1:1)
          if(r()<.14)lens(layer,u*n,v*n,n*.0015,n*.0013,t)
          const yaw=t+bend+deflect+.12*Math.cos(d*12+4*t)
          const width=(.00046+.00105*r()**2)*(n<1500?1.31:1)
          lens(layer,u*n,v*n,length*n,n*width,yaw)
          // Side arms inherit the parent orientation and shorten
          // progressively as the advancing freeze front loses gas.
          if(length>.006&&r()<.64){
            const sign=r()<.5?-1:1,arms=3+Math.floor(6*r())
            for(let j=0;j<arms;j++){
              const t=j/arms,side=j%2?sign:-sign
              const origin=length*(.02+.96*t)
              const a=yaw+side*(.29+.48*r())
              const l=length*(.13+.29*r())*(1-.63*t)
              const x=u+Math.cos(yaw)*origin+Math.cos(a)*l
              const y=v+Math.sin(yaw)*origin+Math.sin(a)*l
              const w=Math.max(.68/n,Math.min(l*.28,width*(.38+.43*r())))
              lens(layer,x*n,y*n,l*n,w*n,a)
            }
          }
          if(length>.005&&r()<.65){
            const dx=Math.cos(yaw),dy=Math.sin(yaw)
            const beads=1+Math.floor(r()*3)
            for(let j=1;j<=beads;j++){
              const gap=length+j*.0024+.001*r()
              const radius=n*(.00045+.0006*r())
              lens(layer,(u+dx*gap)*n,(v+dy*gap)*n,radius,radius*.92,yaw)
            }
          }
        }
      }
    }
  }
  return layers
}

// A compressed core splits into small plates inside a ring of larger
// supported pieces. Distance to the bisector gives constant seam width
// even where cracks run out towards the unbroken sheet.
export function impactSites(seed){
  const r=randomStream(seed+513)
  const sites=[[.016,0,.92],[-.016,0,.81]]
  for(const [count,radius] of [[8,.062],[12,.146]]){
    const phase=r()*6.28
    for(let i=0;i<count;i++){
      const angle=phase+Math.PI*2*(i+.58*r())/count
      const d=radius*(.75+.46*r())
      sites.push([Math.cos(angle)*d,Math.sin(angle)*d*.84,radius>.1?0:.09+.85*r()**2])
    }
  }
  return sites
}

export function impactField(seed,n=512){
  const sites=impactSites(seed),r=randomStream(seed+515)
  const data=new Uint8ClampedArray(n*n*4)
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const u=(i/n-.5)*.72,v=(j/n-.5)*.72
    const radius=Math.hypot(u,v)
    if(radius>.33){data[k+3]=255;continue}
    const x=u+.0014*Math.sin(145*v)+.0023*Math.sin(68*v+39*u)
    const y=v+.0011*Math.sin(101*u+55*v)
    let first=1,next=1,a=0,b=0
    for(let h=0;h<sites.length;h++){
      const site=sites[h],d=(x-site[0])**2+(y-site[1])**2
      if(d<first){next=first;b=a;first=d;a=h}
      else if(d<next){next=d;b=h}
    }
    const p=sites[a],q=sites[b]
    const seam=(next-first)/(2*Math.hypot(p[0]-q[0],p[1]-q[1]))
    const tip=ramp(.117,.012,radius)
    const open=seam+.0008*(r()-.5)
    data[k]=255*p[2]*tip
    // Stress splits outwards from selected shared bisectors. Only the
    // optical seam branches, leaving the load-bearing cells unchanged.
    const falloff=ramp(.33,.096,radius)
    const spine=ramp(.0011+.0013*falloff,.00035,open)
    let split=0
    if(!p[2]&&!q[2]&&seam<.052){
      const on=.113+.011*((a*17+b*23)%9)
      const length=.028+.008*((a+7*b)%6)
      const travel=radius-on
      if(travel>=0&&travel<length){
        const deviation=travel*(.26+.034*(a%9))+.00083*Math.sin(travel*195)
        split=ramp(.00165,.00018,Math.abs(open-deviation))*ramp(length,0,travel)
      }
    }
    data[k+1]=255*Math.max(spine,.69*split)*falloff
    // Coverage is binary even for lightly loaded cells. Filtering plate
    // weights here would lift isolated water triangles through a slab.
    data[k+2]=p[2]>0?255:0
    data[k+3]=255*(p[2]===0?1:ramp(.002,.0003,open))
  }
  return data
}
