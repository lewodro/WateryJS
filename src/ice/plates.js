import {BufferGeometry,Float32BufferAttribute,DynamicDrawUsage} from 'three'
import {box,clip} from './convex.js'
import {randomStream} from './fracture.js'
import {impactSites} from './freeze.js'

// Intersect the same bisector planes as the fracture map. One closed
// prism per unsupported cell, with separate top, side and bottom vertices.
export function impactPlates(seed){
  const sites=impactSites(seed),xyz=[],uv=[],ids=[],pieces=[]
  for(const p of sites){
    const [x,z,weight]=p
    if(!weight)continue
    let solid=box(-.2,.0,-.2,.2,1,.2)
    for(const q of sites){
      if(p===q)continue
      const dx=q[0]-x,dz=q[1]-z,len=Math.hypot(dx,dz)
      solid=clip(solid,[dx/len,0,dz/len],(dx*x+dz*z)/len+len*.5-.00035)
    }
    const start=xyz.length/3
    // Invert the small crack displacement used by the fracture field.
    // Subdivide shared edges at the same spacing on both neighbouring cells.
    const top=solid.find(face=>face.n[1]>.99).pts
    const cap=xyz.length/3
    xyz.push(0,0,0,0,-1,0)
    uv.push(6+x,z,6+x,z)
    for(let i=0;i<top.length;i+=3){
      const j=(i+3)%top.length
      const dx=top[j]-top[i],dz=top[j+2]-top[i+2]
      const steps=Math.ceil(Math.hypot(dx,dz)/.004)
      for(let k=0;k<steps;k++){
        const a=top[i]+dx*k/steps,b=top[i+2]+dz*k/steps
        const u=a-.0014*Math.sin(145*b)-.0023*Math.sin(68*b+39*a)
        const v=b-.0011*Math.sin(101*a+55*b)
        const chip=.5+.5*Math.sin(726*u+549*v)
        const bevel=.0004+.0012*chip
        const scale=1-bevel/Math.max(.006,Math.hypot(u-x,v-z))
        xyz.push((u-x)*scale,0,(v-z)*scale,u-x,-.055-.14*chip,v-z,
          (u-x)*(.93+.04*chip),-1,(v-z)*(.93+.04*chip))
        for(let l=0;l<3;l++)uv.push(6+u,v)
      }
    }
    const end=xyz.length/3
    for(let a=cap+2;a<end;a+=3){
      const b=a+3===end?cap+2:a+3
      ids.push(cap,a,b,cap+1,b+2,a+2)
      for(let l=0;l<2;l++)ids.push(a+l,a+l+1,b+l,b+l,a+l+1,b+l+1)
    }
    // Find the supporting edge farthest from the loaded centre.
    // The two crushed core cells have no outer support.
    const span=Math.hypot(x,z),u=x/span,v=z/span
    let hinge=0
    for(let i=start;i<xyz.length/3;i++){
      hinge=Math.max(hinge,xyz[3*i]*u+xyz[3*i+2]*v)
    }
    pieces.push({x,z,weight,start,end:xyz.length/3,u,v,hinge:span>.03?hinge:0})
  }
  // Small chips shed by the crushed centre rise back to the waterline
  // as the heavy plates sink. Allocate their closed wedges only once.
  const r=randomStream(seed+599),chips=[]
  for(let i=0;i<38;i++){
    const start=xyz.length/3,angle=r()*Math.PI*2,length=.001+.006*r()**3
    const width=length*(.23+.61*r()),d=.014+.052*r()
    const yaw=angle+2*r(),c=Math.cos(yaw),s=Math.sin(yaw)
    for(const [a,b,y] of [[-length,0,0],[length,-width,0],[.4*length,width,.33],[0,0,-.8]]){
      xyz.push(a*c-b*s,y*length,a*s+b*c)
      uv.push(y<0?4.3:4.85+r()*.15,0)
    }
    for(const k of [0,2,1,0,1,3,1,2,3,2,0,3])ids.push(start+k)
    chips.push({start,d,x:Math.cos(angle),z:Math.sin(angle),phase:r()*6.28})
  }
  const geometry=new BufferGeometry()
  const position=new Float32BufferAttribute(xyz,3).setUsage(DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.setIndex(ids)
  geometry.setDrawRange(0,0)
  function pose(x,z,h,t,elapsed=0){
    geometry.setDrawRange(0,t>0?ids.length:0)
    if(t<=0)return
    for(let i=0;i<pieces.length;i++){
      const p=pieces[i],w=p.weight,u=p.u,v=p.v
      // Damped recovery after the load lifts. The heave frequency
      // follows displaced water stiffness over slab and entrained mass.
      const free=Math.max(0,elapsed-.27-.07*w)
      const omega=Math.sqrt(9.81/(.92*h+.39*p.hinge+.017))
      const recovery=Math.exp(-free*(4.1+2*w))*
        (Math.cos(omega*free)+(4.1+2*w)/omega*Math.sin(omega*free))
      const strain=t*(.61+.39*recovery)
      const angle=strain*(p.hinge?.17+.65*w:.82*w),c=Math.cos(angle),s=Math.sin(angle)
      const drop=t*(p.hinge?.0015:.004+.54*h+(.023+w*.014)*recovery)
      for(let j=p.start;j<p.end;j++){
        const a=xyz[3*j],b=xyz[3*j+2],y=xyz[3*j+1]*h
        const radial=a*u+b*v-p.hinge
        const shift=radial*(c-1)-y*s+t*(p.hinge?-.001:.013*(1-recovery))
        position.setXYZ(j,x+p.x+a+u*shift,-z-p.z-b-v*shift,.004-drop+radial*s+y*c)
      }
    }
    // Resolve outward core travel against the tilted neighbours along
    // the original separating axes. Only constrain pieces sharing height.
    const coords=position.array
    for(let i=0;i<2;i++){
      const core=pieces[i]
      let limit=0
      for(let j=2;j<pieces.length;j++){
        const plate=pieces[j]
        const dx=plate.x-core.x,dz=plate.z-core.z
        const norm=Math.hypot(dx,dz),nx=dx/norm,nz=dz/norm
        const facing=nx*core.u+nz*core.v
        if(facing<.2)continue
        let outer=-Infinity,inner=Infinity,top=-Infinity,bottom=Infinity
        for(let k=core.start;k<core.end;k++){
          outer=Math.max(outer,coords[3*k]*nx-coords[3*k+1]*nz)
          top=Math.max(top,coords[3*k+2])
        }
        for(let k=plate.start;k<plate.end;k++){
          inner=Math.min(inner,coords[3*k]*nx-coords[3*k+1]*nz)
          bottom=Math.min(bottom,coords[3*k+2])
        }
        if(top>bottom)limit=Math.max(limit,(outer-inner+.0002)/facing)
      }
      // Reserve the central seam so opposing cores cannot swap sides.
      let clearance=Infinity
      for(let k=core.start;k<core.end;k++){
        clearance=Math.min(clearance,(coords[3*k]-x)*core.u-(coords[3*k+1]+z)*core.v)
      }
      limit=Math.min(limit,clearance-.00015)
      for(let k=core.start;k<core.end;k++){
        coords[3*k]-=limit*core.u
        coords[3*k+1]+=limit*core.v
      }
    }
    for(let i=0;i<chips.length;i++){
      const chip=chips[i]
      const d=chip.d*(.35+.65*t)
      const lift=.006*Math.sin(6*t+chip.phase)*t*(1-t)-.001
      for(let j=chip.start;j<chip.start+4;j++){
        position.setXYZ(j,x+chip.x*d+xyz[3*j],-z-chip.z*d-xyz[3*j+2],lift+xyz[3*j+1])
      }
    }
    position.needsUpdate=true
  }
  return {geometry,pose}
}
