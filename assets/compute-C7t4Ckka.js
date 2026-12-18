import{Dr as e,Nn as t}from"./three.core-BkCwB-2w.js";import{Zn as n}from"./three.webgpu-JlT9n-Db.js";import{a as r,i}from"./solver-H6NeyFnM.js";import{r as a}from"./waves-Co8jZ843.js";import{t as o}from"./dialect-CoKnqA30.js";var s=e=>o(Math.fround(e),10);function c({nx:e,nz:t,cell:n,rate:r,level:i,friction:a,laminar:o,foamLife:c,strandLife:l,breaking:u,stir:d,vmax:f,chartStride:p},{runout:m=!1}={}){let h=1/r,g=1/n,_=m?`@group(0) @binding(9) var runoutOut: texture_storage_2d<rgba16float, write>;`:`@group(0) @binding(9) var flowOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(10) var memoryOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(11) var coordsOut: texture_storage_2d<rgba16float, write>;`;return`
const NX: u32 = ${e}u;
const NZ: u32 = ${t}u;
const STRIDE: u32 = ${p}u;
const G: f32 = ${s(9.81)};
const DRY: f32 = ${s(1e-4)};
const WET: f32 = ${s(6e-4)};
const SETTLED: f32 = ${s(6e-4*.3)};
const HALF_WET: f32 = ${s(3e-4)};
const DT: f32 = ${s(h)};
const INV: f32 = ${s(g)};
const K0: f32 = ${s(h*g)};
const FRICTION: f32 = ${s(a)};
const LAMINAR: f32 = ${s(o)};
const VMAX: f32 = ${s(f)};
const BREAKING: f32 = ${s(u)};
const STIR: f32 = ${s(d)};
const DECAY_WET: f32 = ${s(Math.exp(-h/c))};
const DECAY_DRY: f32 = ${s(Math.exp(-h/l))};
const CHART_SPAN: f32 = ${s(h*p)};
const CHART_K: f32 = ${s(h*p*g)};
const MEMORY_SPAN: f32 = ${s(2*h)};
const LEVEL: f32 = ${s(i)};
const NONE: f32 = -1.0e30;

struct Cell {
  flow: vec4f,
  film: vec4f,
  chart: vec4f,
}

@group(0) @binding(0) var<storage, read> terrain: array<vec4f>;
@group(0) @binding(1) var<storage, read> drying: array<vec2f>;
@group(0) @binding(2) var<storage, read> previous: array<Cell>;
@group(0) @binding(3) var<storage, read_write> nextState: array<Cell>;
@group(0) @binding(4) var<storage, read> incoming: array<vec2f>;
@group(0) @binding(5) var<storage, read_write> raw: array<vec4f>;
@group(0) @binding(6) var<storage, read_write> limiter: array<f32>;
@group(0) @binding(7) var<storage, read_write> mid: array<vec4f>;
@group(0) @binding(8) var<uniform> stepInfo: vec4u;
${_}

// Old west-face u at face column i (0..NX) and south-face w at face row j
// (0..NZ). Closed edges and wrapped u32 indices read as zero.
fn uFace(i: u32, j: u32) -> f32 {
  if (i >= NX || j >= NZ) { return 0.0; }
  return previous[j * NX + i].flow.y;
}

fn wFace(i: u32, j: u32) -> f32 {
  if (i >= NX || j >= NZ) { return 0.0; }
  return previous[j * NX + i].flow.z;
}

// Quadratic bed friction and the thin-film (laminar) drag, implicit in the
// new velocity, then the speed cap.
fn drag(v0: f32, side: f32, hf: f32) -> f32 {
  let speed = sqrt(v0 * v0 + side * side);
  let v = v0 / (1.0 + DT * (FRICTION * speed / hf + LAMINAR / (hf * hf)));
  return clamp(v, -VMAX, VMAX);
}

// Interior west face of cell (i,j), i > 0. Returns (u, face depth).
fn xFace(i: u32, j: u32) -> vec2f {
  let kR = j * NX + i;
  let kL = kR - 1u;
  let bL = terrain[kL].x;
  let bR = terrain[kR].x;
  let eL = bL + previous[kL].flow.x;
  let eR = bR + previous[kR].flow.x;
  // Upwind face depth: highest surface over highest bed (wetting/drying).
  let hf = max(eL, eR) - max(bL, bR);
  if (hf <= DRY) { return vec2f(0.0); }
  let uf = previous[kR].flow.y;
  var adv: f32;
  if (uf > 0.0) { adv = uf * (uf - uFace(i - 1u, j)); } else { adv = uf * (uFace(i + 1u, j) - uf); }
  let wa = 0.25 * (wFace(i - 1u, j) + wFace(i, j) + wFace(i - 1u, j + 1u) + wFace(i, j + 1u));
  if (wa > 0.0) {
    if (j > 0u) { adv += wa * (uf - uFace(i, j - 1u)); }
  } else if (j < NZ - 1u) {
    adv += wa * (uFace(i, j + 1u) - uf);
  }
  let v = uf - K0 * (G * (eR - eL) + adv);
  return vec2f(drag(v, wa, hf), hf);
}

// Interior south face of cell (i,j), j > 0. Returns (w, face depth).
fn zFace(i: u32, j: u32) -> vec2f {
  let kN = j * NX + i;
  let kS = kN - NX;
  let bS = terrain[kS].x;
  let bN = terrain[kN].x;
  let eS = bS + previous[kS].flow.x;
  let eN = bN + previous[kN].flow.x;
  let hf = max(eS, eN) - max(bS, bN);
  if (hf <= DRY) { return vec2f(0.0); }
  let wf = previous[kN].flow.z;
  var adv: f32;
  if (wf > 0.0) { adv = wf * (wf - wFace(i, j - 1u)); } else { adv = wf * (wFace(i, j + 1u) - wf); }
  let ua = 0.25 * (uFace(i, j - 1u) + uFace(i + 1u, j - 1u) + uFace(i, j) + uFace(i + 1u, j));
  if (ua > 0.0) {
    if (i > 0u) { adv += ua * (wf - wFace(i - 1u, j)); }
  } else if (i < NX - 1u) {
    adv += ua * (wFace(i + 1u, j) - wf);
  }
  let v = wf - K0 * (G * (eN - eS) + adv);
  return vec2f(drag(v, ua, hf), hf);
}

// Offshore Flather edge: the outgoing Riemann invariant leaves freely while
// the incoming wave enters with twice its elevation. Shallow edges are closed.
fn edgeFace(i: u32) -> vec2f {
  let bed = terrain[i].x;
  if (bed > -0.03) { return vec2f(0.0); }
  let d0 = -bed;
  let c = sqrt(G * d0);
  let wave = incoming[stepInfo.y + i].x;
  let e0 = bed + previous[i].flow.x;
  let v = c / d0 * (2.0 * wave - e0);
  return vec2f(clamp(v, -VMAX, VMAX), max(0.0, d0 + 0.5 * (wave + e0)));
}

fn inflowFoam(i: u32) -> f32 {
  if (terrain[i].x > -0.03) { return 0.0; }
  return incoming[stepInfo.y + i].y;
}

@compute @workgroup_size(8, 8)
fn momentum(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let j = id.y;
  if (i >= NX || j >= NZ) { return; }
  var xf = vec2f(0.0);
  if (i > 0u) { xf = xFace(i, j); }
  var zf: vec2f;
  if (j > 0u) { zf = zFace(i, j); } else { zf = edgeFace(i); }
  // Volume flux = new face velocity × face depth.
  raw[j * NX + i] = vec4f(xf.x, zf.x, xf.y * xf.x, zf.y * zf.x);
}

// Raw volume fluxes through west (i) and south (j) faces; closed edges zero.
fn huAt(i: u32, j: u32) -> f32 {
  if (i >= NX) { return 0.0; }
  return raw[j * NX + i].z;
}

fn hwAt(i: u32, j: u32) -> f32 {
  if (j >= NZ) { return 0.0; }
  return raw[j * NX + i].w;
}

// Outgoing volume over one step, from face fluxes/velocities (l,r,d,t).
fn outgoing(l: f32, r: f32, d: f32, t: f32) -> f32 {
  return K0 * (max(r, 0.0) - min(l, 0.0) + max(t, 0.0) - min(d, 0.0));
}

@compute @workgroup_size(8, 8)
fn limitFlux(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let j = id.y;
  if (i >= NX || j >= NZ) { return; }
  let k = j * NX + i;
  // Scale outflow so a cell can never drain below zero depth.
  let outflow = outgoing(huAt(i, j), huAt(i + 1u, j), hwAt(i, j), hwAt(i, j + 1u));
  let h = previous[k].flow.x;
  var s = 1.0;
  if (outflow > h) { s = h / outflow; }
  limiter[k] = s;
}

// Limited west face of (i,j): (u, flux). The donor (upwind) cell's limiter
// applies; the west edge and the face beyond the east edge are zero.
fn limitedX(i: u32, j: u32) -> vec2f {
  if (i == 0u || i >= NX) { return vec2f(0.0); }
  let k = j * NX + i;
  let f = raw[k];
  var s: f32;
  if (f.z > 0.0) { s = limiter[k - 1u]; } else { s = limiter[k]; }
  return vec2f(f.x, f.z) * s;
}

// Limited south face of (i,j): (w, flux). Inflow over the offshore edge has
// no donor cell and is not limited; the face beyond the north edge is zero.
fn limitedZ(i: u32, j: u32) -> vec2f {
  if (j >= NZ) { return vec2f(0.0); }
  let k = j * NX + i;
  let f = raw[k];
  var s = 1.0;
  if (f.w > 0.0) {
    if (j > 0u) { s = limiter[k - NX]; }
  } else {
    s = limiter[k];
  }
  return vec2f(f.y, f.w) * s;
}

@compute @workgroup_size(8, 8)
fn continuity(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let j = id.y;
  if (i >= NX || j >= NZ) { return; }
  let k = j * NX + i;
  let west = limitedX(i, j);
  let east = limitedX(i + 1u, j);
  let south = limitedZ(i, j);
  let north = limitedZ(i, j + 1u);
  // Conservative depth update, then infiltration into unsaturated sand.
  var d = previous[k].flow.x + K0 * (west.y - east.y + south.y - north.y);
  if (d > 0.0) {
    d -= DT * terrain[k].z;
    if (d < 1e-5) { d = 0.0; }
  } else {
    d = 0.0;
  }
  // Foam outflow fraction limited to the cell content (foam stays >= 0).
  let foamOut = outgoing(west.x, east.x, south.x, north.x);
  var s = 1.0;
  if (foamOut > 1.0) { s = 1.0 / foamOut; }
  mid[k] = vec4f(d, west.x, south.x, s);
}

// Foam leaving cell k per unit outflow velocity (density × outflow limiter).
fn carried(k: u32) -> f32 {
  return previous[k].flow.w * mid[k].w;
}

// Semi-Lagrangian step of both material charts; a chart resets to zero on
// its own phase of the period so stretching stays bounded.
fn advectCharts(i: u32, j: u32, h: f32, uc: f32, wc: f32) -> vec4f {
  if (h < SETTLED && uc == 0.0 && wc == 0.0) { return vec4f(0.0); }
  let px = clamp(f32(i) - uc * CHART_K, 0.0, f32(NX - 1u));
  let pz = clamp(f32(j) - wc * CHART_K, 0.0, f32(NZ - 1u));
  let a = min(NX - 2u, u32(floor(px)));
  let c = min(NZ - 2u, u32(floor(pz)));
  let fx = px - f32(a);
  let fz = pz - f32(c);
  let q = c * NX + a;
  let dx = uc * CHART_SPAN;
  let dz = wc * CHART_SPAN;
  var p = previous[q].chart * ((1.0 - fx) * (1.0 - fz)) + previous[q + 1u].chart * (fx * (1.0 - fz))
    + previous[q + NX].chart * ((1.0 - fx) * fz) + previous[q + NX + 1u].chart * (fx * fz) - vec4f(dx, dz, dx, dz);
  let tick = stepInfo.x;
  let period = stepInfo.z;
  if (tick % period == 0u) { p.x = 0.0; p.y = 0.0; }
  if ((tick + period / 2u) % period == 0u) { p.z = 0.0; p.w = 0.0; }
  return p;
}

// Wet/dry memory: wetness, sheen, crest (relative to level) and dry age.
fn remember(k: u32, h: f32, film: vec4f) -> vec4f {
  let bed = terrain[k].x;
  if (h > WET) { return vec4f(1.0, 1.0, max(film.z, bed + h), 0.0); }
  let age = film.w + MEMORY_SPAN;
  let dry = drying[k];
  var sheen = 0.0;
  if (age < 6.0) { sheen = exp(-age / 0.85); }
  return vec4f(max(dry.x, exp(-age / dry.y)), sheen, max(bed, film.z - 0.02 * MEMORY_SPAN), age);
}

@compute @workgroup_size(8, 8)
fn evolve(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let j = id.y;
  if (i >= NX || j >= NZ) { return; }
  let k = j * NX + i;
  let m = mid[k];
  let h = m.x;
  let l = m.y;
  let d = m.z;
  var r = 0.0;
  if (i + 1u < NX) { r = mid[k + 1u].y; }
  var t = 0.0;
  if (j + 1u < NZ) { t = mid[k + NX].z; }
  let old = previous[k];
  // Foam as an areal density in flux form, donor-cell upwind.
  var next = old.flow.w;
  if (l != 0.0 || r != 0.0 || d != 0.0 || t != 0.0) {
    let outflow = outgoing(l, r, d, t) * m.w;
    var gain = 0.0;
    if (l > 0.0 && i > 0u) { gain += l * carried(k - 1u); }
    if (r < 0.0 && i + 1u < NX) { gain -= r * carried(k + 1u); }
    if (d > 0.0) {
      if (j > 0u) { gain += d * carried(k - NX); } else { gain += d * inflowFoam(i); }
    }
    if (t < 0.0 && j + 1u < NZ) { gain -= t * carried(k + NX); }
    next = old.flow.w * (1.0 - outflow) + K0 * gain;
    // Breaking: strong convergence in a deep enough sheet entrains air;
    // fast flow past stones stirs it up as well.
    let div = (r - l + t - d) * INV;
    let speed = abs(l + r) + abs(d + t);
    var source = 0.0;
    if (h > 0.004) { source += BREAKING * max(0.0, -div - 0.55) * min(1.0, h / 0.03); }
    source += STIR * terrain[k].w * max(0.0, 0.5 * speed - 0.3);
    next += DT * source * (1.9 - next);
  }
  // Decay: slower in moving water than for stranded foam; bursting of dense foam.
  if (h > WET) { next *= DECAY_WET; } else { next *= DECAY_DRY; }
  next -= DT * 0.06 * next * next;
  let tick = stepInfo.x;
  var chart = old.chart;
  if (tick % STRIDE == 0u) { chart = advectCharts(i, j, h, 0.5 * (l + r), 0.5 * (d + t)); }
  var film = old.film;
  if (tick % 2u == 0u) { film = remember(k, h, old.film); }
  nextState[k] = Cell(vec4f(h, l, d, clamp(next, 0.0, 1.9)), film, chart);
}

${m?`
// Runout uses two (NZ+2)-tall tiles (flow/wetness and both material
// charts) with 1-texel duplicated top/bottom rows to prevent bilinear bleed.
@compute @workgroup_size(8, 8)
fn pack(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let j = id.y;
  if (i >= NX || j >= NZ) { return; }
  let k = j * NX + i;
  let c = previous[k];
  let d = c.flow.x;
  let surface = terrain[k].x + d - select(0.0, 0.018, d < 0.00033);
  let flow = vec4f(surface, c.flow.w, c.film.x, 0.5 * (c.flow.z + wFace(i, j + 1u)));
  let tile = i32(NZ) + 2;
  let x = i32(i);
  let y = i32(j) + 1;
  textureStore(runoutOut, vec2i(x, y), flow);
  textureStore(runoutOut, vec2i(x, y + tile), c.chart);
  if (j == 0u) {
    textureStore(runoutOut, vec2i(x, 0), flow);
    textureStore(runoutOut, vec2i(x, tile), c.chart);
  }
  if (j == NZ - 1u) {
    textureStore(runoutOut, vec2i(x, tile - 1), flow);
    textureStore(runoutOut, vec2i(x, 2 * tile - 1), c.chart);
  }
}`:`
// Surface of a wet neighbour (relative to level), NONE when dry.
fn wetTop(k: u32) -> f32 {
  let h = previous[k].flow.x;
  if (h > HALF_WET) { return terrain[k].x + h; }
  return NONE;
}

@compute @workgroup_size(8, 8)
fn pack(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let j = id.y;
  if (i >= NX || j >= NZ) { return; }
  let k = j * NX + i;
  let c = previous[k];
  let ground = terrain[k];
  let d = c.flow.x;
  var surface = ground.x + d;
  // Dry cells: neighbouring water level clipped just under the bed, so the
  // rendered surface meets the shore without a seam.
  if (d <= HALF_WET) {
    var m = NONE;
    if (i > 0u) { m = max(m, wetTop(k - 1u)); }
    if (i + 1u < NX) { m = max(m, wetTop(k + 1u)); }
    if (j > 0u) { m = max(m, wetTop(k - NX)); }
    if (j + 1u < NZ) { m = max(m, wetTop(k + NX)); }
    if (m > NONE) { surface = min(m, ground.x - 0.0015); } else { surface = ground.y - 0.02; }
  }
  let at = vec2i(i32(i), i32(j));
  let flow = vec4f(surface + LEVEL, d, 0.5 * (c.flow.y + uFace(i + 1u, j)), 0.5 * (c.flow.z + wFace(i, j + 1u)));
  textureStore(flowOut, at, flow);
  textureStore(memoryOut, at, vec4f(c.flow.w, c.film.x, c.film.y, c.film.z + LEVEL));
  textureStore(coordsOut, at, c.chart);
}`}
`}async function l(o,s,l,{runout:u=!1}={}){let{nx:d,nz:f,n:p,level:m,cell:h,minX:g,minZ:_,maxX:ee,maxZ:te,dt:v,rate:y,warmTicks:b,warm:x,period:S,waves:C,cx:w,shore:ne}=s,{device:T}=o.backend,{limits:E,queue:D}=T,O=u?2*(f+2):f;if(Math.max(d,O)>E.maxTextureDimension2D)throw RangeError(`Swash grid too large for device`);let k=Math.min(128,Math.floor(262144/d)),A=Math.max(16,E.minUniformBufferOffsetAlignment),re=Uint32Array.from({length:k},(e,t)=>t*A),j=new Uint32Array(k*A/4),M=new Float32Array(k*d*2),ie=a(C,Float64Array.from({length:d},(e,t)=>w(t))),N=`WateryJS swash `,P=[],F=[],I=0,ae=0,L=0,R=0,z=0,B=0,V=!1,H=GPUBufferUsage;function U(e,t,n=H.STORAGE){let r=T.createBuffer({label:N+e,size:t,usage:n});return P.push(r),B+=t,r}function W(){if(!V){V=!0;for(let e of P)e.destroy();for(let e of F)e.dispose()}}function G(){if(V)throw Error(`Swash simulation disposed`)}try{let a=T.createShaderModule({label:N+`solver`,code:c(s,{runout:u})}),C=GPUShaderStage.COMPUTE,w=Array.from({length:8},(e,t)=>({binding:t,visibility:C,buffer:{type:[0,1,2,4].includes(t)?`read-only-storage`:`storage`}}));w.push({binding:8,visibility:C,buffer:{type:`uniform`,hasDynamicOffset:!0,minBindingSize:16}});let E=u?[`runout`]:[`flow`,`memory`,`material`];for(let e=0;e<E.length;e++)w.push({binding:9+e,visibility:C,storageTexture:{format:`rgba16float`,access:`write-only`}});let P=T.createBindGroupLayout({entries:w}),oe=T.createPipelineLayout({bindGroupLayouts:[P]}),K=await Promise.all([`momentum`,`limitFlux`,`continuity`,`evolve`,`pack`].map(e=>T.createComputePipelineAsync({label:N+e,layout:oe,compute:{module:a,entryPoint:e}})));l?.throwIfAborted();let se=E.map(r=>{let i=new n(d,O);return F.push(i),i.name=N+r,i.type=t,i.minFilter=i.magFilter=e,i.generateMipmaps=i.flipY=!1,i.needsUpdate=!0,o.initTexture(i),B+=d*O*8,o.backend.get(i).texture.createView()}),q=H.STORAGE|H.COPY_DST,J=U(`terrain`,16*p,q),ce=U(`drying`,8*p,q),Y=[0,1].map(e=>U(`cells `+e,48*p,q|H.COPY_SRC)),le=U(`warm state`,48*p,H.COPY_DST|H.COPY_SRC),ue=U(`boundary`,M.byteLength,q),de=U(`flux`,16*p),fe=U(`limit`,4*p),pe=U(`intermediate`,16*p),me=U(`time`,j.byteLength,H.UNIFORM|H.COPY_DST),he=Y.map((e,t)=>{let n=[J,ce,e,Y[1-t],ue,de,fe,pe].map((e,t)=>({binding:t,resource:{buffer:e}}));return n.push({binding:8,resource:{buffer:me,size:16}}),se.forEach((e,t)=>n.push({binding:9+t,resource:e})),T.createBindGroup({layout:P,entries:n})}),X=new Float32Array(p*4),Z=new Float32Array(p*2),Q=new Float32Array(p*12);for(let e=0;e<p;e++){let t=s.b[e]-m,n=Math.max(0,-t);X[4*e]=t,X[4*e+1]=s.sand[e]-m,X[4*e+2]=s.sink[e],X[4*e+3]=s.near[e],Z[2*e]=s.damp[e],Z[2*e+1]=s.life[e],Q[12*e]=n,Q[12*e+4]=n>0?1:s.damp[e],Q[12*e+6]=t+n,Q[12*e+7]=n>0?0:600}D.writeBuffer(J,0,X),D.writeBuffer(ce,0,Z);let ge=Math.ceil(d/8),_e=Math.ceil(f/8);function $(e){e.setBindGroup(0,he[R],re,0,1),e.setPipeline(K[4]),e.dispatchWorkgroups(ge,_e),z++}function ve(e,t){for(;I<e;){let n=Math.min(k,e-I);for(let e=0;e<n;e++){let t=L+(I+e)*v,n=e*A/4;j[n]=(I+e+1)%S,j[n+1]=e*d,j[n+2]=S,ie(t,M,2*e*d)}D.writeBuffer(ue,0,M,0,2*n*d),D.writeBuffer(me,0,j,0,n*A/4);let r=T.createCommandEncoder({label:N+`advance`}),i=r.beginComputePass({label:N+`batch`,timestampWrites:I+n===e?t:void 0});for(let e=0;e<n;e++){i.setBindGroup(0,he[R],re,e,1);for(let e=0;e<4;e++)i.setPipeline(K[e]),i.dispatchWorkgroups(ge,_e);R=1-R}I+=n,ae+=n,I===e&&$(i),i.end(),D.submit([r.finish()])}}function ye(e){let t=e.beginComputePass({label:N+`publish`});$(t),t.end()}function be(){G(),L=0,I=b,R=0;let e=T.createCommandEncoder();e.copyBufferToBuffer(le,0,Y[0],0,p*48),ye(e),D.submit([e.finish()])}function xe(e){if(G(),L=r(e,y)/y,I=0,R=0,D.writeBuffer(Y[0],0,Q),b)ve(b);else{let e=T.createCommandEncoder();ye(e),D.submit([e.finish()])}return I}function Se(e,t){G();let n=i(e,y,L,b,I);return n.reset&&be(),ve(n.target,t),I}xe(0);let Ce=T.createCommandEncoder();Ce.copyBufferToBuffer(Y[R],0,le,0,p*48),D.submit([Ce.finish()]),l?.throwIfAborted();async function we(){G();let e=L+I*v-x,t=T.createBuffer({size:48*p,usage:H.COPY_DST|H.MAP_READ});try{let n=T.createCommandEncoder();n.copyBufferToBuffer(Y[R],0,t,0,p*48),D.submit([n.finish()]),await t.mapAsync(GPUMapMode.READ);let r=new Float32Array(t.getMappedRange()),i=new Float32Array(p),a=new Float32Array(p),o=new Float32Array((d+1)*f),s=new Float32Array(d*(f+1)),c=new Float32Array(p),l=new Float32Array(p),u=new Float32Array(p),h=new Float32Array(p*2),g=new Float32Array(p*2);for(let e=0,t=0;e<f;e++)for(let n=0;n<d;n++,t++){let n=12*t;i[t]=r[n],o[t+e]=r[n+1],s[t]=r[n+2],a[t]=r[n+3],c[t]=r[n+4],l[t]=r[n+5],u[t]=r[n+6]+m,h[2*t]=r[n+8],h[2*t+1]=r[n+9],g[2*t]=r[n+10],g[2*t+1]=r[n+11]}return{depth:i,u:o,w:s,foam:a,wet:c,sheen:l,crest:u,offset:h,secondOffset:g,time:e}}finally{t.destroy()}}async function Te(e){let{depth:t,foam:n,u:r,w:i,time:a}=await we();return s.measure(t,n,r,i,a,e)}return{backend:`webgpu`,renderer:o,maps:F,bytes:B,nx:d,nz:f,cell:h,minX:g,minZ:_,maxX:ee,maxZ:te,rate:y,warm:x,level:m,shore:ne,bed:s.b,advance:Se,primeAt:xe,reset:be,readState:we,measure:Te,dispose:W,get revision(){return z},get disposed(){return V},get blend(){return .5-.5*Math.cos(2*Math.PI*(I%S)/S)},get time(){return L+I*v-x},get clock(){return L+I*v},get tick(){return I},get steps(){return ae}}}catch(e){throw W(),e}}export{l as createGpuSwash};