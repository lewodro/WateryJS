import {catchment} from './catchment.js'
import {bankProfile} from './profile.js'
import {scene} from './scene-wgsl.js'
import {relief,crownField} from './fields.js'

const code = `
struct Controls { camera:vec4f, settings:vec4f, heading:f32 }
@group(0) @binding(0) var<uniform> u:Controls;
@group(0) @binding(1) var linearRepeat:sampler;
@group(0) @binding(2) var field:texture_2d<f32>;
@group(0) @binding(3) var sea:texture_2d_array<f32>;
@group(0) @binding(4) var banks:texture_2d<f32>;
@group(0) @binding(5) var crowns:texture_2d<f32>;
@group(0) @binding(6) var basins:texture_2d<f32>;
@group(0) @binding(7) var transport:texture_2d<f32>;
fn transportAt(uv:vec2f)->vec4f {
  return textureSampleLevel(transport,linearRepeat,uv,0.);
}
fn basinAt(uv:vec2f)->vec4f {
  return textureSampleLevel(basins,linearRepeat,uv,0.);
}
fn crownAt(uv:vec2f)->vec4f {
  return textureSampleLevel(crowns,linearRepeat,uv,0.);
}
fn readBank(uv:vec2f)->vec4f {
  return textureSampleLevel(banks,linearRepeat,vec2f(clamp(uv.x,.0007,.9993),uv.y),0.);
}
fn noiseAt(uv:vec2f)->vec4f {
  return textureSampleLevel(field,linearRepeat,uv,0.)-.5;
}
fn wave(uv:vec2f,time:f32,band:f32)->vec4f {
  let count=i32(textureNumLayers(sea))/2;
  let frame=fract(time)*f32(count);
  let a=i32(frame);
  let start=count*i32(band);
  let v=mix(textureSampleLevel(sea,linearRepeat,uv,start+a,0.),
    textureSampleLevel(sea,linearRepeat,uv,start+(a+1)%count,0.),fract(frame));
  return (v*255.-128.)/346.;
}
${scene}
@vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  return vec4f(select(-1.,3.,i==1u),select(-1.,3.,i==2u),0.,1.);
}
@fragment fn profilePass(@builtin(position) p:vec4f)->@location(0) vec4f {
  return bankSample(p.xy/vec2f(PROFILE_WIDTH,48.),u.camera.xy,u.settings.y,u.heading);
}
@fragment fn fragment(@builtin(position) p:vec4f)->@location(0) vec4f {
  let uv=(p.xy-.5*u.settings.zw)*vec2f(1.12,-1.12)/u.settings.w;
  return vec4f(shade(uv,u.camera,u.settings,u.heading),1.);
}`

export async function native(canvas,atlas,device){
  const context=canvas.getContext('webgpu')
  const format=navigator.gpu.getPreferredCanvasFormat()
  const profile=bankProfile(atlas.size===64)
  const module=device.createShaderModule({code:code.replace('PROFILE_WIDTH',profile.width+'.')})
  const survey=await device.createRenderPipelineAsync({
    layout:'auto',vertex:{module,entryPoint:'vertex'},
    fragment:{module,entryPoint:'profilePass',targets:[{format:'rgba8unorm'}]}
  })
  const pipeline=await device.createRenderPipelineAsync({
    layout:'auto',vertex:{module,entryPoint:'vertex'},
    fragment:{module,entryPoint:'fragment',targets:[{format}]}
  })
  context.configure({device,format})
  function upload(width,layers,data){
    const size=[width,width,layers]
    const texture=device.createTexture({size,format:'rgba8unorm',
      usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING})
    device.queue.writeTexture({texture},data,{bytesPerRow:width*4,rowsPerImage:width},size)
    return texture
  }
  const sea=upload(atlas.size,2*atlas.frames,atlas.data)
  const sediment=new Uint8Array(512*512*4)
  const basins=upload(512,1,catchment(sediment))
  const transport=upload(512,1,sediment)
  const crowns=upload(512,1,crownField())
  const field=upload(512,1,relief())
  const sampler=device.createSampler({addressModeU:'repeat',addressModeV:'repeat',magFilter:'linear',minFilter:'linear'})
  const values=new Float32Array(12)
  const buffer=device.createBuffer({size:48,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const banks=device.createTexture({size:[profile.width,profile.height],format:'rgba8unorm',
    usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING})
  const view=banks.createView()
  const profilePass={colorAttachments:[{loadOp:'clear',storeOp:'store',view}]}
  const inputs=[{buffer},sampler,field.createView(),sea.createView(),view,crowns.createView(),basins.createView(),transport.createView()].map((resource,binding)=>({binding,resource}))
  const surveyGroup=device.createBindGroup({layout:survey.getBindGroupLayout(0),entries:[...inputs.slice(0,3),inputs[5],inputs[6]]})
  const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:inputs})
  const attachment={loadOp:'clear',storeOp:'store',view:null}
  const descriptor={colorAttachments:[attachment]}
  const commands=[null]
  return {
    render(time,place,x,y,height,pitch,heading=0){
      values[0]=x
      values[1]=y
      values[2]=height
      values[3]=pitch
      values[4]=time
      values[5]=place
      values[6]=canvas.width
      values[7]=canvas.height
      values[8]=heading
      device.queue.writeBuffer(buffer,0,values)
      attachment.view=context.getCurrentTexture().createView()
      const encoder=device.createCommandEncoder()
      if(profile.dirty(place,x,y,height,heading)){
        const sample=encoder.beginRenderPass(profilePass)
        sample.setPipeline(survey)
        sample.setBindGroup(0,surveyGroup)
        sample.draw(3)
        sample.end()
      }
      const pass=encoder.beginRenderPass(descriptor)
      pass.setPipeline(pipeline)
      pass.setBindGroup(0,group)
      pass.draw(3)
      pass.end()
      commands[0]=encoder.finish()
      device.queue.submit(commands)
    },
    dispose(){
      context.unconfigure()
      banks.destroy()
      sea.destroy()
      transport.destroy()
      basins.destroy()
      crowns.destroy()
      field.destroy()
      buffer.destroy()
    }
  }
}
