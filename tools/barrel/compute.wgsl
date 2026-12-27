// Fixed-point MAC transfers. The full lattice stores only an indirection
// word. All face data and PCG vectors are indexed by compact slot.
struct Marker { x:f32,y:f32,z:f32,u:f32,v:f32,w:f32 }
struct Flux {
  weight:array<atomic<i32>,3>,momentum:array<atomic<i32>,3>,
  old:array<f32,3>,velocity:array<f32,3>
}
struct Cell {
  key:u32, wet:u32, diag:f32, pressure:f32, residual:f32, direction:f32, product:f32
}
struct Control {
  count:u32, groups:u32, rho:f32, factor:f32, peak:atomic<u32>,
  before:f32, after:f32, wet:u32, overflow:atomic<u32>
}
@group(0) @binding(0) var<storage,read_write> markers:array<Marker>;
@group(0) @binding(1) var<storage,read_write> slots:array<atomic<u32>>;
@group(0) @binding(2) var<storage,read_write> flux:array<Flux>;
@group(0) @binding(3) var<storage,read_write> cells:array<Cell>;
@group(0) @binding(4) var<storage,read_write> sums:array<f32>;
@group(0) @binding(5) var<storage,read_write> ctrl:Control;
@group(0) @binding(6) var<storage,read> bed:array<u32>;
@group(0) @binding(7) var<storage,read_write> indirect:array<u32>;
@group(0) @binding(8) var<uniform> dt:f32;

const plane=nx*ny;
const strides=array<u32,3>(1u,nx,plane);
const block=256u;
const tiles=(n+255u)/256u;
const batches=(tiles+255u)/256u;
fn key(p:vec3u)->u32 {return p.x+nx*p.y+plane*p.z;}
fn walls(i:u32)->bool{
  let x=i%nx;let y=i/nx%ny;let z=i/plane;
  return x==0u || x>=nx-1u || z==0u || z>=nz-1u || y>=ny-1u || y<bed[x+nx*z];
}
fn slot(i:u32)->u32 {return atomicLoad(&slots[i]);}
fn id(g:vec3u)->u32 {return g.x+g.y*65535u*block;}

@compute @workgroup_size(256)
fn mark(@builtin(global_invocation_id) g:vec3u){
  let a=id(g);
  if(a>=np){return;}
  let p=markers[a];
  let b=key(vec3u(vec3f(p.x,p.y,p.z)));
  for(var z=0u;z<3u;z++){
    for(var y=0u;y<3u;y++){
      let i=b-plane-nx-1u+z*plane+y*nx;
      atomicOr(&slots[i],1u);atomicOr(&slots[i+1u],1u);atomicOr(&slots[i+2u],1u);
    }
  }
  atomicOr(&slots[b],3u);
}

// Deterministic two-level scan. Reserve slot zero for air outside the band.
@compute @workgroup_size(256)
fn census(@builtin(global_invocation_id) g:vec3u){
  let t=g.x;
  if(t>=tiles){return;}
  var total=0u;
  for(var i=t*block;i<min(n,(t+1u)*block);i++){total+=slot(i)&1u;}
  sums[t]=f32(total);
}
@compute @workgroup_size(256)
fn subtotal(@builtin(global_invocation_id) g:vec3u){
  let b=g.x;
  if(b>=batches){return;}
  var total=0u;
  for(var i=b*block;i<min(tiles,(b+1u)*block);i++){
    let count=u32(sums[i]);sums[i]=f32(total);total+=count;
  }
  sums[tiles+b]=f32(total);
}
@compute @workgroup_size(1)
fn schedule(){
  var total=0u;
  for(var i=0u;i<batches;i++){
    let count=u32(sums[tiles+i]);sums[tiles+i]=f32(total%65536u);sums[tiles+batches+i]=f32(total/65536u);total+=count;
  }
  if(total>=capacity){atomicStore(&ctrl.overflow,1u);total=0u;}
  ctrl.count=total;
  ctrl.groups=(total+255u)/block;
  indirect[0]=min(65535u,ctrl.groups);
  indirect[1]=(ctrl.groups+65534u)/65535u;
  indirect[2]=1u;
}
@compute @workgroup_size(256)
fn compact(@builtin(global_invocation_id) g:vec3u){
  let t=g.x;
  if(t>=tiles || ctrl.count==0u){return;}
  var offset=u32(sums[tiles+batches+t/block])*65536u+u32(sums[tiles+t/block])+u32(sums[t]);
  for(var i=t*block;i<min(n,(t+1u)*block);i++){
    let tag=slot(i);
    if(tag!=0u){
      offset++;
      atomicStore(&slots[i],offset);
      let hydro=max(0.,5.*r-f32(i/nx%ny))*dt*9.81;
      cells[offset]=Cell(i,tag>>1u,0,select(0.,hydro,tag==3u),0,0,0);
      for(var d=0u;d<3u;d++){
        atomicStore(&flux[offset].weight[d],0);
        atomicStore(&flux[offset].momentum[d],0);
      }
    }
  }
}

fn transfer(a:u32,gather:bool){
  if(a>=np || ctrl.count==0u){return;}
  var p=markers[a];
  var x=vec3f(p.x,p.y,p.z);
  var v=vec3f(p.u,p.v,p.w);
  for(var d=0u;d<3u;d++){
    var s=x-vec3f(.5);s[d]+=.5;
    let base=key(vec3u(s));
    let f=fract(s);
    var pic=0.;var delta=0.;
    for(var j=0u;j<8u;j++){
      let b=vec3u(j&1u,(j>>1u)&1u,j>>2u);
      let weights=select(1.-f,f,b!=vec3u(0));
      let w=weights.x*weights.y*weights.z;
      let i=slot(base+key(b));
      if(gather){
        let u=flux[i].velocity[d];
        pic+=w*u;delta+=w*(u-flux[i].old[d]);
      }else{
        atomicAdd(&flux[i].weight[d],i32(round(w*65536.)));
        atomicAdd(&flux[i].momentum[d],i32(round(w*v[d]*65536.)));
      }
    }
    if(gather){v[d]=.975*(v[d]+delta)+.025*pic;}
  }
  if(!gather){return;}
  x+=dt*r*v;
  if(x.x<1. || x.x>=f32(nx-1u)){v.x=0.;x.x=clamp(x.x,1.001,f32(nx)-1.001);}
  if(x.z<1. || x.z>=f32(nz-1u)){v.z=0.;x.z=clamp(x.z,1.001,f32(nz)-1.001);}
  let floorY=f32(bed[u32(x.x)+nx*u32(x.z)]);
  if(x.y<floorY){x.y=floorY+.01;v.y=max(0.,v.y);}
  if(x.y>=f32(ny-1u)){x.y=f32(ny)-1.01;v.y=0.;}
  atomicMax(&ctrl.peak,bitcast<u32>(length(v)));
  v*=exp(-dt*5.*max(0.,1.-min(x.x,f32(nx)-x.x)/(3.*r)));
  markers[a]=Marker(x.x,x.y,x.z,v.x,v.y,v.z);
}
@compute @workgroup_size(256)
fn scatter(@builtin(global_invocation_id) g:vec3u){transfer(id(g),false);}
@compute @workgroup_size(256)
fn advect(@builtin(global_invocation_id) g:vec3u){transfer(id(g),true);}

@compute @workgroup_size(256)
fn normalizeFaces(@builtin(global_invocation_id) g:vec3u){
  let j=id(g)+1u;if(j>ctrl.count){return;}
  let i=cells[j].key;
  for(var d=0u;d<3u;d++){
    let weight=atomicLoad(&flux[j].weight[d]);
    let old=f32(atomicLoad(&flux[j].momentum[d]))/f32(max(weight,1));
    flux[j].old[d]=old;
    flux[j].velocity[d]=select(old-select(0.,9.81*dt,d==1u),0.,walls(i)||walls(i-strides[d]));
  }
}
fn div(j:u32)->f32{
  var result=0.;
  for(var d=0u;d<3u;d++){
    result+=flux[slot(cells[j].key+strides[d])].velocity[d]-flux[j].velocity[d];
  }
  return result;
}
var<workgroup> partial:array<f32,256>;
fn reduce(l:u32,value:f32)->f32{
  partial[l]=value;
  workgroupBarrier();
  for(var step=128u;step>0u;step>>=1u){
    if(l<step){partial[l]+=partial[l+step];}
    workgroupBarrier();
  }
  return partial[0];
}
fn storeSum(i:u32,v:f32){
  let s=reduce(i%block,v);
  if(i%block==0u && i/block<ctrl.groups){sums[i/block]=s;}
}
fn sumGroups(l:u32)->f32{
  var s=0.;
  for(var i=l;i<ctrl.groups;i+=block){s+=sums[i];}
  return reduce(l,s);
}
@compute @workgroup_size(256)
fn initPressure(@builtin(global_invocation_id) g:vec3u){
  let j=id(g)+1u;var v=0.;
  if(j<=ctrl.count && cells[j].wet!=0u){
    let i=cells[j].key;
    var diagonal=0.;var adjacent=0.;
    for(var d=0u;d<3u;d++){
      let s=strides[d];
      adjacent+=cells[slot(i-s)].pressure+cells[slot(i+s)].pressure;
      diagonal+=select(1.,0.,walls(i-s))+select(1.,0.,walls(i+s));
    }
    let b=-div(j)+adjacent-diagonal*cells[j].pressure;
    cells[j].diag=max(1.,diagonal);
    cells[j].residual=b;
    cells[j].direction=b/cells[j].diag;
    v=b*cells[j].direction;
  }
  storeSum(id(g),v);
}
@compute @workgroup_size(256)
fn startCG(@builtin(local_invocation_index) l:u32){
  let rho=sumGroups(l);if(l==0u){ctrl.rho=rho;}
}
@compute @workgroup_size(256)
fn matvec(@builtin(global_invocation_id) g:vec3u){
  let j=id(g)+1u;var v=0.;
  if(j<=ctrl.count && cells[j].wet!=0u){
    let i=cells[j].key;
    let p=cells[j].direction;
    var ap=cells[j].diag*p;
    for(var d=0u;d<3u;d++){
      let s=strides[d];
      ap-=cells[slot(i-s)].direction+cells[slot(i+s)].direction;
    }
    cells[j].product=ap;v=p*ap;
  }
  storeSum(id(g),v);
}
@compute @workgroup_size(256)
fn alpha(@builtin(local_invocation_index) l:u32){
  let denom=sumGroups(l);
  if(l==0u){ctrl.factor=select(0.,ctrl.rho/max(denom,1e-18),denom>1e-18);}
}
@compute @workgroup_size(256)
fn advanceCG(@builtin(global_invocation_id) g:vec3u){
  let j=id(g)+1u;var v=0.;
  if(j<=ctrl.count && cells[j].wet!=0u){
    cells[j].pressure+=ctrl.factor*cells[j].direction;
    let residual=cells[j].residual-ctrl.factor*cells[j].product;
    cells[j].residual=residual;
    v=residual*residual/cells[j].diag;
  }
  storeSum(id(g),v);
}
@compute @workgroup_size(256)
fn beta(@builtin(local_invocation_index) l:u32){
  let next=sumGroups(l);
  if(l==0u){ctrl.factor=next/max(ctrl.rho,1e-18);ctrl.rho=next;}
}
@compute @workgroup_size(256)
fn updateCG(@builtin(global_invocation_id) g:vec3u){
  let j=id(g)+1u;if(j>ctrl.count||cells[j].wet==0u){return;}
  cells[j].direction=cells[j].residual/cells[j].diag+ctrl.factor*cells[j].direction;
}
@compute @workgroup_size(256)
fn project(@builtin(global_invocation_id) g:vec3u){
  let j=id(g)+1u;if(j>ctrl.count){return;}
  let i=cells[j].key;
  for(var d=0u;d<3u;d++){
    let s=strides[d];
    if(!walls(i)&&!walls(i-s)){flux[j].velocity[d]+=cells[slot(i-s)].pressure-cells[j].pressure;}
  }
}
@compute @workgroup_size(256)
fn measure(@builtin(global_invocation_id) g:vec3u){
  let j=id(g)+1u;var v=0.;
  if(j<=ctrl.count&&cells[j].wet!=0u){let b=div(j);v=b*b;}
  storeSum(id(g),v);
}
@compute @workgroup_size(256)
fn finish(@builtin(local_invocation_index) l:u32){
  let s=sumGroups(l);
  if(l==0u){ctrl.after=s;}
}
