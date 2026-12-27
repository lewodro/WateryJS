// Runs in headless Chromium. Keep binary transfers off the DevTools pipe.
export async function prepare({nx,ny,nz,r,np,capacity,source,software}){
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'})
  if(!adapter)throw Error('No WebGPU adapter available')
  if(!software&&(adapter.info.isFallbackAdapter||adapter.info.vendor==="google"||/swiftshader|llvmpipe/i.test(adapter.info.description)))throw Error('Software adapter detected. Pass --software to opt in.')
  const n=nx*ny*nz,tiles=Math.ceil(n/256)
  const sizes=[24*np,4*n,48*capacity,28*capacity,4*(tiles+2*Math.ceil(tiles/256)),36,4*nx*nz,12,4]
  const max=Math.max(...sizes)
  if(max>adapter.limits.maxStorageBufferBindingSize||max>adapter.limits.maxBufferSize)
    throw Error('Largest binding '+max+' bytes, adapter supports '+adapter.limits.maxStorageBufferBindingSize+'. Reduce crest width.')
  const device=await adapter.requestDevice({requiredLimits:{
    maxStorageBufferBindingSize:max,maxBufferSize:max
  }})
  let failure
  device.onuncapturederror=e=>{failure=e.error.message;console.error(failure)}
  device.lost.then(e=>{failure=e.message||'Device lost'})
  const prefix=Object.entries({nx,ny,nz,np,n,capacity}).map(([k,v])=>'const '+k+'='+v+'u;').join('\n')
  const module=device.createShaderModule({code:prefix+'\nconst r='+r+'.0;\n'+source})
  const info=await module.getCompilationInfo()
  const errors=info.messages.filter(m=>m.type==='error')
  if(errors.length)throw Error(errors.map(e=>e.lineNum+' '+e.message).join('\n'))
  const U=GPUBufferUsage
  const buffer=(size,usage)=>device.createBuffer({size,usage})
  const buffers=sizes.map((size,i)=>buffer(size,(i===8?U.UNIFORM:U.STORAGE)|U.COPY_DST|U.COPY_SRC))
  const layout=device.createBindGroupLayout({entries:buffers.map((_,binding)=>({
    binding,visibility:GPUShaderStage.COMPUTE,
    buffer:{type:binding===8?'uniform':binding===6?'read-only-storage':'storage'}
  }))})
  const bind=device.createBindGroup({layout,entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))})
  const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]})
  const pipelines={}
  for(const entry of source.matchAll(/@compute @workgroup_size\(\d+\)\s+fn (\w+)/g)){
    const entryPoint=entry[1]
    pipelines[entryPoint]=await device.createComputePipelineAsync({layout:pipelineLayout,compute:{module,entryPoint}})
  }
  const commands=buffer(12,U.INDIRECT|U.COPY_DST)
  const chunk=16*1024*1024
  const stage=buffer(Math.min(chunk,sizes[0]),U.COPY_DST|U.MAP_READ)
  async function upload(index,path){
    const reader=(await fetch(path)).body.getReader()
    let offset=0,tail=new Uint8Array()
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      const data=new Uint8Array(tail.length+value.length)
      data.set(tail);data.set(value,tail.length)
      const length=data.length-data.length%4
      if(length)device.queue.writeBuffer(buffers[index],offset,data,0,length)
      offset+=length
      tail=data.slice(length)
    }
    if(tail.length||offset!==sizes[index])throw Error('Incomplete initial data')
  }
  await upload(0,'/particles')
  await upload(6,'/bed')
  async function read(index,offset,length){
    const cmd=device.createCommandEncoder()
    cmd.copyBufferToBuffer(buffers[index],offset,stage,0,length)
    device.queue.submit([cmd.finish()])
    await stage.mapAsync(GPUMapMode.READ,0,length)
    const result=stage.getMappedRange(0,length).slice(0)
    stage.unmap()
    if(failure)throw Error(failure)
    return result
  }
  window.download=async()=>{
    for(let i=0;i<sizes[0];i+=chunk){
      const body=await read(0,i,Math.min(chunk,sizes[0]-i))
      const res=await fetch('/output',{method:'POST',body})
      if(!res.ok)throw Error('Frame write failed')
    }
  }
  window.advance=async peak=>{
    const steps=Math.ceil(r*Math.max(10,peak)/16)
    device.queue.writeBuffer(buffers[8],0,new Float32Array([1/(24*steps)]))
    let state
    for(let s=0;s<steps;s++){
      const cmd=device.createCommandEncoder()
      cmd.clearBuffer(buffers[1])
      cmd.clearBuffer(buffers[5])
      let pass=cmd.beginComputePass()
      pass.setBindGroup(0,bind)
      function run(name,count){
        pass.setPipeline(pipelines[name])
        if(!count)pass.dispatchWorkgroupsIndirect(commands,0)
        else pass.dispatchWorkgroups(Math.min(65535,count),Math.ceil(count/65535))
      }
      const groups=Math.ceil(np/256)
      run('mark',groups)
      run('census',Math.ceil(tiles/256))
      run('subtotal',Math.ceil(tiles/65536))
      run('schedule',1)
      run('compact',Math.ceil(tiles/256))
      run('scatter',groups)
      pass.end()
      cmd.copyBufferToBuffer(buffers[7],0,commands,0,12)
      pass=cmd.beginComputePass()
      pass.setBindGroup(0,bind)
      run('normalizeFaces')
      run('initPressure')
      run('startCG',1)
      for(let k=0;k<24+5*r;k++){
        run('matvec');run('alpha',1);run('advanceCG');run('beta',1);run('updateCG')
      }
      run('project')
      run('measure')
      run('finish',1)
      run('advect',groups)
      pass.end()
      device.queue.submit([cmd.finish()])
      const data=await read(5,0,36)
      const words=new Uint32Array(data),floats=new Float32Array(data)
      if(words[8])throw Error('Active grid exceeded its slot budget')
      if(!Number.isFinite(floats[4])||floats[4]>100)throw Error('Unstable particle velocity')
      state={peak:floats[4],slots:words[0],divergence:r*Math.sqrt(floats[6]/(np/8))}
    }
    return state
  }
  return {adapter:adapter.info.description||adapter.info.vendor,sizes,bytes:sizes.reduce((a,b)=>a+b)}
}
