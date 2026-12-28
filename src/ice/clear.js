import {iceMarks} from './marks.js'
export {iceMarks}
import {createWaterGrain} from '../microstructure.js'

const triple=value=>value!=null&&value.length===3&&Array.from(value).every(Number.isFinite)
const rows=(value,min,max)=>Array.isArray(value)&&value.every(
  row=>row!=null&&row.length>=min&&row.length<=max&&Array.from(row).every(Number.isFinite))

/** Horizontal slab, metres, y=0. Uses WebGPURenderer on either backend. */
export async function createClearIce({seed=6138,marks=iceMarks({seed}),size=160,
  loss=[.71,.19,.135],fog=[.002,.103,.155],light,n}={}){
  if(!Number.isFinite(seed)||!(size>0&&Number.isFinite(size)))throw RangeError('Invalid slab')
  if(!marks||typeof marks!=='object')throw TypeError('Expected ice marks')
  if(!(marks.thickness>0&&marks.thickness<2)||
     !rows(marks.cuts,4,5)||!rows(marks.faults,4,5)||!rows(marks.air,5,5)||!rows(marks.chips,3,4))
    throw RangeError('Invalid ice marks')
  if(!triple(loss)||!triple(fog))throw RangeError('Expected three loss and fog values')
  if(light&&(!Number.isInteger(n)||n<=0||light.length!==3*n*n))throw RangeError('Expected three light planes')
  const T=await import('three/webgpu')
  const {Fn,Loop,uv,vec3,vec4,float,positionLocal,positionWorld,cameraPosition,modelWorldMatrix,modelWorldMatrixInverse,
    varyingProperty,texture,reflector,screenUV,mix,frontFacing,select}=await import('three/tsl')
  const object=new T.Group(),grain=createWaterGrain(seed),owned=[],h=marks.thickness
  const mirror=reflector({resolutionScale:.75,bounces:false})
  const surface=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
  const slope=texture(grain,positionWorld.xz.mul(.125)).rg.sub(.5)
  mirror.uvNode=screenUV.flipX().add(slope.mul(.013))
  surface.colorNode=mirror.rgb
  const grazing=float(1).sub(cameraPosition.sub(positionWorld).normalize().y.clamp())
  surface.opacityNode=grazing.pow(5).mul(.982).add(.018)
  const face=new T.Mesh(new T.PlaneGeometry(size,size),surface)
  face.rotation.x=-Math.PI/2
  face.add(mirror.target)
  face.renderOrder=3
  object.add(face)
  owned.push(grain,mirror,face.geometry,surface)

  // Solve the horizontal path length for tan(theta_air). An apparent
  // vertical displacement then projects to exactly the same screen point.
  function refract(material){
    const original=varyingProperty('vec3')
    material.positionNode=Fn(()=>{
      const p=modelWorldMatrix.mul(vec4(positionLocal,1)).xyz.toVar()
      original.assign(p)
      const depth=p.y.negate().max(0),ice=depth.min(h),water=depth.sub(ice)
      const height=cameraPosition.y.max(.01),span=p.xz.sub(cameraPosition.xz).length()
      const ratio=(t,index)=>float(1).div(t.mul(t).mul(index*index-1).add(index*index).sqrt())
      const apparent=t=>ice.mul(ratio(t,1.31)).add(water.mul(ratio(t,1.333)))
      const t=span.div(height.add(depth.mul(.75))).toVar()
      // Each layer contributes d*t/sqrt(n²+(n²-1)*t²) to the span.
      Loop(5,()=>{
        const a=ratio(t,1.31).toVar(),b=ratio(t,1.333).toVar()
        const distance=height.add(ice.mul(a)).add(water.mul(b)).mul(t)
        const derivative=height.add(ice.mul(1.31**2).mul(a.mul(a).mul(a)))
          .add(water.mul(1.333**2).mul(b.mul(b).mul(b)))
        t.addAssign(span.sub(distance).div(derivative))
      })
      p.y.assign(apparent(t).negate())
      return modelWorldMatrixInverse.mul(vec4(p,1)).xyz
    })()
    return original
  }

  let atlas
  if(light){
    const rgba=new Uint8Array(4*n*n)
    for(let i=0;i<n*n;i++)for(let j=0;j<3;j++)rgba[i*4+j]=light[i+j*n*n]
    atlas=new T.DataTexture(rgba,n,n)
    atlas.wrapS=atlas.wrapT=T.RepeatWrapping
    atlas.minFilter=atlas.magFilter=T.LinearFilter
    atlas.needsUpdate=true
    owned.push(atlas)
  }
  // Host meshes retain ownership. Apply before first compilation.
  function submerged(material){
    const p=refract(material),d=p.y.negate().max(0)
    const uv=p.xz.mul(.125)
    const silt=texture(grain,p.xz.mul(.024)).b.mul(.72).add(.64)
    const transmission=d.mul(silt).mul(vec3(...loss)).negate().exp()
    const base=material.colorNode??vec3(...material.color.toArray())
    let lit=base
    if(atlas){
      const energy=texture(atlas,uv).rgb.mul(255/72),f=energy.mul(energy)
      lit=base.mul(mix(mix(f.x,f.y,d.sub(1).div(2).clamp()),f.z,d.sub(3).div(4).clamp()).mul(.5).add(.5))
    }
    material.colorNode=lit.mul(transmission)
    const fill=lit.mul(transmission).mul(.34)
    material.emissiveNode=vec3(...fog).mul(silt).mul(transmission.oneMinus()).add(fill)
    return material
  }

  for(const kind of ['faults','cuts']){
    const vertices=[],ids=[],fault=kind==='faults'
    for(const [x,z,u,v,width=.002] of marks[kind]){
      const k=width*.5/Math.max(.00001,Math.hypot(u-x,v-z))
      const i=vertices.length/3,dx=(v-z)*k,dz=(x-u)*k
      if(fault)vertices.push(x,-.001,z,u,-.001,v,x,-h,z,u,-h,v)
      else vertices.push(x-dx,.0001,z-dz,u-dx,.0001,v-dz,x+dx,.0001,z+dz,u+dx,.0001,v+dz)
      ids.push(i,i+1,i+2,i+1,i+3,i+2)
    }
    const geo=new T.BufferGeometry(),mat=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(ids)
    if(fault)refract(mat)
    const open=texture(grain,positionWorld.xz.mul(.42).add(positionWorld.y)).b
    mat.opacityNode=fault?select(frontFacing,.17,.014).mul(open.mul(open)):float(.42)
    const mesh=new T.Mesh(geo,mat)
    mesh.renderOrder=fault?1:4
    object.add(mesh)
    owned.push(geo,mat)
  }
  let flakes,rest
  for(const kind of ['chips','air']){
    const air=kind==='air',data=marks[kind],pose=new T.Object3D()
    const mat=new T.MeshBasicNodeMaterial({transparent:air,opacity:air?.64:1})
    if(air){
      refract(mat)
      mat.depthWrite=false
      const lid=uv().y.sub(.48).mul(5).clamp()
      const sheen=uv().y.sub(.66).abs().mul(-7).add(1).clamp().mul(uv().x.mul(Math.PI*2).cos().max(0))
      mat.opacityNode=lid.mul(.26).add(sheen.mul(.5)).add(.04)
    }
    const geo=air?new T.SphereGeometry(1,32,8):new T.BufferGeometry()
    if(!air){
      geo.setAttribute('position',new T.Float32BufferAttribute([
        -1,0,-.28,.45,0,-.46,1,0,.18,-.49,0,.47,.08,.62,.04],3))
      geo.setIndex([0,1,2,0,2,3,1,0,4,2,1,4,3,2,4,0,3,4])
    }
    const mesh=new T.InstancedMesh(geo,mat,data.length)
    for(let i=0;i<data.length;i++){
      const [x,y,z,r,b]=data[i]
      if(air){pose.position.set(x,y,z);pose.scale.set(r,b,r)}
      else{pose.position.set(x,.00004,y);pose.scale.set(z*1.8,z,z);pose.rotation.y=-(r??i*2.4)}
      pose.updateMatrix()
      mesh.setMatrixAt(i,pose.matrix)
    }
    if(!air){flakes=mesh;rest=mesh.instanceMatrix.array.slice()}
    object.add(mesh)
    owned.push(mesh,geo,mat)
  }
  let previous=null
  function update(hits){
    if(!hits||typeof hits.length!=='number')throw new RangeError('Expected chip index and strength pairs')
    if(hits===previous)return
    if(!Number.isInteger(hits.length)||hits.length%2)throw new RangeError('Expected chip index and strength pairs')
    for(let i=0;i<hits.length;i+=2){
      const id=hits[i],strength=hits[i+1]
      if(!Number.isInteger(id)||id<0||id>=flakes.count||!(Number.isFinite(strength)&&strength>=0))
        throw new RangeError('Invalid ice highlight')
    }
    const matrices=flakes.instanceMatrix.array
    if(previous)for(let i=0;i<previous.length;i+=2){
      const offset=previous[i]*16
      for(let j=0;j<12;j++)matrices[offset+j]=rest[offset+j]
    }
    for(let i=0;i<hits.length;i+=2){
      const offset=hits[i]*16,scale=1+hits[i+1]/65
      for(let j=0;j<12;j++)matrices[offset+j]=rest[offset+j]*scale
    }
    previous=hits
    flakes.instanceMatrix.needsUpdate=true
  }
  function dispose(){
    object.removeFromParent()
    for(const item of owned)item.dispose()
    owned.length=0
  }
  return {object,submerged,update,dispose}
}
