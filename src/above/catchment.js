// One texel covers four metres. Each basin occupies one byte of a common
// filtered map. Depth is stored in metres with 3.125 cm precision.
import {relief} from './fields.js'

const N=512
const encode=d=>Math.max(0,Math.min(255,64+32*d))

// Flood inland from tidal outlets. Resolve pits by raising the hydraulic
// head just enough to drain to the lowest visited neighbour. Record the
// spill tree so the reverse traversal can sum rainfall through every fork.
export function drainage(height,width,outlets){
  const count=height.length
  const head=height.slice(), heap=new Int32Array(count), order=new Int32Array(count)
  const parent=new Int32Array(count).fill(-1)
  let size=0,used=0
  function insert(i){
    let k=size++
    while(k){
      const p=(k-1)>>1
      if(head[heap[p]]<=head[i])break
      heap[k]=heap[p]
      k=p
    }
    heap[k]=i
  }
  for(const i of outlets){
    parent[i]=i
    insert(i)
  }
  while(size){
    const i=heap[0],last=heap[--size]
    let k=0
    while(2*k+1<size){
      let j=2*k+1
      if(j+1<size && head[heap[j+1]]<head[heap[j]])j++
      if(head[last]<=head[heap[j]])break
      heap[k]=heap[j]
      k=j
    }
    heap[k]=last
    order[used++]=i
    for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
      const j=i+y*width+x
      if(i%width+x<0 || i%width+x>=width || j<0 || j>=count || parent[j]>=0)continue
      parent[j]=i
      head[j]=Math.max(height[j],head[i]+(x*y?.00141:.001))
      insert(j)
    }
  }
  const flux=new Float32Array(count).fill(1)
  const rank=new Uint8Array(count).fill(1),highest=new Uint8Array(count)
  const length=new Float32Array(count)
  while(used){
    const i=order[--used],j=parent[i]
    if(i===j)continue
    length[j]=Math.max(length[j],length[i]+(Math.abs(i-j)>1 && Math.abs(i-j)!==width?Math.SQRT2:1))
    flux[j]+=flux[i]
    rank[j]=Math.max(rank[j],rank[i]+Number(highest[j]===rank[i]))
    highest[j]=Math.max(highest[j],rank[i])
  }
  return {flux,rank,parent,length}
}

function tidal(map,noise){
  const base=203, rows=N-base
  const h=new Float32Array(rows*N)
  const outlets=[49,252,433]
  for(let i=0;i<h.length;i++){
    const x=i%N,y=i>>9,k=4*(base*N+i)
    const distance=Math.min(Math.abs(x-outlets[0]),Math.abs(x-outlets[1]),Math.abs(x-outlets[2]))
    h[i]=.002*y+.004*distance+.0026*noise[k]+.002*noise[k+3]
  }
  let flow,tree
  for(let cycle=0;cycle<3;cycle++){
    tree=drainage(h,N,outlets)
    flow=tree.flux
    for(let i=0;i<h.length;i++)h[i]-=.018*Math.log(1+flow[i])
  }
  const depth=new Float32Array(N*N).fill(-2)
  for(let i=0;i<h.length;i++){
    // Longest upstream path limits incision at the heads. Equal-order
    // confluences open wider beds than short hillslope drains.
    if(flow[i]<24)continue
    const scale=Math.sqrt(flow[i])
    const maturity=Math.min(1,tree.length[i]/17)*Math.min(1,(flow[i]-24)/86)
    const order=Math.max(0,tree.rank[i]-2)
    const radius=.49+.047*scale+.21*order+.25*maturity
    const incision=.14+.025*scale+.34*maturity+.083*order
    const reach=Math.ceil(radius*1.6)
    for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++){
      if(i%N+dx<0 || i%N+dx>=N)continue
      const j=i+(base+dy)*N+dx
      const u=(dx*dx+dy*dy)/(radius*radius)
      const cut=incision*(1-u)-.22
      if(cut>depth[j])depth[j]=cut
    }
  }
  // Carry outlet cross sections below low water. Ebb discharge
  // broadens on the shelf as the channel loses its confinement.
  for(const x of outlets){
    const scale=Math.sqrt(flow[x])
    for(let row=1;row<=64;row++){
      const radius=.045*scale+.23*row
      for(let dx=-Math.floor(radius);dx<=radius;dx++){
        const j=(base-row)*N+x+dx
        const cut=.025*scale*(1-(dx/radius)**2)*(1-row/64)
        depth[j]=Math.max(depth[j],cut)
      }
    }
  }
  // Feather the banks into a low mud bench. Preserve the deepest
  // sample through each narrow runnel instead of blurring its bed.
  for(let i=0;i<depth.length;i++){
    if(i<N || i>=depth.length-N || i%N===0 || i%N===N-1){
      map[4*i]=encode(depth[i])
      continue
    }
    const near=Math.max(depth[i-N],depth[i+N],depth[i-1],depth[i+1])
    const bench=Math.min(-.39,near-.68)
    map[4*i]=encode(Math.max(depth[i],bench))
  }
}

export function catchment(transport){
  const data=new Uint8Array(4*N*N)
  const noise=relief(1874)
  tidal(data,noise)
  fan(data,noise,transport)
  spillways(data,noise)
  migration(data)
  floodplain(data,noise)
  return data
}

// Route a sheet of inflow down a sloping alluvial fan. Each row receives
// both discharge and lateral momentum from the row above. Scour the fast
// threads and deposit sediment where a thread loses carrying capacity.
function fan(map,noise,transport){
  const load=new Float32Array(N*N)
  const h=new Float32Array(N*N), flux=h.slice(), momentum=h.slice()
  for(let y=0;y<N;y++){
    const width=105+.23*(N-y)
    for(let x=0;x<N;x++){
      const i=y*N+x
      const u=(x-256)/width
      h[i]=.007*y+.52*u*u+.0037*noise[i*4+1]+.002*noise[i*4+3]
    }
  }
  for(let epoch=0;epoch<7;epoch++){
    flux.fill(0)
    momentum.fill(0)
    load.fill(0)
    for(let x=0;x<N;x++)flux[N*(N-1)+x]=Math.exp(-((x-256)**2)/6820)
    for(let y=N-1;y>0;y--){
      for(let x=5;x<N-5;x++){
        const i=y*N+x,j=i-N,q=flux[i]
        if(q<.00001)continue
        // Advect sediment mass along exactly the same split as water.
        // Erode loose fines in fast runs and settle them in slow ones.
        const carrying=q*(.17+.0032*noise[4*i]+.12*Math.tanh(q))
        const silt=load[i]+.043*(carrying-load[i])
        const gradient=h[j-4]-h[j+4]
        // Flood pulses shift the fast lanes sideways. Exchange flow
        // across bars as the head rises, then confine it at low stage.
        const lateral=(noise[4*i+2]-128)/128
        const surge=Math.sin(.82*epoch+.017*y)
        const speed=.77*momentum[i]/q+.24*Math.tanh(gradient*5)
          +.22*lateral+.097*surge+.028*(x-256)/175
        const spread=.175+.068*surge
        const left=spread+Math.min(.86,Math.max(0,-speed))*.57
        const right=spread+Math.min(.86,Math.max(0,speed))*.57
        const centre=1-left-right
        flux[j-1]+=q*left
        flux[j]+=q*centre
        flux[j+1]+=q*right
        load[j-1]+=silt*left
        load[j]+=silt*centre
        load[j+1]+=silt*right
        if(transport && epoch===6){
          transport[4*i]=Math.min(255,255*load[i]/q)
          transport[4*i+1]=Math.min(255,Math.max(0,128+speed*88))
          transport[4*i+2]=255*q/(1+q)
          transport[4*i+3]=Math.min(255,Math.max(0,128+12*(carrying-load[i])))
        }
        momentum[j-1]+=speed*q*left
        momentum[j]+=speed*q*centre
        momentum[j+1]+=speed*q*right
      }
    }
    for(let i=4;i<h.length-4;i++){
      const q=flux[i],local=(flux[i-4]+flux[i+4])*.5
      h[i]+=.054*Math.tanh(.83*local-q)
      const discharge=.41*q+.29*local+.15*(flux[i-2]+flux[i+2])
      const depth=Math.log1p(discharge*3.2)*1.62-.82-Math.max(0,.15-discharge)*6
      const k=i*4+1
      map[k]=Math.max(encode(depth),map[k]*.84)
    }
  }
}

// Control stations carry an initial position and a cumulative displacement.
// Sweep the channel belt in chronological order. Each flood erases the
// previous bed only where it crosses it, preserving abandoned outer arcs.
const stations=[
  [-1510,420,0,0],[-1070,190,0,0],[-818,159,106,48],
  [-615,13,270,291],[-464,153,487,275],[-295,218,687,163],
  [-116,58,778,149],[-238,-102,947,-16],[-431,-71,910,-310],
  [-568,-115,744,-257],[-832,-65,467,-121],[-1330,-285,236,4],[-1880,-74,0,0]

]
function migration(map){
  const best=new Float32Array(N*N)
  const previous=new Uint8Array(map.length)
  const last=stations.map(()=>[0,0])
  const knots=stations.map(()=>[0,0])
  for(let epoch=0;epoch<=18;epoch++){
    // Avulsion leaves the first loop outside the next active belt.
    if(epoch>0 && epoch<7)continue
    const t=epoch/18
    for(let i=0;i<stations.length;i++){
      last[i][0]=knots[i][0]
      last[i][1]=knots[i][1]
      const [x,y,dx,dy]=stations[i]
      const surge=t+.087*Math.sin(16*t+i*1.38)*Math.sin(Math.PI*t)
      knots[i][0]=x+dx*surge
      knots[i][1]=y+dy*surge
    }
    // Resolve the closest station before combining epochs. Otherwise
    // overlapping segments deposit repeatedly in the same flood.
    previous.set(map)
    best.fill(Infinity)
    for(let k=1;k<knots.length-2;k++){
      function position(axis,u){
        const a=knots[k-1][axis],b=knots[k][axis],c=knots[k+1][axis],d=knots[k+2][axis]
        return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
      }
      for(let j=0;j<20;j++){
        const u=j/20,x=position(0,u),y=position(1,u)
        const dx=position(0,u+.05)-x,dy=position(1,u+.05)-y
        const length=Math.hypot(dx,dy)
        // Normal displacement controls the width of the ridge left
        // by the receding inner bank. Stalled reaches retain pools.
        const mx=x-last[k][0]*(1-u)-last[k+1][0]*u
        const my=y-last[k][1]*(1-u)-last[k+1][1]*u
        const advance=Math.abs(mx*dy-my*dx)/length
        const width=12+Math.min(27,.32*advance)
        const height=.43+.53*Math.tanh(advance/56)
        // Fine sediment plugs the abandoned necks before the deep bend.
        const station=k+u
        const accretion=13+12*Math.sin(station*3.1)+8*Math.cos(station*1.9)
        const pool=2.38-3.1*Math.exp(-(((station-4.86)/.59)**2))
          -2.91*Math.exp(-(((station-7.57)/.68)**2))+.43*Math.cos(station*5)
        const half=64+14*Math.sin((k+u)*2.1+t*4)+7*Math.cos(k*3+u*3)
        const cx=Math.floor(x/4+256),cy=Math.floor(y/4+256)
        for(let v=Math.max(0,cy-34);v<=Math.min(N-1,cy+34);v++){
          for(let w=Math.max(0,cx-34);w<=Math.min(N-1,cx+34);w++){
            const px=4*w-1022-x,py=4*v-1022-y
            const along=Math.min(1,Math.max(0,(px*dx+py*dy)/(length*length)))
            const r2=(px-dx*along)**2+(py-dy*along)**2,i=v*N+w
            if(r2>=best[i] || r2>(epoch===18?112:76)**2)continue
            best[i]=r2
            const bank=Math.sqrt(r2)*Math.sign(py*dx-px*dy)
            const age=1-t
            let depth=epoch===0
              ? pool-.082*Math.abs(bank+4*Math.sin(station*3))
                -.93*Math.exp(-((x+790)**2)/19500)
              : epoch===18
              ? Math.min((half-bank)*.29,(half+bank+6-accretion)*.051+.33*Math.sin(.31*bank+.8*station),5)
              : -.28-1.42*height*Math.exp(-((bank+39)**2)/(width*width))
                +.32*Math.exp(-((bank-8)**2)/415)
                +.41*Math.sin(.013*x+.008*y+epoch)+.18*age
            const former=previous[4*i+3]
            if(epoch>0 && epoch<18 && former!==255){
              const deposit=Math.min(1,(76-Math.abs(bank))/24)
              const substrate=former?(previous[4*i+2]-64)/32:-1.1
              depth=substrate+deposit*(depth-substrate)
            }
            if(epoch>0 && former===255){
              // A cutoff fills from its sides first. Overwash thins
              // across a broad bench, leaving the deep core open.
              const old=(previous[4*i+2]-64)/32
              const limit=epoch===18?112:76
              const u=Math.min(1,(limit-Math.abs(bank))/56)
              const cover=u*u*(3-2*u)
              depth=old+(depth-old)*cover
              if(cover<.5){
                map[4*i+2]=encode(depth)
                map[4*i+3]=255
                continue
              }
            }
            map[4*i+2]=encode(depth)
            map[4*i+3]=epoch===18?Math.round(32+bank*.26):Math.round(64+191*age)
          }
        }
      }
    }
  }
}

// Route overbank water back towards the live channel. Retain the old
// belt as a boundary so side drainage cannot erase its scroll record.
function floodplain(map,noise){
  const height=new Float32Array(N*N)
  const outlets=[]
  for(let i=0;i<height.length;i++){
    const k=4*i,age=map[k+3]
    const slope=Math.abs((i>>9)-256)*.003
    height[i]=slope+.003*noise[k+1]+.0014*noise[k+3]
    if(age>0 && age<64 && map[k+2]>64){
      height[i]=-1
      outlets.push(i)
    }
  }
  const {flux}=drainage(height,N,outlets)
  for(let i=0;i<height.length;i++){
    if(flux[i]<700 || map[4*i+3])continue
    const scale=Math.sqrt(flux[i])
    const radius=1.1+.018*scale
    const reach=Math.ceil(radius*2)
    for(let v=-reach;v<=reach;v++)for(let u=-reach;u<=reach;u++){
      if(i%N+u<0 || i%N+u>=N)continue
      const k=4*(i+N*v+u)
      if(k<0 || k>=map.length || map[k+3])continue
      const incision=Math.min(1.05,.006*scale)-.49-.55*(u*u+v*v)/(radius*radius)
      map[k+2]=Math.max(map[k+2],encode(incision))
    }
  }
}

// During high flow, cut cross-bar spillways between nearby deep threads.
// Sample only the pre-flood bed, to avoid a scan-direction cascade.
function spillways(map,noise){
  const before=map.slice()
  for(let y=N-30;y>90;y-=11){
    for(let x=45;x<N-45;x++){
      const i=4*(y*N+x)+1
      if(before[i]<120 || before[i-4]>=before[i] || before[i+4]>before[i])continue
      const dir=noise[i]>128?1:-1
      const drop=13+Math.floor(noise[i+1]/10)
      let best=0,offset=0
      for(let span=10;span<40;span++){
        const j=i+4*(span*dir-drop*N)
        const score=before[j]-.9*span
        if(score>best){
          best=score
          offset=span*dir
        }
      }
      if(best<97 || before[i+4*(Math.round(offset/2)-Math.round(drop/2)*N)]>59)continue
      for(let row=1;row<drop;row++){
        const u=row/drop
        const across=offset*(.54*u+.46*u*u*(3-2*u))
        const centre=x+across
        for(let col=Math.floor(centre)-6;col<=centre+6;col++){
          const k=4*((y-row)*N+col)+1
          const depth=1.27+.54*Math.cos(6.28*u)-.114*(col-centre)**2
          map[k]=Math.max(map[k],encode(depth))
        }
      }
      x+=24
    }
  }
}
