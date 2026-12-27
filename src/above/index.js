import {catchment} from './catchment.js'
import {bankProfile} from './profile.js'
import {relief,seaAtlas,crownField} from './fields.js'
import {scene} from './scene.js'

const vertex = `#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`

const fragment = `#version 300 es
precision highp float;
uniform sampler2D field,banks,crowns,basins,transport;
vec4 transportAt(vec2 uv){return textureLod(transport,uv,0.);}
vec4 basinAt(vec2 uv){return textureLod(basins,uv,0.);}
vec4 crownAt(vec2 uv){return textureLod(crowns,uv,0.);}
vec4 readBank(vec2 uv){return textureLod(banks,uv,0.);}
uniform highp sampler2DArray sea;
uniform vec4 camera,settings;
uniform float heading;
out vec4 color;
vec4 noiseAt(vec2 uv){return textureLod(field,uv,0.)-.5;}
vec4 wave(vec2 uv,float time,float band){
  float count=float(textureSize(sea,0).z/2);
  float frame=fract(time)*count;
  float a=floor(frame);
  vec4 v=mix(textureLod(sea,vec3(uv,a+count*band),0.),
    textureLod(sea,vec3(uv,mod(a+1.,count)+count*band),0.),fract(frame));
  return (v*255.-128.)/346.;
}
${scene}
void main(){
#ifdef BANK_PASS
  color=bankSample(gl_FragCoord.xy/settings.zw,camera.xy,settings.y,heading);
#else
  vec2 uv=(gl_FragCoord.xy-.5*settings.zw)*1.12/settings.w;
  color=vec4(shade(uv,camera,settings,heading),1.);
#endif
}`

function link(gl,source){
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,src)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))
    throw new Error(gl.getAttachedShaders(program).map(s=>gl.getShaderInfoLog(s)).join('\n')+gl.getProgramInfoLog(program))
  return program
}

function webgl(canvas,atlas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false})
  if(!gl)throw new Error('WebGL 2 required')
  const profile=bankProfile(atlas.size===64)
  const survey=link(gl,fragment.replace('precision highp float;', '#define BANK_PASS\nprecision highp float;'))
  const eye=gl.getUniformLocation(survey,'camera'),site=gl.getUniformLocation(survey,'settings')
  const bankHeading=gl.getUniformLocation(survey,"heading")
  const banks=gl.createTexture(), target=gl.createFramebuffer()
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D,banks)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,profile.width,profile.height)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.bindFramebuffer(gl.FRAMEBUFFER,target)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,banks,0)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  const sediment=new Uint8Array(512*512*4)
  const basins=gl.createTexture()
  gl.activeTexture(gl.TEXTURE4)
  gl.bindTexture(gl.TEXTURE_2D,basins)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,catchment(sediment))
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  const transport=gl.createTexture()
  gl.activeTexture(gl.TEXTURE5)
  gl.bindTexture(gl.TEXTURE_2D,transport)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,sediment)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  const crowns=gl.createTexture()
  gl.activeTexture(gl.TEXTURE3)
  gl.bindTexture(gl.TEXTURE_2D,crowns)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,crownField())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.useProgram(survey)
  gl.uniform1i(gl.getUniformLocation(survey,"basins"),4)
  gl.uniform1i(gl.getUniformLocation(survey,'crowns'),3)
  gl.activeTexture(gl.TEXTURE0)
  const program=link(gl,fragment)
  gl.useProgram(program)
  gl.uniform1i(gl.getUniformLocation(program,"transport"),5)
  gl.uniform1i(gl.getUniformLocation(program,"basins"),4)
  gl.uniform1i(gl.getUniformLocation(program,"crowns"),3)
  const field=gl.createTexture(), sea=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,field)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,relief())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,sea)
  gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,atlas.size,atlas.size,2*atlas.frames,0,gl.RGBA,gl.UNSIGNED_BYTE,atlas.data)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.uniform1i(gl.getUniformLocation(program,'sea'),1)
  gl.uniform1i(gl.getUniformLocation(program,'banks'),2)
  const direction=gl.getUniformLocation(program,"heading")
  const camera=gl.getUniformLocation(program,'camera'),settings=gl.getUniformLocation(program,'settings')
  return {
    render(time,place,x,y,height,pitch,heading=0){
      if(profile.dirty(place,x,y,height,heading)){
        gl.bindFramebuffer(gl.FRAMEBUFFER,target)
        gl.useProgram(survey)
        gl.uniform1f(bankHeading,heading)
        gl.uniform4f(eye,x,y,height,pitch)
        gl.uniform4f(site,time,place,profile.width,profile.height)
        gl.viewport(0,0,profile.width,profile.height)
        gl.drawArrays(gl.TRIANGLES,0,3)
        gl.bindFramebuffer(gl.FRAMEBUFFER,null)
        gl.useProgram(program)
      }
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.uniform1f(direction,heading)
      gl.uniform4f(camera,x,y,height,pitch)
      gl.uniform4f(settings,time,place,canvas.width,canvas.height)
      gl.drawArrays(gl.TRIANGLES,0,3)
    },
    dispose(){
      gl.deleteFramebuffer(target)
      gl.deleteTexture(banks)
      gl.deleteProgram(survey)
      gl.deleteTexture(transport)
      gl.deleteTexture(basins)
      gl.deleteTexture(crowns)
      gl.deleteTexture(field)
      gl.deleteTexture(sea)
      gl.deleteProgram(program)
    }
  }
}

export async function createLandscape(canvas,{light=false,device}={}){
  if(device){
    const {native}=await import("./native.js")
    return native(canvas,seaAtlas(light),device)
  }
  return webgl(canvas,seaAtlas(light))
}
