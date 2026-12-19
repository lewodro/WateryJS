// The shape of a calving glacier front, in plain numbers. Metres, Y up.
// The front runs along x, the sea lies at +z, the ice comes from -z.
import {hash01} from '../offshore/random.js'
import {basis,bounds,box,clip,measure,split,support,unit} from './convex.js'

export const faces=Object.freeze({weathered:0,crack:1,top:2,fresh:3,foot:4,chip:5})
const mix=(a,b,t)=>a+(b-a)*t
const sat=x=>x<0?0:x>1?1:x
export const ramp=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}

// Value noise, cheap enough for every vertex. The hash is inlined on purpose.
function lattice(x,y,z){
  let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1440662683)|0
  h=Math.imul(h^h>>>13,1274126177)
  return ((h^h>>>16)>>>0)/4294967296
}
export function noise(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
  let u=x-i,v=y-j,w=z-k
  u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w)
  const a=lattice(i,j,k),b=lattice(i+1,j,k),c=lattice(i,j+1,k),d=lattice(i+1,j+1,k)
  const e=lattice(i,j,k+1),f=lattice(i+1,j,k+1),g=lattice(i,j+1,k+1),h=lattice(i+1,j+1,k+1)
  const p=a+(b-a)*u,q=c+(d-c)*u,r=e+(f-e)*u,s=g+(h-g)*u
  const l=p+(q-p)*v,m=r+(s-r)*v
  return l+(m-l)*w
}
// Conchoidal breaks: hollow shells around jittered centres that meet in sharp
// ridges. The lower envelope of bowls is closed, so a mesh can follow it.
export function chips(x,y,salt){
  const i=Math.floor(x),j=Math.floor(y)
  let best=9
  for(let n=-1;n<=1;n++)for(let m=-1;m<=1;m++){
    const p=i+m,q=j+n,dx=x-p-lattice(p,q,salt),dy=y-q-lattice(q,p,salt+7)
    best=Math.min(best,.85*lattice(p,q,salt+3)+dx*dx*1.5+dy*dy*1.1)
  }
  return best*.95-.5
}

// Slabs that lost a plate: each cell is a tilted plane with a step at its edge.
export function plates(x,y,salt){
  const i=Math.floor(x),j=Math.floor(y)
  let best=9,next=9,a=0,b=0
  for(let n=-1;n<=1;n++)for(let m=-1;m<=1;m++){
    const p=i+m,q=j+n,dx=x-p-lattice(p,q,salt),dy=y-q-lattice(q,p,salt+7),d=dx*dx+dy*dy
    const h=lattice(p,q,salt+3)-.5+(lattice(p,q,salt+5)-.5)*dx*1.7+(lattice(p,q,salt+9)-.5)*dy*1.9
    if(d<best){next=best;b=a;best=d;a=h}else if(d<next){next=d;b=h}
  }
  // A short bevel keeps the step within the mesh.
  return mix(.5*(a+b),a,sat((Math.sqrt(next)-Math.sqrt(best))*9))
}

/** All rules of one glacier front as functions of place, and its towers. */
export function createFront({seed=6138,width=720,height=56,depth=1800,waterline=0,rows=5}={}){
  if(![seed,width,height,depth,waterline].every(Number.isFinite)||width<60||width>4000||height<10||height>200||depth<100||depth>12000||
    !Number.isInteger(rows)||rows<2||rows>12)throw RangeError('Invalid glacier measure')
  const s=seed%977,size=height/56
  const salt=(seed>>>0)%65521
  // Two or three bays eaten deep into the wall, and one buttress between them
  // that the sea has not brought down yet.
  const bay=[[-.33,.034,-36],[-.085,.026,-27],[.215,.04,-40],[.045,.03,13]].map(([at,w,d],i)=>
    [(at+.03*(hash01(salt,i,81)-.5))*width,w*width*(.8+.4*hash01(salt,i,82)),d*Math.min(1,width/400)])
  const bays=x=>bay.reduce((v,[at,w,d])=>v+d*Math.exp(-(((x-at)/w)**4)),0)
  const line=x=>54*size*(noise(x/150/size+s,s*.31,2.5)-.5)+26*size*(noise(x/52/size+s,7.5,s*.17)-.5)+16*size*Math.cos(x/width*5.1+s)+size*bays(x)
  // Towards the rock the ice thins out.
  const bank=x=>ramp(0,.16,.5-Math.abs(x)/width)
  const crest=x=>height*(.56+.2*bank(x)+.42*(noise(x/96/size+s*1.7,3.5,s)-.5)+.17*(noise(x/31/size,9.5,s)-.5))
  // The valley bends, the ice rises and narrows.
  const valley=z=>{
    const d=Math.max(0,-z)
    return {x:width*.34*(1-Math.cos(Math.min(3.1,d/depth*2.3)))*.8,half:width*.5*(1-.34*ramp(0,depth,d))}
  }
  const rise=d=>.135*d+26*size*ramp(260,520,d)+44*size*ramp(820,1150,d)
  const surface=(x,z)=>{
    const d=Math.max(0,line(x)-z),v=valley(z),u=(x-v.x)/v.half
    return waterline+mix(crest(x),height*.74,ramp(40,220,d))+rise(d)-size*(14*u*u*ramp(0,200,d))+7*size*(noise(x/70,z/90,s)-.5)*ramp(30,120,d)
  }

  // Displacement by position only: shared edges stay closed and a broken
  // piece keeps the surface it had in the wall.
  const caves=Array.from({length:Math.max(1,Math.round(width/190))},(_,i)=>({
    x:(-.5+(i+.2+.6*hash01(salt,i,61))/Math.max(1,Math.round(width/190)))*width,
    r:size*(7+9*hash01(salt,i,62)),h:size*(5+9*hash01(salt,i,63))}))
  const notch=(x,y)=>{
    const h=y-waterline
    let cut=4.6*size*(.4+1.1*noise(x/19+s,4.5,1.5))*Math.exp(-(((h-.6*size)/(3.1*size))**2))
    for(const c of caves){
      const a=1-((x-c.x)/c.r)**2-(Math.max(0,h)/c.h)**2
      if(a>0)cut+=size*11*Math.sqrt(a)*ramp(0,.35,a)
    }
    return cut
  }
  // Ice creeps faster at the top: towers lean and curl, each place its own way.
  function shape(p,out,face){
    const [x,y,z]=p,bend=size*ramp(.3*height,1.2*height,y-waterline),top=face?.kind===faces.top?.45:1
    const inner=face&&face.kind===faces.crack?.6:1
    // Most of a face is one calm plane. Shells and plates sit in patches.
    const torn=.22+.78*ramp(.42,.62,noise(x/15,y/19+3.1,z/15))
    const slab=plates(x/9+.02*y,y/31+z*.03,salt),flake=torn*chips(x/3.4+.1*z,y/4.6+z*.1,salt+31)
    const broad=noise(x/19,y/34,z/19+s)-.5
    // Years of snow pressed to layers: harder ones stand out as thin ledges.
    const bed=(y+.07*x+3*noise(x/43,2.5,z/43))/(3.6*size),f=bed-Math.floor(bed),hard=lattice(Math.floor(bed),11,salt&255)
    const layer=(hard-.5)*ramp(0,.3,f)*(1-ramp(.75,1,f))
    out[0]=x+bend*3*(noise(x/40/size+s,3.1,z/30/size)-.5)+size*top*inner*(.5*(noise(y/23,z/9,x/11+s)-.5)+torn*.7*chips(z/4.6+.2*x/4.1,y/8,salt+77))
    out[1]=y+size*.7*(noise(x/6,z/6,s+3.5)-.5)*(face?.kind===faces.top?1.7:.4)
    out[2]=z+bend*3.5*(noise(z/30/size+9,1.7,x/40/size+s)-.35)+size*top*inner*(1.5*slab+1.5*flake+1.3*broad+.9*layer)-notch(x,y)
    return out
  }
  /** Hard blue and soft white layers, 0..1, along the same beds as the relief. */
  const strata=(x,y,z)=>{
    const a=(y+.07*x+3*noise(x/43,2.5,z/43))/(3.6*size),i=Math.floor(a),u=ramp(.1,.4,a-i)
    return mix(lattice(i-1,11,salt&255),lattice(i,11,salt&255),u)
  }
  // Dirt lies in old snow layers that were tilted and folded on the way, and
  // in the trail of a medial moraine.
  const lane=(hash01(salt,5,90)-.5)*.5*width
  const dirt=(x,y,z)=>{
    const h=y-waterline+5*noise(x/60,2.5,z/60)+.09*x*size+4*(noise(x/17,y/30,s)-.5)
    let sum=0
    for(const [at,w,g] of [[.17,1.8,.9],[.33,1.5,.75],[.56,2.8,1],[.66,1.3,.85],[.86,1.7,.8]]){
      const c=(h-at*height*1.05)/(w*size)
      if(c*c<4)sum=Math.max(sum,g*Math.exp(-c*c*c*c)*ramp(.36,.5,noise(x/47+at*91,at*17,z/20)))
    }
    const m=(x-lane+6*(noise(y/14,3.5,s)-.5))/(7*size)
    return Math.min(1,sum+(m*m<9?.55*Math.exp(-m*m)*(.35+noise(x/1.7,y/6,z/2)):0))
  }
  // Old bubble-free ice: lens-shaped bands without white.
  const blue=(x,y,z)=>ramp(.58,.74,noise(x/44+.02*y,(y+.22*x)/11,z/40+s))

  const cells=[],spacing=23*size,pitch=16*size,columns=Math.ceil(width/spacing),sites=[]
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
    const j=k=>hash01(salt+r*8191,c,k)
    // Broad masses of uneven width. Every other row is set off by half.
    const x=(c+.5+(r&1?.25:-.25)+.5*(j(1)-.5)+.7*(noise(c*.43,r*.6,s)-.5))*spacing-width/2
    sites.push({r,c,x,z:line(x)-(r+.5+.4*(r?j(2)-.5:0))*pitch,j,out:false})
  }
  const bottom=waterline-Math.max(12,height*.32)
  const site=(r,c)=>r>=0&&r<rows&&c>=0&&c<columns?sites[r*columns+c]:null
  for(const a of sites){
    if(a.out)continue
    const {r,c,x,z,j}=a,lead=r===0
    const roof=lead?waterline+crest(x):surface(x,z)
    // A few masses have sunk or stand proud. The rest keeps one broad level.
    let top=roof+size*9*(j(3)-.5)-(j(4)<.18?size*11:0)+(j(4)>.9?size*5:0)
    top=Math.max(top,waterline+height*.24)
    let solid=box(x-60*size,r<2?bottom:Math.max(bottom,top-(r<4?24:15)*size),z-60*size,x+60*size,top+6*size,z+60*size,faces.crack)
    for(const f of solid)f.hidden=f.n[1]<0
    let gaps=0
    for(let dr=-2;dr<=2&&solid;dr++)for(let dc=-2;dc<=2&&solid;dc++){
      const b=(dr||dc)&&site(r+dr,c+dc)
      if(!b||b.out)continue
      const dx=b.x-x,dz=b.z-z,l=Math.hypot(dx,dz),lo=Math.min(r*columns+c,b.r*columns+b.c),hi=r*columns+c+b.r*columns+b.c
      const h=hash01(salt^lo,hi,17),wide=h>.5?1:0
      // Wide at the top, closed at depth.
      const open=size*(.12+.35*h+wide*(.8+4*hash01(salt^lo,hi,18)**1.5)),flare=.003+.008*h+wide*.035
      const n=unit(dx/l,flare,dz/l),y0=waterline+3*size
      const px=x+dx*(.5-.5*open/l),pz=z+dz*(.5-.5*open/l)
      solid=clip(solid,n,n[0]*px+n[1]*y0+n[2]*pz,faces.crack)
      gaps+=open
    }
    if(!solid)continue
    if(lead){
      const yaw=.5*(j(5)-.5)-.5*(line(x+6)-line(x-6))/12,lean=.10*(j(6)-.35)
      const n=unit(Math.sin(yaw),-lean,Math.cos(yaw)),front=line(x)+size*2.6*(j(7)-.5)
      solid=clip(solid,n,n[0]*x+n[1]*(waterline+.3*height)+n[2]*front,faces.weathered)
    }
    // The outermost towers end at the rock.
    if(!solid)continue
    // Broken-off tops: nearly level, some with a second, steeper break.
    for(let k=0;k<(j(9)<.3?2:1);k++){
      const t=2*Math.PI*j(10+k),tilt=k?.35+.5*j(12):.03+.15*j(13)
      const n=unit(Math.cos(t)*tilt,1,Math.sin(t)*tilt)
      solid=clip(solid,n,n[0]*x+n[1]*top+n[2]*z+(k?size*3*j(14):0),faces.top)||solid
    }
    // One in eight has melted to a slender serac. It stands alone for that.
    const slender=!lead&&r<4&&j(70)<.2
    if(slender)for(let k=0;k<4;k++){
      const t=6.283*(j(71)+.25*k)+.5*(j(73+k)-.5),n=unit(Math.cos(t),.05+.1*j(80+k),Math.sin(t)),reach=size*(2.6+2.6*j(87+k))
      solid=clip(solid,n,n[0]*(x+Math.cos(t)*reach)+n[1]*(top-size*6)+n[2]*(z+Math.sin(t)*reach),faces.weathered)||solid
    }
    // Steep joints split the mass. Their spacing is the point: a swarm of
    // narrow splits on one side, calm ice next to it. Thrust planes cross
    // them, and a joint that meets one often ends there.
    let slabs=[{s:solid,open:true,deep:true}]
    const turn=.7*(j(5)-.5)-.5*(line(x+6)-line(x-6))/12,calm=j(21)<.36,tilted=.34*(j(22)-.5)
    const cleave=(pick,n,d,flat)=>{
      const o=slabs[pick],[p,q]=split(o.s,n,d,faces.crack)
      if(!p||!q)return
      // Below a thrust plane nothing is open to the sky.
      const [low,up]=n[1]>0?[p,q]:[q,p]
      slabs.splice(pick,1,{...o,s:low,open:flat?false:o.open},{...o,s:up,deep:flat?false:o.deep})
    }
    const at=(X,Y,Z,n)=>n[0]*X+n[1]*Y+n[2]*Z,wide=()=>slabs.reduce((m,o,i)=>{const b=bounds(o.s),v=(b[3]-b[0])*(b[5]-b[2])*(b[4]-b[1]);return v>m[0]?[v,i]:m},[0,0])[1]
    // One split along the face keeps the next layer behind.
    if(r<3){
      const b=bounds(solid),a=turn+.2*(j(23)-.5),n=unit(Math.sin(a),-.06+.1*j(24),Math.cos(a))
      cleave(0,n,at(x,mix(b[1],b[4],.5),mix(b[2],b[5],.35+.35*j(25)),n))
    }
    if(r<3&&j(26)<(lead?.62:.3)){
      const b=bounds(slabs[0].s),i=wide(),t=.75*(j(27)-.5),n=unit(t,1,.35*(j(28)-.35))
      cleave(i,n,at(x,mix(Math.max(b[1],waterline),b[4],.3+.4*j(29)),mix(b[2],b[5],.5),n),true)
    }
    const b0=bounds(solid),centre=mix(b0[0],b0[3],.15+.7*j(30)),cuts=calm?2:lead?3+Math.floor(4*j(20)):2+Math.floor(2.5*j(20))
    for(let k=0;k<cuts;k++){
      const oblique=!calm&&k===cuts-1&&j(31)<.4,a=turn+.22*(j(40+k)-.5),t=oblique?(j(32)<.5?-1:1)*(.45+.4*j(33)):tilted+.1*(j(50+k)-.5)
      const n=unit(Math.cos(a),t,-Math.sin(a)),X=calm?mix(b0[0],b0[3],(j(34)<.5?.1:.78)+.09*j(35)+.06*k):centre+size*(k<3?6.5:24)*(j(60+k)-.5),Y=mix(waterline,top,.5)
      const d=at(X,Y,z,n)
      // Seldom through everything: some stop at the thrust plane or the layer.
      const list=slabs.filter(o=>support(o.s,n)>d+.6*size&&-support(o.s,n.map(v=>-v))<d-.6*size)
      for(const o of list)if(j(90+3*k+slabs.indexOf(o)%3)<.66||list.length===1)cleave(slabs.indexOf(o),n,d)
    }
    const recent=lead&&noise(x/34+s,5.5,s)>.6
    slabs=slabs.map(({s,open},i)=>{
      const k=q=>hash01(salt+r*8191+c,i,100+q),b=bounds(s),mx=(b[0]+b[3])/2,mz=(b[2]+b[5])/2
      const try_=(n,d,kind)=>{const c=clip(s,n,d,kind);if(c&&c.length>3)s=c}
      if(slabs.length>1){
        // Columns broke off at their own heights: steps, not points. Towards
        // the sea more has gone, so the mass descends like a stair.
        const t=2*Math.PI*k(1),n=unit(.34*Math.cos(t)*k(2)**2,1,.34*Math.sin(t)*k(2)**2+.04)
        const sea=sat((mz-(line(mx)-pitch))/pitch),drop=size*(k(3)<.35?1.5*k(8):(lead?3+(8+20*sea)*k(9):3+11*k(9))*k(8)**.6)
        if(open)try_(n,n[0]*mx+n[1]*(b[4]-drop)+n[2]*mz,faces.top)
        if(lead){
          // Slabs peeled off the front leave the next one standing back.
          const a=turn+.12*(k(4)-.5),f=unit(Math.sin(a),-.05+.06*k(5),Math.cos(a))
          try_(f,support(s,f)-size*(.1+3.6*k(6)**1.6),recent&&k(7)<.75?faces.fresh:faces.weathered)
        }
      }
      // Crushed upright edges, then one or two bites out of the upper rim.
      for(let q=0;q<(r<2?4:2);q++){
        const t=turn+Math.PI/4+q*Math.PI/2+.5*(k(20+q)-.5),n=unit(Math.cos(t),.1*(k(30+q)-.4),Math.sin(t))
        try_(n,support(s,n)-size*(.2+Math.min(1.9,.12*(b[3]-b[0])/size)*k(40+q)**2),k(50+q)<.2?faces.fresh:faces.chip)
      }
      for(let q=0;open&&q<(lead?3:2);q++){
        const t=2*Math.PI*k(60+q),n=unit(Math.cos(t),.5+.5*k(62+q),Math.sin(t)+.3)
        try_(n,support(s,n)-size*(.3+4.4*k(64+q)**1.8),k(67+q)<.2?faces.fresh:faces.chip)
      }
      return s
    })
    // Old falls lie in heaps at the foot, grounded in the shallow water.
    if(lead&&j(110)<.5){
      const hx=x+spacing*.5*(j(111)-.5),n=7+Math.floor(8*j(112))
      for(let q=0;q<n;q++){
        const k=v=>hash01(salt+r*8191+c,q,200+v),e=size*(1.1+3.6*k(1)**1.6),off=(k(2)-.5),px=hx+off*spacing*.8,high=(1-2*Math.abs(off))*(1-.75*k(3))
        const py=waterline-.35*e+size*5.5*high*j(113),pz=line(px)+size*(1+6.5*k(3))
        let s=box(px-e,py-e*.8,pz-e,px+e,py+e*.8,pz+e,faces.chip)
        for(let v=0;v<7&&s;v++){
          const u=2*k(10+v)-1,t=6.283*k(20+v),w=Math.sqrt(1-u*u),m=[Math.cos(t)*w,u,Math.sin(t)*w]
          s=clip(s,m,m[0]*px+m[1]*py+m[2]*pz+e*(.62+.35*k(30+v)),k(40+v)<.35?faces.fresh:u>.5?faces.top:faces.weathered)||s
        }
        slabs.push(s)
      }
    }
    cells.push({row:r,column:c,x,z,top,slabs,recent})
  }
  return {seed,salt,size,width,height,depth,waterline,bottom,rows,columns,line,crest,valley,surface,shape,dirt,blue,strata,pitch,spacing,notch,caves,cells,hash:hash01}
}

// Height of the broken ice on a metre grid. Baked light reads it.
export function skyline(front,cell=1.25*front.size){
  const x0=-front.width/2-20,tops=[]
  let near=-Infinity,far=Infinity
  for(const c of front.cells)for(const s of c.slabs){const b=bounds(s);near=Math.max(near,b[5]);far=Math.min(far,b[2]);tops.push(s)}
  near+=cell*2;far-=cell*2
  const nx=Math.ceil((front.width+40)/cell),nz=Math.ceil((near-far)/cell),map=new Float32Array(nx*nz).fill(front.waterline)
  for(const s of tops)for(const f of s){
    if(f.n[1]<.12||f.hidden)continue
    const p=f.pts
    let ax=Infinity,bx=-Infinity,az=Infinity,bz=-Infinity
    for(let i=0;i<p.length;i+=3){ax=Math.min(ax,p[i]);bx=Math.max(bx,p[i]);az=Math.min(az,p[i+2]);bz=Math.max(bz,p[i+2])}
    const d=f.n[0]*p[0]+f.n[1]*p[1]+f.n[2]*p[2]
    for(let j=Math.max(0,Math.floor((az-far)/cell));j<nz&&far+j*cell<=bz;j++)for(let i=Math.max(0,Math.floor((ax-x0)/cell));i<nx&&x0+i*cell<=bx;i++){
      const x=x0+(i+.5)*cell,z=far+(j+.5)*cell
      let inside=true
      for(let a=0,b=p.length-3;a<p.length&&inside;b=a,a+=3)inside=(p[a]-p[b])*(z-p[b+2])-(p[a+2]-p[b+2])*(x-p[b])<=1e-6
      if(inside)map[j*nx+i]=Math.max(map[j*nx+i],(d-f.n[0]*x-f.n[2]*z)/f.n[1])
    }
  }
  const at=(x,z)=>{
    const i=Math.floor((x-x0)/cell),j=Math.floor((z-far)/cell)
    if(j>=nz)return front.waterline
    if(i<0||i>=nx||j<0)return front.surface(x,z)-6
    return map[j*nx+i]
  }
  const ways=Array.from({length:6},(_,i)=>[Math.cos((i+.5)*Math.PI/3),Math.sin((i+.5)*Math.PI/3)])
  /** Share of the sky a surface point sees, 0..1. */
  function open(x,y,z,n){
    let sum=0,all=0
    const ox=x+n[0]*1.4,oz=z+n[2]*1.4,oy=y+.4
    for(const [a,b] of ways){
      const w=Math.max(.06,.55*n[1]+.5+.75*(a*n[0]+b*n[2]))
      let t=0
      for(const r of [1.3,4,10,25])t=Math.max(t,(at(ox+a*r,oz+b*r)-oy)/r)
      sum+=w*(1-t/Math.sqrt(1+t*t));all+=w
    }
    return sum/all
  }
  return {at,open,cell,nx,nz}
}

// Cut a solid into pieces of uneven size, the way brittle ice goes.
export function shatter(solid,{seed,piece,limit=60,kind=faces.fresh}){
  const list=[{s:solid,v:measure(solid).volume}]
  for(let k=0;k<limit*3&&list.length<limit;k++){
    list.sort((a,b)=>b.v-a.v)
    const a=list[0]
    if(a.v<piece*(.4+2.4*hash01(seed,k,1)))break
    const b=bounds(a.s),e=[b[3]-b[0],b[4]-b[1],b[5]-b[2]],long=e[0]>e[1]?(e[0]>e[2]?0:2):(e[1]>e[2]?1:2)
    const n=[0,1,2].map(i=>(i===long?1.1:0)+.9*(hash01(seed,k,2+i)-.5)),u=unit(...n)
    let d=0
    for(let i=0;i<3;i++)d+=u[i]*mix(b[i],b[i+3],.28+.44*hash01(seed,k,6+i))
    const [p,q]=split(a.s,u,d,kind)
    if(!p||!q){a.v*=.5;continue}
    list.splice(0,1,{s:p,v:measure(p).volume},{s:q,v:measure(q).volume})
  }
  return list.map(x=>x.s)
}
export {basis}
