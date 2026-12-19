import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, DynamicDrawUsage, LinearFilter, LinearMipmapLinearFilter, Mesh,
  MeshBasicMaterial, RepeatWrapping, Scene
} from 'three'
import { bankDistance } from '../../src/shedding.js'
import { sampleCurrent } from '../../src/current.js'
import { noise, random, smooth } from '../seed.js'

// Lace of bubbles in four independent rows. Alpha holds the cover.
function lace(){
  const w=1024,h=256,data=new Uint8Array(4*w*h)
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
    const row=y>>6,v=((y&63)+.5)/32-1,u=x/w,s=41*row
    // Every frequency is a whole number per width, so the row tiles.
    const a=noise(u*16+s,v*1.1+s,15),b=noise(u*64,v*5+s,63),c=noise(u*128,v*11+s,127),d=noise(u*256,v*21+s,255)
    const body=1-Math.abs(v+.9*(a-.5))*1.45,thread=1-Math.abs(b+.4*(c-.5)-.5)*5
    const cover=smooth(.22,.8,body*.75+.62*(a-.5)+.5*(b-.5)+.3*(c-.5)+.18*thread)*(.45+.55*smooth(.3,.6,d+.35*(c-.5)))
    data[k]=data[k+1]=data[k+2]=205+50*d
    data[k+3]=255*cover*smooth(0,.16,1-Math.abs(v))
  }
  const map=new DataTexture(data,w,h)
  map.wrapS=RepeatWrapping
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

// Foam which the roots catch or let go. A line hangs between two neighbours
// and sags with the current; a streak leaves a shoulder, winds up in the shed
// eddies and dissolves. The strips lie on the displaced surface and are
// blended over the finished water, behind the depth of the wood alone.
const period=20,births=100,ages=18,life=4.3
export function createFoam({water,site,seed,wood}){
  const rand=random(seed^0x77c1),distance=bankDistance(site.bank),v={},strips=[]
  const inner=site.sections.filter(s=>s.radius>.02&&s.x>-.9)
  const taken=new Map()
  // The eddies repeat after 20 s. Follow a parcel from every fifth of a
  // second once; a streak then joins the parcels of different age.
  function trace(x0,z0){
    const path=new Float32Array(3*births*ages),sub=3,dt=life/(ages-1)/sub
    for(let n=0,k=0;n<births;n++){
      let x=x0,z=z0,t=n*period/births,free=1
      for(let a=0;a<ages;a++,k+=3){
        path[k]=x;path[k+1]=z;path[k+2]=free
        for(let i=0;i<sub&&free;i++,t+=dt){
          water.sample(x,z,v,t)
          water.sample(x+.5*dt*v.x,z+.5*dt*v.z,v,t+.5*dt)
          const nx=x+dt*v.x,nz=z+dt*v.z
          if(distance(nx,nz)<.008)free=0
          else{x=nx;z=nz}
        }
      }
    }
    return path
  }
  function follow(s,t){
    for(let a=0;a<ages;a++){
      const f=(((t-a*life/(ages-1))/period%1+1)%1)*births,i=Math.floor(f)%births,u=f-Math.floor(f)
      const j=3*(i*ages+a),k=3*((i+1)%births*ages+a),p=s.paths,q=s.line[a]
      q[0]=p[j]+(p[k]-p[j])*u;q[1]=p[j+1]+(p[k+1]-p[j+1])*u;q[2]=p[j+2]+(p[k+2]-p[j+2])*u
    }
  }
  for(let i=0;i<inner.length;i++)for(let j=i+1;j<inner.length;j++){
    const a=inner[i],b=inner[j],dx=b.x-a.x,dz=b.z-a.z,gap=Math.hypot(dx,dz)
    if(gap<.13||gap>.46||(taken.get(a)??0)+(taken.get(b)??0)>1||rand()<.3)continue
    sampleCurrent(site.field,(a.x+b.x)/2,(a.z+b.z)/2,v)
    const speed=Math.hypot(v.x,v.z)||1
    // Only a gap across the current holds a line.
    if(Math.abs(dx*v.x+dz*v.z)/(gap*speed)>.62)continue
    const n=7,line=[],sag=gap*(.1+.22*rand())
    for(let k=0;k<n;k++){
      const f=k/(n-1),s=4*f*(1-f)*sag
      line.push([a.x+dx*f+v.x/speed*s,a.z+dz*f+v.z/speed*s])
    }
    taken.set(a,1+(taken.get(a)??0));taken.set(b,1+(taken.get(b)??0))
    strips.push({line,width:.011+.016*rand(),drift:0,alpha:.5+.3*rand(),length:gap})
  }
  for(const s of inner){
    if(rand()<.35)continue
    sampleCurrent(site.field,s.x-.12,s.z-.05,v)
    const speed=Math.hypot(v.x,v.z)
    if(speed<.06)continue
    const side=rand()<.5?-1:1,r=s.radius+.022
    const x=s.x-v.z/speed*r*side+v.x/speed*.01,z=s.z+v.x/speed*r*side+v.z/speed*.01
    if(distance(x,z)<.012)continue
    strips.push({line:Array.from({length:ages},()=>[x,z]),paths:trace(x,z),width:.009+.014*rand(),drift:speed,alpha:.36+.32*rand(),length:speed*life})
  }
  const count=strips.reduce((n,s)=>n+2*s.line.length,0),index=[]
  const position=new BufferAttribute(new Float32Array(3*count),3),colour=new BufferAttribute(new Float32Array(4*count),4),uv=new BufferAttribute(new Float32Array(2*count),2)
  for(const a of [position,colour,uv])a.setUsage(DynamicDrawUsage)
  let first=0
  for(const s of strips){
    Object.assign(s,{first,row:Math.floor(4*rand()),phase:rand(),beat:2*Math.PI*rand()})
    for(let k=0;k<s.line.length-1;k++){const a=first+2*k;index.push(a,a+1,a+2,a+2,a+1,a+3)}
    // Sun and shade are baked with the strip.
    s.light=s.line.map(([x,z])=>.2+.62*sampleCurrent(site.field,x,z,v).sun)
    first+=2*s.line.length
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',position);geometry.setAttribute('color',colour);geometry.setAttribute('uv',uv)
  geometry.setIndex(index)
  const map=lace()
  const material=new MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide})
  const mask=new MeshBasicMaterial({colorWrite:false}),scene=new Scene()
  const blocker=new Mesh(wood.geometry,mask),film=new Mesh(geometry,material)
  blocker.renderOrder=-1
  film.frustumCulled=false
  scene.add(blocker,film)
  function update(t){
    for(const s of strips){
      const last=s.line.length-1
      if(s.paths)follow(s,t)
      // The waves are long against a strip. Every third station is enough.
      let low=0,high=0
      for(let k=0;k<=last;k++){
        const [x,z]=s.line[k],a=s.line[Math.max(0,k-1)],b=s.line[Math.min(last,k+1)],f=k/last
        const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l
        // A held line only breathes. A streak wavers as the root shook it at
        // its release: the shape belongs to the parcel and travels with it.
        const left=t-life*f
        const sway=s.drift?.062*f*(Math.sin(2.1*left+s.beat)+.6*Math.sin(3.7*left+2.3*s.beat)+.35*Math.sin(6.1*left)):.006*4*f*(1-f)*Math.sin(1.3*t+s.beat)
        const width=s.width*(s.drift?.7+1.5*f:.75+.5*Math.sin(Math.PI*f)+.12*Math.sin(.7*t+s.beat+5*f))
        const px=x+nx*sway,pz=z+nz*sway,span=Math.min(3,last-k+k%3)
        if(k===0)high=water.heightAt(px,pz,t)+.001
        if(k%3===0&&k<last){
          const q=s.line[k+span]
          low=high;high=water.heightAt(q[0],q[1],t)+.001
        }
        const y=low+(high-low)*(k%3===0&&k===last?1:(k%3)/span)
        const i=s.first+2*k
        position.setXYZ(i,px-nx*width,y,pz-nz*width);position.setXYZ(i+1,px+nx*width,y,pz+nz*width)
        const u=s.phase+(f*s.length-s.drift*t)/1.15+(s.drift?0:.004*Math.sin(.9*t+s.beat))
        uv.setXY(i,u,(s.row+.02)/4);uv.setXY(i+1,u,(s.row+.98)/4)
        const show=s.drift?smooth(0,.12,f)*(1-smooth(.35,1,f))*s.line[k][2]*(.62+.38*Math.sin(.55*left+s.beat)):smooth(0,.1,f)*(1-smooth(.9,1,f))
        const c=s.light[k]
        for(let j=0;j<2;j++)colour.setXYZW(i+j,c*.97,c,c*.95,s.alpha*show)
      }
    }
    for(const a of [position,colour,uv])a.needsUpdate=true
  }
  return {update,count:strips.length,
    render(r,camera){
      const clear=r.autoClear
      r.autoClear=false
      r.clearDepth()
      r.render(scene,camera)
      r.autoClear=clear
    },
    dispose(){geometry.dispose();material.dispose();mask.dispose();map.dispose()}}
}
