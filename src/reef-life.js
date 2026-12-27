import {reefClearance,planShoal,shoalLift,spreadShoal} from './reef-swim.js'
import {InstancedMesh,InstancedBufferAttribute,Object3D,DynamicDrawUsage,BufferAttribute,DataTexture,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter,BufferGeometry,Group,Mesh,Sphere,Vector3,Color,SphereGeometry,BackSide,DoubleSide,MeshBasicNodeMaterial} from 'three/webgpu'
import {dFdx,dFdy,positionGeometry,cameraProjectionMatrix,cameraViewMatrix,vec2,vec4,reflector,screenUV,screenSize,texture,attribute,uniform,positionWorld,positionLocal,normalWorld,cameraPosition,vec3,mix,Fn} from 'three/tsl'

const {sin,cos,PI,sqrt,exp}=Math, tau=2*PI
const V=(x,y,z)=>new Vector3(x,y,z)
const up=V(0,1,0)
const radial=(a,r,h=0)=>V(r*cos(a),h,r*sin(a))
function bank(x,z){
  const offshore=Math.min(1,Math.max(0,(-z-1.6)*.52))
  const ridge=.5+.5*sin(1.43*x+.62*z+1.4*cos(z*1.78))
  return offshore*offshore*(.97*ridge**1.7+.19*cos(2.4*x-z)-.37)
}
const bed=(x,z)=>bank(x,z)-.18+.09*sin(3*x+z)*cos(z*2)+.052*sin(6*z-x*3)
  +.75*exp(-((x-5)**2+z*z)*.55)+1.02*exp(-((x-9.78)**2)/4.3-(z+.08)**2*.67)
  +.25*exp(-((x-10.85)**2)/1.8-(z-.83)**2*2.7)

// Orthographic depth in the sun basis. Rasterise once so even broad
// triangles cast onto the much finer tissue beneath them.
function sunlight(positions,index,atlas){
  const pitch=2048,rows=1280
  const depth=new Float32Array(pitch*rows).fill(-3)
  const projected=new Float32Array(positions.length)
  for(let i=0;i<positions.length;i+=3){
    const y=positions[i+1]
    projected[i]=(positions[i]+8-.36*y)*64
    projected[i+1]=y
    projected[i+2]=(positions[i+2]+13-.35*y)*64
  }
  for(let i=0;i<index.length;i+=3){
    const a=3*index[i],b=3*index[i+1],c=3*index[i+2]
    const x=projected[a],z=projected[a+2],h=projected[a+1]
    const bx=projected[b]-x,bz=projected[b+2]-z,bh=projected[b+1]-h
    const cx=projected[c]-x,cz=projected[c+2]-z,ch=projected[c+1]-h
    const det=bx*cz-bz*cx
    if(Math.abs(det)<.001)continue
    const x0=Math.max(0,Math.ceil(x+Math.min(0,bx,cx)))
    const x1=Math.min(pitch-1,x+Math.max(0,bx,cx))
    const z0=Math.max(0,Math.ceil(z+Math.min(0,bz,cz)))
    const z1=Math.min(rows-1,z+Math.max(0,bz,cz))
    for(let v=z0;v<=z1;v++)for(let u=x0;u<=x1;u++){
      const s=((u-x)*cz-(v-z)*cx)/det,t=((v-z)*bx-(u-x)*bz)/det
      if(s<0||t<0||s+t>1)continue
      const k=v*pitch+u
      depth[k]=Math.max(depth[k],h+s*bh+t*ch)
    }
  }
  // Four depths per texel preserve small openings in the canopy.
  // Map the inhabited interval from -1 to 3 metres into bytes.
  if(atlas)for(let y=0;y<rows;y+=4)for(let x=0;x<pitch;x+=4){
    const dst=(y/4)*pitch+x
    for(let k=0;k<4;k++){
      const src=(y+1+2*(k>>1))*pitch+x+1+2*(k&1)
      atlas[dst+k]=Math.max(0,Math.min(255,Math.round((depth[src]+1)*63.75)))
    }
  }
  return i=>{
    const cell=Math.round(projected[i])+Math.round(projected[i+2])*pitch
    let occlusion=0
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const delta=depth[cell+j*pitch+k]-positions[i+1]
      if(delta>.028)occlusion+=Math.min(1,(delta-.028)*23)
    }
    return occlusion/9
  }
}

// Stitch rings, sharing seams for continuous normals on the living margins.
function patch(coarse=false,preview=false,reserve=0){
  // Reserve one contiguous block per attribute. Geometric growth also
  // covers custom seeds without boxing millions of vertex components.
  let positions=new Float32Array(3*reserve),colors=new Float32Array(3*reserve)
  let flow=new Float32Array(reserve),relief=new Float32Array(reserve)
  let index=new Uint32Array(reserve*5),vertices=0,used=0
  function grow(array,size){
    const result=new array.constructor(size)
    result.set(array)
    return result
  }
  function grid(n,m,c,point,loop=true,poles=false){
    if(preview&&loop){
      // Keep every colony and every random draw. Coarsen only the
      // parameter grids so a finer mesh can replace them in place.
      n=Math.max(3,Math.round(n*.34))
      m=m<=2?m:Math.max(2,2*Math.round(m*.19))
    }else if(coarse&&loop){
      n=Math.max(3,Math.round(n*.68))
      if(m>=5)m=Math.ceil(m*.68)
    }
    if(poles)m=Math.max(2,Math.round(m))
    const width=loop?n:n+1
    const count=width*(Math.floor(m)+1)
    if(vertices+count>flow.length){
      const size=Math.max(vertices+count,1024,Math.ceil(flow.length*1.6))
      positions=grow(positions,3*size)
      colors=grow(colors,3*size)
      flow=grow(flow,size)
      relief=grow(relief,size)
    }
    const needed=used+6*n*Math.floor(m)
    if(needed>index.length)index=grow(index,Math.max(needed,2048,Math.ceil(index.length*1.6)))
    // Join each end of a closed mound in one fan with a shared normal.
    let previous
    for(let j=0;j<=m;j++){
      const row=vertices, single=poles&&(j===0||j===m)
      for(let i=0;i<(single?1:width);i++){
        const [p,k=1,bend=0,skin=0,tone=c]=point(i/n,j/m)
        const v=vertices++,offset=3*v
        positions[offset]=p.x
        positions[offset+1]=p.y
        positions[offset+2]=p.z
        colors[offset]=tone.r*k
        colors[offset+1]=tone.g*k
        colors[offset+2]=tone.b*k
        flow[v]=bend
        relief[v]=skin
      }
      if(j)for(let i=0;i<n;i++){
        const next=i+1===width?0:i+1
        const a=previous+(poles&&j===1?0:i)
        const b=previous+(poles&&j===1?0:next)
        const left=row+(single?0:i),right=row+(single?0:next)
        if(left!==right){
          index[used++]=a
          index[used++]=left
          index[used++]=right
        }
        if(a!==b){
          index[used++]=right
          index[used++]=b
          index[used++]=a
        }
      }
      previous=row
    }
  }
  function finish(material,shadeBed=true,tiles=null,atlas=null,regional=false){
    positions=positions.subarray(0,vertices*3)
    colors=colors.subarray(0,vertices*3)
    flow=flow.subarray(0,vertices)
    relief=relief.subarray(0,vertices)
    index=index.subarray(0,used)
    // Sample the canopy in eight directions for crevice occlusion.
    if(shadeBed){
      const shadow=sunlight(positions,index,atlas)
      const size=1400,top=new Float32Array(size*700).fill(-2)
      const offsets=[],incline=[]
      for(let j=0;j<8;j++){
        const a=j*PI/4
        for(let l=1;l<=11;l+=2){
          offsets.push(Math.round(cos(a)*l)+size*Math.round(sin(a)*l))
          incline.push(.65/(.02*l))
        }
      }
      function cell(i){
        return Math.floor((positions[i]+7)*50)+size*Math.floor((positions[i+2]+11)*50)
      }
      for(let i=0;i<positions.length;i+=3){
        const k=cell(i)
        if(k<0||k>=top.length)continue
        top[k]=Math.max(top[k],positions[i+1])
      }
      for(let i=0;i<positions.length;i+=3){
        const k=cell(i),y=positions[i+1]
        if(k<12*size||k>=688*size)continue
        let shade=0,contact=0
        for(let j=0;j<8;j++){
          const first=j*6
          const h=top[k+offsets[first]]-y
          if(h>.005&&h<.12)contact+=Math.min(1,h*24)*(1-h/.12)
          // Once a direction is fully occluded, farther samples cannot
          // darken it. This is frequent under stacked coral shelves.
          let peak=Math.max(0,h*incline[first])
          for(let offset=first+1;peak<1&&offset<first+6;offset++){
            peak=Math.max(peak,(top[k+offsets[offset]]-y)*incline[offset])
          }
          shade+=Math.min(1,peak)
        }
        // The canopy already casts directional shadows. Its high cells
        // should not also block diffuse light from the open channel.
        const inlet=Math.max(0,1-Math.abs(positions[i]-9.7)*.46)
        const wet=Math.min(1,Math.max(0,(y-.56)*2.5))*inlet
        const gain=(.23+1.23*(1-shade/8)**1.62+wet*.38*shade/8)*(1-.073*contact)
        const loss=shadow(i)
        colors[i]*=gain*(1-.79*loss)
        colors[i+1]*=gain*(1-.62*loss)
        colors[i+2]*=gain*(1-.43*loss)
      }
    }
    const geo=new BufferGeometry()
    geo.setIndex(new BufferAttribute(index,1))
    geo.setAttribute('position',new BufferAttribute(positions,3))
    geo.setAttribute('pigment',new BufferAttribute(colors,3))
    geo.setAttribute('bend',new BufferAttribute(flow,1))
    if(tiles)geo.setAttribute('relief',new BufferAttribute(relief,1))
    geo.computeVertexNormals()
    // The opening already has a spatial cutoff and the eye stays put
    // until refinement. Avoid re-binning its triangles for travel.
    if(regional){
      geo.computeBoundingSphere()
      let reach=0
      for(let i=0;i<flow.length;i++)reach=Math.max(reach,Math.abs(flow[i]))
      geo.boundingSphere.radius+=2.02*reach+.001
      tiles.add(new Mesh(geo,material))
      return reefClearance(positions,index,flow)
    }
    if(tiles){
      // Share attributes while culling individual sections of the dive.
      const bins=new Map()
      for(let i=0;i<index.length;i+=3){
        const j=index[i]*3
        // Tight boxes around the dense foreground keep neighbouring
        // colonies out of the frustum. Distant banks share wider bins.
        const near=positions[j+2]>-2&&positions[j+1]<2.1
        const span=near?1:2
        const x=Math.floor(positions[j]/span),z=Math.floor(positions[j+2]/span)
        const key=100*x+z+(near?20000:positions[j+1]>2.1?10000:0)
        let bin=bins.get(key)
        if(!bin){
          bin={data:new Uint32Array(768),length:0}
          bins.set(key,bin)
        }
        if(bin.length===bin.data.length)bin.data=grow(bin.data,bin.length*2)
        bin.data[bin.length++]=index[i]
        bin.data[bin.length++]=index[i+1]
        bin.data[bin.length++]=index[i+2]
      }
      for(const bin of bins.values()){
        const indices=bin.data.slice(0,bin.length)
        const part=new BufferGeometry()
        for(const name in geo.attributes)part.setAttribute(name,geo.attributes[name])
        part.setIndex(new BufferAttribute(indices,1))
        const min=V(Infinity,Infinity,Infinity),max=V(-Infinity,-Infinity,-Infinity),v=new Vector3()
        for(const i of indices){
          v.fromArray(positions,3*i)
          min.min(v)
          max.max(v)
        }
        const center=min.lerp(max,.5)
        let radius=0,excursion=0
        for(const i of indices){
          radius=Math.max(radius,center.distanceToSquared(v.fromArray(positions,3*i)))
          excursion=Math.max(excursion,(v.x>12?2.02:1.07)*Math.abs(flow[i]))
        }
        part.boundingSphere=new Sphere(center,sqrt(radius)+excursion+.001)
        tiles.add(new Mesh(part,material))
      }
      return reefClearance(positions,index,flow)
    }
    const mesh=new Mesh(geo,material)
    mesh.frustumCulled=false
    return mesh
  }
  return {grid,finish}
}

function waterColour(ray){
  return mix(vec3(.001,.041,.117),vec3(.026,.48,.62),ray.normalize().y.add(.2).clamp())
}

// Integrate moving bands of sunlight along the visible segment, clipped
// at the receiver. The average of cos over the segment is cos(mid) * sinc.
function scatter(ray,time){
  const waterPath=cameraPosition.y.negate().add(2.14).max(0).div(ray.normalize().y.max(.0001))
  const distance=ray.length().min(7).min(waterPath)
  const segment=ray.normalize().mul(distance)
  // Two families of caustic folds cast shafts along the same sun
  // direction. Only the segment between the eye and receiver scatters.
  function curtain(axis,f,s){
    const half=segment.dot(axis).mul(.5)
    const phase=cameraPosition.dot(axis).add(half).mul(f).add(time.mul(s))
    const width=half.mul(f).abs().max(.001)
    return phase.cos().mul(width.sin().div(width))
  }
  const along=vec3(.87,-.418,.3),across=vec3(-.3,-.2,.88)
  const primary=curtain(along,4.3,.49).add(curtain(along,8.7,-.37).mul(.51))
  const broken=curtain(along,23.5,.87).mul(.35).add(curtain(across,6.8,-.52).mul(.47))
  // A wider opening in the canopy gates a family of narrow parallel
  // shafts. Both phase gradients are perpendicular to the sun direction.
  const gate=curtain(along,2.1,.22).mul(.32).add(.68)
  const streaks=curtain(along,13.2,.71).mul(.31).add(curtain(along,29.3,-.56).mul(.19))
  const beam=primary.mul(.76).add(broken).add(streaks).add(.17).max(0).pow(2).mul(gate)
  const sun=ray.normalize().dot(vec3(.33,.79,-.51)).max(0).pow(4)
  // Integrate a finite sunlit slit over the ray with a smooth CDF.
  // Limit to the middle water column so it never whitens the near reef.
  const slit=vec3(1,-.36,0)
  const start=cameraPosition.dot(slit).sub(time.mul(.31).sin().mul(.07))
  const span=segment.dot(slit)
  const lo=start.add(span.mul(.22)),hi=start.add(span.mul(.92))
  function bundle(offset,width){
    const lower=offset-width,upper=offset+width
    const integral=hi.smoothstep(lower,upper).sub(lo.smoothstep(lower,upper))
      .abs().div(span.abs().max(.001)).mul(width)
    // For parallel rays the quotient tends to the derivative of
    // smoothstep. Use that limit instead of drawing a black centreline.
    const u=lo.add(hi).mul(.5).sub(lower).div(2*width).clamp()
    return mix(u.mul(u.oneMinus()).mul(2.1),integral,span.abs().smoothstep(.001,.01))
  }
  const rays=bundle(.69,.17).add(bundle(3.88,.18)).add(bundle(4.21,.059))
    .add(bundle(10.27,.18)).add(bundle(10.56,.075)).add(bundle(14.2,.15))
  const extinction=distance.mul(-.36).exp().oneMinus()
    .mul(distance.smoothstep(.35,3.8))
  return vec3(.34,.91,1).mul(beam.mul(.092).add(sun.mul(.14)).add(rays.mul(.38))).mul(extinction)
}

function tissue(time,lightLevel,origin,reveal){
  const bytes=new Uint8Array(256*256*4)
  for(let i=0;i<65536;i++){
    const x=i%256,y=i>>8,a=tau*x/256,b=tau*y/256
    // Periodic, jittered corallites with radial septa and a dark mouth.
    let nearest=2,angle=0
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const u=(x>>4)+k,v=(y>>4)+j,key=(u&15)*31+(v&15)*11
      const dx=x/16-u-.5+.28*sin(key*4.74)
      const dy=y/16-v-.5+.28*cos(key*7.31)
      const d=dx*dx+dy*dy
      if(d<nearest){
        nearest=d
        angle=Math.atan2(dy,dx)
      }
    }
    const r=sqrt(nearest)
    const ring=exp(-92*(r-.29)**2)
    bytes[4*i]=Math.abs(sin(i*12.9)*4375)%1*255
    bytes[4*i+1]=82+ring*(116+52*cos(angle*12))-80*exp(-62*nearest)
    bytes[4*i+3]=190-185*exp(-30*nearest)+50*exp(-180*(r-.18)**2)
    bytes[4*i+2]=255*exp(-70*(sin(3*a+sin(b*5))+sin(4*b+sin(a*4)))**2)
  }
  const map=new DataTexture(bytes,256,256)
  map.wrapS=map.wrapT=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  const mat=new MeshBasicNodeMaterial({side:DoubleSide})
  mat.addEventListener('dispose',()=>map.dispose())
  const p=positionLocal
  const sway=attribute('bend','float')
  const surge=time.mul(1.6).add(p.x).add(p.z.mul(.7))
  const meadow=p.x.smoothstep(12,13.2)
  const pulse=p.x.mul(4.6).add(p.z.mul(2.9)).sub(time.mul(3.2))
    .add(p.z.mul(3.6).sub(time).sin().mul(.78))
  const current=pulse.sin().mul(meadow).mul(.86)
  const driftX=surge.sin().add(current)
  const driftZ=time.add(p.z).cos().mul(.36).add(current.mul(.43))
  mat.positionNode=p.add(vec3(driftX,current.mul(current).mul(-.16),driftZ).mul(sway))
  mat.colorNode=Fn(()=>{
    const w=positionWorld, ray=w.sub(cameraPosition), d=ray.length()
    const uv=p.xz.add(p.y.mul(vec3(.35,0,.81).xz))
    const grain=texture(map,uv.mul(1.7)).add(texture(map,p.xy.sub(p.z.mul(.56)).mul(1.15))).mul(.5)
    const fleck=texture(map,p.zy.add(p.x.mul(.34)).mul(.23)).r
    const skin=attribute('relief','float')
    const weights=normalWorld.mul(normalWorld)
    const detail=texture(map,p.xz.mul(4.3)).mul(weights.y)
      .add(texture(map,p.xy.mul(4.3)).mul(weights.z))
      .add(texture(map,p.zy.mul(4.3)).mul(weights.x))
    const ribs=skin.max(0).mul(detail.g.sub(.42)).mul(1.8)
      .add(skin.negate().max(0).mul(detail.a.sub(.69)).mul(2.4))
    // Recover a tangent-plane gradient without a UV seam. The small
    // denominator guard limits noise on edge-on, subpixel triangles.
    let normal=normalWorld
    if(!lightLevel){
      const elevation=ribs.mul(.0011).add(grain.r.mul(.0024)).add(fleck.mul(.0038))
      const dx=dFdx(w),dy=dFdy(w)
      const u=dy.cross(normalWorld),v=normalWorld.cross(dx)
      const det=dx.dot(u)
      const gradient=u.mul(dFdx(elevation)).add(v.mul(dFdy(elevation)))
        .mul(det.sign()).div(det.abs().max(.000001))
      normal=normalWorld.sub(gradient.clamp(-.56,.56)).normalize()
    }
    const light=normal.dot(vec3(.32,.89,.31)).max(0).mul(.86).add(.24)
    // Trace the two ray families back to the surface. Divergence
    // broadens the focus with depth and removes it on shaded faces.
    const depth=w.y.negate().add(2.14).max(0)
    const floorUV=w.xz.add(vec2(.36,.35).mul(depth))
    const drift=time.mul(.23)
    const a=floorUV.x.mul(9).add(floorUV.y.mul(3)).add(drift.mul(4))
    const b=floorUV.y.mul(13).sub(floorUV.x.mul(4)).sub(drift.mul(3))
    const warp=vec2(a.sin().add(b.cos()),b.sin().sub(a.cos())).mul(.028)
    const focus=texture(map,floorUV.mul(.39).add(warp).add(vec2(.04,-.033).mul(time))).b
    const cross=texture(map,floorUV.yx.mul(.28).sub(warp).add(vec2(-.026,.018).mul(time))).b
    const beam=normal.dot(vec3(.32,.89,.31)).max(0)
    // Two moving folds in the refracted field. Widen the receiving
    // footprint as the light dives, retaining larger cells on deep sand.
    const phaseA=a.add(b.mul(.74).sin().mul(1.8)).add(time.mul(.61))
    const phaseB=b.add(a.mul(.62).cos().mul(1.3)).sub(time.mul(.39))
    const fold=phaseA.sin().add(phaseB.sin().mul(.86)).abs()
    const width=depth.mul(.047).add(.094)
    const cells=fold.smoothstep(0,width).oneMinus().mul(.52)
    const caustic=focus.mul(.74).add(cross.mul(.56)).pow(1.38).add(cells)
      .mul(depth.mul(-.53).exp()).mul(beam)
    const m=grain.r.mul(1.16).add(fleck.mul(.71)).add(ribs).add(.21).max(.09).mul(caustic.mul(4.1).add(.89))
    const shaftUV=w.xz.sub(w.y.mul(vec3(.4,0,.12).xz))
    const channel=w.x.sub(9.7).abs().smoothstep(.75,2.4).oneMinus()
      const bounce=normal.dot(vec3(.26,.12,.95)).max(0).mul(channel)
        .mul(w.y.smoothstep(.57,1.3)).mul(vec3(.66,.49,.39))
      const rgb=attribute('pigment','vec3').mul(bounce.add(light)).mul(m).mul(vec3(.84,1.12,1.22))
    const edge=normal.dot(ray.normalize()).abs().oneMinus().pow(3)
    // Only the part below the surface attenuates a ray through Snell's
    // window. Outside the window, hide remote land behind open water.
    const air=w.y.smoothstep(2.1,2.18)
    const aperture=ray.normalize().y.smoothstep(.22,.68)
    const submerged=vec3(2.14).x.sub(cameraPosition.y).div(ray.y.max(.001)).clamp()
    const path=d.mul(mix(1,submerged,air.mul(aperture)))
    const transmission=path.mul(path).mul(-.022).sub(path.mul(.043)).exp()
      .mul(path.smoothstep(5,9).oneMinus()).mul(air.mul(aperture.oneMinus()).oneMinus())
    const absorption=vec3(.18,.034,.012).add(vec3(.47,.062,.009).mul(path.smoothstep(2.2,6))).mul(path.add(w.y.oneMinus().max(0))).negate().exp()
    const canopy=texture(map,shaftUV.mul(.042).add(time.mul(.003))).r
    const sun=canopy.smoothstep(.35,.76).mul(.86).add(.64)
    const dapple=mix(vec3(1),vec3(1.24,1.21,.92).mul(sun),w.x.sub(10).abs().smoothstep(1,3).oneMinus())
    // Blend the distance pass from open water. The inner habitat never
    // fades. The outer band masks the guard area used to bake shadows.
    const extent=w.x.sub(origin).abs().max(w.z.abs().mul(1.13))
    const visible=mix(extent.smoothstep(1.45,2.06).oneMinus(),1,reveal)
    return mix(waterColour(ray),rgb.mul(absorption).mul(edge.mul(.55).add(1)).mul(dapple).mul(air.mul(2).add(1)),transmission.mul(visible))
      .add(scatter(ray.normalize().mul(mix(32,d,visible)),time))
  })()
  return mat
}

function growHabitat(seed,light,preview,focus,group,mat){
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pick=list=>new Color(list[Math.floor(rand()*list.length)])
  const earth=[0x615741,0x646932,0x84454c,0x48552e,0x727649]
  const rose=[0xdd7851,0xd19346,0xca6e78,0xb7aa62,0x84b998]
  const terrain=patch(light,preview,focus===null||light||preview?0:1800000)
  const {finish}=terrain
  // The regional pass omits whole grids. All planting decisions and
  // random draws stay in the same order as in the complete dive.
  const grid=focus===null?terrain.grid:(n,m,c,point,loop,poles)=>{
    const p=point(0,0)[0]
    // The opening fades behind the camera and outside its horizontal
    // cone. Allow room for overhangs and for the shadow caster margin.
    const halfWidth=Math.min(2.19,2.52-.82*p.z)
    if(Math.abs(p.x-focus)>halfWidth||p.z< -1.88||p.z>1.76)return
    terrain.grid(n,m,c,point,loop,poles)
  }
  const colonies=[],boulders=[],reefFaces=[],outcrops=[],shelves=[]
  function rockPoint(p,r,h,s,a,b){
    const f=1+cos(b)*(.13*sin(4*a+s+b)*cos(b*3)+.08*cos(7*a-4*b))
    return p.clone().add(radial(a,r*f*cos(b),h*f*sin(b)))
  }
  function mound(p,r,h,c,n=10){
    const s=rand()*6
    if(r>.155&&p.z>-1.9&&p.z<1.6&&p.x>-2&&p.x<13)outcrops.push({p,r,h,s})
    if(p.z>-.25&&p.z<1.6&&Math.abs(p.x-5)<1.6&&r>.079&&n<=16)boulders.push({p,r,h,s})
    if(r>.115&&p.z>-.47&&p.z<1.58&&Math.abs(p.x-10)<1.9)reefFaces.push({p,r,h,s})
    const sides=r<.035?Math.min(n,6):p.z < -2?Math.min(10,n):n
    grid(sides,sides/2,c,(u,t)=>{
      const a=u*tau,b=(t-.5)*PI
      return [rockPoint(p,r,h,s,a,b),.27+t*t]
    },true,true)
  }
  // Erosion leaves shallow ledges with a broken, undercut lip. Keep
  // broad rubble low enough to expose the next tier of living colonies.
  const gardenShelf=(o,r)=>r>.18&&o.z>-.3&&o.z<1.6&&Math.abs(o.x-5.4)<2.2
  function shelfPoint(o,r,h,s,a,t){
    const w=r*(1+.19*sin(3*a+s)+.12*sin(7*a-s)+.07*cos(13*t+4*a))
    const q=o.clone().add(radial(a,w*sin(t*PI)**.46,
      h*(t*1.35-.57+.18*sin(3*a+5*t+s)*sin(t*PI))))
    q.x+=.45*r*(t-.5)
    q.z+=.24*r*sin(a+s)*sin(t*PI)
    if(gardenShelf(o,r)){
      const ribs=sin(9*a+5*t+s)*cos(14*t+s)+.52*cos(16*a-21*t)
      q.y+=h*.142*ribs*sin(t*PI)
    }
    return q
  }
  function ledge(o,r,h,c){
    const s=rand()*tau
    if(o.z>-.35&&o.z<1.46&&Math.abs(o.x-10)<1.9)reefFaces.push({p:o,r,h,s,shelf:true})
    const detailed=gardenShelf(o,r)
    if(detailed)shelves.push({o,r,h,s})
    const exposed=o.x<2.8&&o.z<-.62&&o.z> -5.8&&r>.19
    const chalk=exposed?new Color(0xc8be8c):c
    const turf=exposed?new Color(0x447750):c
    grid(detailed?28:exposed?24:light?10:16,detailed||exposed?10:6,c,(u,t)=>{
      const q=shelfPoint(o,r,h,s,tau*u,t)
      const gain=(.46+.76*t)*(.81+.19*cos(18*t+s))
      if(!exposed)return [q,gain,0,.53]
      const stain=sin(16*q.x+4*q.z)+.68*sin(23*q.z-3*q.x)+.39*cos(47*q.x+q.z)
      const band=exp(-116*(t-.73-.103*stain)**2)
      q.y+=h*.093*stain*sin(PI*t)
      const tone=c.clone().lerp(turf,.36+.14*stain).lerp(chalk,.67*band)
      return [q,gain*(.91+.41*band+.17*stain),0,.87,tone]
    },true,true)
  }
  function rod(p,q,r,end,c,n=6,gain=1,bend=0){
    const dir=q.clone().sub(p).normalize()
    const X=dir.clone().cross(Math.abs(dir.y)>.94?V(1,0,0):up).normalize()
    const Z=X.clone().cross(dir)
    grid(n,2,c,(u,t)=>{
      const w=r+(end-r)*t
      return [p.clone().lerp(q,t).addScaledVector(X,cos(u*tau)*w).addScaledVector(Z,sin(u*tau)*w),gain*(.35+.9*t),bend*t]
    })
  }
  function plates(p,r,c){
    for(let j=0;j<5;j++){
      const o=p.clone().add(radial(2.4*j,.28*r,j*r*.14)),s=rand()*6
      // Close the lip by winding back towards the support. Concentrate
      // samples around the bend and blend the pale growth band into it.
      const near=p.z> -1.65&&r>.17
      const segments=near?(light?54:96):r<.13?20:36
      const chalk=c.clone().lerp(new Color(0xffecc9),.42)
      const dead=new Color(0x937760),turf=new Color(0x676629)
      const edgePoint=(a,t)=>{
        const reach=sin(PI*t)
        const scallop=sin(4*a+s+reach*.92)+.44*sin(9*a-2*s+reach)
        const radius=r*(1-j*.105)*reach*(1+.092*scallop+.07*sin(3*a+s))
        // Taper from the base, then roll a swollen lip back underneath.
        // Radial septa broaden on the lower face and die into the rim.
        const side=cos(PI*t)
        const rib=cos((near?19:8)*a+.62*sin(a*5+s)+reach)
        const rim=reach**18
        const warp=.13+.16*sin(a+s)+.11*scallop*reach+.023*sin(11*a+s)
        const thick=.06-.029*reach+.01*sin(7*a+s)*reach+.017*rim
        const septa=(t>.5?-.023:.012)*rib*reach*(1-rim)
        const h=thick*Math.tanh(6*side)+septa+.026*rim
        return o.clone().add(radial(a,radius,radius*warp+r*h))
      }
      grid(segments,near?26:10,c,(u,t)=>{
        const a=u*tau,reach=sin(PI*t),edge=reach**24
        const loss=sin(3*a+s+reach*2)+.32*sin(9*a-s)+.18*cos(15*a+6*t)
        const tone=loss>1.17?(reach<.82?turf:dead):edge>.65||loss>1.08?chalk:c
        const bands=.13*cos(46*reach+sin(5*a+s))+.07*cos(81*reach+sin(9*a))
        return [edgePoint(a,t),(.23+.82*reach+.27*edge+bands)*(t>.5?.54:1),0,.94,tone]
      })
      // Small raised calices along the living growth front.
      if(near&&!light&&!preview)for(let k=0;k<57;k++){
        const a=tau*(k+.28*sin(k*7))/57,t=.32+.09*sin(2.4*k+s)
        if(sin(3*a+s+2*sin(PI*t))>.73)continue
        const base=edgePoint(a,t),size=.003+r*.009
        grid(6,3,c,(v,h)=>[base.clone().add(radial(tau*v,size*(h===1?.36:1),
          size*(h===1?.39:h*1.6-.23))),h===1?.26:.81+h,0,.7])
      }
    }
  }
  const shelters=[]
  function table(p,r,c){
    const hub=p.clone().addScaledVector(up,r*.38)
    rod(p,hub,.074,.067,c)
    // Tapering spokes produce paired lateral branchlets. Apices track
    // a common light envelope while the basal network stays connected.
    for(let i=0;i<17;i++){
      const a=i*2.4,reach=r*(.88+.12*sin(a*3)+.08*cos(4*a))
      let joint=hub
      for(let j=1;j<=6;j++){
        const d=j/6
        const base=hub.clone().add(radial(a+.08*sin(j+i),reach*d,r*(.21*d-.13*sin(a)*d+.094*sin(i)*d)))
        rod(joint,base,r*(.074-.04*d),r*(.061-.035*d),c,7,1.22)
        joint=base
        for(const s of [-1,1]){
          const fork=base.clone().add(radial(a+s*1.27,r*d*(.04+rand()*.16),r*(.04+.04*rand())))
          rod(base,fork,.018,.012,c,6)
          for(let k=0;k<(light?1:2);k++){
            const l=r*(.168+.141*rand()-.071*d+.052*cos(2*a))
            const b=a+s*(1+k)+.34*sin(i+j*3+k)
            const w=r*(.024+.018*rand())
            const tip=fork.clone().add(radial(b,(.29+.36*d)*l,l*(.91+.14*sin(j*4+b))))
            if(j>=5&&s===1&&!k&&sin(a)>0)shelters.push({tip,a,w})
            grid(7,6,c,(u,t)=>{
              const width=w*(1-.37*t+.09*sin(u*19+5*t))
              const q=fork.clone().lerp(tip,t).add(radial(tau*u,width))
              q.add(radial(b,.074*r*t*(1-t)))
              return [q,.56+.94*t,0,1]
            })
            // The axial calice rises out of a narrower neck. Crowded
            // interior branches stay single while exposed ends bifurcate.
            const phase=tau*rand()
            const ivory=c.clone().lerp(new Color(0xfffbc3),.49)
            function calice(o,direction,scale){
              grid(10,6,ivory,(u,t)=>{
                const flute=.07*cos(5*tau*u+phase)
                const width=w*scale*(.69-.37*t*t+flute)*(t===1?.12:1)
                const height=w*scale*(t===1?.49:1.26*sin(1.69*t)-.28)
                const q=o.clone().add(radial(direction,.32*height,height))
                return [q.add(radial(tau*u,width)),t===1?.18:.87+.61*t,0,.9]
              })
            }
            calice(tip,b,1)
            if(d>.45&&sin(phase)>.26){
              const stem=fork.clone().lerp(tip,.53)
              const shoot=stem.clone().add(radial(b+1.81,w*1.95,l*.36))
              rod(stem,shoot,w*.69,w*.39,c,7)
              calice(shoot,b+1.81,.69)
            }
            // Radial corallites bud along the outer face below the axial tip.
            if(!light&&!preview)for(let m=0;m<6;m++){
              const azimuth=b+2.4*m
              const origin=fork.clone().lerp(tip,.26+.123*m)
              grid(6,4,c,(u,t)=>{
                const lip=w*(.44-.11*t)*(t===1?.44:1)
                const q=origin.clone().add(radial(azimuth,w*(.5+.61*t),w*(t===1?.48:t)))
                return [q.add(radial(tau*u,lip)),t===1?.07:.56+1.24*t,0,1]
              })
            }
          }
        }
      }
    }
  }
  function brain(p,r,c){
    // Sample a warped three-dimensional labyrinth on the lobe so that
    // grooves continue around its sides without stretching at the equator.
    const n=r>.3&&p.z>0?176:r>.3?90:64
    grid(n,n/2,c,(u,t)=>{
      const a=tau*u,b=t*(PI/2+.63)-.63
      const x=cos(a)*cos(b),y=sin(b),z=sin(a)*cos(b)
      const scale=n>100?22:14
      const X=scale*x+1.4*sin(7*z+4*y)
      const Y=scale*y+1.8*cos(7*x+3*z)
      const Z=scale*z+1.3*sin(6*y-3*x)
      const maze=sin(X)*cos(Y)+sin(Y)*cos(Z)+sin(Z)*cos(X)
      const ridge=1-exp(-maze*maze*4.5)
      const f=r*(.916+.064*ridge+.038*sin(6*a)*cos(b))
      return [p.clone().add(radial(a,f*cos(b),.85*f*y)),(.09+1.24*ridge)*(.41+t),0,.57]
    })
  }
  function antler(p,r,c){
    function grow(o,l,a,depth){
      const q=o.clone().add(radial(a,l*(.4+rand()),l*(.55+rand()*.6)))
      const tangent=q.clone().sub(o).normalize()
      const side=tangent.clone().cross(up).normalize()
      const across=side.clone().cross(tangent)
      grid(7,5,c,(u,t)=>{
        const w=l*(.192-.064*t+.019*cos(4*tau*u+3*t))
        const b=o.clone().lerp(q,t).addScaledVector(up,-.31*l*t*(1-t))
        b.addScaledVector(side,w*cos(u*tau)).addScaledVector(across,w*sin(u*tau))
        return [b,.52+.81*t,0,.7]
      })
      if(depth){
        const next=seed
        mound(q,l*.159,l*.167,c,8)
        seed=next
      }
      if(depth)for(let k=0;k<3;k++)grow(q,l*.68,a+k*2.1+rand(),depth-1)
      else mound(q,l*.13,l*.17,c.clone().lerp(new Color(0xffefac),.55),6)
    }
    for(let i=0;i<6;i++)grow(p,r*.45,i,light?1:2)
  }
  terrain.grid(140,72,new Color(0x394224),(u,v)=>{
    const x=u*28-6,z=v*16-12
    return [V(x,bed(x,z)-.06,z),rand()]
  },false)
  for(let i=0;i<5000;i++){
    const x=rand()*23-4,z=rand()*8-6,p=V(x,bed(x,z),z)
    const scale=x>13?.33:1
    const r=(.08+rand()*.26)*scale,h=(.06+rand()*.15)*scale,c=pick(earth)
    if(x<13&&z>-.8&&z<1.6&&r>.12)ledge(p,r,h,c)
    else if(z<-2&&r>.18)ledge(p,r,h,c)
    else mound(p,r,h,c,8)
  }
  for(let i=0;i<435;i++){
    const x=rand()*17-4,z=rand()*6-5,p=V(x,bed(x,z)+.06,z)
    if(Math.hypot(x,z-.32)<.7||Math.hypot(x-5,z-.74)<.54)continue
    const r=.1+rand()*.38,c=pick(rose)
    if(i%4===0)plates(p,r,c)
    else if(i%5===0&&z>-2)antler(p,r,c)
    else if(i%7===0&&z>-2)brain(p,r,c)
    else {
      const base=pick(earth)
      if(z<-1.8)ledge(p,r*1.13,r*.81,base)
      else mound(p,r,r*.75,base,16)
      if(z>-1.8&&r>.18)colonies.push({p,r,base})
    }
  }
  table(V(-.46,.11,-.74),.82,new Color(0xc3b76d))
  table(V(5.42,.73,-.24),.46,new Color(0xffc28d))
  brain(V(4.78,.57,.45),.37,new Color(0xc9a373))
  for(let i=0;i<200;i++){
    const x=rand()*27-6,z=-5-rand()*5
    const h=.29+rand()*(.66+sin(x*1.6)*.38)
    const center=V(x,bank(x,z)-.49,z)
    ledge(center,.82+.39*sin(x+z),h,new Color(0x245357))
  }
  // Low offshore pinnacles carry overhanging tiers down-current.
  // Leave breaks between ridges for the open water behind the shoals.
  const beforeRidges=seed
  for(const [x,z,height] of [[-2.7,-3.85,.94],[2.43,-4.32,1.29],
    [3.6,-4.76,.83],[6.02,-4.9,1.09],[13.62,-4.85,1.33],[17.6,-4.5,.9]]){
    const floor=bed(x,z)-.23
    const base=V(x,floor,z)
    const limestone=new Color(0x466659)
    grid(24,16,limestone,(u,t)=>{
      const a=u*tau
      const w=(.87-.54*t)*(1+.23*sin(5*a+3*t)+.18*cos(9*t-3*a))
      const q=base.clone().add(radial(a,w,height*t+.089*sin(4*a+2*t)))
      q.x+=.38*t
      return [q,.4+t,0,.32]
    })
    for(let i=0;i<6;i++){
      const t=i/5,angle=i*2.4+x
      const center=base.clone().add(radial(angle,.17,height*(.14+.79*t)))
      center.x+=.38*t
      ledge(center,.73-.34*t,.32-.13*t,pick(earth))
      for(let j=0;j<3;j++){
        const a=angle+.73*j
        const flank=center.clone().add(radial(a,.56-.25*t,.08))
        ledge(flank,.18+.21*rand(),.085+.1*rand(),pick(rose))
        if(i>2)mound(flank.clone().addScaledVector(up,.04),.123,.164,pick(earth),8)
      }
    }
  }
  seed=beforeRidges
  function sponge(p,r,c){
    for(let i=0;i<8;i++){
      const b=i*2.4,h=r*(.45+rand())
      const o=p.clone().add(radial(b,r*.52*rand()))
      const mouth=c.clone().lerp(new Color(0xffcd86),.32)
      const phase=b+5*p.x-3*p.z
      // Return the rim over the osculum and taper the inner wall
      // towards a floor so the bent chimney reads as an open cavity.
      grid(r<.1?10:22,r<.1?10:20,c,(u,t)=>{
        const a=u*tau
        const round=Math.max(0,Math.min(1,(t-.55)*5))
        const inside=Math.max(0,(t-.75)*4)
        const y=Math.min(1,t/.55)+.063*sin(PI*round)-.48*inside
        const crown=.19*sin(3*a+phase)+.09*cos(7*a-2*y)
        const w=r*(.148+.033*sin(5*y+i)+.021*cos(phase)+.015*crown)
          *(1+.19*y**5)*(1-.37*round)*(1-inside**4)
        const q=o.clone().add(radial(a,w,h*y+r*.09*crown*y**4))
        q.add(radial(b+.26*sin(y*3+phase),h*(.13*y+.21*y*y)))
        const gain=t>.7?.026+.45*(1-inside)**6:.39+y*y
        return [q,gain,0,-1,t>.51&&t<.69?mouth:c]
      })
    }
  }
  function flower(p,r,c,worm){
    const o=p.clone().addScaledVector(up,r*.88)
    if(worm){
      o.x-=.21*r
      grid(14,18,new Color(0x986544),(u,t)=>{
        const w=r*(.148+.033*cos(31*t)+.062*t**7)
        const q=p.clone().lerp(o,t).add(radial(tau*u,w))
        q.x+=r*.13*sin(t*PI)
        return [q,.57+.55*t+.23*cos(31*t),0,-.8]
      })
    }else rod(p,o,r*.18,r*.16,c)
    for(let i=0;i<48;i++){
      const a=i*2.4,d=worm?1:sqrt(rand()),l=r*(.52+.5*rand())
      if(worm){
        // Paired fans of radioles with fine, banded pinnules.
        const side=i%2?1:-1,phi=PI*(Math.floor(i/2)+.5)/24
        const reach=l*.52+r*.49
        const plume=t=>{
          const turn=phi+.26*t*t+.06*sin(i)
          const spread=sin(turn)*(.095+.905*t)
          return o.clone().add(V(reach*(side*spread-.24*t*t),
            reach*t*(.88+.44*cos(turn)+.18*side-.27*t*t),
            r*t*(.29+.59*cos(turn)+.14*sin(4*t+i))))
        }
        const tangent=V(side*cos(phi),-.38*sin(phi),-.59*sin(phi))
        grid(1,8,c,(u,t)=>[plume(t).addScaledVector(tangent,(u-.5)*r*.035*(1-.82*t**5)),
          1.36+.87*cos(t*PI*6),r*.18*t*t],false)
        if(r>.12&&!light)for(let k=2;k<25;k++){
          const v=k/25
          grid(1,1,c,(u,t)=>{
            const f=v+t*.04+u*.012
            return [plume(f).addScaledVector(tangent,(k%2?1:-1)*t*r*.075*sin(PI*v)),.96+.64*cos(v*PI*6),r*.18*f*f]
          },false)
        }
      }else{
        // Inner tentacles stand upright. The outer ring spreads over the lip.
        grid(7,12,c,(u,t)=>{
          const w=r*(.046+.015*sin(i))*(1-.23*t+.45*t**7)*sqrt(1-t**18)
          const b=a+.26*sin(t*5+i)
          const q=o.clone().add(radial(b,d*(.24*r+.77*l*t),l*t*(1.34-.82*d)))
          q.x+=r*t*t*.19
          q.add(radial(tau*u,w))
          return [q,.34+1.1*t+.93*t**7,t*t*r*.27]
        })
      }
    }
  }
  for(let i=0;i<80;i++){
    const x=rand()*13-1,z=rand()*3-2
    if(Math.hypot(x,z-.2)<1)continue
    const p=V(x,bed(x,z)+.12,z)
    if(i%3)sponge(p,.1+rand()*.21,pick([0xe24532,0xfa9234,0x966cbc]))
    else flower(p,.16,pick(rose),i%2)
  }
  sponge(V(5.29,.43,.69),.17,new Color(0xf34623))
  flower(V(4.62,.45,.64),.19,new Color(0xff9f50),false)
  flower(V(5.077,.54,.866),.181,new Color(0xffdc98),true)
  // Descending prop roots flare at the substrate and host filter feeders.
  // Oyster valves overlap along wet timber. The hinge is embedded in
  // the bark and the shell widens towards a scalloped growing edge.
  function oyster(q,out,span,phase,c){
    const across=out.clone().cross(up).normalize()
    const rise=across.clone().cross(out)
    const rim=c.clone().lerp(new Color(0xe4ccaa),.48)
    grid(14,8,c,(u,t)=>{
      const a=tau*u
      const ribs=.065*cos(a*7+phase)+.1*sin(3*a+phase)
      const w=span*(.14+.62*sqrt(t))*(1+ribs)*sin(PI*t)**.46
      const p=q.clone().addScaledVector(rise,span*(1.63*t-.27)+ribs*t*span)
      p.addScaledVector(across,w*cos(a)+span*.28*t*sin(phase))
      p.addScaledVector(out,w*.55*sin(a)+span*(.67*t-.12))
      return [p,.44+.72*t+.16*cos(33*t+phase+sin(a*4)),0,.62,t>.79?rim:c]
    })
  }
  function root(o,a,l,parentAxis){
    const c=pick([0x533e32,0x44332f,0x694e37])
    const toe=o.clone().add(radial(a,l))
    const y=bed(toe.x,toe.z)
    const phase=7*l+o.x
    // Emerge along a shoulder, turn at a knee, then descend towards
    // the anchor. Adjacent props differ in both knee height and sweep.
    const sweep=sin(phase*3.1+a)
    const knee=.36+.17*sweep
    const rise=.69+.41*cos(phase*2-a)
    const elbow=t=>.5*(t-knee+Math.hypot(t-knee,.085))
    const offset=elbow(0),scale=elbow(1)-offset
    const at=t=>{
      const bow=t*(1-t)
      const drop=(elbow(t)-offset)/scale
      const reach=l*(t+.82*(t-drop)*(1+.38*sweep))
      const sway=bow*(.8*sin(a+phase+5*t)+.31*cos(10*t+phase)+.27*sin(a+13*t))
      const height=(y-o.y-.08)*t+rise*(t-drop)+.11*bow*sin(12*t+a)
      const q=o.clone().add(radial(a,reach,height)).add(radial(a+PI/2,sway))
      // Start along the parent grain before pulling out towards the toe.
      if(parentAxis&&t<.22){
        const along=o.clone().addScaledVector(parentAxis,t*1.83)
        q.lerp(along,(1-t/.22)**2)
      }
      return q
    }
    function limb(path,r,n){
      const distant=o.z< -1.9
      // Transport a single cross-section frame down the wood. Reusing
      // the previous lateral axis keeps the flutes from flipping at bends.
      let side=radial(a+PI/2,1),axis,cross,center
      grid(distant?Math.ceil(n*.75):n,distant?37:56,c,(u,t)=>{
        if(u===0){
          center=path(t)
          axis=path(Math.min(1,t+.018)).sub(path(Math.max(t-.018,0))).normalize()
          if(t===0)side=axis.clone().cross(radial(a+PI/2,1)).normalize()
          else side.addScaledVector(axis,-axis.dot(side)).normalize()
          cross=axis.clone().cross(side)
        }
        const b=u*tau,p=center.clone()
        const grain=7*b+2*t+sin(4*t+phase+2*b)
        const split=Math.max(0,cos(grain))**5
        const collar=.26*exp(-85*t*t)*(.67+.33*cos(3*b+phase))
        const w=r*(.54+collar+.64*(1-t)**4+.69*t**8+.09*cos(11*t+a))
          *(1+.087*sin(grain)+.08*cos(4*b-t)-.15*split)
        p.addScaledVector(side,w*cos(b)).addScaledVector(cross,w*sin(b))
        return [p,1.37+.39*sin(grain)+.25*sin(15*b+6*t)-.61*split,0,-.35]
      })
    }
    limb(at,(.062+.022*sin(phase))*(1+.29*cos(3*a+phase)),20)
    if(l>.87){
      const start=.26+.12*cos(phase)
      const heel=toe.clone().add(radial(a+1.2,.52))
      const drop=bed(heel.x,heel.z)-y
      const fork=t=>{
        const arc=sin(PI*t)
        return at(start+t*(1-start))
          .add(radial(a+1.2,.52*t*(2-t),drop*t*t+.13*arc))
          .add(radial(a-.43,arc*(.154*sin(phase)+.064*sin(9*t+phase))))
      }
      limb(fork,.037+.009*sin(phase),16)
      if(o.z> -1){
        const hue=new Color(0x9e7660)
        for(let j=0;j<(light?9:24);j++){
          const t=.42+.53*j/(light?9:24)
          const b=phase+1.23*sin(12*t)+j*2.4
          const out=radial(b,1)
          const p=fork(t).addScaledVector(out,.019)
          oyster(p,out,.026+.012*cos(4*j),j,hue)
        }
      }
      // Sinker roots split off above the last bend and brace the toe.
      if(o.z> -1&&cos(phase)>.04){
        const ankle=fork(.52)
        const foot=heel.clone().add(radial(a-.73,.28))
        foot.y=bed(foot.x,foot.z)-.04
        limb(t=>ankle.clone().lerp(foot,t).add(radial(a+.62,.105*sin(PI*t),.06*sin(PI*t))),.021,9)
      }
    }
    // The sponge crust follows the last curved section of wet wood.
    const hero=o.z> -1
    const start=(hero?.49:.64)+.095*cos(phase)
    // Competition leaves bare longitudinal channels and several swollen
    // lobes at different heights on the wet side of each support.
    const cover=(b,v)=>{
      const ridge=sin(3*b+4*v+phase)+.61*cos(5*b-9*v)+.41*sin(13*v+phase)
      const shoulder=.49+.18*sin(2*b+phase)
      const patch=exp(-19*(v-shoulder)**2)+.55*exp(-82*(v-.78)**2)
      const channel=cos(b*2+phase+2.6*sin(v*4+phase))+.37*sin(5*b-11*v)
      const flank=.55+.45*Math.tanh(4*(.63-channel))
      return (.46+.45*patch)*(.79+.33*Math.tanh(1.7*ridge))*flank
    }
    const crust=(b,v)=>{
      const t=start+(.985-start)*v
      const w=(.034+(hero?.117:.077)*cover(b,v)*sin(PI*v)**.66)*(.98+.08*sin(5*b+11*v)+.085*cos(9*b-13*v))
      const q=at(t)
      const axis=at(t+.001).sub(q).normalize()
      const side=axis.clone().cross(radial(a+1.57,1)).normalize()
      return q.addScaledVector(side,w*cos(b)).addScaledVector(axis.cross(side),w*sin(b))
    }
    const bark=pick(earth)
    if(hero)bark.lerp(new Color(0xc39570),.62)
    grid(hero?44:16,hero?38:22,bark,(u,v)=>{
      const filled=cover(tau*u,v)
      return [crust(tau*u,v),.47+.83*filled+.14*cos(v*58),0,-1,filled<.33?c:bark]
    })
    if(hero){
      const saved=seed
      // Exhalant vents grow normal to the wood on thicker sponge lobes.
      for(let j=0;j<(light?16:31);j++){
        const b=phase+2.4*j,v=.48+.31*sin(j*4.18+a)
        const tissue=cover(b,v)
        if(tissue<.54)continue
        const base=crust(b,v)
        const normal=base.clone().sub(at(start+(.985-start)*v)).normalize()
        const side=normal.clone().cross(up).normalize(),top=side.clone().cross(normal)
        const size=.018+.024*tissue
        grid(12,6,bark,(u,t)=>{
          const angle=tau*u
          const aperture=t>.7
          const width=size*(aperture?.36:.99-.75*t)*(1+.12*cos(3*angle+j))
          const h=size*(t===1?-.14:t*1.45-.51)
          const p=base.clone().addScaledVector(normal,h)
          p.addScaledVector(side,width*cos(angle)).addScaledVector(top,width*1.25*sin(angle))
          return [p,t===1?.04:.64+t,0,-1]
        })
      }
      // Thin overlapping lips form shelves perpendicular to the light.
      for(let j=0;j<7;j++){
        const b=2.4*j+phase,h=.22+.47*rand()
        const q=crust(b,h)
        const r=.027+.061*rand()
        const c=pick([0xdfc79a,0xc28350,0x956456,0xe9aa5d])
        grid(14,4,c,(u,t)=>{
          const a=tau*u
          const flare=r*t*(.86+.12*cos(5*a))
          const p=q.clone().add(radial(a,flare,flare*(.18+.15*sin(3*a+b))))
          return [p,.44+1.64*t**4,0,.72]
        })
      }
      // Barnacles recruit next to an adult. Each shell shares the
      // host tangent, with a fluted wall and a recessed opening.
      for(let j=0;j<(light?11:24);j++){
        const angle=j*2.4+phase,height=.17+.59*rand()
        const recruits=light||preview?4:5+Math.floor(8*rand())
        const shell=pick([0xbe8f65,0xb5957c,0xd1b391,0x896457])
        const lip=shell.clone().lerp(new Color(0xffdfb8),.54)
        for(let k=0;k<recruits;k++){
          const b=angle+.48*sqrt(k/recruits)*cos(k*2.4+phase)+.14*sin(3*j+k)
          const v=height+.083*sqrt(k/recruits)*sin(k*2.4+phase)
          const q=crust(b,v)
          const normal=q.clone().sub(at(start+(.985-start)*v)).normalize()
          const side=normal.clone().cross(up).normalize()
          const along=side.clone().cross(normal)
          const w=(.012+.009*rand())*(1-.063*k)*(.93+.37*sin(phase+j*7))
          if(cos(j*4+phase+k*.28)>.61){
            oyster(q,normal,w*1.83,b,shell)
            continue
          }
          // Distinct wall plates surround an oblique slit. Older shells
          // lean out of the cluster and shade the smaller recruits.
          const tilt=.38*sin(b+phase),heightScale=1+.38*cos(j+k)
          grid(light?9:15,6,shell,(u,t)=>{
            const a=tau*u
            const seam=Math.max(0,cos(5*a+b))**4
            const mouth=t>=.8
            const radius=w*(mouth?.34:1-.49*t)*(1-.18*seam)
            const h=w*(t===1?.06:heightScale*t*1.72-.37-.21*seam*t)
            const p=q.clone().addScaledVector(normal,h)
            p.addScaledVector(side,radius*cos(a)+tilt*h)
            p.addScaledVector(along,radius*sin(a)*(mouth?.49:1.08))
            return [p,t===1?.06:(.56+.86*t)*(1-.49*seam),0,-.46,t>.73?lip:shell]
          })
        }
      }
      seed=saved
    }
    for(let i=0;i<(light?12:34);i++){
      const q=crust(i*2.4,rand())
      if(i===2)plates(q,.085,pick(rose))
      else if(i===5)sponge(q,.052,pick(earth))
      else {
        const w=.009+rand()*.026
        mound(q,w*.78,w*.44,pick([0x876b56,0xb49274,0x806059,0xd1bea6]),6)
      }
    }
    return at
  }
  const trees=[V(9.42,2.27,-.8),V(12.88,2.8,-2.16),V(10.43,2.62,-4.65),V(6.88,2.76,-3.23)]
  for(let i=0;i<trees.length;i++){
    const o=trees[i]
    // Sheltered inland trees lean over the channel. Root families
    // attach at distinct heights along the same curved trunk.
    const lean=[0,-.87,.56,1.14][i]
    // Submerged timber divides at the waterline. Avoid extending the
    // cut base of an inland trunk down through the visible channel.
    const axis=t=>o.clone().add(V(.32*t*t+lean*(1-t)**2+.09*sin(t*7+i),
      (i===0?2.65:o.y-.11)*(t-1)+1.84,-.17*t+.36*lean*sin(PI*t)))
    // A fluted buttress narrows into the fork instead of ending in a cut cylinder.
    grid(32,28,new Color(0x554331),(u,t)=>{
      const a=tau*u
      const w=(.119+.047*(1-t)**3)*Math.min(1,t*7)*(1+.12*sin(7*a+3*t))
      return [axis(t).add(radial(a,w)),.81+.22*sin(14*a+2*t)]
    })
    const knees=[]
    for(let j=0;j<13;j++){
      // Descend in families from a few load-bearing knees. Leave a
      // different open sector between families on each tree.
      const family=j%4, tier=Math.floor(j/4)
      const a=i*1.72+family*1.39+.22*sin(4*family+i)
      const level=.19+.082*sin(family*8+i)+.052*cos(i*3+family)
      const parent=i===0?o.clone().add(V(.07*sin(a),-.19+.34*sin(family*8),.07*cos(a)))
        :axis(level).add(radial(a,.088))
      const join=.12+.094*tier+(i===0?.103:.18)*sin(j+i)
      const foot=tier===0?parent:knees[family](join)
      const tangent=tier?knees[family](join+.002).sub(foot).normalize():null
      const length=(tier===0?1.22+.58*rand():.34+.87*rand())*(i===0?1:.76)
      const path=root(foot,a+(tier%2?1:-1)*tier*.39,length,tangent)
      if(!tier)knees.push(path)
    }
  }
  // Project leaf clusters into the plane traversed by rays leaving the
  // surface. This also covers canopy outside the screen-space reflection.
  const canopySize=512,leaves=new Uint8Array(canopySize*canopySize*4)
  for(let i=0;i<120;i++){
    const j=i%4,trunk=trees[j].clone().add(V(.09,.39+rand()*.61,-.04))
    const tip=trunk.clone().add(radial(rand()*tau,1+rand()*2.2,rand()*.85))
    rod(trunk,tip,.042,.009,new Color(0x524432))
    for(let k=0;k<16;k++){
      const a=rand()*tau,p=trunk.clone().lerp(tip,.43+.57*rand())
      const cx=(p.x-3)*40,cz=(p.z+8)*40
      for(let y=0;y<18;y++)for(let x=-5;x<=5;x++){
        if(Math.abs(x)>4.4*sin(y*PI/18))continue
        const u=Math.round(cx+y*cos(a)-x*sin(a)),v=Math.round(cz+y*sin(a)+x*cos(a))
        if(u<0||u>=canopySize||v<0||v>=canopySize)continue
        const index=(v*canopySize+u)*4
        leaves[index]=245
        leaves[index+1]=76+65*cos(a)+Math.abs(x)*19
      }
      grid(4,2,pick([0x427b24,0x899e35,0x254920]),(u,t)=>[
        p.clone().add(radial(a,u*.48,.18*u)).add(radial(a+1.57,.23*(t-.5)*sin(PI*u))),1.2+t],false)
    }
  }
  // Foliose colonies turn up along a ruffled, pale growing lip.
  function lettuce(o,r,c,lean=0){
    const phase=rand()*tau
    const tiny=r<.075
    if(!tiny){
      // A fleshy whorl curls back under itself. Sample the margin
      // from both sides so the rim has a finite width in silhouette.
      const tilt=.14+.25*sin(phase)
      // Crowded whorls turn upwards in interlocking scrolls. A thin
      // inner wall follows the same folds as the colony margin.
      if(r>.132&&cos(phase*3)>.43){
        const edge=c.clone().lerp(new Color(0xffedc1),.68)
        for(let j=0;j<2;j++)grid(light?48:84,light?14:20,c,(u,v)=>{
          const a=tau*u,t=sin(PI*v)
          const b=phase+4*a+.67*sin(3*a+phase)+j+t
          const fold=sin(b)+.41*sin(2*b+phase)
          const w=t*(.77-.37*j+.19*fold*t+.08*cos(3*a+t))+.054*t*Math.tanh(5*cos(PI*v))
          const height=t*(.92+.19*j+.23*fold+.16*sin(a+phase))
          const q=o.clone().add(radial(a,r*w,r*height))
          q.x+=r*t*(.21*sin(phase)+lean)
          q.y-=lean*r*w*cos(a)
          return [q,(.34+.87*t+.14*cos(34*t+b))*(v>.5?.77:1),0,.91,t>.974?edge:c]
        })
        return
      }
      const small=r<.119
      const ivory=c.clone().lerp(new Color(0xffe6bc),.42)
      grid(small?36:light?48:76,small?10:light?12:18,c,(u,v)=>{
        const a=tau*u,t=sin(PI*v)
        const lobe=5*a+.78*sin(3*a+phase)+phase+.64*t
        const fold=sin(lobe)+.28*sin(2*lobe+phase)
        const w=r*t*(.83+.18*fold*t+.12*cos(3*a-phase))
        const rise=t*(.24*t+.17*fold*t+.23*cos(2*a+phase)+tilt*sin(a)-lean*cos(a))
        const q=o.clone().add(radial(a,w,r*(rise+(.071+.021*sin(6*a+phase)*t)*Math.tanh(4*cos(PI*v)))))
        const rim=t**34
        return [q,(.43+.58*t+.49*rim+.095*cos(37*t+fold))*(v>.5?.54:1),0,.91,rim>.51?ivory:c]
      })
      return
    }
    grid(light?16:24,6,c,(u,v)=>{
      const a=u*tau,t=sin(PI*v)
      const fold=sin(5*a+phase+1.6*t)+.18*sin(9*a-3*t+phase)
      const w=r*t*(1+.122*fold+.09*sin(3*a+phase))
      const q=o.clone().add(radial(a,w,r*(.27*t*t+.105*fold*t+.084*sin(3*a)*t+.081*cos(PI*v))))
      return [q,(.3+.74*t+1.07*t**14+.11*fold*t)*(v>.5?.49:1),0,.83]
    })
  }
  // Sediment gathers in two sheltered chutes. Sink their edges back into
  // the existing bank and use the same cross-section for buried fragments.
  const chuteAxis=(x,z)=>x+.15*sin(7*z+x)
  function chute(x0,z0,width,depth){
    const sample=(u,t)=>{
      const z=z0+depth*t
      const x=chuteAxis(x0,z)+u*width*(.83+.24*sin(9*z))
      const lip=Math.max(0,1-u*u)*sin(PI*t)
      const y=bed(x,z)+.1+.222*lip**.25+.009*cos(53*z+9*x)
      return V(x,y,z)
    }
    grid(32,42,new Color(0xdac394),(u,t)=>{
      const p=sample(2*u-1,t)
      return [p,.68+.23*sin(PI*u)+.13*sin(45*p.x)*cos(71*p.z)]
    },false)
    for(let i=0;i<58;i++){
      const u=.79*sin(2.4*i),t=.51+.39*cos(7.1*i)
      const p=sample(u,t),q=sample(u+.165*sin(i),t+.061*cos(i))
      const w=.009+.011*(1+sin(i*11))
      const c=new Color(i%3?0xab9067:0xe9d5a4)
      p.y+=.38*w
      q.y+=.48*w
      rod(p,q,w,.64*w,c,7)
      if(i%3===0){
        const branch=sample(u-.15,t+.038)
        branch.y+=.035
        rod(p,branch,w*.72,w*.48,c,6)
      }
    }
  }
  chute(9.18,.68,.33,.79)
  chute(11.08,.54,.29,.88)
  for(let i=0;i<430;i++){
    const x=8.1+rand()*3.8,z=rand()*2.5-1.35
    const o=V(x,bed(x,z)+.24+.09*sin(8*x+4*z),z)
    const size=rand(),pigment=pick([0xeab573,0xbd863e,0xffdb94,0x927547])
    const scoured=z>.27&&Math.min(Math.abs(x-chuteAxis(9.18,z)),Math.abs(x-chuteAxis(11.08,z)))<.32
    if(scoured){
      rand() // Preserve the phase sequence of the surrounding colonies.
      continue
    }
    const r=.052+.207*size**1.65
    const aspect=.42*sin(5*x+3*z)+.2*cos(i*4)
    if(sin(7*x-4*z)+.56*cos(i*7)<.68){
      lettuce(o,r,pigment,aspect)
      continue
    }
    // Lobate finger colonies occupy the exposed faces between whorls.
    // Use the same single phase draw as a leaf colony at this site.
    const phase=tau*rand(),skin=pigment.lerp(new Color(0x9b544c),.62)
    const ivory=skin.clone().lerp(new Color(0xfcd49a),.39)
    for(let j=0;j<7;j++){
      const a=phase+j*2.4,d=sqrt(j/7)
      const length=r*(1.17-.49*d+.21*sin(a*7))
      grid(light?7:12,10,skin,(u,t)=>{
        const b=tau*u
        const w=r*(.176+.043*sin(4*b+phase))*sin(PI*t)**.35
        const p=o.clone().add(radial(a,r*d*(.22+.46*t),length*t-.045))
        p.x+=aspect*length*t*t
        return [p.add(radial(b,w)),.37+1.12*t,0,.92,t>.84?ivory:skin]
      },true,true)
    }
  }
  // Crusting colonies spread as contiguous patches on the exposed
  // face of each boulder. Reuse its deformation so the bases stay buried.
  const afterSlope=seed
  if(!preview)for(const {p,r,h,s,shelf} of reefFaces){
    const c=pick([0xe5a179,0xc57850,0xe6ceb5,0xb7878d,0xc89864])
    const bearing=.5+rand()*2.2
    for(let i=0;i<(light?22:57);i++){
      const d=sqrt(i/(light?22:57))
      const a=bearing+1.15*d*cos(2.4*i),b=.64+.68*d*sin(2.4*i)
      const q=shelf?shelfPoint(p,r,h,s,a,.52+.31*b):rockPoint(p,r,h,s,a,b)
      const l=.012+.029*rand()
      if(i%5===0)lettuce(q,l*1.72,c)
      else mound(q,l,l*(.48+rand()),c,6)
    }
  }
  seed=afterSlope
  // A continuous carbonate pavement supports both the small chips and
  // the exposed root runners. Use the same height field for animal contact.
  const sand=(x,z)=>Math.min(1,scour(x,z)*(.89+.25*cos(11*x+7*z)+.27*sin(23*z-4*x)))
  function pavement(x,z){
    const fill=sand(x,z)
    const relief=.011*sin(24*x+3*sin(9*z))*cos(31*z-9*x)+.006*sin(65*x+32*z)
    const ripples=.004*sin(47*z+2.6*sin(8*x+z))
    return bed(x,z)+.066+relief*(1-fill)+fill*(.027+ripples)
  }
  const shellSand=new Color(0xe5cc98)
  terrain.grid(light?92:164,light?88:148,new Color(0xbbb487),(u,t)=>{
    const x=12.65+u*5.9,z=t*6.2-4.6
    const edge=Math.min(u,t,1-u,1-t)
    const algae=.64+.24*sin(x*11+3*sin(z*6))+.12*cos(36*z+12*x)
    const fill=sand(x,z)
    const tone=new Color(0x9a995f).lerp(shellSand,fill)
    return [V(x,pavement(x,z)-.23*Math.max(0,1-26*edge),z),algae+.64*fill,0,0,tone]
  },false)
  // The flow scours two shallow channels around the meadow hummocks.
  // Leave stubble in the sheltered pockets between their outside bends.
  function scour(x,z){
    const dx=x-15
    const fork=.05+.72*Math.min(1,Math.max(0,.35-z))
    const offset=dx+.11*sin(5*z+dx*2)
    const gap=Math.min(Math.abs(offset-fork),Math.abs(offset+fork*.86))
    const width=.31+.078*sin(7*x+3*z)+.045*cos(9*z)
    return exp(-((gap/width)**2)-((z+.18)**2)*1.12)
  }
  const gravel=[]
  for(let i=0;i<(light?1400:4000);i++){
    const x=13+rand()*4.6,z=rand()*3.8-2.6
    const q=V(x,pavement(x,z)-.004+rand()*.005-.023*sand(x,z),z)
    const r=.012+rand()**3*.045
    const h=r*(.39+rand()*.61),c=pick([0x988a69,0xbfad80,0x697331,0x776451,0x716548])
    const slab=r>.032&&sin(x*14+z*9)>-.46
    if(h>.019&&Math.abs(x-15)<1.07)gravel.push({x,z,r,top:q.y+h*(slab?.7:1)})
    if(slab)ledge(q,r,h*.78,c)
    else mound(q,r,h,c,6)
  }
  // Short filamentous algae colonise the cracks between larger blades.
  const beforeTurf=seed
  for(let i=0;i<(preview?180:light?670:1800);i++){
    const x=13.45+rand()*3.15,z=rand()*2.2-1.08
    const growth=(.47+.31*sin(x*17+2*cos(z*11))+.22*cos(z*34+9*x))*(1-.83*sand(x,z))
    if(growth<.21)continue
    const c=pick([0x898039,0xb6af46,0x678434,0x4c6030,0x735447])
    for(let k=0;k<6;k++){
      const a=2.4*k+i,l=(.013+.055*rand())*growth
      const q=V(x,pavement(x,z)-.009,z).add(radial(a,.018*rand()))
      grid(1,2,c,(u,t)=>{
        const p=q.clone().add(radial(a,t*t*l*.64,t*l))
        return [p.add(radial(a+1.57,(u-.5)*.011*(1-.82*t))),.42+1.18*t,t*.006]
      },false)
    }
  }
  seed=beforeTurf
  const beforeChips=seed
  for(let i=0;i<(light?380:1000);i++){
    const x=13+rand()*4,z=rand()*3-2
    const l=.018+.072*rand(),a=rand()*tau
    const c=pick([0xccc6a1,0x948166,0xb6b89a,0x737249])
    const q=V(x,pavement(x,z),z)
    const end=q.clone().add(radial(a,l))
    end.y=pavement(end.x,end.z)+.007
    rod(q,end,.012,.008,c,6,1.4)
    if(i%3===0)rod(q.clone().lerp(end,.46),end.clone().add(radial(a+.93,.033,.016)),.009,.006,c)
  }
  seed=beforeChips
  for(let i=0;i<(light?420:940);i++){
    const x=12.8+rand()*6,z=rand()*6-5
    if(Math.hypot(x-15,z-.25)<.45&&rand()<.88)continue
    const o=V(x,bed(x,z)+.04,z)
    // Older shoots trail a short rhizome. Successive nodes alternate
    // left and right with progressively shorter juvenile blade pairs.
    const exposure=scour(x,z)
    if(!preview&&exposure<.5&&z> -1.7&&i%2===0){
      let base=o
      const heading=1.2*sin(x*5+z*2)+i*2.4
      for(let j=1;j<=4;j++){
        const a=heading+.4*sin(j+i),side=j%2?1:-1
        const tip=base.clone().add(radial(a,.066))
        tip.y=pavement(tip.x,tip.z)+.004
        rod(base,tip,.008,.006,new Color(0x887433),5)
        for(let k=0;k<2;k++){
          const b=a+side*(.8+1.6*k)
          const l=(.29-.046*j)*(.78+.18*sin(i+j+k))
          grid(2,6,new Color(k?0x8e9d32:0x708825),(u,t)=>{
            const q=tip.clone().add(radial(b,l*.66*t*t,l*sin(2*t)*.67))
            q.add(radial(b+1.57,(u-.5)*.021*(1-t**6),u===.5?.002:0))
            return [q,.34+1.16*t,l*.23*t*t]
          },false)
        }
        base=tip
      }
    }
    const patchiness=.5+.5*sin(4*x+z*2)*cos(3*z+sin(7*x))
    const shelter=Math.min(1,Math.hypot(x-15,z-.27)*1.5,
      Math.hypot(x-15.56,z+.44)*2,Math.hypot(x-14.36,z+.59)*2)
    const foreground=exp(-((x-14.64)**2)*4-((z-1.04)**2)*8)
    const stretch=1+shelter*shelter*(.68+.21*sin(x*11+z*2))*(1-exposure)*(1-foreground)
    const length=(.085+(.15+rand()*.49)*patchiness)*Math.max(.09,1-1.42*exposure)*stretch
    for(let j=0;j<7;j++){
      const a=rand()*tau,l=Math.min(length*(.47+.53*rand()),.88-.56*foreground),w=.008+rand()*.015
      const c=pick([0x78972b,0x557c1f,0x96a83b,0x33572a])
      // Integrate the midrib by arc length. Older outer blades turn
      // down under their own weight while young inner ones stay upright.
      if(l<.047)continue
      const close=!preview&&!light&&z>-.82&&Math.abs(x-15)<1.9
      const segments=close?24:light?8:14,mid=[o]
      const age=j/6,twist=sin(a*14+z*2)
      for(let k=1;k<=segments;k++){
        const t=(k-.5)/segments,tilt=.12+age*.47+t*t*(.81+1.55*age)+.17*twist
        const heading=a+.53*sin(t*4+z)+.53*t*twist
        const q=mid[k-1].clone().add(radial(heading,l/segments*sin(tilt),l/segments*cos(tilt)))
        q.x+=l/segments*t*(.47+.22*cos(z*6))
        mid.push(q)
      }
      const worn=age>.4&&twist>-.29
      const dry=worn?c.clone().lerp(new Color(0xad5821),.85):c
      const blade=(u,t)=>{
        const k=Math.min(segments-1,Math.floor(t*segments))
        const q=mid[k].clone().lerp(mid[k+1],t*segments-k)
        const split=worn?Math.max(0,1-Math.abs(t-.89)*14)*u*u:0
        const width=w*(.71+.38*sin(PI*t))*(1-(worn?.48:.98)*t**10)
        if(t===1&&worn)q.lerp(mid[segments-1],.54*(.5+.5*cos(13*u+a)))
        const axis=a+PI/2+twist*t*1.6
        const ridge=(1-Math.abs(2*u-1))**4
        const camber=(u-.5)*twist*t+.105*ridge+.08*cos(2*PI*u)
        q.add(radial(axis,width*(u-.5-.32*split),width*camber))
        const flecks=1+.1*sin(t*48+a)+.09*cos(t*26+z)
        return [q,(.19+1.36*t+.29*ridge+.07*cos(6*PI*u))*flecks,l*t*t*(.19+.062*age),0,t>.79+.092*sin(7*u+a)?dry:c]
      }
      grid(close?6:2,segments,c,blade,false)
      // Older leaves carry small calcareous discs. Sample the same
      // curved surface and displacement field as the living ribbon.
      if(age>.42&&l>.26&&sin(a*16+z)>.08&&!preview){
        const shell=new Color(0xdac99a)
        const count=light?3:8
        for(let k=0;k<count;k++){
          const along=.64+.18*sin(5*a+k*2.35)
          const across=.5+.24*cos(k*4+a)
          const span=.11+.087*sin(k*7.9+z)
          grid(7,3,shell,(s,v)=>{
            const b=tau*s
            const [q,,bend]=blade(across+span*cos(b)*v,along+span*w/l*sin(b)*v)
            q.y+=.0006+w*.12*(1-v*v)
            return [q,.68+.46*sin(v*PI),bend,.72]
          })
        }
      }
    }
  }
  const afterGrass=seed
  for(let i=0;i<125;i++){
    const x=13+rand()*4,z=rand()*3-2
    let a=rand()*tau,p=V(x,pavement(x,z),z)
    for(let j=0;j<6;j++){
      a+=rand()-.5
      const q=p.clone().add(radial(a,.064))
      q.y=pavement(q.x,q.z)+.007
      rod(p,q,.005,.004,new Color(0x9a8b43),5)
      const l=.03+.066*rand()
      for(const s of [-1,1]){
        grid(1,4,new Color(0x739336),(u,t)=>[
          q.clone().add(radial(a+s,l*t*t*.71,l*t)).add(radial(a+s+1.57,.013*u*(1-t*t))),
          .47+t,l*t*t*.19],false)
      }
      p=q
    }
  }
  seed=afterGrass
  function star(x,z,r){
    const c=new Color(0xff7429),margin=new Color(0xffcc79)
    const bumps=[]
    const stones=gravel.filter(p=>Math.hypot(p.x-x,p.z-z)<1.3*r+.1)
    // Let each ray bridge small gaps but drape over the larger stones.
    function support(q){
      let y=pavement(q.x,q.z)+.022
      for(const stone of stones){
        const d2=(stone.x-q.x)**2+(stone.z-q.z)**2
        y=Math.max(y,stone.top+.009-.024*d2/(stone.r+.015)**2)
      }
      return y
    }
    // Each arm starts at the same five shared valleys. The back arches
    // above a substrate sampled along the full length of the ray.
    for(let i=0;i<5;i++){
      const a=tau*i/5+x
      const reach=sin(7*x+4*i)
      const length=.99+.146*reach
      const curl=sin(4.29*i+7*z)
      const breadth=.18*cos(3*i+x)
      const sample=(s,t)=>{
        const root=.26*Math.abs(s)
        const along=root*cos(PI/5)*(1-t)+length*t
        // Keep the five shared valleys fixed. The distal arm bends
        // sideways and turns its last plates up independently.
        const width=.26*sin(PI/5)*(1-t)**(.81+reach*.12)*(1+breadth*sin(PI*t)+.024*sin(103*t))
        const side=width*s+.074*sin(4*t+i)*t+.19*curl*t*t*t
        const q=V(x,0,z).add(radial(a,r*along)).add(radial(a+PI/2,r*side))
        const h=.086*(1-t)**.69*sqrt(1-s*s)+.024*(1-t)**3
        q.y=support(q)+r*(h+.056*Math.max(0,curl)*t**7)+.0035*cos(s*5*PI)*(1-t)*sin(PI*t)
        return q
      }
      const rings=light?44:76
      grid(light?16:30,rings,c,(u,t)=>{
        const s=u*2-1
        const rim=1.18+1.23*Math.abs(s)**6
        const rows=cos(5*PI*s+.34*sin(t*24+i))*cos(29*PI*t+sin(s*6))
        const ridge=.5+.5*rows
        const joint=(1-Math.abs(rows))**4*Math.min(1,t*9)
        const enamel=c.clone().lerp(margin,joint*.49)
        return [sample(s,t),rim*(.86+.32*ridge),0,.51,enamel]
      },false)
      for(const side of [-1,1])grid(3,rings,margin,(u,t)=>{
        const q=sample(side,t)
        q.y-=u*.042
        return [q,(1.98-1.77*u)*(.81+.19*cos(103*t))]
      },false)
      // Marginal ossicles form paired chains. Sample the footprint on
      // the ray itself so every plate follows the gravel beneath it.
      for(let row=-1;row<=1;row++){
        const count=row?28:16
        const hue=row?margin:new Color(0xf19a49)
        for(let j=0;j<count;j++){
          // Keep the entire footprint inside the fractional-power ray profile.
          const t=(j+.5)/count
          grid(light?6:9,4,hue,(u,v)=>{
            const a=tau*u,d=sin(PI*v)
            const s=.83*row+(row?.14:.18)*cos(a)*d
            const q=sample(s,t+.44*d*sin(a)/count)
            q.y+=r*(row?.014:.027)*(1-.68*t)*(cos(PI*v)+.25)
            return [q,.57+.88*(1-v)+.23*d,0,.61]
          },true,true)
        }
      }
      for(let j=0;j<175;j++){
        const t=rand()**1.17*.97,s=rand()*2-1
        const q=sample(s,t)
        const size=.004+.011*rand()**2
        bumps.push([q,r*size*(1-t*.6)])
      }
      for(const side of [-1,1])for(let j=1;j<31;j++){
        const t=j/32
        bumps.push([sample(.925*side,t),r*.014*(1-.64*t)])
      }
    }
    for(const [q,w] of bumps)mound(q,w,w*.63,margin,6)
  }
  function squirt(o,r){
    const c=pick([0xa44556,0xcc5736,0x775285])
    const direction=o.x*19+o.z*9,lean=.16+.18*sin(direction)
    const lip=c.clone().lerp(new Color(0xffddb6),.53+.23*rand())
    function pore(origin,h,w,a,tilt,bulb){
      // Turn the wall back down inside the siphon. Four scallops
      // on the exhalant opening and eight on the branchial siphon.
      const ring=(b,t)=>{
        const folds=cos((bulb?8:4)*b+direction)
        const drift=h*tilt*t*t
        const flare=bulb?1+(.53+.33*sin(direction))*sin(PI*t*1.39)-.24*t:1-.26*t
        const width=w*(flare+.28*t**6)*(1+.076*cos(5*b+8*t)+.09*folds*t*t)
        const p=origin.clone().add(radial(a,drift,h*t))
        return p.add(radial(b,width,.095*w*folds*t**5))
      }
      grid(24,12,c,(u,t)=>[ring(tau*u,t),.38+.91*t+.16*cos(u*tau*9),0,-.39])
      const end=origin.clone().add(radial(a,h*tilt,h))
      grid(24,4,lip,(u,t)=>{
        const p=ring(tau*u,1).lerp(end,.41*t)
        p.y-=t*t*w*.94
        return [p,.022+2.32*(1-t)**3]
      })
      grid(24,1,new Color(0x301222),(u,t)=>{
        const p=ring(tau*u,1).lerp(end,.41+.59*t)
        p.y-=w*.94
        return [p,.18]
      })
    }
    pore(o,r*(1.99+.22*cos(direction)),r*.302,direction,lean,true)
    pore(o.clone().addScaledVector(up,r*.94),r*.76,r*.166,direction+2,.63,false)
  }
  for(let i=0;i<80;i++){
    const x=13+rand()*5,z=rand()*3-2
    if(Math.hypot(x-15,z-.25)>.48)squirt(V(x,bed(x,z)+.044,z),.044+rand()*.11)
  }
  star(15,.27,.39)
  star(15.56,-.44,.27)
  star(14.36,-.59,.23)
  // Low folding vase sponges and small clonal tube banks occupy
  // separate patches between the taller, paired ascidian siphons.
  const afterSquirts=seed
  for(let i=0;i<60;i++){
    const x=13+rand()*4,z=rand()*2.75-1.95
    if(Math.hypot(x-15,z-.25)<.52)continue
    const base=V(x,pavement(x,z),z),r=(.056+.087*rand())*(1-.68*scour(x,z))
    if(i%3===0)sponge(base,r,pick([0xb36132,0xc17e34,0x905848]))
    else{
      const c=pick([0x953932,0xb06842,0x915074,0x8c6632])
      grid(24,16,c,(u,t)=>{
        const a=tau*u,y=sin(t*PI)
        const lobes=sin(4*a+3*y+i)+.5*sin(7*a-i)
        const w=r*(.18+.32*y*y+.09*y*lobes+.104*cos(t*PI))
        const q=base.clone().add(radial(a,w,r*y*(.92+.19*lobes)))
        q.x+=r*.34*y*sin(i)
        return [q,t>.5?.14+.7*y**7:.48+y*y,0,-1]
      })
    }
  }
  // Calcified pads grow at the joints of the previous segment.
  // The thinner red algae branch more often along the same current.
  function thallus(origin,extent,red){
    const pigment=pick(red?[0xb34739,0x92334a,0xd66a48]:[0x91a938,0x7b9633,0xb4b84b])
    function joint(base,a,b,length,order){
      const axis=radial(a,sin(b),cos(b))
      const side=radial(a+1.57,1)
      const normal=axis.clone().cross(side)
      const end=base.clone().addScaledVector(axis,length)
      const weight=p=>.18*Math.max(0,p.y-origin.y)
      grid(red?5:8,red?3:6,pigment,(u,t)=>{
        const arc=tau*u
        const w=red?.102-.042*t:.045+.48*sin(PI*t)**.52*(.61+.62*t)
        const q=base.clone().lerp(end,t)
        q.addScaledVector(side,length*w*cos(arc))
        q.addScaledVector(normal,length*((red?w:.059)*sin(arc)+.091*sin(PI*t)))
        return [q,.46+.86*t+.19*cos(arc),weight(q),red?-.27:.43]
      })
      if(!order)return
      joint(end,a+.44,b*.69+.25*rand(),length*.86,order-1)
      if(rand()<.69)joint(end,a-2.27,.45+.64*rand(),length*.74,order-1)
    }
    for(let i=0;i<5;i++)joint(origin,2.4*i+origin.x,.24+.73*rand(),extent*(.61+.39*rand()),red?4:3)
  }
  for(let i=0;i<50;i++){
    const x=13.33+rand()*3.4,z=-1.9+rand()*2.75
    if(scour(x,z)>.47)continue
    const height=(.053+.066*rand())*(1-.73*exp(-((x-15)**2)*12-((z-.77)**2)*21))
    thallus(V(x,pavement(x,z)-.014,z),height,i%3===0)
  }
  seed=afterSquirts
  // Flexible gorgonians fork in a fan. Keep the bend weight continuous
  // through every junction, including the terminal polyp whorls.
  function fan(base,h,c){
    function branch(o,a,l,depth){
      const q=o.clone().add(V(l*sin(a),l*cos(a),l*(rand()-.5)*.51))
      const weight=p=>.26*(p.y-base.y)**2/h
      const curve=t=>o.clone().lerp(q,t).add(V(
        l*.134*sin(a*7+depth)*sin(PI*t),0,l*.07*sin(t*PI)*cos(a)))
      grid(6,6,c,(u,t)=>{
        const p=curve(t),w=l*(.087-.046*t)
        const b=tau*u
        return [p.add(V(w*cos(b)*cos(a),-w*cos(b)*sin(a),w*sin(b))),.72+t*.55,weight(p)]
      })
      if(depth){
        let neighbor
        for(let i=-1;i<=1;i++){
          // Extension follows a shared exposure field. Sheltered branches
          // shorten together, opening scalloped windows in the crown.
          const exposure=sin(21*q.x+13*q.y+base.x)+.46*cos(32*q.y+7*q.z)
          const extension=.675+.089*exposure+.045*sin(i*3.8+a+q.x)
          const angle=.72*a+i*(.45+rand()*.47)+.14*exposure
          const child=branch(q,angle,l*extension,depth-1)
          // Neighbouring branchlets fuse across the fan and leave
          // open windows, with the same displacement at both ends.
          if(neighbor&&depth<=3){
            const left=neighbor(.68+.19*sin(7*a)),right=child(.73)
            const axis=right.clone().sub(left).normalize()
            const z=axis.clone().cross(up).normalize(),side=z.clone().cross(axis)
            grid(5,4,c,(u,t)=>{
              const p=left.clone().lerp(right,t)
              p.y+=l*.11*sin(PI*t)
              const w=l*(.023+.019*cos(PI*t)**2)
              p.addScaledVector(side,w*cos(u*tau)).addScaledVector(z,w*sin(u*tau))
              return [p,1.3,weight(p),.83]
            })
          }
          neighbor=child
        }
      }else{
        grid(16,3,new Color(0xffcb96),(u,t)=>{
          const w=.003+t*(.005+.004*cos(8*tau*u))
          return [q.clone().add(radial(tau*u,w,.013*t+.004*t*cos(8*tau*u))),.65+t,weight(q)]
        })
      }
      return curve
    }
    for(let i=-1;i<=1;i++)branch(base,.62*i+.08,h*(.36+.057*sin(4*base.x+2*i)),light?3:4)
  }
  fan(V(5.43,.44,.47),.55,new Color(0xf54471))
  fan(V(4.41,.4,.37),.42,new Color(0xf0783c))
  flower(V(4.84,.49,.93),.139,new Color(0x9fe0a2),false)
  for(let i=0;i<1800;i++){
    const x=rand()*18-2,z=rand()*3-2
    const o=V(x,bed(x,z)+rand()*.18,z)
    const c=pick(earth)
    for(let j=0;j<6;j++){
      const a=j*2.4,l=.05+.09*rand()
      grid(1,2,c,(u,t)=>[o.clone().add(radial(a,l*t*.6,l*t)).add(radial(a+1.57,.013*u*(1-t*t))),.24+1.42*t,.018*t],false)
    }
  }
  function crown(o,r){
    const skin=new Color(0x466775),spine=new Color(0x517582)
    const collar=new Color(0x85beb1),point=new Color(0xe4c599)
    const previous=seed
    // A low aboral shield bridges the rays. The central field bears
    // short papillae and scattered spines rather than full arm rows.
    const shield=(a,d)=>o.clone().add(radial(a,r*d,
      r*(.422-.68*d*d+.012*sin(17*a)*d+.009*cos(54*d+3*sin(a*7)))))
    grid(68,18,new Color(0x995134),(u,t)=>[
      shield(tau*u,t*.53),.73+.24*sin(17*tau*u+4*t)+.21*cos(58*t),0,-.8])
    for(let i=0;i<(light?94:275);i++){
      const a=i*2.39996,d=.43*sqrt(rand()),q=shield(a,d)
      const w=r*(.011+.018*rand())
      mound(q,w,w*.88,pick([0xa35530,0xd78a56,0x67998f]),6)
      if(i%4===0){
        const end=q.clone().add(radial(a,d*.22*r,r*(.063+.12*rand())))
        rod(q,end,w*.69,.0005,spine,6,1.46)
      }
    }
    // A band of longer primary spines fans out from the shield.
    // Short subsidiary spines fill the gaps at their bases.
    const ranks=light?3:5
    for(let j=0;j<ranks;j++)for(let i=0;i<34;i++){
      const a=tau*(i+.48*j+.15*sin(i*7+j))/34
      const d=.082+.37*(j+.22*sin(i*3))/(ranks-1)
      const p=shield(a,d)
      const bend=.42*cos(a*8+j)
      const length=r*(.18+.099*sin(6*a+j)+.11*d)
      const axis=radial(a+bend,d*1.52,1).normalize()
      const side=axis.clone().cross(up).normalize(),other=axis.clone().cross(side)
      grid(light?5:7,6,spine,(u,t)=>{
        const w=r*(.014+.014*exp(-190*(t-.15)**2))*(1-.98*t)
        const q=p.clone().addScaledVector(axis,length*t-.005)
        q.addScaledVector(side,w*cos(u*tau)+bend*t*t*.024)
        q.addScaledVector(other,w*sin(u*tau))
        return [q,.76+1.23*t,0,-.17,t<.18?collar:t===1?point:spine]
      })
    }
    seed=previous
    for(let i=0;i<17;i++){
      const a=i*tau/17+.048*sin(i*11),l=r*(.72+.35*rand())
      function ray(t,b,scale=1){
        const w=r*(.139-.115*t*t)*scale
        const heading=a+.126*sin(5*t+i)
        const center=o.clone().add(radial(heading,t*l,r*(.195-.37*t*t+.052*sin(i+t*7))))
        return center.add(radial(heading+PI/2,w*sin(b),w*cos(b)))
      }
      grid(14,22,skin,(u,t)=>{
        const b=tau*u
        return [ray(t,b),.76+.15*cos(b*5)+.22*sin(48*t+i)]
      })
      for(let j=1;j<=12;j++){
        const t=.35+.65*j/12
        const count=light?3:5
        for(let k=0;k<count;k++){
          const side=(k+.68*rand())/count*2-1
          const base=ray(t-.055*rand(),side*1.4,.86)
          const lean=sin(9*i+3*k+4*j)
          const dir=radial(a+side*1.8+rand()-.5+.38*lean,
            .24+t*.74+.22*lean,1.04-.62*Math.abs(side)).normalize()
          const len=r*(.118+.242*rand())*(1-.39*t*t)*(.86+.19*cos(2*i))
          const axis=dir.clone().cross(up).normalize(),cross=axis.clone().cross(dir)
          const c=rand()<.26?new Color(0xb8653c):spine
          // A fluted dermal collar grips a narrower tapering shaft.
          // Concentrate samples at the shoulder of the socket.
          grid(light?5:7,light?5:8,c,(u,t)=>{
            const v=t*t
            const cuff=exp(-((v-.08)**2)*205)
            const width=r*.014*(1-v*.99)*(1+.98*cuff+.13*cos(3*u*tau+j))
            const h=base.clone().addScaledVector(dir,len*v)
            h.addScaledVector(axis,width*cos(tau*u)+.009*v*v*sin(j+a))
            h.addScaledVector(cross,width*sin(tau*u)+.006*v*v*lean)
            const tone=v<.1?collar:v>.92&&lean>.15?point:c
            return [h,.58+.93*cuff+v*1.42,0,-.17,tone]
          })
        }
      }
    }
    seed=previous
  }
  const feedingSite=seed
  function spur(u,t){
    const a=tau*u,d=t*(.96+.12*sin(5*a))
    const x=d*cos(a),z=.22+d*sin(a)
    const y=.3-.46*d*d+.04*t*sin(11*a+3*t)+.019*sin(43*x)*cos(51*z)
    return V(x,y,z)
  }
  grid(108,40,new Color(0x756449),(u,t)=>[spur(u,t),.69+.22*sin(t*39),0,.87])
  for(let i=0;i<(light?340:930);i++){
    const u=rand(),t=.26+.68*rand()
    const q=spur(u,t),l=.02+rand()*.044
    const c=pick([0xdf9451,0x538775,0x5b575c,0x787653])
    const tip=q.clone().add(radial(tau*u,.43*l,l))
    rod(q,tip,.012,.008,c,5)
    mound(tip,.009,.009,c,6)
  }
  for(let i=0;i<32;i++){
    const a=2.4*i,r=.22+.57*sqrt(i/32)
    const q=V(0,.085,.22).add(radial(a,r,.14-r*.22))
    const c=pick([0x99805b,0x597c67,0x81764a,0x8c766a])
    mound(q,.14,.065,c,10)
    if(i>10&&q.z>.12)antler(q,.12+rand()*.106,c.clone().lerp(new Color(0xa6e1d3),.39))
  }
  // Advancing feeding front. Newly exposed skeleton has short
  // broken cups, with patches of living tissue on the distal fingers.
  for(let i=0;i<42;i++){
    const a=1.55+1.21*cos(i*2.4)
    const radius=.46+.32*rand()
    const pale=pick([0xc3e6dc,0xd3ddd3,0xaccacc])
    const living=pick([0x5b9983,0x8c8549,0x926056])
    const extent=.07+.14*rand()
    for(let j=0;j<(light?5:10);j++){
      const b=j*2.4+i,spread=sqrt(j/10)
      const length=extent*(1-.41*spread)*(.68+.49*rand())
      const w=.009+.012*rand()
      const origin=spur((a+.12*spread*cos(b))/tau,radius+.071*spread*sin(b))
      origin.y-=.019
      const dead=Math.hypot(origin.x-.02,origin.y-.31,origin.z-.25)<.575+.05*sin(i)
      const end=origin.clone().add(radial(b,length*spread*.83,length))
      grid(7,7,living,(u,t)=>{
        const cup=t===1
        const reach=cup?.76:t
        const q=origin.clone().lerp(end,reach)
        q.y+=.018*sin(t*PI)
        const r=w*(cup?.33:1-.23*t+.12*cos(5*tau*u+4*t))
        return [q.add(radial(tau*u,r)),cup?.31:.51+.54*t,0,.65,dead||t>.84?pale:living]
      })
    }
  }
  seed=feedingSite
  mound(V(0,.02,.22),.36,.23,pick(earth),32)
  crown(V(.02,.31,.25),.46)
  crown(V(-.69,.36,-.17),.37)
  // Budding corallites follow the dome rather than the horizontal bed.
  for(const {p,r,base} of colonies){
    const c=base.clone().lerp(pick(rose),.49)
    const n=light?38:94
    for(let i=0;i<n;i++){
      const cluster=Math.floor(i/5)
      const bearing=cluster*2.39996+p.x
      const a=bearing+.22*sin(2.4*i+p.z)
      const b=1.42*sqrt((cluster+.5)/Math.ceil(n/5))+.14*cos(2.4*i)
      const l=r*(.062+.143*rand()),w=r*(.073+.102*rand())
      const axis=radial(a,sin(b),cos(b))
      const q=p.clone().add(radial(a,r*sin(b),r*.75*cos(b)))
      const side=radial(a+1.57,1),cross=side.clone().cross(axis)
      const phase=tau*rand(),gain=.86+.37*rand()
      if(preview&&i%5)continue
      grid(7,5,c,(v,t)=>{
        const angle=v*tau
        const flute=sin(3*angle+phase)
        const reach=w*(.65+.32*t+.18*flute*t)*(t===1?.06:1)
        const lip=t===1?.48:t+.093*flute*t
        const bud=q.clone().addScaledVector(axis,l*lip-r*.13*(1-t))
        bud.addScaledVector(side,t*w*.39*cos(phase))
        bud.addScaledVector(side,reach*cos(angle)).addScaledVector(cross,reach*sin(angle))
        return [bud,t===1?.18:gain*(.37+1.62*t*t),0,.92]
      })
    }
  }
  // A buttressed limestone knoll ties the foreground colonies together.
  // Place overlapping shelves around its flanks, leaving the summit exposed.
  const resume=seed
  const shoulder=(a,t)=>{
    const bulge=1+.088*sin(5*a+3*t)+.06*cos(8*a-6*t)+.03*sin(14*a+t)
    const r=(1.03-.35*t-.47*t**4)*bulge
    return V(5+r*cos(a)-.17*t,.12+.85*t+.048*sin(6*a+t),.04+.9*r*sin(a))
  }
  grid(96,36,new Color(0x93585b),(u,t)=>[shoulder(tau*u,t),.25+.43*t,0,1])
  // Crusts advance sideways below the table. Follow the limestone
  // tangent and turn the free margin outward like a small bracket.
  for(let i=0;i<78;i++){
    const a=.39+2.17*(i*.618%1),t=.706+.272*(i*.473%1)
    if(a>1.16&&a<1.53)continue
    const c=new Color([0xac6752,0xae804e,0x986878,0x75663a][i%4])
    const lip=c.clone().lerp(new Color(0xf1c497),.46)
    grid(light?16:28,6,c,(u,v)=>{
      const b=u*tau,d=sin(PI*v)
      const reach=d*(1+.17*sin(5*b+i)+.1*cos(9*b-i))
      const angle=a+.157*reach*cos(b)
      const level=Math.min(1,t+.052*reach*sin(b))
      const q=shoulder(angle,level)
      const projection=.025+.047*cos(PI*v)+.034*d*d+.012*sin(i+b*4)*d
      q.add(radial(angle,projection,projection*.83+.009*d*sin(b+i)))
      return [q,.57+.61*d+.15*cos(17*d+i),0,.87,v===.5?lip:c]
    })
  }
  for(let i=0;i<64;i++){
    const a=rand()*PI,t=.07+rand()*.84
    const q=shoulder(a,t)
    if(t>.55&&a>1.17&&a<2.1)continue
    if(i%4===0)plates(q,.085+rand()*.17,pick(rose))
    else if(i%5===0)antler(q,.08+rand()*.11,pick(rose))
    else mound(q,.06+rand()*.12,.07+rand()*.08,pick(earth),14)
  }
  plates(V(4.61,.91,.06),.35,new Color(0xe4a476))
  antler(V(4.85,.88,-.03),.29,new Color(0xbfae88))
  fan(V(5.11,.82,-.12),.51,new Color(0xce6258))
  sponge(V(5.35,.49,.93),.153,new Color(0xec6630))
  // Encrusting zooids grow in adjoining patches along the local tangent.
  // Sink each base into the knoll and open the oral disc towards the light.
  const beforeZooids=seed
  for(let j=0;j<21;j++){
    const a=1.11+.23*(j%3)+.044*sin(j),height=.39+.082*Math.floor(j/3)
    const c=pick([0x957283,0x765460,0x95513a,0xd66a48,0xb88570,0x8065a1])
    const count=preview?7:light?17:44
    for(let i=0;i<count;i++){
      const radius=.127*sqrt((i+.5)/count)*(1+.17*sin(5*i+2*j))
      const u=a+cos(i*2.4)*radius*1.52,v=height+sin(i*2.4)*radius*.76
      const center=shoulder(u,v)
      const tangent=shoulder(u+.001,v).sub(center).normalize()
      const axis=shoulder(u,v+.001).sub(center).cross(tangent).normalize()
      const bitangent=tangent.clone().cross(axis)
      const r=(.006+rand()*.008)*(light?1.43:1)
      const lobes=5+(i+j)%4
      const contracted=.65+.35*sin(i*8.13+j)
      const phase=tau*sin(i*3.411+j)
      const tone=c.clone().lerp(new Color(0xe59a57),.22*contracted)
      // Vary the aperture and rim depth separately. Neighbouring oral
      // discs can close while their basal tissue stays fused to the rock.
      grid(light?10:lobes*3,6,tone,(s,t)=>{
        const b=tau*s,disc=t>.55
        const petal=(.5+.5*cos(lobes*b+phase))**2
        const fringe=disc?petal*contracted:0
        const reach=r*((disc?1.12-.94*(t-.55):3.2*t-.62)*contracted+.31*fringe)
        const w=r*(t===1?.06:(1+.11*sin(3*b+phase))*(disc?.45+.22*contracted+.61*fringe:1.04))
        const q=center.clone().addScaledVector(axis,reach)
        q.addScaledVector(tangent,cos(b)*w).addScaledVector(bitangent,sin(b)*w)
        return [q,t===1?.06:disc?.85+1.6*fringe:.45+t,0,.4]
      })
    }
  }
  seed=beforeZooids
  // Cracks around the foot catch broken branches. Small attached colonies
  // spread over this rubble in bands before they reach the main ledges.
  for(let i=0;i<240;i++){
    const a=rand()*PI,t=rand()**2*.48
    const q=shoulder(a,t).add(radial(a,.04+.21*rand(),-.05))
    const r=.027+.094*rand()
    if(i%11===0)flower(q,r,pick(rose),true)
    else if(i%3===0)lettuce(q,r,pick(rose))
    else mound(q,r,r*.79,pick(earth),10)
  }
  if(!preview)for(const {p,r,h,s} of boulders){
    const c=pick([0x957444,0x985446,0x848538,0xb67e69])
    for(let i=0;i<(light?22:64);i++){
      const a=rand()*PI,b=rand()*1.5
      const q=rockPoint(p,r,h,s,a,b)
      const w=.007+rand()*.026
      if(i%4===0)lettuce(q,w*2.24,c)
      else mound(q,w,w*.87,c,6)
    }
  }
  // Conform the entire patch to the host. Sand collects on the flatter
  // upper slopes, while the sides carry lobed coralline crusts.
  function veneer(surface,a,b,width,height,sand){
    const c=pick(sand?[0xd6bf93,0xc0ad80]:[0xad635d,0xaf7963,0x93904a,0x8d5060])
    const phase=tau*rand()
    function patchPoint(u,t){
      const d=t*(1+.19*sin(4*u+phase)+.12*sin(7*u-phase))
      return surface(a+cos(u)*width*d,b+sin(u)*height*d)
    }
    grid(18,4,c,(u,t)=>{
      const q=patchPoint(u*tau,t)
      q.y+=.004+.015*(1-t*t)+.004*sin(5*tau*u+phase)*t
      return [q,.76+.42*t+.16*cos(17*t+phase),0,sand?0:.89]
    })
    for(let i=0;i<(light?4:11);i++){
      const u=i*2.4,q=patchPoint(u,.5+.51*rand())
      if(sand&&i%3===0){
        const end=patchPoint(u+.59,.76)
        q.y+=.014
        end.y+=.013
        rod(q,end,.008,.006,new Color(0xe0cda0),5)
      }else{
        const w=.007+.018*rand()
        mound(q,w,w*(sand?.57:1.13),c,6)
      }
    }
  }
  if(!preview)for(const {p,r,h,s} of outcrops){
    const surface=(a,b)=>rockPoint(p,r,h,s,a,b)
    for(let i=0;i<5;i++)veneer(surface,.23+i*.61,.41+.65*rand(),.48,.29,i===2)
    veneer(surface,rand()*PI,1.18,.81,.24,true)
  }
  for(let i=0;i<24;i++)veneer(shoulder,1.77+.9*rand(),.39+.54*rand(),.21,.074,i%5===0)
  if(!preview)for(const {o,r,h,s} of shelves){
    const surface=(a,t)=>shelfPoint(o,r,h,s,a,Math.min(1,Math.max(0,t)))
    veneer(surface,s,.898,2.4,.075,true)
    for(let i=0;i<4;i++){
      const bearing=(i+.28+.4*rand())*PI/4
      veneer(surface,bearing,.71+.09*rand(),.45,.124,i===1)
      if(i%2===0)lettuce(surface(bearing,.79),r*.36,pick(rose))
    }
  }
  seed=resume
  const lightField=new Uint8Array(512*320*4)
  const clearance=finish(mat,true,group,lightField,focus!==null)
  return {leaves,shelters,lightField,clearance,swimSeed:seed}
}

export function createReefLife({seed=423,light=false,preview=false,initial=null,focus=initial?.focus??null}={}){
  const group=new Group(),time=uniform(0),reveal=uniform(focus===null?1:0)
  const mat=tissue(time,light,uniform(focus??0),reveal)
  const sky=new MeshBasicNodeMaterial({side:BackSide})
  const skyRay=positionWorld.sub(cameraPosition)
  sky.colorNode=waterColour(skyRay)
    .add(scatter(skyRay,time))
  group.add(new Mesh(new SphereGeometry(32,32,16),sky))
  const habitat=initial??growHabitat(seed,light,preview,focus,group,mat)
  const {leaves,shelters,lightField,clearance,swimSeed}=habitat
  const canopySize=512
  seed=swimSeed
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pick=list=>new Color(list[Math.floor(rand()*list.length)])
  const foliage=new DataTexture(leaves,canopySize,canopySize)
  foliage.magFilter=LinearFilter
  foliage.minFilter=LinearMipmapLinearFilter
  foliage.generateMipmaps=true
  foliage.needsUpdate=true
  const surface=patch()
  surface.grid(light?152:320,light?108:220,new Color(),(u,t)=>[V(u*26-5,2.14,t*16-10)],false)
  const film=new MeshBasicNodeMaterial({side:DoubleSide,transparent:true,depthWrite:false})
  const p=positionLocal
  // Match the near eye to the long wave. Suppress unresolved slopes
  // before projection, where a small angular error spans many pixels.
  const swellAt=q=>q.x.mul(2.7).add(q.z.mul(1.9)).add(time.mul(.93))
  const chopAt=q=>q.z.mul(8.6).sub(q.x.mul(4.2)).sub(time.mul(1.47))
  film.positionNode=p.add(vec3(0,swellAt(p).sin().mul(.022).add(chopAt(p).sin().mul(.004)),0))
  const w=positionWorld,eye=w.sub(cameraPosition).normalize()
  const footprint=dFdx(w).length().max(dFdy(w).length())
  const swell=swellAt(w).cos().mul(.022).mul(footprint.smoothstep(.08,.38).oneMinus())
  const chop=chopAt(w).cos().mul(.004).mul(footprint.smoothstep(.016,.14).oneMinus())
  const slopeX=swell.mul(2.7).sub(chop.mul(4.2))
  const slopeZ=swell.mul(1.9).add(chop.mul(8.6))
  const n=vec3(slopeX.negate(),1,slopeZ.negate()).normalize()
  const reflection=eye.reflect(n)
  const facing=eye.dot(n).abs()
  const escape=eye.refract(n.negate(),1.333)
  const crossing=w.xz.add(escape.xz.mul(w.y.negate().add(3.46)).div(escape.y.max(.14)))
  const coord=crossing.sub(vec2(3,-8)).div(12.8)
  const canopy=texture(foliage,coord)
  const cover=coord.sub(.5).abs().x.max(coord.sub(.5).abs().y).smoothstep(.41,.5).oneMinus()
  // Refracted elevation spans the whole sky inside Snell's window.
  // Limit radiance before display so the horizon retains colour.
  const elevation=escape.y.max(0)
  const sunward=escape.dot(vec3(.32,.89,.31).normalize()).max(0)
  const skyLight=mix(vec3(.57,.86,.92),vec3(.079,.4,.79),elevation.sqrt())
    .add(vec3(1,.92,.72).mul(sunward.pow(23).mul(.51).add(sunward.pow(850).mul(1.7))))
  const daylight=mix(skyLight,vec3(.08,.27,.046).mul(canopy.g.add(.25)),canopy.r.mul(cover))
    .mul(vec3(.21,.068,.035).mul(w.sub(cameraPosition).length()).negate().exp())
  // Fresnel reflectance for unpolarised light leaving water. Beyond
  // the critical angle the transmitted cosine vanishes.
  const transmitted=facing.mul(facing).sub(1).mul(1.333**2).add(1).max(0).sqrt()
  const rs=facing.mul(1.333).sub(transmitted).div(facing.mul(1.333).add(transmitted).max(.001))
  const rp=facing.sub(transmitted.mul(1.333)).div(facing.add(transmitted.mul(1.333)).max(.001))
  const window=rs.mul(rs).add(rp.mul(rp)).mul(.5).oneMinus()
    .mul(facing.smoothstep(Math.sqrt(1-1/1.333**2),.695))
  const tint=mix(vec3(.002,.045,.073),vec3(.035,.36,.41),reflection.y.add(.33).clamp())
  // A virtual eye above the interface sees the submerged reef, including
  // objects outside the main camera frustum. The reflector faces down.
  const reflected=reflector({resolutionScale:light?.35:.64,generateMipmaps:true,bounces:false})
  reflected.target.rotation.x=PI/2
  reflected.target.position.y=2.14
  reflected.target.updateMatrixWorld()
  // Undo the plane reflection before projecting the perturbed ray. Only
  // apply the angular difference from a flat interface, retaining parallax.
  const perturbed=reflection.mul(vec3(1,-1,1))
  const projected=cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(perturbed,0)))
  const uv=projected.xy.div(projected.w.max(.001)).mul(-.5).add(.5)
  const coords=mix(screenUV.flipX(),uv,.39)
  const valid=coords.sub(.5).abs().x.max(coords.sub(.5).abs().y).smoothstep(.456,.5).oneMinus()
  const pixels=coords.mul(screenSize)
  reflected.uvNode=coords.clamp()
  reflected.levelNode=dFdx(pixels).length().max(dFdy(pixels).length()).max(1).log2().add(.65)
  const mirror=mix(tint,reflected.rgb.mul(vec3(.43,.64,.74)).add(tint.mul(.19)),valid)
  film.colorNode=mix(mirror,daylight,window)
  film.forceSinglePass=true
  film.opacityNode=w.sub(cameraPosition).length().smoothstep(4,9).oneMinus()
  group.add(surface.finish(film,false))
  const fishShadow=new DataTexture(lightField,512,320)
  fishShadow.minFilter=fishShadow.magFilter=LinearFilter
  fishShadow.needsUpdate=true
  const plankton=patch()
  for(let i=0;i<(light?850:2400);i++){
    const o=V(rand()*21-3,rand()*2.2,rand()*6-4)
    const r=.0008+rand()*.0025
    plankton.grid(1,1,new Color(),(u,t)=>[o.clone().add(V(r*u,r*t,0))],false)
  }
  const motes=new MeshBasicNodeMaterial({side:DoubleSide,transparent:true,depthWrite:false})
  motes.positionNode=p.add(vec3(p.z.mul(5).add(time.mul(.6)).sin().mul(.17),
    p.x.mul(4).add(time.mul(.86)).cos().mul(.056),time.mul(.53).sin().mul(.08)))
  motes.colorNode=vec3(.69,.97,1)
  const range=positionWorld.sub(cameraPosition).length()
  motes.opacityNode=range.mul(-.51).exp().mul(.62).mul(range.smoothstep(.22,.68))
  group.add(plankton.finish(motes,false))
  const schools=[]
  const scales=new MeshBasicNodeMaterial({side:DoubleSide})
  const tail=attribute('lateral','vec3')
  const wave=positionGeometry.x.mul(6).add(time.mul(attribute('cadence','float'))).add(attribute('phase','float')).sin()
  scales.positionNode=positionLocal.add(tail.mul(wave).mul(attribute('bend','float')))
  // Scale flashes track the sun/view bisector as the fish banks.
  const sight=cameraPosition.sub(positionWorld).normalize()
  const halfLight=sight.add(vec3(.32,.89,.31).normalize()).normalize()
  const glint=normalWorld.dot(halfLight).max(0)
  const sheen=glint.pow(8).mul(.34).add(glint.pow(38).mul(1.58))
  const silver=attribute('pigment','vec3').mul(attribute('tint','vec3')).mul(normalWorld.y.mul(.36).add(.71))
    .add(vec3(.54,.77,.91).mul(sheen))
  const sunUV=positionWorld.xz.sub(vec2(.36,.35).mul(positionWorld.y))
    .add(vec2(8,13)).div(vec2(32,20))
  const blocked=texture(fishShadow,sunUV).mul(4).sub(1).sub(positionWorld.y)
    .smoothstep(.012,.14).dot(vec4(.25,.25,.25,.25))
  const distance=positionWorld.sub(cameraPosition).length()
  const transmission=vec3(.16,.038,.019).mul(distance).negate().exp()
  const lit=silver.mul(mix(vec3(1.13,1.04,1),vec3(.23,.36,.48),blocked)).mul(transmission)
  scales.colorNode=mix(lit,vec3(.004,.16,.25),
    distance.mul(.087).clamp())
  function fishShape(species,adult){
      const fish=patch(),origin=V(0,0,0),l=1,c=new Color()
      const banner=species===0,anthias=species===1
      const depth=banner?.236:anthias?.145:.108
      const flankColor=new Color(0xffe691),mask=new Color(0x12223c)
      fish.grid(adult?44:14,adult?72:32,c,(u,t)=>{
        const w=depth*sin(PI*t)**(banner?.91:.71)*(.57+t)
        const q=origin.clone().add(V(l*(t-.5),w*cos(tau*u),w*.44*sin(tau*u)))
        const stripe=t+.077*cos(tau*u)
        const bar=banner&&(Math.abs(stripe-.42)<.066||Math.abs(stripe-.76)<.057)
        const pigment=bar?mask:banner&&t<.3?flankColor:c
        const scale=adult?.089*cos(32*tau*u+2*sin(91*t))+.076*cos(178*t+2*sin(21*tau*u)):0
        const flank=.79-.46*cos(tau*u)+.21*sin(t*PI)+scale
          +.37*exp(-((cos(tau*u)-.12)**2)*44)
        return [q,flank,l*.19*(1-t)**2,0,pigment]
      })
      fish.grid(adult?26:6,4,c,(u,t)=>{
        const fork=Math.abs(2*u-1)
        const q=origin.clone().add(V(-l*(.43+(.135+(anthias?.25:banner?.052:.152)*fork)*t),l*(u-.5)*(.055+.32*t),0))
        return [q,adult?.75+.19*cos(26*u*PI)+.37*t:.56+.58*fork,l*(.167+.093*t),0,adult?flankColor:c]
      },false)
      if(adult){
        // Fin rays fan out from the back and belly. The anterior dorsal
        // spine extends aft in a narrow pennant.
        for(const sign of [-1,1])fish.grid(42,5,flankColor,(u,t)=>{
          const x=.74-.61*u
          const root=depth*sin(PI*x)**.91*(.57+x)
          const sail=sign>0?exp(-96*(u-.29)**2):0
          const height=.108*sin(PI*u)+.134*sail
          const q=V(x-.5-t*(.13+.34*sail),sign*(root*.8+t*height),.028*t*sin(PI*u))
          return [q,.54+.21*cos(42*PI*u)+.49*t,.19*(1-x)**2+.08*sail*t,0,sail>.31?c:flankColor]
        },false)
      }else fish.grid(6,1,c,(u,t)=>{
        const q=origin.clone().add(V(l*(.17-.48*u-.08*t),l*(depth*.73+(banner?.205:.071)*t)*sin(u*PI),0))
        return [q,.6,l*.05*u]
      },false)
      for(const side of [-1,1]){
        fish.grid(adult?16:5,3,c,(u,t)=>{
          const spread=sin(PI*u)*t
          const q=V(.19-.095*u-.18*spread,-.034-(adult?.24*u:.083)*spread,side*((adult?.094:.064)+.096*spread))
          return [q,adult?.47+.25*cos(16*PI*u)+.33*u:.38+.39*u,.021+.039*t,0,adult?flankColor:c]
        },false)
        if(adult){
          for(let j=0;j<3;j++){
            const size=[.046,.031,.009][j]
            const tint=new Color([0xd8852b,0x080e17,0xf5ffff][j])
            fish.grid(16,6,tint,(u,t)=>[
              V(.319+size*cos(tau*u)*sin(PI*t)+.012*(j===2),
                .038+size*sin(tau*u)*sin(PI*t)+.013*(j===2),
                side*(.082+.013*j+size*.36*cos(PI*t))),1.12,0])
          }
        }else fish.grid(6,4,new Color(0x101419),(u,t)=>[origin.clone().add(V(l*(.34+.035*cos(u*tau)*sin(PI*t)),l*(.033+.035*sin(u*tau)*sin(PI*t)),side*l*(.056+.03*cos(PI*t)))),1,0])
      }
      return fish.finish(scales,false).geometry
  }
  // Clear lanes around the root stands. Followers take different paths
  // through the turns, with velocity evaluated at their own travel time.
  // Stagger the overlapping turns in depth. Allow for the outermost
  // swimmer at 1.19 times the lane radius and the longer solitary fish.
  const lanes=[
    [0,.9,-1.7,1.66,.86],[2.65,.82,-3.72,1.48,.48],[5,1.24,-2.13,1.16,.46],
    [7.59,1.19,.47,.77,.26],[11.74,1.13,.14,.67,.39],[15,.69,-.74,1.28,.6],
    [5,1.385,-.5,2.4,.63],[0,0,0,0,0]
  ]
  const pose=new Object3D()
  for(let k=0;k<lanes.length;k++){
    const solitary=k===6,fry=k===7
    const species=solitary?0:fry?2:k%2?1:k===0?0:2
    const count=solitary?1:fry?shelters.length:light?13:27,geo=fishShape(species,solitary)
    const mesh=new InstancedMesh(geo,scales,count)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled=false
    const lateral=new InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage)
    const tint=new InstancedBufferAttribute(new Float32Array(count*3),3)
    const cadence=new InstancedBufferAttribute(new Float32Array(count),1)
    geo.setAttribute('cadence',cadence)
    const phase=new InstancedBufferAttribute(new Float32Array(count),1)
    geo.setAttribute('lateral',lateral)
    geo.setAttribute('tint',tint)
    geo.setAttribute('phase',phase)
    const members=[]
    for(let i=0;i<count;i++){
      const c=pick(species===0?[0xffedac,0xe6ecdb]:species===1?[0xffbf21,0xff9832]:[0x72d9ed,0x68adcc])
      if(fry)c.setHex(i%3?0xffad29:0x5afaff)
      tint.setXYZ(i,c.r,c.g,c.b)
      phase.setX(i,tau*rand())
      cadence.setX(i,(species===0?12:species===1?21:17)+2*sin(i*7))
      members.push({length:.082+.086*rand(),delay:(i/count-.5)*1.32+.14*sin(i*1.73+k),
        offset:rand()*.33-.165,radius:.73+.42*rand(),beat:rand()*tau})
    }
    group.add(mesh)
    if(solitary){
      Object.assign(members[0],{length:.325,delay:0,offset:0,radius:1})
      cadence.setX(0,8.6)
    }
    if(!fry&&!solitary){
      spreadShoal(lanes[k],members)
      // Pack the long axis more tightly than the vertical ranks so a
      // banking turn reads as one school without collapsing its layers.
      for(const f of members){
        // Gather around a curved centre line. The tail of the school
        // trails deeper into the turn while leaders occupy the inside.
        const rank=f.delay
        const flank=f.radius-.97
        f.delay=.43*rank+.043*sin(3*f.beat)
        f.offset=.55*f.offset+.068*sin(3.1*rank+k)+.14*flank
        f.radius=Math.min(1.18,.92+.78*flank+.18*rank*rank-.091*rank)
      }
    }
    if(!initial&&!fry){
      // The meadow clearance already includes the full sweep of each
      // ribbon. Smaller fish can stay closer to that moving canopy.
      const bottom=k===5?(x,z)=>clearance(x,z)-.114:clearance
      planShoal(lanes[k],members,bottom)
    }
    schools.push({mesh,lateral,members})
  }
  // Only terrain and baked clearance profiles need to cross a worker
  // boundary. Materials, clocks and animated instance buffers stay live.
  function detail(){
    const tiles=group.children.filter(mesh=>mesh.material===mat)
    const attributes={}
    for(const [name,attr] of Object.entries(tiles[0].geometry.attributes)){
      attributes[name]={array:attr.array,itemSize:attr.itemSize}
    }
    const sections=tiles.map(({geometry:g})=>({
      indices:g.index.array,center:g.boundingSphere.center.toArray(),radius:g.boundingSphere.radius
    }))
    return {attributes,sections,lanes,lightField,focus,leaves,shelters,swimSeed,profiles:schools.map(s=>s.members.map(f=>f.climb))}
  }
  function refine(data,blend=false){
    focus=data.focus
    if(!blend)reveal.value=1
    lightField.set(data.lightField)
    fishShadow.needsUpdate=true
    const attrs={}
    for(const [name,attr] of Object.entries(data.attributes)){
      attrs[name]=new BufferAttribute(attr.array,attr.itemSize)
    }
    for(const mesh of group.children.slice())if(mesh.material===mat){
      group.remove(mesh)
      mesh.geometry.dispose()
    }
    for(const {indices,center,radius} of data.sections){
      const g=new BufferGeometry()
      for(const name in attrs)g.setAttribute(name,attrs[name])
      g.setIndex(new BufferAttribute(indices,1))
      g.boundingSphere=new Sphere(new Vector3().fromArray(center),radius)
      group.add(new Mesh(g,mat))
    }
    schools.forEach((s,i)=>{
      lanes[i]=data.lanes[i]
      s.members.forEach((f,j)=>{f.climb=data.profiles[i][j]})
    })
  }
  if(initial)refine(initial,true)
  return {group,detail,refine,reveal(amount){reveal.value=Math.max(0,Math.min(1,amount))},update(seconds){time.value=seconds
    for(let i=0;i<schools.length;i++){
      const school=schools[i],lane=lanes[i],speed=i===6?.19:.31+.032*i
      if(i===7){
        // Juveniles dart above the branch then fold back behind its tip.
        for(let j=0;j<shelters.length;j++){
          const {tip,a,w}=shelters[j],length=.033+.014*sin(j*3.1)
          const phase=seconds*1.88+j*2.41+.34*sin(seconds+j)
          const show=(.5+.5*sin(phase))**3
          const yaw=-a+.83*sin(phase)
          pose.position.copy(tip)
          pose.position.x+=cos(a)*(w+.042+.056*show)
          pose.position.z+=sin(a)*(w+.042+.056*show)
          pose.position.y+=show*.134-.039
          pose.scale.setScalar(length)
          pose.rotation.set(0,yaw,.39*cos(phase),'YZX')
          pose.updateMatrix()
          school.mesh.setMatrixAt(j,pose.matrix)
          school.lateral.setXYZ(j,sin(yaw)*length,0,cos(yaw)*length)
        }
        school.mesh.instanceMatrix.needsUpdate=school.lateral.needsUpdate=true
        continue
      }
      const center=i===6?seconds*speed+.16:seconds*speed+i*2.7+(i===1?3.92:i===5?1.18:0)+.17*sin(seconds*1.28+i)
      const leadX=lane[3]*cos(center),leadZ=lane[4]*sin(center)
      const leadSpeed=Math.hypot(leadX,leadZ)
      school.mesh.position.set(lane[0],lane[1]+(i===5?.033:.076)*sin(3*center+i),lane[2])
      for(let j=0;j<school.members.length;j++){
        const f=school.members[j],beat=seconds*1.63+f.beat
        const a=center+f.delay+.018*sin(beat)
        const x=lane[3]*f.radius,z=lane[4]*f.radius
        // Follow the school heading while allowing the inner and outer
        // ranks to start their individual turns a little apart.
        const yaw=Math.atan2(.79*leadZ+.21*z*sin(a),.79*leadX+.21*x*cos(a))
        const rise=shoalLift(f,a+.07)-shoalLift(f,a-.07)
        const speedAlong=Math.hypot(x*cos(a),z*sin(a))
        const pitch=.069*cos(beat)+.14*cos(3*center+i)+.72*Math.atan2(rise,.14*speedAlong)
        // Roll towards the inside of a turn as angular speed rises.
        const roll=-.32*speed*lane[3]*lane[4]/(leadSpeed*leadSpeed)+.045*sin(2*beat)
        pose.position.set(x*sin(a),f.offset+.019*sin(beat)+shoalLift(f,a),z*cos(a))
        pose.scale.setScalar(f.length)
        pose.rotation.set(roll,yaw,pitch,'YZX')
        pose.updateMatrix()
        school.mesh.setMatrixAt(j,pose.matrix)
        school.lateral.setXYZ(j,sin(yaw)*f.length,0,cos(yaw)*f.length)
      }
      school.mesh.instanceMatrix.needsUpdate=true
      school.lateral.needsUpdate=true
    }},dispose(){
    group.children.forEach(mesh=>mesh.geometry.dispose())
    mat.dispose()
    sky.dispose()
    reflected.dispose()
    film.dispose()
    foliage.dispose()
    for(const school of schools)school.mesh.dispose()
    fishShadow.dispose()
    scales.dispose()
    motes.dispose()
  }}
}
