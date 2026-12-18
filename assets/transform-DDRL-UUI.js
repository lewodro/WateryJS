function e(e){return`
const N=${e}u;
const NN=N*N;
struct Mode { seed:vec4f, wave:vec4f }
struct Line { a:vec4f, b:vec4f }
struct Clock { time:vec4f, drift:vec4f, length:vec4f }
@group(0) @binding(0) var<storage,read> modes:array<Mode>;
@group(0) @binding(1) var<storage,read> roots:array<vec2f>;
@group(0) @binding(2) var<storage,read_write> rows:array<Line>;
@group(0) @binding(3) var<uniform> clock:Clock;
@group(0) @binding(4) var<storage,read> history:array<vec2f>;
@group(0) @binding(5) var<storage,read_write> stock:array<vec2f>;
@group(0) @binding(6) var bank:texture_storage_2d_array<rgba16float,write>;
var<workgroup> data:array<Line,${e}>;
fn turn4(v:vec4f,r:vec2f)->vec4f{
  return r.x*v+r.y*vec4f(-v.y,v.x,-v.w,v.z);
}
fn butterfly(i:u32,v:Line)->Line{
  data[reverseBits(i)>>${32-Math.log2(e)}u]=v;
  workgroupBarrier();
  for(var span=1u;span<N;span*=2u){
    if(i<N/2u){
      let j=i%span;
      let a=(i/span)*(2u*span)+j;
      let l=data[a];
      let r=data[a+span];
      let rotation=roots[j*N/(2u*span)];
      let c=turn4(r.a,rotation);
      let d=turn4(r.b,rotation);
      data[a]=Line(l.a+c,l.b+d);
      data[a+span]=Line(l.a-c,l.b-d);
    }
    workgroupBarrier();
  }
  return data[i];
}
fn rotate(m:Mode)->vec2f{
  let a=m.seed.xy*clock.time.w+m.seed.zw*clock.time.z;
  let phi=clock.time.x*m.wave.x;
  return cos(phi)*a+sin(phi)*vec2f(a.y,-a.x);
}
@compute @workgroup_size(${e})
fn east(@builtin(local_invocation_index) x:u32,@builtin(workgroup_id) g:vec3u){
  let origin=g.y*NN;
  let p=origin+x+N*g.x;
  let q=origin+((N-x)&(N-1u))+N*((N-g.x)&(N-1u));
  let a=modes[p];
  let h=rotate(a)+rotate(modes[q])*vec2f(1.,-1.);
  let k=a.wave.w;
  let ux=a.wave.y;
  let uz=a.wave.z;
  let chop=clock.drift.z;
  let s=vec2f(-h.y,h.x);
  let u=vec4f(chop*(ux*s-uz*h),h*(1.-k*ux));
  let v=vec4f(k*(uz-chop*ux*ux)*s,-chop*k*uz*(uz*h+ux*s));
  rows[p]=butterfly(x,Line(u,v));
}
fn at(p:vec2i,origin:u32)->vec2f{
  let id=vec2u(p)&vec2u(N-1u);
  return history[origin+id.x+N*id.y];
}
fn advect(p:vec2f,origin:u32)->vec2f{
  let cell=vec2i(floor(p));
  let u=fract(p);
  return mix(mix(at(cell,origin),at(cell+vec2i(1,0),origin),u.x),
    mix(at(cell+vec2i(0,1),origin),at(cell+vec2i(1),origin),u.x),u.y);
}
@compute @workgroup_size(${e})
fn north(@builtin(local_invocation_index) z:u32,@builtin(workgroup_id) g:vec3u){
  let band=g.y;
  let index=g.x+N*z+NN*band;
  let p=vec2i(i32(g.x),i32(z));
  let v=butterfly(z,rows[index]);
  let slope=vec2f(v.a.w,v.b.x);
  let J=(1.+v.b.y)*(1.+v.b.z)-v.b.w*v.b.w;
  let birth=smoothstep(.21,.47,1.-J)*smoothstep(-.02,.16,v.a.z*vec3f(1.,3.,12.)[band]);
  let dt=clock.time.y;
  var old=vec2f(0.);
  if(dt>0.){
    let delta=dt*f32(N)/clock.length[band]*(clock.drift.xy+vec2f(.084,-.041));
    old=advect(vec2f(p)-delta,NN*band)*exp(-dt/vec3f(2.5,1.42,.64)[band]);
  }
  let coverage=max(birth,old.x);
  let age=select(0.,old.y+dt*old.x,old.x>birth && old.x>.0004);
  stock[index]=vec2f(coverage,age);
  textureStore(bank,p,i32(band),vec4f(v.a.x,v.a.z,v.a.y,v.b.w));
  textureStore(bank,p,i32(band+3u),vec4f(slope,v.b.y,v.b.z));
  textureStore(bank,p,i32(band+6u),vec4f(coverage,age,dot(slope,slope),J));
}
`}async function t(t,n,r,{signal:i}={}){let a=n.n,o=a*a*3;if(!t||!r||r.format!==`rgba16float`||r.width!==a||r.height!==a||r.depthOrArrayLayers!==9)throw TypeError(`Expected an ocean storage array`);if(!(r.usage&GPUTextureUsage.STORAGE_BINDING)||!(r.usage&GPUTextureUsage.TEXTURE_BINDING))throw TypeError(`Missing ocean texture usage`);if(a>t.limits.maxComputeInvocationsPerWorkgroup||a>t.limits.maxComputeWorkgroupSizeX||32*a>t.limits.maxComputeWorkgroupStorageSize)throw RangeError(`Ocean workgroup does not fit`);i?.throwIfAborted();let s=[],c=0,l=!1,u=(e,n,r=GPUBufferUsage.STORAGE)=>{let i=t.createBuffer({label:`WateryJS sea `+e,size:n,usage:r});return s.push(i),c+=n,i};function d(){if(!l){l=!0;for(let e of s)e.destroy()}}let f=(e,n)=>t.createComputePipelineAsync({label:`WateryJS `+n,layout:`auto`,compute:{module:e,entryPoint:n}});try{let s=t.createShaderModule({label:`WateryJS dynamic ocean`,code:e(a)}),p=t.createShaderModule({label:`WateryJS sea variance filter`,code:`
@group(0) @binding(0) var source:texture_2d_array<f32>;
@group(0) @binding(1) var dest:texture_storage_2d_array<rgba16float,write>;
@compute @workgroup_size(8,8,1)
fn filterLevel(@builtin(global_invocation_id) id:vec3u){
  if(any(id.xy>=textureDimensions(dest))){return;}
  let p=vec2i(id.xy)*2;
  let j=i32(id.z);
  let s=textureLoad(source,p,j,0)+textureLoad(source,p+vec2i(1,0),j,0)
    +textureLoad(source,p+vec2i(0,1),j,0)+textureLoad(source,p+vec2i(1),j,0);
  textureStore(dest,vec2i(id.xy),j,s*.25);
}`}),[m,h,g]=await Promise.all([f(s,`east`),f(s,`north`),f(p,`filterLevel`)]);i?.throwIfAborted();let _=GPUBufferUsage,v=_.STORAGE|_.COPY_DST,y=u(`spectrum`,32*o,v),b=u(`rows`,32*o),x=[u(`foam A`,8*o),u(`foam B`,8*o)],S=u(`time`,48,_.UNIFORM|_.COPY_DST),C=u(`twiddle`,4*a,v),w=new Float32Array(a);for(let e=0;e<a/2;e++)w[2*e]=Math.cos(2*Math.PI*e/a),w[2*e+1]=Math.sin(2*Math.PI*e/a);t.queue.writeBuffer(C,0,w);let T=e=>r.createView({dimension:`2d-array`,baseMipLevel:e,mipLevelCount:1,arrayLayerCount:9}),E=Array.from({length:r.mipLevelCount},(e,t)=>T(t)),D=(e,n)=>t.createBindGroup({layout:e.getBindGroupLayout(0),entries:n}),O=(e,t)=>({binding:e,resource:{buffer:t}}),k=D(m,[O(0,y),O(1,C),O(2,b),O(3,S)]),A=x.map((e,t)=>D(h,[O(1,C),O(2,b),O(3,S),O(4,e),O(5,x[1-t]),{binding:6,resource:E[0]}])),j=E.slice(1).map((e,t)=>D(g,[{binding:0,resource:E[t]},{binding:1,resource:e}])),M=Float32Array.of(0,0,1,1,...n.flow,n.stats.compression,0,...n.lengths,0),N=new Float32Array(o*8),P,F=0,I,L=0,R=1,z=1;function B(e,r=1,i=1,o){if(l)throw Error(`Ocean transform disposed`);if(![e,r,i].every(Number.isFinite)||r<0||i<0)throw RangeError(`Invalid sea time or energy`);if(I===e&&R===r&&z===i)return;let s=e-I;(P===void 0||Math.abs(e-P)>128)&&(P=Math.floor(e/128)*128,t.queue.writeBuffer(y,0,n.encode(P,N))),R=r,z=i,M[0]=e-P,M[1]=s>0&&s<=.26?s:0,M[2]=R,M[3]=z,t.queue.writeBuffer(S,0,M);let c=t.createCommandEncoder({label:`WateryJS ocean fields`}),u=c.beginComputePass(o?{timestampWrites:o}:{});if(u.setPipeline(m),u.setBindGroup(0,k),u.dispatchWorkgroups(a,3),u.setPipeline(h),u.setBindGroup(0,A[F]),u.dispatchWorkgroups(a,3),j.length){u.setPipeline(g);for(let e=0;e<j.length;e++){let t=Math.ceil((a>>e+1)/8);u.setBindGroup(0,j[e]),u.dispatchWorkgroups(t,t,9)}}u.end(),t.queue.submit([c.finish()]),F=1-F,I=e,L++}return{update:B,dispose:d,bytes:c,get version(){return L},get time(){return I}}}catch(e){throw d(),e}}export{t as createOceanTransform};