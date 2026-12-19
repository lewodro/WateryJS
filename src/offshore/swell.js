import {
  BackSide,DoubleSide,Group,Mesh,ShaderMaterial,
  SphereGeometry,Vector2,Vector3,Vector4
} from 'three'
import {createWaterGrain} from '../microstructure.js'
import {oceanGrid,oceanOptics} from './ocean.js'
import {createOceanSpectrum} from './spectrum.js'
import {createOceanFields} from './fields.js'
import {createOceanProbes} from './probes.js'
import {swellVertex,swellShade,oceanSky,oceanLine,surfaceKeys,lineKeys,shadeKeys,skyKeys} from './swell-shader.js'

const displays=['final','bands','compression','mip','foam','normal']
const transfer='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const declarations=list=>list.map(n=>'uniform vec4 u_'+n+';').join('\n')
const args=list=>list.map(n=>'u_'+n).join(',')
function glMaterials(uniforms){
  const u=Object.fromEntries(Object.entries(uniforms).map(([k,value])=>['u_'+k,{value}]))
  const water=new ShaderMaterial({name:'WateryJS sea',uniforms:u,side:DoubleSide,
    vertexShader:`
varying vec3 worldPoint;
varying vec2 worldLabel;
uniform highp sampler2DArray u_tiles;
${declarations(surfaceKeys)}
${swellVertex.glsl}
void main(){
  worldPoint=oceanVertex(position,${args(surfaceKeys)},u_tiles).xyz;
  worldLabel=position.xz+u_gauge.xy;
  gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
}`,fragmentShader:`
varying vec3 worldPoint;
varying vec2 worldLabel;
uniform highp sampler2DArray u_tiles;
uniform sampler2D u_grain;
${declarations(shadeKeys)}
${swellShade.glsl}
void main(){
  gl_FragColor=oceanPixel(worldPoint,worldLabel,gl_FrontFacing?1.:-1.,${args(shadeKeys)},u_tiles,u_grain);
  ${transfer}
}`})
  const sky=new ShaderMaterial({name:'WateryJS sea horizon',uniforms:u,depthWrite:false,side:BackSide,
    vertexShader:`varying vec3 dir;
varying float clearance;
uniform highp sampler2DArray u_tiles;
${declarations(lineKeys)}
${oceanLine.glsl}
void main(){
  dir=position;
  clearance=seaSensor(dir,${args(lineKeys)},u_tiles);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,
    fragmentShader:`varying vec3 dir;
varying float clearance;
${declarations(skyKeys)}
${oceanSky.glsl}
void main(){gl_FragColor=openSky(dir,clearance,${args(skyKeys)});${transfer}}`})
  return {water,sky}
}
async function gpuMaterials(u){
  const [{NodeMaterial},{positionGeometry,texture,sampler,varying,uniform,wgslFn,frontFacing}]=await Promise.all([import('three/webgpu'),import('three/tsl')])
  const vars=Object.fromEntries([...new Set([...shadeKeys,...lineKeys])].map(k=>[k,uniform(u[k])]))
  const args=keys=>keys.map(k=>vars[k])
  const pair=t=>{const tex=texture(t);return [tex,sampler(tex)]}
  const water=new NodeMaterial()
  water.name='WateryJS sea'
  water.side=DoubleSide;water.fog=false;water.lights=false
  const p=wgslFn(swellVertex.wgsl)(positionGeometry,...args(surfaceKeys),...pair(u.tiles)).toVar()
  water.positionNode=p.xyz
  const label=varying(positionGeometry.xz.add(vars.gauge.xy),'vSwellLabel')
  water.fragmentNode=wgslFn(swellShade.wgsl)(varying(p.xyz,'vSwellPoint'),label,frontFacing.select(1,-1),
    ...args(shadeKeys),...pair(u.tiles),...pair(u.grain))
  const sky=new NodeMaterial()
  sky.side=BackSide;sky.depthWrite=false;sky.fog=false;sky.lights=false
  sky.name='WateryJS sea horizon'
  const clearance=wgslFn(oceanLine.wgsl)(positionGeometry,...args(lineKeys),...pair(u.tiles))
  sky.fragmentNode=wgslFn(oceanSky.wgsl)(varying(positionGeometry,'vSeaDirection'),
    varying(clearance,'vSeaClearance'),...args(skyKeys))
  return {water,sky}
}
/** Camera-centred sea. Add object to a Y-up scene, call update(camera,t)
 * before each draw. The host owns the camera, renderer and lights. */
export async function createOpenSea({renderer,seed=6138,n,backend='auto',spectrum,level=0,optics={},grid={},
  windGain=1,swellGain=1,physicsModes=1536,physicsGrid=0,originXZ=[0,0],debug='final',signal}={}){
  const gpu=!!renderer?.isWebGPURenderer
  if(!gpu&&!renderer?.isWebGLRenderer)throw TypeError('Expected a Three.js renderer')
  if(!['auto','webgpu','cpu'].includes(backend)||!gpu&&backend==='webgpu')throw RangeError('Unsupported ocean backend')
  if(!Number.isFinite(level)||!Number.isInteger(physicsModes)||physicsModes<1||!Number.isInteger(physicsGrid)||
    ![windGain,swellGain].every(v=>Number.isFinite(v)&&v>=0&&v<=2.5)||!displays.includes(debug))
    throw RangeError('Invalid open sea')
  signal?.throwIfAborted()
  if(gpu){
    await renderer.init()
    if(!renderer.backend.isWebGPUBackend)throw TypeError('Use WebGLRenderer for WebGL 2')
  }
  let ox=0,oz=0
  function rebase(x,z){
    if(!Number.isFinite(x)||!Number.isFinite(z))throw RangeError('Expected a finite world origin')
    ox=x;oz=z
  }
  rebase(...originXZ)
  const compute=gpu&&backend!=='cpu'
  const s=spectrum?.modes?spectrum:createOceanSpectrum({seed,n:n??(compute?256:64),...spectrum})
  if(typeof s.sample!=='function'||typeof s.rmsError!=='function'||typeof s.encode!=='function')throw TypeError('Expected createOceanSpectrum output')
  // For a few points the harmonic path avoids any CPU grid. A host with
  // hundreds of buoyancy probes can opt into a shared, cropped first band.
  const probes=physicsGrid?createOceanProbes(s,{n:physicsGrid,windGain,swellGain}):null
  const o={...oceanOptics,horizon:[.58,.72,.83,4.7],zenith:[.16,.33,.57,.27],
    volume:[.009,.064,.089],density:1.04,sun:[-.31,.36,-.87],intensity:1.67,fog:.00084,...optics}
  const sun=new Vector3(...o.sun).normalize(),span=s.lengths
  const step=grid.step??.135
  const geometry=oceanGrid({fine:11.5,growth:.052,extent:5800,...grid,step})
  const grain=createWaterGrain(seed^513)
  const object=new Group()
  object.name='WateryJS ocean'
  const v=(...x)=>new Vector4(...x)
  const size=new Vector2(),point=new Vector3(),forward=new Vector3()
  let disposed=false,time=0,tiles,sim,materials,sky,mesh
  const alive=()=>{if(disposed)throw Error('Sea has been disposed')}
  function dispose(){
    if(disposed)return
    disposed=true;object.removeFromParent();object.clear()
    sim?.dispose();tiles?.dispose();grain.dispose()
    geometry.dispose();sky?.geometry.dispose();materials?.sky.dispose();materials?.water.dispose()
  }
  const u={gauge:v(0,0,level,s.n),eye:v(),span:v(...span.map(v=>1/v),1/Math.max(.14,s.stats.significantHeight*.4)),
    anchor:v(),fine:v(),sun:v(sun.x,sun.y,sun.z,o.intensity),light:v(...o.sunlight,windGain),
    horizon:v(...o.horizon),zenith:v(...o.zenith),volume:v(...o.volume,o.density),
    time:v(0,displays.indexOf(debug),0,o.fog),lens:v(),cell:v(step,0,0,0),look:v(o.calm,0,0,0),grain}
  try{
    ;({tiles,sim}=await createOceanFields(renderer,s,compute,signal))
    u.tiles=tiles
    signal?.throwIfAborted()
    materials=gpu?await gpuMaterials(u):glMaterials(u)
    mesh=new Mesh(geometry,materials.water)
    sky=new Mesh(new SphereGeometry(1,64,32),materials.sky)
    mesh.frustumCulled=sky.frustumCulled=false;sky.renderOrder=100
    object.add(mesh,sky)
    signal?.throwIfAborted()
  }catch(e){dispose();throw e}
  const sample={}
  function budget(){
    u.cell.y=8*s.rmsError(0,windGain,swellGain)+.12
    return probes?probes.stats().omittedRms:s.rmsError(physicsModes,windGain,swellGain)
  }
  let error=budget()
  function set({wind=windGain,swell=swellGain,debug=displays[u.time.y]}){
    alive()
    if(![wind,swell].every(v=>Number.isFinite(v)&&v>=0&&v<=2.5)||!displays.includes(debug))
      throw RangeError('Invalid sea energy or display')
    windGain=wind;swellGain=swell;u.light.w=wind;u.time.y=displays.indexOf(debug)
    probes?.set({wind,swell})
    error=budget()
  }
  function advance(t){
    alive()
    if(!Number.isFinite(t))throw RangeError('Expected finite elapsed seconds')
    sim.update(t,windGain,swellGain)
    time=t
  }
  function query(x,z,out={},seconds=time){
    alive()
    if(probes){
      probes.sample(x+ox,z+oz,seconds,out)
      out.x-=ox;out.z-=oz;out.x0-=ox;out.z0-=oz
    }else s.sample(x+ox,z+oz,seconds,out,physicsModes,windGain,swellGain)
    out.body=0;out.bodyId='ocean';out.material='water';out.level=level;out.wet=out.valid=true
    out.surface=level+out.height;out.depth=s.depth+out.height;out.accuracy=probes?'grid':'spectral'
    out.labelX-=ox;out.labelZ-=oz
    return out
  }
  const heightAt=(x,z,t=time)=>query(x,z,sample,t).surface
  function columnAt(x,y,z,t=time,out={}){
    if(!Number.isFinite(y))throw RangeError('Expected finite height')
    const top=heightAt(x,z,t)
    out.height=top;out.floor=level-s.depth;out.wet=y>=out.floor&&y<top
    out.layers=1;out.ceiling=out.wet?top:Infinity
    out.medium=out.wet?'water':y<out.floor?'ground':'air'
    return out
  }
  function update(camera,t){
    if(!camera?.isPerspectiveCamera)throw TypeError('Expected a perspective camera')
    advance(t)
    camera.getWorldPosition(point)
    const {x,y,z}=point
    const target=renderer.getRenderTarget()
    if(target)size.set(target.width,target.height)
    else renderer.getDrawingBufferSize(size)
    u.eye.set(x,y,z,2/(Math.max(1,size.y)*camera.projectionMatrix.elements[5]))
    u.gauge.x=Math.round((x+ox)/step)*step-ox;u.gauge.y=Math.round((z+oz)/step)*step-oz
    u.anchor.set((ox%span[0])/span[0],(oz%span[0])/span[0],(ox%span[1])/span[1],(oz%span[1])/span[1])
    u.fine.set((ox%span[2])/span[2],(oz%span[2])/span[2],ox%16,oz%16)
    u.time.x=t%400
    u.time.z=y-level
    camera.getWorldDirection(forward)
    u.lens.set(forward.x,forward.y,forward.z,camera.near)
    sky.position.copy(point);sky.scale.setScalar(camera.far*.91)
  }
  return {object,mesh,sky,spectrum:s,probes,query,columnAt,heightAt,update,advance,set,rebase,dispose,
    get stats(){return {renderer:gpu?'webgpu':'webgl2',waves:compute?'webgpu':'cpu',n:s.n,grids:3,steps:sim.version,time,
      errorRms:error,physicsModes:probes?probes.stats().kept:physicsModes,physicsGrid,
      triangles:geometry.index.count/3,bytes:sim.bytes+s.n*s.n*9*8*4/3,disposed}}}
}
