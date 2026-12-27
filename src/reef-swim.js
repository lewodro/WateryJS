// Plan once in world metres. Use the horizontal bounds of each triangle,
// including its maximum sway. This deliberately overestimates thin twigs.
export function reefClearance(positions,indices,bend){
  const pitch=256,rows=128
  const top=new Float32Array(pitch*rows).fill(-1)
  const col=x=>Math.floor(10*x)+48
  const row=z=>Math.floor(10*z)+88
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    const ya=positions[3*a+1],yb=positions[3*b+1],yc=positions[3*c+1]
    if(Math.min(ya,yb,yc)>2.14)continue
    const h=Math.max(ya,yb,yc)
    const w=Math.max(bend[a],bend[b],bend[c])*(Math.max(positions[a*3],positions[b*3],positions[c*3])>12?1.86:1)
    const x0=Math.max(0,col(Math.min(positions[a*3],positions[b*3],positions[c*3])-w))
    const x1=Math.min(pitch-1,col(Math.max(positions[a*3],positions[b*3],positions[c*3])+w))
    const z0=Math.max(0,row(Math.min(positions[a*3+2],positions[b*3+2],positions[c*3+2])-w*.4))
    const z1=Math.min(rows-1,row(Math.max(positions[a*3+2],positions[b*3+2],positions[c*3+2])+w*.4))
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const k=z*pitch+x
      if(top[k]<h)top[k]=h
    }
  }
  return (x,z)=>{
    const k=col(x)+pitch*row(z)
    let h=-1
    // Include the longest tail and the distance between path samples.
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)h=Math.max(h,top[k+i*pitch+j])
    return h
  }
}

const size=128,mask=size-1,tau=2*Math.PI

// Choose a nearby lane with headroom, then spread each required climb
// over both approaches. A circular profile also supports backwards seeks.
export function planShoal(lane,members,height){
  let best=Infinity,shift=0
  for(let step=0;step<=24;step++){
    const dz=Math.ceil(step/2)*.11*(step%2?1:-1)
    let peak=-1
    for(const fish of members)for(let k=0;k<size;k++){
      const a=tau*k/size
      peak=Math.max(peak,height(lane[0]+lane[3]*fish.radius*Math.sin(a),
        lane[2]+dz+lane[4]*fish.radius*Math.cos(a)))
    }
    const cost=Math.abs(dz)+16*Math.max(0,peak-1.59)
    if(cost<best){best=cost;shift=dz}
    if(best===0)break
  }
  lane[2]+=shift
  for(const fish of members){
    const heights=new Float32Array(size)
    const profile=new Float32Array(size)
    for(let k=0;k<size;k++){
      const a=tau*k/size
      const h=height(lane[0]+lane[3]*fish.radius*Math.sin(a),lane[2]+lane[4]*fish.radius*Math.cos(a))
      // Preserve vertical ranks when climbing over a common bank.
      const rank=members.length>1?.76*(.235+fish.offset):0
      heights[k]=Math.max(0,h+.25+rank-lane[1]-fish.offset)
    }
    const grade=.036*fish.radius*lane[3]
    for(let k=0;k<size;k++){
      for(let j=-size/2;j<size/2;j++){
        profile[k]=Math.max(profile[k],heights[(k+j)&mask]-grade*Math.abs(j))
      }
    }
    fish.climb=new Float32Array(size)
    for(let k=0;k<size;k++){
      // Smooth the corner but retain clearance at the crest.
      const peak=profile[k]
      const mean=(profile[(k-1)&mask]+2*peak+profile[(k+1)&mask])*.25
      fish.climb[k]=Math.min(1.91-lane[1]-fish.offset,mean)
    }
  }
}

export function shoalLift(fish,angle){
  const sample=angle*size/tau,i=Math.floor(sample),t=sample-i
  return fish.climb[i&mask]*(1-t)+fish.climb[(i+1)&mask]*t
}

// Pick a school position by its clearance from the previous swimmers.
// The minor axis gives a lower bound on planar separation throughout
// the turn, before individual tail beats and obstacle avoidance.
export function spreadShoal(lane,members){
  const axis=Math.min(lane[3],lane[4])
  for(let i=1;i<members.length;i++){
    const fish=members[i]
    let best=-1,delay=fish.delay,radius=fish.radius,offset=fish.offset
    for(let k=0;k<32;k++){
      const a=fish.delay+.34*Math.sin(4.79*k+fish.beat)
      const r=.97+.22*Math.sin(2.4*k+i)
      const h=.235*Math.cos(k*1.83+fish.beat)
      let nearest=Infinity
      for(let j=0;j<i;j++){
        const other=members[j]
        const d2=(r-other.radius)**2+4*r*other.radius*Math.sin((a-other.delay)*.5)**2
        nearest=Math.min(nearest,(axis*axis*d2+(h-other.offset)**2)/(fish.length+other.length)**2)
      }
      if(nearest>best){
        best=nearest
        delay=a
        radius=r
        offset=h
      }
    }
    Object.assign(fish,{delay,radius,offset})
  }
}
