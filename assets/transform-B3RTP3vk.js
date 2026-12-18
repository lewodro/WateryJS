function e(e,t){return`
const N=${e}u;
const HALF:f32=${t};
@group(0) @binding(0) var<storage,read> coefficients:array<vec4f>;
@group(0) @binding(1) var<storage,read> roots:array<vec2f>;
@group(0) @binding(2) var<storage,read_write> grid:array<vec2f>;
@group(0) @binding(3) var<uniform> clock:vec4f;
@group(0) @binding(4) var<storage,read_write> peak:atomic<u32>;
@group(0) @binding(5) var image:texture_storage_2d<rgba16float,write>;
var<workgroup> data:array<vec2f,${e}>;
var<workgroup> crest:atomic<u32>; // zero-initialized by WebGPU
// Radix-2 decimation in time; roots[j]=exp(+2*pi*i*j/N).
fn fft(i:u32,v:vec2f)->vec2f{
  data[reverseBits(i)>>${32-Math.log2(e)}u]=v;
  workgroupBarrier();
  for(var span=1u;span<N;span*=2u){
    if(i<N/2u){
      let j=i%span;
      let a=(i/span)*(2u*span)+j;
      let r=roots[j*N/(2u*span)];
      let b=data[a+span];
      let c=vec2f(r.x*b.x-r.y*b.y,r.x*b.y+r.y*b.x);
      let l=data[a];
      data[a]=l+c;
      data[a+span]=l-c;
    }
    workgroupBarrier();
  }
  return data[i];
}
// Row pass: advance each mode, (A+iB)*exp(-iWt), then transform along x.
@compute @workgroup_size(${e})
fn rows(@builtin(local_invocation_index) x:u32,@builtin(workgroup_id) g:vec3u){
  let p=x+N*g.x;
  let m=coefficients[p];
  let phi=m.z*clock.x;
  let c=cos(phi);
  let s=sin(phi);
  grid[p]=fft(x,vec2f(m.x*c+m.y*s,m.y*c-m.x*s));
}
// Column pass, in place. Bitcasts of non-negative floats order like u32,
// so atomicMax over them yields the max |height| of the band.
@compute @workgroup_size(${e})
fn columns(@builtin(local_invocation_index) z:u32,@builtin(workgroup_id) g:vec3u){
  let p=g.x+N*z;
  let v=fft(z,grid[p]);
  grid[p]=v;
  atomicMax(&crest,bitcast<u32>(abs(v.x)));
  workgroupBarrier();
  if(z==0u){atomicMax(&peak,atomicLoad(&crest));}
}
// Periodic centred differences of the real height, metres per metre.
@compute @workgroup_size(8,8)
fn slopes(@builtin(global_invocation_id) id:vec3u){
  let x=id.x;
  let z=id.y;
  let m=N-1u;
  let dx=grid[((x+1u)&m)+N*z].x-grid[((x+m)&m)+N*z].x;
  let dz=grid[x+N*((z+1u)&m)].x-grid[x+N*((z+m)&m)].x;
  var bound=0.;
  if((x|z)==0u){bound=bitcast<f32>(atomicLoad(&peak));}
  textureStore(image,vec2u(x,z),vec4f(grid[x+N*z].x,dx*HALF,dz*HALF,bound));
}
`}async function t(t,n,r,{signal:i}={}){if(!t||!Array.isArray(n)||n.length!==2||!Array.isArray(r)||r.length!==2||r[0]===r[1])throw TypeError(`Expected a device, two bands and two distinct targets`);let a=t.limits,o=GPUTextureUsage,s=o.TEXTURE_BINDING|o.STORAGE_BINDING;n.forEach(({size:e,spacing:t,coefficients:n},i)=>{let o=r[i];if(!Number.isInteger(e)||e<32||e>256||e&e-1)throw RangeError(`Band size must be a power of two in 32..256`);if(!(t>0&&Number.isFinite(t)))throw RangeError(`Band spacing must be positive and finite`);if(!(n instanceof Float32Array)||n.length!==4*e*e)throw TypeError(`Expected dense vec4f band coefficients`);if(!o||o.format!==`rgba16float`||o.dimension!==`2d`||o.width!==e||o.height!==e||o.depthOrArrayLayers!==1||(o.usage&s)!==s)throw TypeError(`Expected an n×n rgba16float texture with texture and storage binding`);if(e>a.maxComputeInvocationsPerWorkgroup||e>a.maxComputeWorkgroupSizeX||8*e+4>a.maxComputeWorkgroupStorageSize||16*e*e>a.maxStorageBufferBindingSize)throw RangeError(`Lagoon workgroup does not fit device limits`)}),i?.throwIfAborted();let c=[],l=0,u=!1,d=0,f,p=(e,n,r)=>{let i=t.createBuffer({label:`WateryJS lagoon `+e,size:n,usage:r});return c.push(i),l+=n,i};function m(){if(!u){u=!0;for(let e of c)e.destroy()}}try{let a=await Promise.all(n.map(({size:n,spacing:r},i)=>{let a=t.createShaderModule({label:`WateryJS lagoon band ${i}`,code:e(n,.5/r)});return Promise.all([`rows`,`columns`,`slopes`].map(e=>t.createComputePipelineAsync({label:`WateryJS lagoon `+e,layout:`auto`,compute:{module:a,entryPoint:e}})))}));i?.throwIfAborted();let o=GPUBufferUsage,s=p(`clock`,16,o.UNIFORM|o.COPY_DST),c=(e,t)=>({binding:e,resource:{buffer:t}}),h=(e,n)=>t.createBindGroup({layout:e.getBindGroupLayout(0),entries:n}),g=n.map(({size:e,coefficients:n},i)=>{let l=p(`coefficients`,16*e*e,o.STORAGE|o.COPY_DST),u=p(`roots`,4*e,o.STORAGE|o.COPY_DST),d=p(`grid`,8*e*e,o.STORAGE),f=p(`peak`,4,o.STORAGE|o.COPY_DST);t.queue.writeBuffer(l,0,n);let m=new Float32Array(e);for(let t=0;t<e/2;t++)m[2*t]=Math.cos(2*Math.PI*t/e),m[2*t+1]=Math.sin(2*Math.PI*t/e);t.queue.writeBuffer(u,0,m);let g=r[i].createView({dimension:`2d`,baseMipLevel:0,mipLevelCount:1}),[_,v,y]=a[i];return{peak:f,steps:[[_,h(_,[c(0,l),c(1,u),c(2,d),c(3,s)]),e,1],[v,h(v,[c(1,u),c(2,d),c(4,f)]),e,1],[y,h(y,[c(2,d),c(4,f),{binding:5,resource:g}]),e/8,e/8]]}});i?.throwIfAborted();let _=new Float32Array(4);function v(e,n){if(u)throw Error(`Lagoon transform disposed`);if(!Number.isFinite(e))throw RangeError(`Expected finite, already wrapped seconds`);if(e===f)return!1;_[0]=e,t.queue.writeBuffer(s,0,_);let r=t.createCommandEncoder({label:`WateryJS lagoon bands`});for(let e of g)r.clearBuffer(e.peak);let i=r.beginComputePass({label:`WateryJS lagoon transform`,timestampWrites:n});for(let{steps:e}of g)for(let[t,n,r,a]of e)i.setPipeline(t),i.setBindGroup(0,n),i.dispatchWorkgroups(r,a);return i.end(),t.queue.submit([r.finish()]),f=e,d++,!0}return{update:v,dispose:m,bytes:l,get version(){return d}}}catch(e){throw m(),e}}export{t as createLagoonTransform};