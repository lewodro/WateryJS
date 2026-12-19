import {WebGPURenderer} from 'three/webgpu'
import {DataUtils,OrthographicCamera,WebGLRenderer} from 'three'
import {createCascade,createSpillway} from '../src/plunge.js'
import {gridPass,gridMaterial} from '../src/gpu.js'
import {shoreStages} from '../src/shore-field.js'
import {createShoreGrid} from '../src/shore-grid.js'
import {createBreaker} from '../src/breaker.js'
import {createSwash,createSwashSimulation,createWaveTrain,createBeach} from '../src/swash/index.js'

// Browser-side reference check, imported by ocean-verify. Capture the
// actual two floating grids, before normals, shading, filtering or MSAA.
export async function verifyCascade(gpu){
  const renderer=gpu?new WebGPURenderer():new WebGLRenderer()
  const camera=new OrthographicCamera(-1,1,1,-1,0,1)
  if(gpu)await renderer.init()
  const native=gpu?{gridPass,gridMaterial}:null
  const targets=[]
  const draw={
    extensions:renderer.extensions,
    setRenderTarget(t){targets.push(t);renderer.setRenderTarget(t)},
    render(scene,camera){renderer.render(scene,camera)}
  }
  let position=0,foam=0,margin=0,chart=0,holes=0,count=0,power=0,bankBytes=0,surf
  try{
    if(gpu){
      const bank=shoreStages({levels:[-.12,0,.15],minX:-1,maxX:1,minZ:-1,maxZ:1,width:128,height:61,
        bed:(x,z)=>.16*x+.093*z+.06*Math.cos(8*x-5*z),velocity:(x,z,out)=>{out.x=z;out.z=x+.13}})
      const grid=createShoreGrid(bank,native,renderer.backend.device.limits.maxTextureDimension2D)
      try{
        for(let i=0;i<=64;i++){
          bank.select((i-32)*(i<=32?.12:.15)/32,true)
          targets.length=0
          grid.update(draw,camera);grid.update(draw,camera)
          renderer.setRenderTarget(null)
          if(targets.length!==1)throw Error('Missing or redundant shore blend')
          const bytes=await renderer.readRenderTargetPixelsAsync(targets[0],0,0,bank.width,bank.height)
          const ref=bank.data
          if(bytes.length!==ref.length)throw Error('Incorrect shore grid size')
          for(let k=0;k<ref.length;k++)if(bytes[k]!==ref[k])throw Error('Shore mismatch '+[i,k,bytes[k],ref[k]])
          bankBytes+=bytes.length
        }
      }finally{grid.dispose()}
    }
    for(const local of [false,true]){
      const spill=createSpillway({flow:local?'high':'cycle',stage:1.04,level:.12})
      const options={spill,local,bed:(x,z)=>-.2+.049*(x*x+z*z),columns:96,rows:43,poolRows:55}
      const cpu=createCascade({...options,accelerate:false}),gpuGrid=createCascade(options)
      // Liquid, half frozen at a standing clock, almost solid, liquid again.
      for(const [t,freeze] of [[0,0],[.9,0],[1.8,0],[4.5,0],[4.5,.35],[4.5,.7],[15.92,.9],[15.92,0],[1.8,0]]){
        targets.length=0
        cpu.setFreeze(freeze);gpuGrid.setFreeze(freeze)
        cpu.update(t)
        gpuGrid.update(t,native,draw,camera)
        gpuGrid.update(t,native,draw,camera)
        renderer.setRenderTarget(null)
        if(targets.length!==2)throw Error('Missing grid or redundant sheet work')
        if(cpu.stats.holes!==gpuGrid.stats.holes||gpuGrid.stats.outlet!==cpu.stats.outlet)throw Error('Cascade diagnostics')
        for(let l=0;l<2;l++){
          const ref=cpu.scene.children[l].material.uniforms.profileMap.value.image.data
          const target=targets[l],args=[target,0,0,target.width,target.height]
          let grid
          if(gpu)grid=await renderer.readRenderTargetPixelsAsync(...args)
          else{
            const gl=renderer.getContext()
            grid=new Float32Array(ref.length)
            renderer.setRenderTarget(target)
            gl.readPixels(0,0,target.width,target.height,gl.RGBA,gl.FLOAT,grid)
            renderer.setRenderTarget(null)
          }
          if(!(grid instanceof Float32Array)||grid.length!==ref.length)throw Error('Wrong grid '+grid.constructor.name+' '+grid.length)
          for(let k=0;k<ref.length;k+=8){
            for(let c=0;c<3;c++)position=Math.max(position,Math.abs(grid[k+c]-ref[k+c]))
            // Free-fall underside thickness and signed pool clearance.
            for(let c=6;c<8;c++)position=Math.max(position,Math.abs(grid[k+c]-ref[k+c]))
            foam=Math.max(foam,Math.abs(grid[k+3]-ref[k+3]))
            chart=Math.max(chart,Math.abs(grid[k+4]-ref[k+4]))
            margin=Math.max(margin,Math.abs(grid[k+5]-ref[k+5]))
            if((grid[k+5]<0)!==(ref[k+5]<0))holes++
            power+=(grid[k+3]-ref[k+3])**2
            count++
          }
        }
      }
      cpu.dispose();gpuGrid.dispose()
    }
    surf=await verifySurf(renderer,native,camera,draw,targets)
  }finally{renderer.dispose()}
  return {api:gpu?'webgpu':'webgl2',bankBytes,count,position,chart,margin,holes,foam,foamRms:Math.sqrt(power/count),surf}
}

async function verifySurf(renderer,native,camera,draw,targets){
  let position=0,chart=0,foam=0,power=0,count=0,runoutMetrics
  for(const runout of [false,{cell:.14,warm:.6,minX:-4,maxX:4}]){
    const options={seed:6138,runout,columns:128,rows:132,level:.12}
    const cpu=createBreaker({...options,accelerate:false}),grid=createBreaker(options)
    try{
      const gpuRunout=runout&&native?grid.runout:null
      if(gpuRunout){
        await gpuRunout.prepare(renderer)
        if(gpuRunout.backend!=='webgpu')throw Error('Expected WebGPU runout backend')
        runoutMetrics={depthRms:0,foam:0,wet:0,reach:0,pack:0}
      }
      for(const t of [.18,1.77,2.52,2.87,3.01,3.26,3.91,5.23]){
        targets.length=0
        cpu.update(t)
        grid.update(t,native,draw,camera)
        const rev=gpuRunout?gpuRunout.sim.revision:0
        const steps=gpuRunout?gpuRunout.sim.steps:0
        grid.update(t,native,draw,camera)
        renderer.setRenderTarget(null)
        if(targets.length!==1)throw Error('Missing or redundant surf grid')
        if(gpuRunout){
          if(gpuRunout.sim.revision!==rev||gpuRunout.sim.steps!==steps)throw Error('Redundant runout update')
          if(gpuRunout.probing)throw Error('Unexpected runout CPU probe')
          await verifyRunout(renderer,gpuRunout,cpu.runout,runoutMetrics)
        }
        const target=targets[0],args=[target,0,0,target.width,target.height]
        const ref=cpu.scene.children[0].material.uniforms.profileMap.value.image.data
        let bytes
        if(native)bytes=await renderer.readRenderTargetPixelsAsync(...args)
        else{
          const gl=renderer.getContext()
          bytes=new Float32Array(ref.length)
          renderer.setRenderTarget(target)
          gl.readPixels(0,0,target.width,target.height,gl.RGBA,gl.FLOAT,bytes)
          renderer.setRenderTarget(null)
        }
        if(!(bytes instanceof Float32Array)||bytes.length!==ref.length)throw Error('Wrong surf grid')
        for(let k=0;k<ref.length;k+=8){
          const diff=Math.hypot(bytes[k]-ref[k],bytes[k+1]-ref[k+1],bytes[k+2]-ref[k+2])
          position=Math.max(position,diff)
          power+=diff*diff;count++
          foam=Math.max(foam,Math.abs(bytes[k+3]-ref[k+3]))
          chart=Math.max(chart,Math.abs(bytes[k+4]-ref[k+4]))
        }
      }
    }finally{grid.dispose();cpu.dispose()}
  }
  return {position,rms:Math.sqrt(power/count),foam,chart,count,runout:runoutMetrics}
}

// Verify native WebGPU runout state, physical reach, and packed rgba16float
// storage texture (two padded tiles) against the same GPU readState() and CPU.
async function verifyRunout(renderer,gpuRunout,cpuRunout,metrics){
  const sim=gpuRunout.sim,ref=cpuRunout.sim,{nx,nz}=sim
  if(sim.tick!==ref.tick)throw Error('Runout clock mismatch')
  const state=await sim.readState()
  const reach=await gpuRunout.measureReach()
  if(gpuRunout.probing)throw Error('Unexpected runout CPU probe')
  const reachDiff=Math.abs(reach-cpuRunout.reach)
  if(!Number.isFinite(reach)||reachDiff>sim.cell+1e-6)throw Error('Runout reach mismatch '+reachDiff)
  metrics.reach=Math.max(metrics.reach,reachDiff)
  let square=0,foam=0,wet=0
  for(let k=0;k<state.depth.length;k++){
    square+=(state.depth[k]-ref.depth[k])**2
    foam+=Math.abs(state.foam[k]-ref.foam[k])
    wet+=Math.abs(state.wet[k]-ref.wet[k])
  }
  metrics.depthRms=Math.max(metrics.depthRms,Math.sqrt(square/state.depth.length))
  metrics.foam=Math.max(metrics.foam,foam/state.foam.length)
  metrics.wet=Math.max(metrics.wet,wet/state.wet.length)
  if(!(metrics.depthRms<.0005&&metrics.foam<.002&&metrics.wet<.003))throw Error('Runout state '+JSON.stringify(metrics))
  const {device}=renderer.backend
  const gpuTex=renderer.backend.get(gpuRunout.texture).texture
  const tile=nz+2,height=2*tile
  const bytesPerRow=Math.ceil(nx*8/256)*256
  const copy=device.createBuffer({size:bytesPerRow*height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
  try{
    const encoder=device.createCommandEncoder()
    encoder.copyTextureToBuffer({texture:gpuTex},{buffer:copy,bytesPerRow,rowsPerImage:height},[nx,height,1])
    device.queue.submit([encoder.finish()])
    await copy.mapAsync(GPUMapMode.READ)
    const raw=new Uint16Array(copy.getMappedRange())
    const rowStride=bytesPerRow/2,fromHalf=DataUtils.fromHalfFloat
    let pack=0
    for(let j=0,k=0;j<nz;j++)for(let i=0;i<nx;i++,k++){
      const a=(j+1)*rowStride+4*i,b=(j+1+tile)*rowStride+4*i
      const d=state.drawnDepth[k],dry=Math.max(0,1-d/.003)
      const z=sim.bed[k]-sim.level+d-.003*dry*dry
      const v=.5*(state.w[k]+state.w[k+nx])
      pack=Math.max(pack,
        Math.abs(fromHalf(raw[a])-z),
        Math.abs(fromHalf(raw[a+1])-state.drawnFoam[k]),
        Math.abs(fromHalf(raw[a+2])-state.wet[k]),
        Math.abs(fromHalf(raw[a+3])-v),
        Math.abs(fromHalf(raw[b])-state.offset[2*k]),
        Math.abs(fromHalf(raw[b+1])-state.offset[2*k+1]),
        Math.abs(fromHalf(raw[b+2])-state.secondOffset[2*k]),
        Math.abs(fromHalf(raw[b+3])-state.secondOffset[2*k+1]))
    }
    if(!(pack<=.004))throw Error('Runout packing error '+pack)
    // Top and bottom 1-texel padding rows of each tile must match adjacent rows.
    for(const [pad,src] of [[0,1],[tile-1,tile-2],[tile,tile+1],[2*tile-1,2*tile-2]]){
      const p=pad*rowStride,s=src*rowStride
      for(let m=0;m<4*nx;m++)if(raw[p+m]!==raw[s+m])throw Error('Runout padding mismatch')
    }
    metrics.pack=Math.max(metrics.pack,pack)
  }finally{copy.destroy()}
}

// Compare the real cell states, not the half-float material textures.
// The staggered CPU reference retains doubles, the compute path uses f32.
export async function verifySwash(device, measure){
  const renderer=new WebGPURenderer({device})
  await renderer.init()
  const seed=6138
  const options={beach:createBeach({seed}),waves:createWaveTrain({seed,anchor:6,depth:.4})}
  const gpu=await createSwashSimulation({...options,renderer,backend:'webgpu'})
  const result={bytes:gpu.bytes,depthRms:0,volume:0,front:0,area:0,foam:0,wet:0,speed:0}
  const keys=['depth','u','w','foam','offset','secondOffset','wet','sheen','crest']
  function identical(a,b){
    for(const k of keys)if(a[k].some((v,i)=>v!==b[k][i]))throw Error('Irreproducible swash '+k)
  }
  try{
    const cpu=createSwash(options)
    let baseline
    for(const t of [0,.5,1.8,2.6,3.6,4.7,5.9,8,12.25]){
      gpu.advance(t);cpu.advance(t)
      const revision=gpu.revision
      gpu.advance(t)
      if(gpu.revision!==revision||cpu.tick!==gpu.tick)throw Error('Swash clock')
      const a=await gpu.readState()
      if(t===1.8)baseline=a
      for(const k of keys)if(!a[k].every(Number.isFinite))throw Error('Invalid '+k)
      const b=cpu.measure(),c=await gpu.measure()
      let square=0,foam=0,wet=0
      for(let k=0;k<a.depth.length;k++){
        if(a.depth[k]<0||a.foam[k]<0||a.foam[k]>1.9001)throw Error('Invalid depth or foam')
        square+=(a.depth[k]-cpu.depth[k])**2
        foam+=Math.abs(a.foam[k]-cpu.foam[k])
        wet+=Math.abs(a.wet[k]-cpu.wet[k])
      }
      result.depthRms=Math.max(result.depthRms,Math.sqrt(square/a.depth.length))
      result.foam=Math.max(result.foam,foam/a.foam.length)
      result.wet=Math.max(result.wet,wet/a.wet.length)
      result.area=Math.max(result.area,Math.abs(b.foamArea-c.foamArea))
      result.speed=Math.max(result.speed,Math.abs(b.speed-c.speed))
      result.front=Math.max(result.front,Math.abs(b.front-c.front))
      result.volume=Math.max(result.volume,Math.abs(b.volume-c.volume))
    }
    gpu.advance(1.8)
    const a=gpu.readState()
    gpu.reset()
    identical(await a,baseline)
    for(let i=1;i<=108;i++)gpu.advance(i/60)
    identical(await gpu.readState(),baseline)
    gpu.primeAt(278831.25)
    if(!Number.isFinite((await gpu.measure()).front))throw Error('Invalid long swash clock')
    gpu.advance(1.8)
    identical(await gpu.readState(),baseline)
    if(measure){
      gpu.advance(2-1/60)
      result.computeMs=await measure((t,q)=>gpu.advance(t,q))
    }
    return result
  }finally{gpu.dispose();gpu.dispose();renderer.dispose()}
}
