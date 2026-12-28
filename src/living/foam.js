import { crestPaths } from './crest.js'
import { Mesh, MeshBasicMaterial, BufferAttribute, CanvasTexture, SRGBColorSpace, NoColorSpace } from 'three'
import { surfaceLayer } from './layers.js'
import { paint, noiseField, randomStream, pixels } from './field.js'

// Heights in metres, indexed from the negative Z edge.
export function runoff(height,n,size=6){
  const water=new Float32Array(n*n), peak=water.slice(), flux=water.slice(), salt=water.slice(), wet=water.slice()
  // Gas is transported with the water flux but can collapse while the
  // supporting liquid remains trapped in a depression.
  const air=water.slice(), carried=water.slice(), loss=water.slice()
  const noise=noiseField(409)
  for(let i=0;i<water.length;i++){
    const u=i%n/n, v=Math.floor(i/n)/n
    loss[i]=.055+.56*noise(17*u,17*v)**2+.13*noise(73*u,73*v)
  }
  function fill(i,level){
    const depth=level-height[i]
    if(depth<=0) return
    peak[i]=water[i]=Math.max(water[i],depth)
    air[i]=water[i]
  }
  // External waves feed the same hydraulic state as a moving crest.
  // Ignore samples outside the patch instead of flooding its last row.
  function washAt(x,z,level){
    if(!Number.isFinite(level)||!(Math.abs(x)<=size*.5 && Math.abs(z)<=size*.5)) return
    const segments=n-1
    const col=Math.round((x/size+.5)*segments)
    const row=Math.round((z/size+.5)*segments)
    fill(row*n+col,level)
  }
  function wash(level,first=0,end=n){
    for(let i=first*n;i<end*n;i++) fill(i,level)
  }
  function step(dt){
    flux.fill(0)
    carried.fill(0)
    for(let i=0;i<water.length;i++){
      const depth=water[i]
      if(depth<=0) continue
      const head=height[i]+depth, concentration=air[i]/depth
      for(let k=0;k<4;k++){
        const j=i+(k===0?-1:k===1?1:k===2?-n:n)
        const outside=j<0||j>=water.length||(!k&&i%n===0)||(k===1&&j%n===0)
        const flow=Math.min(.245,dt*7)*Math.min(depth,outside?depth:Math.max(0,head-height[j]-water[j]))
        flux[i]-=flow
        carried[i]-=concentration*flow
        if(!outside){
          flux[j]+=flow
          carried[j]+=concentration*flow
        }
      }
    }
    for(let i=0;i<water.length;i++){
      const d=water[i]=Math.max(0,water[i]+flux[i]-dt*.008)
      const next=Math.max(0,air[i]+carried[i])
      air[i]=Math.min(d,next)*Math.max(0,1-loss[i]*dt)
      if(d>.001){
        wet[i]=1
        salt[i]=d>.018?0:Math.min(1,salt[i]+dt*.94*Math.exp(-peak[i]*47))
      }else wet[i]=Math.max(0,wet[i]-dt*.14)
    }
  }
  return {water,air,wet,salt,wash,washAt,fill,step}
}

export function createClingingFoam({size=6,quality='high',seed=6,height=()=>0,segments=quality==='low'?160:320}={}){
  if(!(Number.isFinite(size)&&size>0))throw new RangeError('Expected a positive finite size')
  if(quality!=='low'&&quality!=='high')throw new RangeError('Expected low or high quality')
  if(!Number.isFinite(seed))throw new RangeError('Expected a finite seed')
  if(typeof height!=='function')throw new TypeError('height must be a function')
  if(!Number.isInteger(segments)||segments<2) throw new RangeError('Expected at least two foam segments')
  const low=quality==='low',n=segments+1
  const ctx=paint(low?768:1536), noise=noiseField(seed), rand=randomStream(seed)
  pixels(ctx,(x,y,d,i)=>{
    // Round pores expand into their neighbours as the lamella thins.
    // The bisector limits expansion only at actual points of contact.
    const warp=noise(x*54,y*68)
    const u=x*236+1.75*noise(x*32,y*32)+.71*warp
    const v=y*274+2.01*noise(x*29+17,y*26)-.39*warp
    const ix=Math.floor(u), iy=Math.floor(v)
    let nearest=4, second=4, radius=0
    for(let j=iy-1;j<=iy+1;j++) for(let k=ix-1;k<=ix+1;k++){
      const dx=k+noise(k,j)-u, dy=j+noise(k+77,j+28)-v
      const d2=dx*dx+dy*dy
      if(d2<nearest){
        second=nearest
        nearest=d2
        radius=.11+.49*noise(k-36,j+81)
      }else if(d2<second) second=d2
    }
    const thickness=noise(u*.11,v*.11)+.24*noise(u*1.3,v*1.3)
    // Rupture removes whole neighbouring walls in drained patches.
    const rupture=Math.max(0,.53-thickness)
    const wall=second-nearest
    const bubble=Math.sqrt(nearest)-radius-.12
    const rim=Math.exp(-172*bubble*bubble)
    const web=Math.max(0,1-wall*(7+11*rupture))
    const clusters=Math.min(1,Math.max(0,(thickness-.6)*2.6))
    const wet=Math.max(0,1-rupture*4)
    const fine=noise(x*610,y*667)
    const cluster=clusters*(.41+.36*rand()+.48*fine)
    const ruptureFront=Math.max(0,Math.min(1,3*(fine+.51*warp-.54)))
    const froth=Math.max(web*ruptureFront,rim*(.25+.68*fine),cluster)
    // Keep the mask monochrome across WebGL and WebGPU channel selection.
    d[i]=d[i+1]=d[i+2]=255*wet*Math.min(1,froth+.035)
    d[i+3]=255
  })
  const layer=surfaceLayer(ctx.canvas,size,n-1), geo=layer.mesh.geometry
  const p=geo.attributes.position, h=new Float32Array(n*n), pore=h.slice()
  for(let i=0;i<h.length;i++){
    const value=height(p.getX(i),p.getZ(i))
    if(!Number.isFinite(value)){layer.dispose();throw new RangeError('Expected finite foam height')}
    h[i]=value
  }
  const color=new BufferAttribute(new Float32Array(n*n*4),4)
  geo.setAttribute('color',color)
  // Interpolate gas coverage before converting to reflectance. A narrow
  // transition at the gas front leaves a translucent wet layer behind it.
  const ramp=paint(128)
  pixels(ramp,(x,y,d,i)=>{
    // Vary the collapse threshold along the front. The second axis
    // follows the substrate, keeping small lobes fixed as the water drains.
    const pin=.33*(noise(6*x,18*y)-.5)+.18*(noise(17*x,47*y)-.5)
    const cap=Math.max(0,Math.min(1,(x-.08+pin)*1.47))
    d[i]=d[i+1]=d[i+2]=29+218*cap
    d[i+3]=94+161*cap
  })
  const transfer=new CanvasTexture(ramp.canvas)
  transfer.channel=1
  transfer.colorSpace=SRGBColorSpace
  const coverage=new BufferAttribute(new Float32Array(h.length*2),2)
  geo.setAttribute('uv1',coverage)
  const material=layer.mesh.material
  material.alphaMap=material.map
  material.alphaMap.colorSpace=NoColorSpace
  material.map=transfer
  material.vertexColors=true
  // Project the raft edge toward the lee. Share the displaced vertices
  // and transfer ramp so the contact shadow follows thinning hollows.
  const shade=new MeshBasicMaterial({map:transfer,color:0x101c25,transparent:true,
    vertexColors:true,opacity:.43,depthWrite:false})
  const shadow=new Mesh(geo,shade)
  shadow.position.set(.004,-.002,.003)
  shadow.renderOrder=-1
  layer.mesh.add(shadow)
  for(let i=0;i<h.length;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setY(i,h[i]+.004)
    pore[i]=noise(x*6,z*6)*.024+rand()*.009
    coverage.setY(i,noise(x*22,z*21))
  }
  geo.computeVertexNormals()
  const normal=geo.attributes.normal
  const support=new Float32Array(h.length), sheen=support.slice()
  for(let i=0;i<h.length;i++){
    // The thin film wets cliff faces, but a deep froth raft needs
    // nearly horizontal support. Store the smooth transition once.
    const slope=Math.min(1,Math.max(0,(normal.getY(i)-.61)*3.1))
    support[i]=slope*slope*(3-2*slope)
    const facing=.29*normal.getX(i)+.92*normal.getY(i)+.26*normal.getZ(i)
    sheen[i]=Math.max(0,facing)**54
  }
  const state=runoff(h,n,size)
  const paths=crestPaths(h,n)
  let crest=0
  function surge(level,seconds){
    paths.start(level,seconds)
    crest=level
  }
  function wetCell(i){
    state.fill(i,crest)
  }
  function update(dt){
    if(!Number.isFinite(dt))throw new RangeError('Expected finite seconds')
    paths.advance(dt,wetCell)
    state.step(dt)
    for(let i=0;i<h.length;i++){
      const d=state.water[i], w=state.wet[i], s=state.salt[i]*(1-w)
      const retention=support[i]
      const fraction=d>0?state.air[i]/d:0
      const film=Math.min(1,Math.max(0,7*(fraction-.29-13*pore[i])))
      const f=film*retention*Math.min(1,Math.max(0,(d-.55*pore[i])*170))
      // Follow the hydraulic head in hollows, cap the sheet on steep faces.
      p.setY(i,h[i]+.003+Math.min(.048,d)*.78*retention+f*(.002+.16*pore[i]))
      const raft=Math.min(1,f+s)
      const glint=w*sheen[i]*(1-raft)
      coverage.setX(i,raft)
      const value=.62+pore[i]*10+.15*retention
      color.setXYZW(i,value+1.6*glint,value+2.2*glint,value+2.6*glint,Math.min(1,w+raft*3))
    }
    coverage.needsUpdate=true
    p.needsUpdate=true
    color.needsUpdate=true
  }
  function wash(level){
    if(!Number.isFinite(level))throw new RangeError('Expected finite wash level')
    paths.stop()
    state.wash(level)
  }
  return {...layer,update,washAt:state.washAt,dispose(){shade.dispose();transfer.dispose();layer.dispose()},wash,surge}
}

// The continuous fault field can jump across a crack. Interpolate the
// rendered triangle instead when attaching shells or locating breakers.
export function shoreSampler(p,segments,size=6){
  const side=segments+1
  return (x,z)=>{
    const u=Math.min(segments,Math.max(0,(x+size*.5)*segments/size))
    const v=Math.min(segments,Math.max(0,(z+size*.5)*segments/size))
    const i=Math.min(segments-1,Math.floor(u)), j=Math.min(segments-1,Math.floor(v))
    const a=j*side+i, s=u-i, t=v-j
    if(s+t<1) return p.getY(a)*(1-s-t)+p.getY(a+1)*s+p.getY(a+side)*t
    return p.getY(a+side+1)*(s+t-1)+p.getY(a+1)*(1-t)+p.getY(a+side)*(1-s)
  }
}
