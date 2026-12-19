import {Box3,BufferAttribute,BufferGeometry,Group,Mesh,Sphere,Vector3,Vector4} from 'three'
import {createIceMaterial,dressIce} from './solid.js'
import {createIcicles} from './icicles.js'
import {randomStream} from './fracture.js'
import {runSliced,runThrough} from './slices.js'

// The solid twin of a createCascade(). One closed skin on the mean path of
// the water: the reach above the lip, the organ of fused columns down the
// fall and the lid with its splash cones on the pool. It is built once. Each
// vertex knows where it starts, how far it grows and at which freeze level.
// The vertex stage does the rest, so freezing costs no upload and no rebuild.

const sat=x=>Math.max(0,Math.min(1,x))
const ramp=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
const mix=(a,b,u)=>a+(b-a)*u
// frRise: full growth and threshold. frFall: gradient of the threshold in
// space and the span of freeze over which it grows. frStuff: depth of clear
// ice, whiteness, snow, 1 on the fall and 0 on the pool. frState: freeze,
// meltwater, snow.
const growth=`
fn frostRound(k:f32)->vec2f{
  // The rim is round at once, the bulk follows.
  let e:f32=min(1.,5.*k);
  let r:f32=sqrt(max(.0001,e*(2.-e)));
  return vec2f(.38*r+.62*k*(2.-k),.38*5.*(1.-e)/max(.2,r)+1.24*(1.-k));
}
fn icePlace($ARGS)->vec3f{
  let k:f32=clamp((frState.x-frRise.w)/frFall.w,0.,1.);
  if(k>.0){return p+frRise.xyz*frostRound(k).x;}
  // The last row in front of the ice moves up to its edge.
  let g:f32=max(.0001,dot(frFall.xyz,frFall.xyz));
  return p-frFall.xyz*min((frRise.w-frState.x)/g,.035/sqrt(g));
}
fn iceFacing($ARGS)->vec3f{
  let k:f32=clamp((frState.x-frRise.w)/frFall.w,0.,1.);
  let f:vec2f=frostRound(max(.004,k));
  let size:f32=length(frRise.xyz);
  let lean:vec3f=frFall.xyz*(size*f.y/frFall.w);
  let steep:f32=length(lean);
  let base:vec3f=frRise.xyz/max(.0001,size);
  return normalize(mix(base,n,min(1.,f.x*1.1))+lean*(min(1.6,steep)/max(.0001,steep)));
}
fn iceMatter($ARGS)->vec4f{
  let k:f32=clamp((frState.x-frRise.w)/frFall.w,0.,1.);
  let age:f32=smoothstep(.0,.9,k);
  let wet:f32=max(frState.y,.85*(1.-smoothstep(.0,.3,frState.x-frRise.w))*(1.-smoothstep(.94,1.,frState.x)));
  return vec4f(max(.006,frStuff.x*(.3+.7*age)),frStuff.y*(.35+.65*age),frStuff.z*frState.z*age,wet);
}`

// Grid cells between two breaths of the build: one takes a few microseconds.
const breath=700
// Build one grid, then derive its full normals and the threshold gradient.
function* patch(nx,ny,fill){
  const n=nx*ny,out={nx,ny,at:new Float32Array(3*n),rise:new Float32Array(4*n),fall:new Float32Array(4*n),
    stuff:new Float32Array(4*n),normal:new Float32Array(3*n),open:new Uint8Array(n)}
  const v={x:0,y:0,z:0,rx:0,ry:0,rz:0,hold:0,depth:.1,white:0,snow:0,kind:1,open:1}
  for(let j=0,k=0;j<ny;j++){
    for(let i=0;i<nx;i++,k++){
      v.open=1
      fill(i,j,v,out)
      out.at.set([v.x,v.y,v.z],3*k);out.rise.set([v.rx,v.ry,v.rz,v.hold],4*k)
      out.stuff.set([v.depth,v.white,v.snow,v.kind],4*k);out.open[k]=v.open
      // A host with a running picture takes a breath here.
      if(k%breath===breath-1)yield
    }
  }
  return out
}
function* finish(g,flip){
  const {nx,ny,at,rise,fall,normal}=g,u=[0,0,0],v=[0,0,0],a=[0,0,0],b=[0,0,0]
  for(let j=0,k=0;j<ny;j++)for(let i=0;i<nx;i++,k++){
    if(k%6000===5999)yield
    const l=i?k-1:k,r=i<nx-1?k+1:k,t=j?k-nx:k,d=j<ny-1?k+nx:k
    for(let c=0;c<3;c++){
      a[c]=at[3*r+c]-at[3*l+c];b[c]=at[3*d+c]-at[3*t+c]
      u[c]=a[c]+rise[4*r+c]-rise[4*l+c];v[c]=b[c]+rise[4*d+c]-rise[4*t+c]
    }
    let x=v[1]*u[2]-v[2]*u[1],y=v[2]*u[0]-v[0]*u[2],z=v[0]*u[1]-v[1]*u[0]
    const s=(flip?-1:1)/Math.max(1e-12,Math.hypot(x,y,z))
    normal[3*k]=x*s;normal[3*k+1]=y*s;normal[3*k+2]=z*s
    // Threshold gradient on the base surface from the two directions.
    const aa=a[0]*a[0]+a[1]*a[1]+a[2]*a[2],bb=b[0]*b[0]+b[1]*b[1]+b[2]*b[2],ab=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
    const p=rise[4*r+3]-rise[4*l+3],q=rise[4*d+3]-rise[4*t+3],det=Math.max(1e-12,aa*bb-ab*ab)
    const s1=(p*bb-q*ab)/det,s2=(q*aa-p*ab)/det
    for(let c=0;c<3;c++)fall[4*k+c]=a[c]*s1+b[c]*s2
    fall[4*k+3]=Math.max(.06,Math.min(.34,1-rise[4*k+3]))
  }
  return g
}
// Triangles in the order in which they freeze: the live ones are a prefix.
// Counted first, then written straight to their place.
const grown=(rise,k)=>rise[4*k]+rise[4*k+1]+rise[4*k+2]
function* weave(patches){
  const bins=1024,count=new Uint32Array(bins+1)
  let index=null,next=null
  for(const fill of [false,true]){
    if(fill){
      for(let i=0;i<bins;i++)count[i+1]+=count[i]
      index=new Uint32Array(3*count[bins]);next=count.slice()
    }
    let first=0,cells=0
    for(const {g,flip} of patches){
      const {nx,ny,rise,open}=g
      for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
        if(++cells%12000===0)yield
        const a=j*nx+i,b=a+1,c=a+nx,d=c+1
        if(!(open[a]||open[b]||open[c]||open[d]))continue
        // Split along the flatter diagonal, or slanted ledges turn into saws.
        const turned=Math.abs(grown(rise,a)-grown(rise,d))<Math.abs(grown(rise,b)-grown(rise,c))
        const shared=turned?Math.min(rise[4*a+3],rise[4*d+3]):Math.min(rise[4*b+3],rise[4*c+3])
        for(let half=0;half<2;half++){
          const hold=Math.min(shared,rise[4*(turned?half?b:c:half?d:a)+3])
          if(hold>=1)continue
          const bin=Math.max(0,Math.min(bins-1,Math.floor(hold*bins)))
          if(!fill){count[bin+1]++;continue}
          const k=3*next[bin]++,p=turned?a:half?c:a,q=turned?half?d:c:half?d:c,r=turned&&!half?d:b
          index[k]=first+p;index[k+1]=first+(flip?r:q);index[k+2]=first+(flip?q:r)
        }
      }
      first+=nx*ny
    }
  }
  return {index,live:freeze=>3*count[Math.min(bins,Math.ceil(freeze*bins))]}
}

/** Geometry of the frozen fall. Pure and seeded. */
export function cascadeIceGeometry(cascade,options){
  return runThrough(build(cascade,options))
}
function* build(cascade,{seed=6138,columns=420,rows=160,pool=[220,170],splash=[330,96],bulk=1}={}){
  if(!cascade?.spill||!cascade.prepareFrost)throw TypeError('Expected a cascade')
  if(!Number.isFinite(seed)||!(bulk>=.2&&bulk<=3)||![columns,rows,...pool,...splash].every(v=>Number.isInteger(v)&&v>=16&&v<=1024))throw RangeError('Invalid ice mesh')
  yield* cascade.prepareFrost()
  const {spill,frost,bed,center,local}=cascade,{width,centre,level,start,noise}=spill,rand=randomStream(seed^0x3f11)
  const left=centre-.5*width
  // Organ pipes: a few stout ones, thinner ones that fill in between.
  const pipes=(pitch,radius,ends)=>{
    const list=[]
    for(let x=-.2;x<width+.2;){
      list.push({x:left+x,r:radius*(.62+.76*rand()),s:60*rand(),white:rand(),end:rand()<ends?.3+.75*rand():9,snap:rand()<.45,now:0,size:0})
      x+=pitch*(.62+.76*rand())
    }
    list.at=NaN;list.pitch=pitch;list.reach=1.4*radius*1.45
    return list
  }
  // Ice grows in tiers: pipes end on their way down and hang as spikes in
  // front of older ones. `ends` is the share that does.
  const stout=pipes(.34,.15,.6),thin=pipes(.1,.06,.7),fine=pipes(.043,.024,.75)
  // Everything that depends on the row alone is worked out once per row.
  function organ(list,x,f,wander,out){
    if(list.at!==f){
      list.at=f
      for(const c of list){
        // Some taper off, others broke and end in a stump.
        const tip=c.end>2?1:c.snap?ramp(0,.016,c.end-f):sat((c.end-f)/.42)**.85
        c.size=c.r*tip*(.78+.36*f+.26*noise(c.s,3.1*f+c.s))
        c.now=c.x+wander*noise(c.s+9,1.6*f)
      }
    }
    let h=0,white=0,crest=0
    // Pipes stand in order, so only the near ones count.
    const span=list.reach+wander
    let first=0,last=list.length
    while(first<last){const m=first+last>>1;if(list[m].x<x-span)first=m+1;else last=m}
    for(let n=first;n<list.length&&list[n].x<=x+span;n++){
      const c=list[n]
      const r=c.size,u=x-c.now
      if(u<=-r||u>=r)continue
      const s=Math.sqrt(1-u*u/(r*r)),y=r*s
      // Unions keep a tight crease between two pipes, not a step.
      const d=sat(.5+(y-h)/.016)
      h=mix(h,y,d)+.004*d*(1-d);white=mix(white,c.white,d);crest=mix(crest,s,d)
    }
    out.row=h;out.white=white;out.crest=crest
    return out
  }
  const big={row:0,white:0,crest:0},mid={row:0,white:0,crest:0},small={row:0,white:0,crest:0}
  // Thickness in front of the mean streamline. At the lip the ice lies over the
  // rock in one soft shoulder. The pipes only part from it further down.
  // Curtains of different age hang over each other. Each begins somewhere on
  // the way down, swells towards its hem and ends there in a ledge: the older
  // ones white and broken straight off, the younger clear with a fringe.
  const lobes=[]
  for(const [tall,low,high,size,thick] of [[.5,.3,.62,.27,.05],[.42,.5,.9,.2,.062],[.3,.2,.95,.12,.045]])
    for(let x=-.1;x<width+.1;){
      const w=size*(.6+.9*rand()),end=mix(low,high,rand())
      lobes.push({x:left+x,w,top:end-tall*(.6+.7*rand()),end,t:thick*(.55+.9*rand()),age:rand(),s:50*rand(),shift:.16*(rand()-.5)})
      x+=w*(.9+1.1*rand())
    }
  const hung={h:0,lip:0,under:0,age:0,shift:0}
  function hang(x,f){
    hung.h=hung.lip=hung.under=hung.age=hung.shift=0
    for(const c of lobes){
      const u=Math.abs(x-c.x)/c.w
      if(u>=1||f<c.top||f>c.end+.24)continue
      const broken=c.age>.5
      // A broken edge runs in straight facets, a grown one in drops.
      const facet=Math.abs(((x*(5+3*c.age)+c.s)%1+1)%1-.5)
      const drop=Math.abs(noise(15*x+c.s,c.s))
      const hem=c.end-.16*u*u+(broken?.11*facet:.15*drop*drop+.03*noise(5*x,c.s))
      const side=ramp(0,.16,1-u),grown=ramp(c.top,c.top+.22,f),swell=.45+.55*sat((f-c.top)/(c.end-c.top))
      const full=c.t*side*grown*swell*(1+.16*noise(4*x+c.s,7*f)),h=full*Math.sqrt(sat((hem+.014-f)/.05))
      if(h>hung.h){
        hung.h=h;hung.age=c.age;hung.shift=c.shift*side;hung.lip=side*grown*ramp(hem-.07,hem-.01,f)*(.35+.65*noise(8*x,c.s)**2)
      }
      hung.under=Math.max(hung.under,side*grown*ramp(hem,hem+.012,f)*ramp(hem+.16,hem+.03,f))
    }
    return hung
  }
  const shoulder=x=>.05+.04*noise(1.7*x+9,3)+.016*noise(5.3*x,8)
  function front(x,f,cover){
    const {h,shift,under}=hang(x,f)
    // Folds do not run on through a ledge.
    organ(stout,x+.5*shift,f,.14,big);organ(thin,x+shift,f,.08,mid);organ(fine,x-shift,f,.05,small)
    // Every halt of the frost left a collar around the pipes.
    const beat=6.5*f+1.3*noise(2.3*x,2.2*f)+.6*noise(9*x,1)
    const collar=.012*Math.sin(3.1416*(beat-Math.floor(beat))**2)*ramp(.12,.4,f)
    const rib=.01*(1-Math.abs(noise(43*x+.8*noise(5*x,3*f),1.1*f)))
    const own=ramp(-.02,.38,f),foot=ramp(.5,.95,f)*(.03+.04*noise(4.1*x,3.3*f))
    return cover*bulk*(mix(shoulder(x),.022,own)+own*(h+(1-.35*under)*(.8*big.row+.95*mid.row+.95*small.row)+rib+collar)+Math.max(0,foot))
  }
  const line={},A=Math.round(.3*rows),B=rows-A,hit={}
  const lips=Array.from({length:columns},(_,i)=>frost.launch(centre+width*(i/(columns-1)-.5),{}))
  const ice=lips.map(l=>ramp(.004,.075,l.room))
  // A trickle cut off from the fall at either end leaves no shard in the air.
  for(const step of [1,-1]){
    let i=step>0?0:columns-1,dry=-1
    for(let n=0;n<.2*columns;n++,i+=step)if(ice[i]<.05)dry=i
    if(dry>=0)for(i=step>0?0:columns-1;i!==dry;i+=step)ice[i]=0
  }
  // The solid is there before the water lets go, most of all where a pipe
  // stands out: its front runs ahead in fingers, like icicles on a wet sheet.
  const early=(hold,lead)=>hold-Math.min(.75*hold,lead)
  // A rounded cornice closes the parted gap. Icicles hang under it.
  const inner=x=>Math.abs(x-centre)<.5*width-.45
  function body(i,j,v){
    const l=lips[i],x=l.x
    if(j<A){
      const a=(A-j)/A,d=.9*a*a+(local?.4:1.5)*a**4,z=l.z-d,cover=inner(x)?Math.max(ice[i],.8):ice[i]
      v.x=x+(center(z)-centre)*ramp(0,1.91,d);v.z=z
      v.y=mix(l.start,frost.full,ramp(0,.62,d))-.02
      const h=mix(front(x,0,cover),.045+.022*noise(1.9*x,1.9*z)+.01*noise(6*x,6*z),ramp(.0,.5,d))
      v.hold=early(frost.reach(x,z,d,l.room),.07)+(1-cover)*1.3*ramp(1.1,.3,d)
      // The skin turns over the lip between up and out.
      const out=ramp(.34,0,d)
      v.nx=0;v.ny=Math.cos(.8*out);v.nz=Math.sin(.8*out);v.f=0
      return Math.max(.02,h)
    }
    const s=(j-A)/(B-1),f=1.03*s**.72,t=f*l.duration,cover=inner(x)?Math.max(ice[i],.8*ramp(.2,.05,f)):ice[i]
    v.x=x+t*l.vx;v.z=l.z+t*l.vz;v.y=l.start+t*(l.vy-4.905*t)-.004
    const h=front(x,f,cover)
    v.hold=early(frost.fall(x,Math.min(1,f),l.room),.07+.13*ramp(0,.3,f)*(.55*mid.crest+.45*small.crest))+(1-cover)*1.3
    // Towards the pool the skin leans outwards only, so its hem stays below
    // the splash ice and never shows as a cut edge.
    const vy=l.vy-9.81*t,n=Math.hypot(vy,l.vz),turn=ramp(0,.14,f),hem=1-ramp(.62,.95,f)
    v.nx=0;v.ny=mix(Math.cos(.8),l.vz/n,turn)*hem;v.nz=mix(Math.sin(.8),-vy/n,turn)
    v.f=f
    return h
  }
  const face=yield* finish(yield* patch(columns,rows,(i,j,v)=>{
    const h=body(i,j,v),f=v.f
    v.rx=v.nx*h;v.ry=v.ny*h;v.rz=v.nz*h
    const x=lips[i].x,own=ramp(0,.3,f),high=mix(.8,.3*big.crest+.4*mid.crest+.3*small.crest,own)
    // Long streaks of trapped air run with the water. The rest stays clear:
    // pale on the ridges, deep blue in the creases and the late strands.
    const streak=ramp(.05,.55,noise(17*x,.55*f+3)+.5*noise(41*x,.8*f))
    // Old curtains are rough and milky, young ones clear. A hem is thin and
    // lets the sun through; under it the ice is hollow and dark.
    const old=ramp(.45,.8,hung.age)*ramp(.004,.04,hung.h),rough=ramp(-.15,.4,noise(4.6*x+3,3.1*f)+.3*noise(21*x,9*f))
    v.depth=j<A?.1:mix(.025+.5*(1-high)**1.5+.13*ramp(.5,.8,v.hold)+.3*hung.under,.03,.8*hung.lip)
    v.white=sat((.04+.6*ramp(.62,.95,big.white)*rough+.3*streak*mid.white+.1*streak)*mix(.1,1.1,high)*(1-.8*ramp(.5,.75,v.hold))*(1-.8*hung.under)+old*(.22+.55*rough)+.16*hung.lip*(1-old))*mix(.4,1,own)
    // Snow lies on the frozen stream and hangs over the lip in tongues.
    const tongue=.07+.1*noise(3.1*x+2,6)+.05*noise(9*x,2)
    v.snow=j<A?sat(.62+.55*noise(1.9*x,1.9*v.z)):Math.max(.8*ramp(tongue+.05,tongue-.05,f),.5*old*rough*ramp(.2,.9,high)*(1-hung.lip))
    v.kind=1
  }),false)
  // The far side of the curtain, seen only from the hollow behind the fall.
  const skip=3,behind=Math.ceil((columns-1)/skip)+1,deepRows=Math.max(8,Math.round(B/2.2))
  const back=yield* finish(yield* patch(behind,deepRows,(i,j,v)=>{
    const n=Math.min(columns-1,i*skip)
    body(n,A+j/(deepRows-1)*(B-1),v)
    const x=lips[n].x,hollow=Math.abs(noise(6*x+3,1.2*v.f))
    const h=ice[n]*bulk*(.02+.3*mid.row+.06*hollow)*ramp(0,.1,v.f)
    v.rx=-v.nx*h;v.ry=-v.ny*h;v.rz=-v.nz*h
    v.depth=.3;v.white=.05+.1*hollow;v.snow=0;v.kind=1
  }),true)
  // Splash ice: every drop froze where it fell. Knobs on knobs, and small
  // stalagmites below the pipes.
  const spikes=[]
  for(const c of [...stout,...stout,...thin])spikes.push({x:c.x+.16*(rand()-.5),d:.02+.34*rand()**1.6,r:.028+.045*rand(),h:.03+.13*rand()**2,s:40*rand()})
  const dot=(i,j)=>{const s=Math.sin(127.1*i+311.7*j+seed%97)*43758.5453;return s-Math.floor(s)}
  function knobs(x,z,cell){
    const u=x/cell,v=z/cell,a=Math.floor(u),b=Math.floor(v)
    let h=0
    for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
      const e=dot(i,j),dx=u-i-.15-.7*e,dz=v-j-.15-.7*dot(j+57,i),r=.5+.42*dot(i+19,j+7),q=1-(dx*dx+dz*dz)/(r*r)
      if(q>0)h=Math.max(h,r*Math.sqrt(q))
    }
    return h*cell
  }
  const edgeAt=x=>.36+.17*noise(2.3*x,11)+.1*noise(6.1*x,3)
  // The lid: plates that froze, broke and froze again. Each lies at its own
  // height and tilt, some just under the water, with open seams in between.
  const tile={gap:0,id:0,u:0,v:0}
  function tiles(x,z,cell){
    const u=x/cell,v=z/(.8*cell),a=Math.floor(u),b=Math.floor(v)
    let d1=9,d2=9,x1=0,z1=0,x2=0,z2=0
    for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
      const p=u-i-.08-.84*dot(i+3,j+71),q=v-j-.08-.84*dot(j+41,i+5),d=p*p+q*q
      if(d<d1){d2=d1;x2=x1;z2=z1;d1=d;x1=p;z1=q;tile.id=dot(i+11,j+29)}else if(d<d2){d2=d;x2=p;z2=q}
    }
    tile.gap=cell*.5*(d2-d1)/Math.max(.05,Math.hypot(x1-x2,z1-z2));tile.u=cell*x1;tile.v=cell*z1
    return tile
  }
  const plate={h:0,snow:0,white:0,depth:0}
  function lidAt(x,z,d){
    const wx=x+.05*noise(3.1*x,3.1*z)+.014*noise(13*x,13*z),wz=z+.05*noise(3.1*x+7,3.1*z)+.014*noise(13*x,13*z+5)
    const {gap,id,u,v}=tiles(wx,wz,.46),other=(7.31*id)%1,sunk=id<.3
    // Seams open and close along their way.
    const seam=.004+.036*ramp(-.25,.45,noise(1.6*x+3,1.6*z+8)),in0=ramp(seam-.008,seam+.032,gap)
    const edge=ramp(.11,.0,gap-seam)
    const top=sunk?-.016+.012*other:.008+.022*other*other+.12*((other-.5)*u+(id-.65)*v)
    const drift=noise(1.5*x+4,1.5*z)+.4*noise(4.6*x,4.6*z)+.16*noise(15*x,15*z),lie=sunk?0:ramp(.16,.34,drift+.5*(other-.5))*ramp(.02,.07,gap-seam)
    plate.h=mix(-.038,top+.004*noise(6*x,6*z)+.007*edge*(1-lie),in0)+.022*lie*(1+.5*noise(5*x,5*z))
    plate.snow=.85*lie;plate.white=in0*(sunk?.12:.05+.4*edge*edge+.18*ramp(.1,.5,noise(6*x+1,6*z)))
    plate.depth=sunk?.3:mix(.16,.75,ramp(0,.1,gap-seam))
    return plate
  }
  const reachZ=1.02,[sx,sz]=splash
  const spill0=x=>1-ramp(.02,.2,Math.abs(x-centre)-.5*width)
  const shards=yield* finish(yield* patch(sx,sz,(i,j,v)=>{
    const x=centre+(i/(sx-1)-.5)*(width+.36),d=-.2+reachZ*(j/(sz-1))**1.15
    frost.landing(x,hit)
    const z=hit.z+d,edge=edgeAt(x),inside=spill0(x),l=lidAt(x,z,d)
    // The splash shelf falls off in broken steps instead of one soft slope.
    const bite=.07*noise(7*x,7*z)+.035*noise(19*x,19*z),brink=edge+.12-d+bite
    const near=ramp(0,.04,brink),terrace=near+ramp(.13,.17,brink+.5*bite)+ramp(.27,.31,brink-.4*bite)
    let spike=0,ring=0
    for(const c of spikes){
      const a=x-c.x,b=d-c.d
      if(a>.09||a<-.09||b>.09||b<-.09)continue
      const q=Math.hypot(a,b)/c.r
      if(q<1){
        // Built up drop by drop: a blunt head over stacked collars.
        const y=c.h*(1-q*q)**1.5*(1+.1*Math.sin(34*q+c.s));if(y>spike){spike=y;ring=q}
      }
    }
    const heap=near*(.004+.016*terrace+.02*noise(3.2*x,3.2*z)+.06*ramp(.3,.0,d))
    // Frozen drops pile up where it splashed most. The steps stay bare ice.
    const wetted=near*ramp(1.6,2.9,terrace+.7*noise(4.3*x,4.3*z))
    const bead=wetted*(1.05*knobs(x,z,.085)+.75*knobs(x+3,z,.042))
    const border=Math.min(ramp(0,.1,i/(sx-1)),ramp(0,.1,1-i/(sx-1)),ramp(0,.16,1-j/(sz-1)))
    const h=mix(-.03,l.h,border)+inside*bulk*border*(Math.max(0,heap)+.95*bead+spike)
    v.x=x;v.y=level-.055;v.z=z;v.rx=v.rz=0;v.ry=h+.055
    v.hold=frost.pool(x,z)
    const crown=sat(bead/.07)
    v.depth=mix(l.depth,mix(.14,.035+.3*(1-crown)**1.4,wetted),near)
    v.white=mix(l.white,sat(.1+.34*ramp(.035,.0,brink)+.3*crown*crown+.5*(spike>.02?1-ring:0)),near)
    v.snow=mix(l.snow,.6*ramp(.15,.4,noise(3.6*x+5,3.6*z)+.25*noise(14*x,14*z)),near)
    v.kind=0;v.open=Number(bed(x,z)<level+.12)
  }),false)
  const [nx,ny]=pool,poolW=width*1.34
  const lid=yield* finish(yield* patch(nx,ny,(i,j,v)=>{
    const s=j/(ny-1),z=start-.25+s*3.53+(local?0:s**6*12.3)
    const x=(i/(nx-1)-.5)*poolW+mix(centre,center(z),ramp(.8,2.4,z-start))
    frost.landing(x,hit)
    const d=z-hit.z,l=lidAt(x,z,d)
    // Below the splash ice the coarse plate ducks under the fine one.
    const under=ramp(.5*width+.16,.5*width+.06,Math.abs(x-centre))*ramp(-.2,-.12,d)*ramp(.6,.4,d)
    v.x=x;v.y=level-.055;v.z=z;v.rx=v.rz=0;v.ry=l.h+.055-.045*under
    v.hold=frost.pool(x,z)
    v.depth=l.depth;v.white=l.white;v.snow=l.snow
    v.kind=0;v.open=Number(bed(x,z)<level+.12)
  }),false)
  const parts=[{g:face,flip:false},{g:back,flip:true},{g:shards,flip:false},{g:lid,flip:false}]
  yield
  const size=parts.reduce((n,{g})=>n+g.nx*g.ny,0),geo=new BufferGeometry()
  for(const [name,key,w] of [['position','at',3],['normal','normal',3],['frRise','rise',4],['frFall','fall',4],['frStuff','stuff',4]]){
    yield
    const data=new Float32Array(w*size)
    let o=0
    for(const {g} of parts){data.set(g[key],o);o+=g[key].length}
    geo.setAttribute(name,new BufferAttribute(data,w))
  }
  yield
  const {index,live}=yield* weave(parts)
  geo.setIndex(new BufferAttribute(index,1))
  yield
  geo.computeBoundingBox();geo.boundingBox.expandByScalar(.5)
  geo.boundingSphere=geo.boundingBox.getBoundingSphere(new Sphere())
  // Icicles hang below the cornice in the parted gaps. Their roots sit inside
  // the ice they grow from, so no cut end shows.
  const anchors=[],holds=[]
  for(let i=1;i<columns-1;i++){
    if(!inner(lips[i].x)||ice[i]>.3||rand()>.6)continue
    const k=(A+Math.round((.05+.06*rand())*B))*columns+i,u=.35+.3*rand()
    anchors.push({position:[0,1,2].map(c=>face.at[3*k+c]+u*face.rise[4*k+c]),normal:[0,0,1],share:.3+.7*rand()})
    holds.push(face.rise[4*k+3]+.04+.12*rand())
  }
  return {geometry:geo,live,anchors,holds,level,lips}
}

/**
 * The frozen state of a cascade. `object` goes into the host scene. set()
 * moves both the solid and the water with one number. The build is cut into
 * short tasks: a host that does not await it keeps its frame rate.
 */
export async function createCascadeIce({renderer,cascade,seed=6138,mesh,bulk,icicles=true,snow=.8,...look}={}){
  if(!(snow>=0&&snow<=1))throw RangeError('Invalid snow on the fall')
  const state=new Vector4(0,0,snow,0),plan=await runSliced(build(cascade,{seed,bulk,...mesh}))
  const material=await createIceMaterial({renderer,seed,frost:.02,cracks:.3,bubbles:.1,depth:.2,scale:.8,stretch:2.2,clarity:.7,tint:[.2,.62,.84],snow:0,leak:1,...look,
    deform:{code:growth,attributes:{frRise:'vec4f',frFall:'vec4f',frStuff:'vec4f'},types:{frState:'vec4f'},uniforms:{frState:{value:state}}}})
  const body=dressIce(new Mesh(plan.geometry,material)),object=new Group()
  body.name='Frozen fall';body.castShadow=body.receiveShadow=true;body.visible=false
  object.name='Cascade ice';object.add(body)
  let hung=null
  if(icicles&&plan.anchors.length){
    hung=await createIcicles({renderer,material,anchors:plan.anchors,seed:seed+3,length:[.1,.5],radius:[.006,.02],fall:.9,drop:.0035})
    const form=hung.mesh.geometry.attributes.icForm
    plan.holds.forEach((h,i)=>{form.array[4*i+2]=Math.min(.86,h);form.array[4*i+3]=Math.min(1,h+.4)})
    object.add(hung.object);hung.set({freeze:0})
  }
  let live=true
  function set({freeze=state.x,wet=state.y,seconds=0}={}){
    if(!live)throw Error('Cascade ice disposed')
    if(!(freeze>=0&&freeze<=1)||!(wet>=0&&wet<=1)||!Number.isFinite(seconds))throw RangeError('Invalid state of a frozen fall')
    const changed=freeze!==state.x
    cascade.setFreeze(freeze)
    state.x=freeze;state.y=wet
    const count=freeze>0?plan.live(freeze):0
    plan.geometry.setDrawRange(0,count);body.visible=count>0
    hung?.set({freeze,seconds})
    // The host decides when its shadow map follows.
    return changed
  }
  set()
  return {object,mesh:body,material,icicles:hung,set,get freeze(){return state.x},dispose(){
    if(!live)return
    live=false;object.removeFromParent();plan.geometry.dispose();material.dispose();hung?.dispose()
  }}
}
