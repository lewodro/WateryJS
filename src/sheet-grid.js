import {
  DataTexture, FloatType, RedFormat, LinearFilter,
  NearestFilter, Mesh, RepeatWrapping, RenderTarget, Scene, PlaneGeometry, Vector4, ShaderMaterial
} from 'three'
import {shaderPair} from './offshore/dialect.js'

export function table(data,w,h) {
  const t=new DataTexture(data,w,h,undefined,FloatType)
  t.needsUpdate=true
  return t
}

// Integer controls are fetched without filtering. Only the material
// lattice and optional shallow-water chart have samplers.
export function gridProgram(fn,library) {
  const load=/LOAD\((\w+),([^,()]+),([^,()]+)\)/g
  const wg=s=>s.replace(load,'textureLoad($1,vec2i($2,$3),0)')
  const gl=s=>s.replace(load,'texelFetch($1,vec2i($2,$3),0)')
    .replace(/(\w+): texture_2d<f32>/g,'sampler2D $1')
  return {wgsl:shaderPair(wg(fn),wg(library)).wgsl,glsl:shaderPair(gl(fn),gl(library)).glsl}
}

// Each station gets two RGBA32F texels: position + foam and material
// coordinates + clipping. All camera, front and exit passes reuse them.
export function sheetGrid(native,{name,columns,rows,code,control,rail,noise,raw=false,runout,prepare}){
  const values=raw?noise:
    Uint8Array.from(noise,x=>Math.round(x*127.5+127.5))
  const grain=new DataTexture(values,256,256,RedFormat,raw?FloatType:undefined)
  grain.minFilter=grain.magFilter=raw?NearestFilter:LinearFilter
  grain.wrapS=grain.wrapT=RepeatWrapping
  grain.needsUpdate=true
  const clock=new Vector4(0,2*columns,rows,0)
  const target=new RenderTarget(2*columns,rows,{type:FloatType,depthBuffer:false,minFilter:NearestFilter,magFilter:NearestFilter})
  target.texture.name='WateryJS · '+name+' grid'
  const material=native?native.gridPass(code.wgsl,clock,[{map:control},{map:rail},{map:grain,sampler:!raw},...(runout?[{map:runout.texture,sampler:true}]:[])]):
    new ShaderMaterial({
      uniforms:{clock:{value:clock},control:{value:control},rail:{value:rail},grain:{value:grain},runout:{value:runout?.texture??null}},
      vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,.5,1.);}',
      fragmentShader:'varying vec2 vUV;uniform vec4 clock;uniform sampler2D control,rail,grain,runout;\n'+code.glsl+
        '\nvoid main(){gl_FragColor=sheetVertex(vUV,clock,control,rail,grain'+(runout?',runout':'')+');}'})
  material.depthTest=material.depthWrite=material.toneMapped=false
  material.name='WateryJS · '+name+' stations'
  const scene=new Scene(),mesh=new Mesh(new PlaneGeometry(2,2),material)
  mesh.frustumCulled=false;scene.add(mesh)
  function update(renderer,camera,t){
    clock.x=t
    prepare(t,clock)
    control.needsUpdate=true
    renderer.setRenderTarget(target);renderer.render(scene,camera)
  }
  return {texture:target.texture,update,dispose(){
    target.dispose();material.dispose();mesh.geometry.dispose()
    control.dispose();rail.dispose();grain.dispose()
  }}
}
