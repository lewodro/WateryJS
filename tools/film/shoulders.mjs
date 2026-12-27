// A rolling history of pilot grids keeps delayed cross sections affordable.
// Coordinates are relative to the translating crest, in metres.
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export function shoulders(r,width){
  const half=Math.min(6,width/2)-2.6/r
  const frames=[]
  function save(field,frame,points){
    const old=frames.length===17?frames.pop():null
    const bytes=old?.bytes??new Uint8Array(field.bytes.length)
    bytes.set(field.bytes)
    frames.unshift({bytes,points,phase:.355*frame-3-field.origin/r})
  }
  function section(z){
    const sign=z<6?-1:1
    const d=Math.max(0,Math.abs(z-6)-half)
    const blend=smooth(d/2.35)
    const reach=sign<0?6.8:12
    const height=1-smooth((d-.4)/(reach-.4))
    const fold=d%(4*half)
    const source=d?6+sign*(Math.abs(fold-2*half)-half):z
    const shift=sign*d*(.14+.025*Math.sin(d*.87))+.11*Math.sin(d*1.9)*blend
    const delay=Math.min(frames.length-1,16,blend*d*(sign<0?3.7:.91))
    const age=Math.floor(delay)
    return {source,blend,shift,height,delay,age,a:frames[age],b:frames[Math.min(age+1,frames.length-1)],
      phase:frames[0].phase,mirror:d&&fold<2*half?-1:1}
  }
  // Trilinear pilot density or foam. Also compensate integer window motion.
  function sample(s,x,y,channel){
    const nx=20*r,ny=8*r,plane=nx*ny
    const Y=Math.max(0,Math.min(ny-1.01,y*r-.5)),Z=s.source*r-.5
    const v=Y%1,w=Z%1
    let value=0
    for(let k=0;k<2;k++){
      const frame=k?s.b:s.a
      const X=Math.max(0,Math.min(nx-1.01,(x+10-s.shift+frame.phase-s.phase)*r-.5))
      const u=X%1,data=frame.bytes
      const i=4*((X|0)+nx*(Y|0)+plane*(Z|0))+channel
      const a=i+4*nx,b=i+4*plane,c=b+4*nx
      const lo=(1-v)*((1-u)*data[i]+u*data[i+4])+v*((1-u)*data[a]+u*data[a+4])
      const hi=(1-v)*((1-u)*data[b]+u*data[b+4])+v*((1-u)*data[c]+u*data[c+4])
      value+=((1-w)*lo+w*hi)*(k?s.delay-s.age:1-s.delay+s.age)
    }
    return value
  }
  function extend(points,drops){
    const all=new Float32Array(drops.length+points.length+8*240000)
    all.set(drops)
    let n=drops.length
    for(let j=0;j<points.length;j+=8){
      if(Math.abs(-points[j+1]-6)>half)continue
      for(let k=0;k<8;k++)all[n++]=points[j+k]
    }
    // Keep an unbiased deterministic reservoir if both wings overflow.
    // Truncating iteration would cut off the last shoulder first.
    const start=n,capacity=(all.length-start)/8
    let seen=0,state=34571
    // Invert the mirrored sweep. Blend adjacent ages by projected area.
    for(let sign=-1;sign<=1;sign+=2){
      for(let tile=0;tile*2*half<(sign<0?6.8:12);tile++){
        for(let age=0;age<frames.length;age++){
          const frame=frames[age],p=frame.points
          for(let j=0;j<p.length;j+=8){
            const offset=sign*(-p[j+1]-6)
            if(Math.abs(offset)>half)continue
            const d=(2*tile+1)*half+(tile%2?offset:-offset)
            if(d>=(sign<0?6.8:12))continue
            const z=6+sign*(half+d),s=section(z)
            const weight=1-Math.abs(age-s.delay)
            if(weight<=0||s.height<.08)continue
            let slot=seen++
            if(slot>=capacity){
              state=(Math.imul(state,1664525)+1013904223)>>>0
              slot=Math.floor(seen*state/4294967296)
              if(slot>=capacity)continue
            }
            let dest=start+8*slot
            all[dest++]=p[j]+s.shift+s.phase-frame.phase
            all[dest++]=-z
            all[dest++]=2+(p[j+2]-2)*s.height
            all[dest++]=p[j+3]*Math.sqrt(weight*s.height)
            all[dest++]=p[j+4];all[dest++]=s.mirror*p[j+5];all[dest++]=p[j+6]*s.height;all[dest++]=p[j+7]
          }
        }
      }
    }
    return all.subarray(0,start+8*Math.min(capacity,seen))
  }
  return {save,section,sample,extend,half}
}
