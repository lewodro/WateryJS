import {streamNoise} from '../../src/plunge.js'
import {airPockets} from './pockets.mjs'
// Reconstruct in a translating 20 x 8 x 12 m band around the crest.
// Each frame also advances the separate population of entrained particles.
export function reconstruction(r,seed,width=16,film=false,fieldsOnly=false){
  const nx=20*r,ny=8*r,nz=12*r,plane=nx*ny,n=plane*nz
  const grid=()=>new Float32Array(n)
  const mass=grid(),u=grid(),v=grid(),w=grid(),grain=grid(),white=grid(),tmp=grid()
  const offsets=[0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1]
  const eddies=streamNoise(seed^0x348e)
  const pockets=airPockets(r,width)
  const samples=Math.min(1.4,90/(r*r))
  const capacityScale=Math.min(1,6/r)

  const capacity=fieldsOnly?0:Math.min(2600000,7000*r*r*r)
  const cloud=new Float32Array(capacity*8)
  const bytes=new Uint8Array(4*n)
  const drops=new Uint8Array(6*Math.min(65535,Math.ceil(capacity/100)))
  let rest,initial=true
  let active=0,origin=0,lateral=0
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)|0
    return (seed>>>0)/4294967296
  }
  // Tangential diffusion in a narrow surface band. Reject neighbours
  // across a large density jump to preserve the two sides of a jet.
  function blur(a,liquid=false){
    for(let i=plane;i<n-plane;i++){
      const m=a[i]
      let sum=0
      for(let d=0;d<3;d++){
        const s=d===0?1:d===1?nx:plane
        const l=a[i-s],h=a[i+s]
        const weight=liquid?.15/(1+3*(h-l)**2):.145
        sum+=weight*(l+h-2*m)
      }
      tmp[i]=m+sum
    }
    a.set(tmp)
  }
  function cell(x,y,z){
    const i=Math.floor(x-origin),j=Math.floor(y-3*r),k=Math.floor(z-lateral)
    return i>0&&i<nx-1&&j>0&&j<ny-2&&k>0&&k<nz-1?i+j*nx+k*plane:-1
  }
  function splat(p,offset,total){
    if(!fieldsOnly&&!rest){
      rest=new Float32Array(total)
    }
    if(!fieldsOnly&&rest.length!==total)throw Error("Marker count changed")
    if(initial&&!fieldsOnly)for(let a=0;a<p.length;a+=6)rest[offset+a/6]=p[a]
    for(let a=0;a<p.length;a+=6){
      const x=p[a]-origin-.5,y=p[a+1]-3*r-.5,z=p[a+2]-lateral-.5
      if(x<0||x>=nx-1||y<0||y>=ny-1||z<0||z>=nz-1)continue
      const i=x|0,j=y|0,k=z|0,id=i+j*nx+k*plane
      const dx=x-i,dy=y-j,dz=z-k
      // Immutable particle labels carry the detail across folds.
      const label=fieldsOnly?0:(p[a]-rest[offset+a/6])/r
      for(let q=0;q<8;q++){
        const b=id+offsets[q],weight=(q&1?dx:1-dx)*(q&2?dy:1-dy)*(q&4?dz:1-dz)/8
        mass[b]+=weight
        u[b]+=p[a+3]*weight
        v[b]+=p[a+4]*weight
        w[b]+=p[a+5]*weight
        grain[b]+=label*weight
      }
    }
  }
  function deposit(source){
    for(const a of [mass,u,v,w,grain,white])a.fill(0)
    if(typeof source==='function')source(splat)
    else splat(source,0,source.length/6)
    initial=false
    for(let i=0;i<n;i++)if(mass[i]>0){
      const a=1/mass[i]
      u[i]*=a;v[i]*=a;w[i]*=a;grain[i]*=a
    }
    if(fieldsOnly){blur(mass,true);return}
    // Continue displacement through a one-cell air halo for filtering.
    for(let i=plane;i<n-plane;i++){
      const total=mass[i-1]+mass[i+1]+mass[i-nx]+mass[i+nx]+mass[i-plane]+mass[i+plane]
      const sum=grain[i-1]*mass[i-1]+grain[i+1]*mass[i+1]+grain[i-nx]*mass[i-nx]+
        grain[i+nx]*mass[i+nx]+grain[i-plane]*mass[i-plane]+grain[i+plane]*mass[i+plane]
      tmp[i]=(sum+2*mass[i]*grain[i])/(total+2*mass[i]+1e-6)
    }
    grain.set(tmp)
    tmp.fill(0)
    blur(mass,true)
  }
  function emit(f){
    for(let i=plane+nx;i<n-plane-nx&&active<capacity;i++){
      const m=mass[i]
      if(m<.13||m>.83)continue
      const bend=6*m-mass[i-1]-mass[i+1]-mass[i-nx]-mass[i+nx]-mass[i-plane]-mass[i+plane]
      const energy=u[i]**2+v[i]**2+w[i]**2
      const k=Math.floor(i/plane),y=Math.floor(i/nx)%ny
      const exposed=mass[i+nx]<.23
      const falling=mass[i-nx]<.34&&mass[i+nx]>.44
      // Do not infer compression by differencing liquid against empty air.
      const impact=film&&(mass[i-nx]<.16||mass[i+nx]<.16)?0:Math.max(0,v[i-nx]-v[i+nx]-1.2)
      const wind=exposed&&y>3.7*r&&u[i]>4
      const drop=falling?Math.max(0,-v[i]):0
      const compression=pockets.vent[k]
      const contact=Math.min(1,Math.max(0,(3.4*r-y)/r))
      const jet=Math.min(1.45,contact*(drop*.45+impact*.42+compression*Math.min(1,energy/50))*Math.min(1,energy/18))
      let rate=Math.max(0,energy-14)*(.012*Math.max(0,bend-.1)+.032*falling+
        .023*impact+.003*wind)+jet*8
      if(film){
        const edge=Math.min(1,drop*.35+impact*.32+jet)
        rate*=.08+.92*edge
        if(wind)rate+=.11*Math.max(0,u[i]-5)*Math.max(0,bend)
      }
      // Structures of order one metre leave with the falling front.
      // Correlate volume and launch speed instead of independent kicks.
      const along=(k+lateral)/r,across=(i%nx+origin)/r-f*.32
      const billow=eddies(along*1.25,across*.9+y/r*.4)
      const breakup=Math.max(.06,1+1.35*billow)
      // Near the trough a collapsing overhang redirects momentum out
      // into air. Keep a coherent sheet of parcels across each eddy.
      const rebound=film&&y/r<2.96&&y/r>1.92&&energy>12&&
        (drop>1.45||impact>1.2||compression>.33)&&jet>.23
      const amount=Math.floor(Math.min(rebound?180:140,rate*(rebound?8.5:2.7)*breakup)*samples*capacityScale+random())
      if(!amount)continue
      // Neighbours leave as correlated parcels. A closing pocket adds
      // upward momentum and a component along the pressure gradient.
      const kick=1+Math.min(6,impact+jet*4)
      const launch=jet*(3.4+random()*2.2+billow*2.45)+compression*1.15
      const side=3*((pockets.vent[k-1]||0)-(pockets.vent[k+1]||0))
      const roll=(random()-.5)*kick*.73+billow*.8
      const fan=(random()-.5)*kick
      for(let j=0;j<amount&&active<capacity;j++){
        const a=8*active++
        cloud[a]=origin+i%nx+random()
        cloud[a+1]=3*r+y+random()
        cloud[a+2]=lateral+k+random()
        cloud[a+3]=u[i]+roll+kick*(random()-.5)-(wind?(film?7:3):0)
        cloud[a+4]=v[i]+launch+kick*random()*.66+(wind?random()*(film?4.6:3):0)
        cloud[a+5]=w[i]+side+fan+kick*(random()-.5)
        cloud[a+6]=film?.22+random()*(.38+.82*Math.min(1,jet+impact)):.3+1.6*random()
        cloud[a+7]=0
        if(rebound&&j%3!==0){
          const outward=j%5===1?-1:1
          // The inner fan is weaker. 5–7 m/s vertical release before
          // drag gives a roughly metre-scale ballistic curtain.
          const lift=Math.min(7.5,4.9+jet+billow+1.6*random())
          cloud[a]+=outward*.11*r
          cloud[a+3]=u[i]*.78+outward*(2+random()*2.2)+roll*.42
          cloud[a+4]=lift*(outward<0?.74:1)
          cloud[a+5]+=fan*.42
          cloud[a+6]=1.05+random()*.72
          cloud[a+7]=3
        }
      }
    }
  }
  function advect(){
    let count=0,length=0
    for(let a=0;a<active*8;a+=8){
      const i=cell(cloud[a],cloud[a+1],cloud[a+2])
      if(i<0||cloud[a+6]<=0)continue
      const age=Math.min(1,cloud[a+6]*5)
      // Allow the pressure impulse to clear the landing cell before
      // applying the usual liquid drag and reclassifying the parcel.
      const impulse=film&&cloud[a+7]>=3&&cloud[a+7]<6
      const type=impulse?0:mass[i]<.23?0:mass[i]<.69?1:2
      const drag=type===0?.034:type===1?.31:.62
      cloud[a+3]+=drag*(u[i]-cloud[a+3])
      cloud[a+4]+=drag*(v[i]+(type===2?.75:0)-cloud[a+4])-(type===0?9.81/24:0)
      cloud[a+5]+=drag*(w[i]-cloud[a+5])
      if(type===0){
        const x=cloud[a]/r,y=cloud[a+1]/r,z=cloud[a+2]/r
        const spin=eddies(z*1.4,x*1.5+y*.73)
        cloud[a+3]-=.045+.18*spin
        cloud[a+4]+=.2*eddies(y*1.34,z*1.18-x*.4)
        cloud[a+5]+=.16*spin
      }
      cloud[a+6]-=(type===0?1.5:1)/24
      cloud[a+7]=impulse?cloud[a+7]+1:type
      // Splat continuously through cell boundaries. Weight the denser
      // part of the rising jet more strongly than dispersed spray.
      const strength=film?age*(impulse?1.8:type===0?.025:type===1?.86:.95):age*(type===0?.27:type===1?1:.54)
      const x=cloud[a]-.5,y=cloud[a+1]-.5,z=cloud[a+2]-.5
      const dx=x-Math.floor(x),dy=y-Math.floor(y),dz=z-Math.floor(z)
      const base=Math.floor(x)-origin+nx*(Math.floor(y)-3*r)+plane*(Math.floor(z)-lateral)
      for(let j=0;j<8;j++){
        white[base+offsets[j]]+=strength*(j&1?dx:1-dx)*(j&2?dy:1-dy)*(j&4?dz:1-dz)
      }
      if(type===0&&length<drops.length){
        drops[length++]=255*(cloud[a]-origin)/nx
        drops[length++]=255*(cloud[a+1]-3*r)/ny
        drops[length++]=255*(cloud[a+2]-lateral)/nz
        for(let d=3;d<6;d++)drops[length++]=Math.min(255,Math.max(0,128+cloud[a+d]*6))
      }
      for(let d=0;d<3;d++)cloud[a+d]+=cloud[a+3+d]*r/24
      for(let d=0;d<8;d++)cloud[count*8+d]=cloud[a+d]
      count++
    }
    active=count
    tmp.fill(0)
    for(let b=0;b<Math.max(1,Math.round((r*(film?.092:.17))**2));b++)blur(white)
    return drops.subarray(0,length)
  }
  // Surface residue outlives the spray. Backtrace through world space
  // so moving the extraction window does not drag the foam with it.
  let residue=film?grid():null,next=film?grid():null
  function transport(dx,dz){
    next.fill(0)
    for(let i=plane+nx;i<n-plane-nx;i++){
      if(mass[i]<.04||mass[i]>.97)continue
      const x=i%nx,y=Math.floor(i/nx)%ny,z=Math.floor(i/plane)
      const X=x+dx-u[i]*r/24,Y=y-v[i]*r/24,Z=z+dz-w[i]*r/24
      if(X<0||Y<0||Z<0||X>=nx-1||Y>=ny-1||Z>=nz-1)continue
      const base=(X|0)+nx*(Y|0)+plane*(Z|0),a=X%1,b=Y%1,c=Z%1
      let old=0
      for(let j=0;j<8;j++)
        old+=residue[base+offsets[j]]*(j&1?a:1-a)*(j&2?b:1-b)*(j&4?c:1-c)
      // Upwelling and surface compression retain fine bubbles on the
      // lower wall. Require liquid on both sides of the strain stencil.
      const squeeze=mass[i-1]>.22&&mass[i+1]>.22?Math.max(0,(u[i-1]-u[i+1])*r*.5):0
      const lift=Math.max(0,v[i]-.24)
      const wash=Math.max(0,Math.min(1,3.38-y/r))*
        Math.min(.09,.016*squeeze+.026*lift)*Math.min(1,Math.abs(u[i])*.6)
      const air=1-Math.exp(-white[i]*.008*Math.max(1,r/5)/(samples*capacityScale))
      next[i]=Math.min(.55,old*.956+wash+air*.24)
    }
    const previous=residue
    residue=next;next=previous
  }
  function frame(p,f){
    const oldOrigin=origin,oldLateral=lateral
    origin=Math.round((.355*f-3)*r)
    lateral=width<12?Math.round((width-12)*r/2):Math.round(Math.min(4,Math.max(0,2+(52-f)*.12))*r)
    deposit(p)
    pockets.measure(mass,lateral)
    if(fieldsOnly)return {mass,u,v,w,origin,lateral,vent:pockets.vent}
    emit(f)
    const spray=advect()
    if(film)transport(origin-oldOrigin,lateral-oldLateral)
    // Propagate optical depth from the up-sun neighbours of the
    // preceding layer. Interpolation also gives soft penumbrae.
    for(let y=ny-1;y>=0;y--){
      for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
        const i=x+nx*y+plane*z,b=i*4
        const fog=1-Math.exp(-white[i]*.017*Math.max(1,r/5)/(samples*capacityScale))
        const above=i+nx
        const tau=y===ny-1||x===0||z===nz-1?0:
          .14*tmp[above]+.58*tmp[above-1]+.28*tmp[above+plane-1]
        bytes[b]=Math.min(255,mass[i]*200)
        bytes[b+1]=Math.max(0,Math.min(255,24+grain[i]*10))
        bytes[b+2]=Math.round(255*(film?Math.max(fog,residue[i]):fog))
        bytes[b+3]=Math.round(255*Math.exp(-tau))
        tmp[i]=tau+fog*3.1/r
      }
    }
    return {bytes,spray,origin,lateral,active,mass,u,v,w,grain,cloud}
  }
  if(fieldsOnly)frame.history=pockets.history
  return frame
}
