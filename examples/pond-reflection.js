import { Matrix4, Vector3 } from 'three'
import { createWaterMirror } from '../src/mirror.js'

// Capture the static bank once per camera change. Sample it on a separate
// surface so waves can refract the canopy through the holes between fronds.
export function pondReflection(renderer,scene,camera,mirror,cover,low) {
  // The WebGPU backend samples the offscreen target from the opposite
  // vertical origin. Flip the projected point and its slope together.
  const invertV=renderer.backend?.isWebGPUBackend===true
  if(invertV && camera.coordinateSystem!==renderer.coordinateSystem){
    camera.coordinateSystem=renderer.coordinateSystem
    camera.updateProjectionMatrix()
  }
  const target=createWaterMirror(renderer,{filtered:false})
  const point=new Vector3(), last=new Matrix4(), projection=new Matrix4()
  const sky=scene.background.clone()
  sky.repeat.y=.48
  sky.offset.y=0
  const mesh=mirror.mesh, {position,uv}=mesh.geometry.attributes
  mesh.material.map.dispose()
  mesh.material.map=target.texture
  mesh.material.color.setRGB(.49,.54,.5)
  const rest=uv.array.slice(), height=cover.geometry.attributes.position
  const side=Math.sqrt(position.count)
  let time=0
  return dt=>{
    time+=dt
    camera.updateMatrixWorld()
    if(!last.equals(camera.matrixWorld) || !projection.equals(camera.projectionMatrix)){
      const background=scene.background
      scene.background=sky
      cover.visible=mesh.visible=false
      const w=low?512:1024
      try {
        target.capture(scene,camera,mesh.position.y,w,Math.max(1,Math.round(w/camera.aspect)))
      } finally {
        scene.background=background
        cover.visible=mesh.visible=true
      }
      last.copy(camera.matrixWorld)
      projection.copy(camera.projectionMatrix)
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i)
        point.y=mesh.position.y
        point.project(camera)
        rest[2*i]=.5+.5*point.x
        rest[2*i+1]=.5-.5*point.y
      }
    }
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),z=position.getZ(i)
      const wave=.002*Math.sin(x*11+z*13+time*1.6)+.0017*Math.cos(x*21-z*5-time)
      const dx=(i+1)%side?height.getY(i+1)-height.getY(i):0
      const dz=i+side<height.count?height.getY(i+side)-height.getY(i):0
      const v=rest[2*i+1]+dz+wave*1.7
      uv.setXY(i,rest[2*i]+dx+wave,invertV?1-v:v)
    }
    uv.needsUpdate=true
  }
}
