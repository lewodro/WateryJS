// Calving: a tower that was cut to pieces beforehand cracks, settles, breaks
// up and falls into the sea. The whole course of an event is worked out when
// it is added, so every later moment is a lookup and no step is ever missed.
import {Group,InstancedMesh,Matrix4,Mesh,Quaternion,Vector3} from 'three'
import {hash01} from '../offshore/random.js'
import {bounds,clip,createMesher,measure,support} from './convex.js'
import {faces,ramp,shatter} from './front.js'
import {createPlume} from './plume.js'
import {iceGeometry} from './glacier.js'

const g=9.81,mix=(a,b,t)=>a+(b-a)*t
const X=new Vector3(1,0,0)

export function createCalving({front,light,paint,material,sea,height,step=[1.5,2.2,1.5]}){
  const {size,waterline,salt}=front,object=new Group(),events=[],plume=createPlume({capacity:4200})
  object.name='Calving';object.add(plume.mesh)
  const row=(r,c)=>front.cells.find(x=>x.row===r&&x.column===c)
  const crumbShape=createMesher((p,q)=>{q[0]=p[0];q[1]=p[1];q[2]=p[2]},(p,q,n)=>[.5,.35,0,.3,1,1,1])
  for(const s of shatter(front.cells[0].slabs[0],{seed:5,piece:1e9,limit:1}).slice(0,1)){
    const m=measure(s);let c=s.map(f=>({...f,pts:f.pts.map((v,i)=>v-[m.x,m.y,m.z][i%3])}))
    for(let k=0;k<7;k++){
      const n=[hash01(k,1)-.5,hash01(k,2)-.5,hash01(k,3)-.5],l=Math.hypot(...n),u=n.map(v=>v/l)
      c=clip(c,u,1,faces.fresh);c=clip(c,u.map(v=>-v),.6+.5*hash01(k,4),faces.fresh)
    }
    crumbShape.add(c,0)
  }
  const crumbGeometry=iceGeometry(crumbShape)

  // The front-most towers still standing at that time around one place.
  function pick(at,where,count){
    const taken=new Set(events.filter(e=>e.at<at).flatMap(e=>e.cells)),list=[]
    const near=front.cells.filter(c=>c.row<2&&!taken.has(c)&&(c.row===0||[...taken].some(t=>t.row===0&&Math.abs(t.x-c.x)<14*size)))
      .sort((a,b)=>Math.abs(a.x-where)+a.row*9*size-Math.abs(b.x-where)-b.row*9*size)
    for(const c of near)if(list.length<count&&(!list.length||list.some(o=>Math.abs(o.x-c.x)<24*size)))list.push(c)
    return list
  }

  function plan(at,{where,size:power,style}){
    const cells=pick(at,where,power>.8?3:power>.5?2:1)
    if(!cells.length)throw RangeError('Nothing is left to calve there')
    const id=Math.round(at*16)+Math.round(where)*31+salt,h=(k,q=0)=>hash01(id,k,q)
    const cx=cells.reduce((s,c)=>s+c.x,0)/cells.length,top=Math.max(...cells.map(c=>c.top)),tall=top-waterline
    // Small events take the upper part, large ones break near the sea bed.
    const base=power<.3?waterline+tall*(.62-.5*power):waterline-5*size
    const face=Math.max(...cells.flatMap(c=>c.slabs.map(s=>bounds(s)[5]))),edge=front.line(cx)
    const yaw=-Math.atan((front.line(cx+8*size)-front.line(cx-8*size))/(16*size))
    const group=new Group(),free=[],pieces=[],stubs=[],solids=[]
    group.name='Calved ice';group.visible=false
    for(const c of cells)for(const s of c.slabs){
      const rest=clip(s,[0,1,0],base,faces.fresh),off=clip(s,[0,-1,0],-base,faces.foot)
      if(rest&&base>front.bottom+.5)stubs.push(rest)
      if(off)solids.push(off)
    }
    const volume=solids.reduce((v,s)=>v+measure(s).volume,0),goal=mix(50,105,power)
    const ready=solids.flatMap((s,i)=>shatter(s,{seed:id+i*7,piece:volume/goal,limit:Math.max(2,Math.ceil(2.1*goal*measure(s).volume/volume))}))
    const lean=style==='lean'?1:style==='drop'?.12:.15+.75*h(1)
    const slip=.62*(1-.45*lean),pivot=[cx,base,edge-5*size],axis=new Vector3(Math.cos(yaw),0,-Math.sin(yaw)).normalize()
    // Motion of the tower while it still holds together.
    const whole=(s,out)=>{
      const pre=ramp(-3.2,0,s),f=Math.max(0,s)
      out.a=.012*pre+Math.min(1.15,lean*.05*(Math.cosh(.92*f)-1)+.02*f*f)
      out.y=-.16*size*pre-.5*g*slip*f*f*ramp(0,.7,f+.25)
      out.z=.25*size*pre+(.5+1.2*(1-lean))*f*f*.5
      return out
    }
    const pose={},q0=new Quaternion(),p=new Vector3(),p1=new Vector3()
    const carried=(c,s,out)=>{
      whole(s,pose);q0.setFromAxisAngle(axis,pose.a)
      return out.set(c.x-pivot[0],c.y-pivot[1],c.z-pivot[2]).applyQuaternion(q0).add(p1.set(pivot[0]+Math.sin(yaw)*pose.z,pivot[1]+pose.y,pivot[2]+Math.cos(yaw)*pose.z))
    }
    const sources=[]
    for(const [i,s] of ready.entries()){
      const m=measure(s),r=Math.cbrt(m.volume*.24),j=k=>hash01(id,i,k),c=new Vector3(m.x,m.y,m.z)
      const mesher=createMesher(front.shape,paint)
      mesher.add(s,step.map(v=>v*size))
      const geometry=iceGeometry(mesher),mesh=new Mesh(geometry,material)
      mesh.castShadow=mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.name='Calved piece'
      group.add(mesh);free.push(geometry)
      const high=Math.max(0,(c.y-base)/(top-base))
      let release=.3+1.55*high**.8+.55*j(1)
      const sink=waterline-.25*r
      for(let t=0;t<release;t+=1/30)if(carried(c,t,p).y<sink){release=t;break}
      const from=carried(c,release,new Vector3()).clone(),v=carried(c,release+.02,new Vector3()).sub(carried(c,release-.02,p)).multiplyScalar(25)
      // Pieces push each other apart, most of all towards the open sea.
      const out=(1+4.5*j(2))*(.5+high)
      v.x+=(c.x-cx)/(9*size)*2.2+3*(j(3)-.5)+Math.sin(yaw)*out;v.z+=Math.cos(yaw)*out;v.y+=1.6*(j(4)-.5)
      const root=Math.sqrt(Math.max(0,v.y*v.y+2*g*(from.y-sink))),fall=Math.max(0,(v.y+root)/g)
      const entry=release+fall,hit=new Vector3(from.x+v.x*fall,sink,from.z+v.z*fall)
      const turn=new Vector3(j(5)-.5,j(6)-.5,j(7)-.5).normalize().lerp(axis,.6).normalize()
      const rate=(.25+1.5*j(8))*Math.min(1.6,3.2*size/r)
      const held=new Quaternion().setFromAxisAngle(axis,whole(release,{}).a)
      // At rest the flattest side points up and one ninth stands out.
      let flat=null,least=Infinity
      for(const f of s){const w=support(s,f.n)+support(s,f.n.map(k=>-k));if(w<least){least=w;flat=f.n}}
      const rest=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),6.283*j(9)).multiply(new Quaternion().setFromUnitVectors(new Vector3(...flat),new Vector3(0,1,0)))
      const mid=flat[0]*c.x+flat[1]*c.y+flat[2]*c.z
      let lo=-least,hi=least
      for(let k=0;k<18;k++){
        const y=(lo+hi)/2,under=clip(s,flat,mid+y)
        if(under&&measure(under).volume>.89*m.volume)hi=y;else lo=y
      }
      const speed=Math.hypot(v.x,v.z),reach=(6+26*j(10)**1.5+9*high)*size*(1.25-.5*Math.min(1,r/(5*size)))
      pieces.push({mesh,c,r,release,entry,from,v,hit,turn,rate,held,rest,float:-(lo+hi)/2,vy:v.y-g*fall,
        x:hit.x+(speed>.1?v.x/speed:0)*reach+(j(11)-.5)*22*size,z:Math.max(hit.z,edge)+reach,phase:6.283*j(12),volume:m.volume,least})
      sources.push({t:at+entry,x:hit.x,z:hit.z,m:Math.sqrt(m.volume)*Math.min(26,Math.abs(v.y-g*fall)),r})
    }
    // Let the floating pieces find room. A few passes are plenty.
    for(let k=0;k<60;k++)for(let i=0;i<pieces.length;i++){
      const a=pieces[i]
      for(let j=i+1;j<pieces.length;j++){
        const b=pieces[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)+1e-4,need=1.05*(a.r+b.r)-d
        if(need<=0)continue
        const u=need/d*.5,wa=b.volume/(a.volume+b.volume)
        a.x-=dx*u*2*wa;a.z-=dz*u*2*wa;b.x+=dx*u*2*(1-wa);b.z+=dz*u*2*(1-wa)
      }
      a.z=Math.max(a.z,front.line(a.x)+a.r*1.2+2*size)
    }
    // The wound: the stumps and the towers behind show deep, wet, new ice.
    const scar=createMesher(front.shape,paint),raw=f=>f.kind===faces.foot?f:{...f,kind:faces.fresh}
    const behind=new Set(cells.flatMap(c=>front.cells.filter(b=>!cells.includes(b)&&!events.some(e=>e.at<at&&e.cells.includes(b))&&
      b.row<=c.row+1&&Math.abs(b.x-c.x)<17*size&&Math.abs(b.z-c.z)<19*size)))
    for(const b of behind)for(const s of b.slabs){
      // Only what faced the lost ice turns blue.
      scar.add(s.map(f=>{
        if(f.kind===faces.top||f.hidden)return f
        let x=0,y=0,z=0,n=f.pts.length/3
        for(let i=0;i<f.pts.length;i+=3){x+=f.pts[i]/n;y+=f.pts[i+1]/n;z+=f.pts[i+2]/n}
        const open=cells.some(c=>(c.x-x)*f.n[0]+(c.z-z)*f.n[2]>1.5*size&&Math.hypot(c.x-x,c.z-z)<15*size)
        return open&&y>base-12*size?raw(f):f
      }),b.row<2?step.map(v=>v*size):[3*size,4*size,3*size])
    }
    for(const s of stubs)scar.add(s.map(f=>f.n[1]>.9?raw(f):f),step.map(v=>v*size))
    const scarGeometry=iceGeometry(scar),wound=new Mesh(scarGeometry,material)
    wound.castShadow=wound.receiveShadow=true;wound.name='Fresh scar'
    group.add(wound);free.push(scarGeometry)

    // Small blocks that run ahead of the break and rain along with it.
    const crumbs=[],amount=Math.round(mix(60,230,power))
    for(let i=0;i<amount;i++){
      const j=k=>hash01(id+9173,i,k),early=i<amount*.3
      const x=cx+(j(1)-.5)*(cells.length*13)*size,y=mix(base+.1*tall,top,j(2)**.7)
      const start=at+(early?-3+3.2*j(3):.1+2.4*j(3)),r=size*(.18+.75*j(4)**3)
      const z=front.line(x)+(1+2*j(5))*size,vz=(early?.6:2)+5*j(6)*(early?.3:1),vx=4*(j(7)-.5),vy=2*(j(8)-.3)
      const fall=(vy+Math.sqrt(vy*vy+2*g*(y-waterline)))/g
      crumbs.push({start,end:start+fall,x,y,z,vx,vy,vz,r,ax:new Vector3(j(9)-.5,j(10)-.5,j(11)-.5).normalize(),w:2+6*j(12)})
    }
    const rain=new InstancedMesh(crumbGeometry,material,Math.max(1,amount))
    rain.frustumCulled=false;rain.name='Ice crumbs';rain.receiveShadow=true
    group.add(rain)

    // Puffs. Dust from the cracks first, then the columns and the base surge.
    const puffs=[],puff=o=>puffs.push({drag:.8,fall:3,size:2,grow:2,alpha:.5,turn:0,lit:.8,cell:0,floor:waterline-2,...o})
    const normal=[Math.sin(yaw),Math.cos(yaw)]
    for(let i=0,n=Math.round(mix(60,240,power));i<n;i++){
      const j=k=>hash01(id+51,i,k),s=-3+6.4*j(1),drop=Math.max(0,s),x=cx+(j(2)-.5)*cells.length*14*size,y=mix(base+.05*tall,top,j(3))-.5*g*slip*drop*drop
      if(y<waterline+size)continue
      puff({at:at+s,life:2.5+4*j(4),x,y,z:front.line(x)+size*(1+(s>0?5*j(5):0)),vx:3*(j(6)-.5),vy:-1-3*j(7),vz:(s<0?.8:3.5)*j(8)+.4,drag:.55,fall:s<0?2.2:1.5,
        size:size*(s<0?.5+j(9):1.4+2.2*j(9)),grow:1.6+1.6*j(10),alpha:(s<0?.3:.34)*(.5+.5*j(11)),turn:6.283*j(12),lit:.55+.5*j(13),cell:Math.floor(4*j(14))})
    }
    sources.sort((a,b)=>b.m-a.m)
    const total=sources.reduce((s,a)=>s+a.m,0),budget=mix(420,1750,power)
    const strength=mix(.62,1.15,power)
    for(const [i,a] of sources.entries()){
      const n=Math.round(budget*a.m/total),big=Math.min(1,a.r/(3.2*size))
      for(let k=0;k<n;k++){
        const j=q=>hash01(id+i*977+3,k,q),angle=6.283*j(1),sort=j(2)
        const cos=Math.cos(angle),sin=Math.sin(angle),common={turn:6.283*j(3),cell:Math.floor(4*j(4)),lit:.5+.35*(cos*-.75+sin*.5)+.35*j(5)}
        if(sort<.46){
          // Crown: steep jets that lean outward, highest at the heaviest blocks.
          const up=(9+21*j(6)**1.6)*strength*(.55+.6*big),o=(1.5+6.5*j(7))
          puff({...common,at:a.t+.35*j(8),life:2.6+2.6*j(9),x:a.x+cos*a.r*.8*j(13),y:waterline,z:a.z+sin*a.r*.8*j(13),vx:cos*o,vy:up,vz:sin*o+2.2,drag:.38,fall:8.2,
            size:size*(.7+1.5*j(10)),grow:1.5+1.8*j(11),alpha:.62+.3*j(12)})
        }else if(sort<.8){
          // Base surge: a low wall of spray that rolls outward and drags.
          const o=(9+13*j(6))*strength
          puff({...common,at:a.t+.1+.5*j(8),life:3.4+3.2*j(9),x:a.x+cos*a.r,y:waterline+size*.6,z:a.z+sin*a.r,vx:cos*o,vy:1.5+5*j(7),vz:Math.abs(sin)*o*.9+2,drag:.62,fall:3.4,
            size:size*(1.4+1.9*j(10)),grow:1.5+1.5*j(11),alpha:.42+.25*j(12)})
        }else puff({...common,at:a.t+.5+1.4*j(8),life:7+6*j(9),x:a.x+cos*a.r*2,y:waterline+size*(1+12*j(7)*strength),z:a.z+sin*a.r*2+2,vx:cos*3+1.2,vy:2+5*j(6),vz:sin*3+2.5,
          drag:.5,fall:.32,size:size*(3+3.5*j(10)),grow:1.6+j(11),alpha:.10+.09*j(12),lit:.75})
      }
    }
    plume.puffs.push(...puffs)
    const mass=sources.slice(0,Math.ceil(sources.length*.6)),weight=mass.reduce((s,a)=>s+a.m,0)
    const impact={t:mass.reduce((s,a)=>s+a.t*a.m,0)/weight,x:mass.reduce((s,a)=>s+a.x*a.m,0)/weight,z:mass.reduce((s,a)=>s+a.z*a.m,0)/weight}
    const undo=sea?.burst?.({x:impact.x,z:impact.z+5*size,at:impact.t-.45,height:size*mix(.7,3.1,power),length:size*mix(20,46,power),speed:Math.sqrt(g*size*mix(20,46,power)/6.283)*1.12,
      foam:size*mix(20,60,power)})
    for(const b of behind)b.scarred=(b.scarred??0)
    object.add(group)
    return {at,where:cx,size:power,style:lean>.6?'lean':'drop',impact,end:at+14,cells,behind:[...behind],group,pieces,crumbs,rain,puffs,free,undo,carried,whole,pivot,axis}
  }
  function add(at,{where=0,size:power=.6,style='auto'}={}){
    if(![at,where,power].every(Number.isFinite)||power<=0||power>1||Math.abs(where)>front.width/2||!['auto','drop','lean'].includes(style))
      throw RangeError('Invalid calving event')
    const e=plan(at,{where,size:power,style})
    events.push(e);events.sort((a,b)=>a.at-b.at)
    return {at,where:e.where,size:power,style:e.style,impact:e.impact}
  }

  const m=new Matrix4(),back=new Matrix4(),q=new Quaternion(),r=new Quaternion(),v=new Vector3(),one=new Vector3(1,1,1),scale=new Vector3()
  function place(e,a,s,t){
    if(s<a.release){e.carried(a.c,s,v);e.whole(s,e.pose??={});q.setFromAxisAngle(e.axis,e.pose.a)}
    else{
      const f=Math.min(s,a.entry)-a.release
      v.set(a.from.x+a.v.x*f,a.from.y+a.v.y*f-.5*g*f*f,a.from.z+a.v.z*f)
      const u=s-a.entry
      let angle=a.rate*f
      if(u>0){
        // In the water: a deep dive, two or three swings, then quiet riding.
        const w=Math.sqrt(g/Math.max(2.4*size,a.least*1.3)),d=.34,drift=1-Math.exp(-u/6.5)
        angle+=a.rate/.5*(1-Math.exp(-.5*u))
        v.x=mix(a.hit.x,a.x,drift);v.z=mix(a.hit.z,a.z,drift)
        const level=mix(waterline,height(v.x,v.z,t),ramp(0,2.5,u)),y0=a.hit.y-waterline-a.float,vy=.55*a.vy
        v.y=level+a.float+Math.exp(-d*u)*(y0*Math.cos(w*u)+(vy+d*y0)/w*Math.sin(w*u))+.05*Math.sin(.7*t+a.phase)*ramp(6,14,u)
      }
      q.setFromAxisAngle(a.turn,angle).multiply(a.held)
      if(u>0){
        q.slerp(a.rest,1-Math.exp(-((u/4.6)**2)))
        q.premultiply(r.setFromAxisAngle(X,.3*Math.exp(-u/9)*Math.sin(.9*u+a.phase)*ramp(0,3,u)+.018*Math.sin(.6*t+a.phase)*ramp(5,12,u)))
      }
    }
    // Geometry stays in the coordinates of the wall, so its pattern stays too.
    a.mesh.matrix.compose(v,q,one).multiply(back.makeTranslation(-a.c.x,-a.c.y,-a.c.z))
    a.mesh.matrixWorldNeedsUpdate=true
  }
  function update(t,{camera,gone,sun,shade}={}){
    for(const e of events){
      const s=t-e.at,on=s>=-3.2
      e.group.visible=on
      if(!on)continue
      for(const c of e.cells)gone.set(c,e)
      for(const c of e.behind)gone.set(c,e)
      for(const a of e.pieces)place(e,a,s,t)
      let n=0
      for(const c of e.crumbs){
        if(t<c.start||t>c.end)continue
        const f=t-c.start
        q.setFromAxisAngle(c.ax,c.w*f)
        e.rain.setMatrixAt(n++,m.compose(v.set(c.x+c.vx*f,c.y+c.vy*f-.5*g*f*f,c.z+c.vz*f),q,scale.setScalar(c.r)))
      }
      e.rain.count=n;e.rain.visible=n>0
      if(n)e.rain.instanceMatrix.needsUpdate=true
    }
    // A later event redraws what an earlier one had laid bare.
    for(const e of events)if(e.group.visible)for(const o of events)if(o!==e&&o.at>e.at&&o.group.visible&&o.covers!==e&&o.behind.some(c=>e.behind.includes(c)))o.covers=e
    if(camera)plume.update(t,camera,{sun,shade})
  }
  // Shadows need a new map while something falls, and once when it is over.
  function stamp(t){
    let key=0
    for(const [i,e] of events.entries()){const s=t-e.at;if(s>=-3.2)key+=(s<30?1+s:1e4)*(i+1)}
    return key
  }
  return {object,add,update,stamp,events,plume,
    dispose(){for(const e of events){e.undo?.();for(const f of e.free)f.dispose();e.rain.dispose()}crumbGeometry.dispose();plume.dispose();object.removeFromParent()}}
}
