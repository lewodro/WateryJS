import {AdditiveBlending,HalfFloatType,MeshBasicNodeMaterial,QuadMesh,RenderTarget} from 'three/webgpu'
import {texture} from 'three/tsl'

// Subpixel integration at fixed simulation time. Average linear radiance
// before applying the output transform, including the transparent passes.
export function filmDraw(renderer,scene,camera,samples){
  if(samples===1)return ()=>renderer.render(scene,camera)
  // Hammersley points, centred so changing the sample count does
  // not move the camera. Compute the offsets once per capture.
  const offsets=new Float32Array(samples)
  let mean=0
  for(let i=0;i<samples;i++){
    let weight=.5
    for(let bits=i;bits;bits>>=1){
      offsets[i]+=(bits&1)*weight
      weight*=.5
    }
    mean+=offsets[i]/samples
  }
  const shot=new RenderTarget(1,1,{type:HalfFloatType})
  const sum=new RenderTarget(1,1,{type:HalfFloatType,depthBuffer:false})
  const blend=new MeshBasicNodeMaterial({depthTest:false,depthWrite:false,transparent:true,blending:AdditiveBlending})
  blend.colorNode=texture(shot.texture).rgb.div(samples)
  const display=new MeshBasicNodeMaterial({depthTest:false,depthWrite:false})
  display.colorNode=texture(sum.texture).rgb
  const add=new QuadMesh(blend),finish=new QuadMesh(display)
  return ()=>{
    const {width,height}=renderer.domElement
    shot.setSize(width,height)
    sum.setSize(width,height)
    for(let i=0;i<samples;i++){
      const dx=(i+.5)/samples-.5,dy=offsets[i]-mean
      camera.setViewOffset(width,height,dx,dy,width,height)
      renderer.setRenderTarget(shot)
      renderer.render(scene,camera)
      renderer.setRenderTarget(sum)
      renderer.autoClear=i===0
      add.render(renderer)
      renderer.autoClear=true
    }
    camera.clearViewOffset()
    renderer.setRenderTarget(null)
    finish.render(renderer)
  }
}
