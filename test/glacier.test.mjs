import test from 'node:test'
import assert from 'node:assert/strict'
import {DataUtils,PerspectiveCamera} from 'three'
import {createGlacier} from 'wateryjs/ice'
import {createFront} from '../src/ice/front.js'
import {box,clip,measure,split} from '../src/ice/convex.js'
import {berg} from '../src/ice/glacier.js'
import {RELIEF,reliefData} from '../src/ice/relief.js'
import {runThrough} from '../src/ice/slices.js'
import {encodeHalf} from '../src/offshore/fields.js'
import {burstAt,createBursts} from '../src/offshore/burst.js'
import {Vector4} from 'three'

const small={seed:9,width:160,height:40,depth:400,bergs:2,brash:40,detail:.5}
const state=g=>{
  const out=[]
  g.object.updateMatrixWorld(true)
  g.object.traverse(o=>{
    if(!o.isMesh)return
    out.push(o.name,o.visible)
    if(!o.visible)return
    out.push(...o.matrix.elements,o.count??0)
    if(o.isInstancedMesh)out.push(...o.instanceMatrix.array.subarray(0,16*o.count))
    if(o.isBatchedMesh)out.push(...o._matricesTexture.image.data)
    if(/Sheet|falls|Melt/.test(o.name))out.push(...o.geometry.attributes.position.array)
    if(/front|scar/.test(o.name))out.push(o.geometry.index.array.reduce((s,v)=>s+v,0))
  })
  return out
}
test('convex ice keeps its volume when it breaks',()=>{
  const b=box(0,0,0,2,3,4),[l,r]=split(b,[.6,.8,0],1.3)
  assert.ok(Math.abs(measure(b).volume-24)<1e-6)
  assert.ok(Math.abs(measure(l).volume+measure(r).volume-24)<1e-6)
  assert.equal(clip(b,[1,0,0],-1),null)
})
test('the front is seeded and made of closed slabs',()=>{
  const flat=f=>f.cells.flatMap(c=>c.slabs.flatMap(s=>s.flatMap(k=>k.pts)))
  const a=createFront({seed:4,width:200}),b=createFront({seed:4,width:200}),c=createFront({seed:5,width:200})
  assert.deepEqual(flat(a),flat(b));assert.notDeepEqual(flat(a),flat(c))
  for(const cell of a.cells)for(const s of cell.slabs)assert.ok(measure(s).volume>0)
  for(const bad of [{seed:NaN},{width:0},{height:-1},{waterline:Infinity},{rows:1.5}])assert.throws(()=>createFront(bad),RangeError)
})
test('a berg floats with about one ninth of its volume above the water',()=>{
  const g=berg({seed:3,length:12,step:.6}).geometry,p=g.attributes.position.array,x=g.index.array
  // Signed volume of the mesh, whole and cut at the water by fine columns.
  let all=0,above=0
  for(let i=0;i<x.length;i+=3){
    const [a,b,c]=[x[i]*3,x[i+1]*3,x[i+2]*3]
    const area=((p[b]-p[a])*(p[c+2]-p[a+2])-(p[b+2]-p[a+2])*(p[c]-p[a]))/2
    all-=area*(p[a+1]+p[b+1]+p[c+1])/3
    above-=area*(Math.max(0,p[a+1])+Math.max(0,p[b+1])+Math.max(0,p[c+1]))/3
  }
  assert.ok(all>0);assert.ok(Math.abs(above/all-.11)<.05,'share above water '+above/all)
})
test('calving is a function of time, whichever way time is reached',async()=>{
  const events=[{at:3,where:-10,size:.7},{at:9,where:30,size:.4}],camera=new PerspectiveCamera(50,1.6,.4,5000)
  camera.position.set(40,5,120);camera.updateMatrixWorld()
  const a=await createGlacier({...small,events}),b=await createGlacier({...small,events})
  for(const t of [0,2,4,6,9.5,14,40,5,0])a.update(t,{camera,freeze:0})
  for(const t of [40,0,11,5]){
    a.update(t,{camera,freeze:.4});b.update(t,{camera,freeze:.4})
    const one=state(a);assert.deepEqual(one,state(b))
    assert.equal(a.update(t,{camera,freeze:.4}),false);assert.deepEqual(state(a),one)
    assert.ok(one.every(v=>typeof v!=='number'||Number.isFinite(v)))
  }
  // Far debris sleeps once it has settled. Waking it must not leave a trace.
  const far=camera.clone();far.position.z=420;far.updateMatrixWorld()
  const sea=t=>{a.update(t,{camera:far,freeze:0});return state(a)}
  const late=sea(90);assert.deepEqual(sea(130).filter(v=>v==='Ice crumbs').length,2)
  a.update(60,{camera,freeze:0});sea(6);assert.deepEqual(sea(90),late)
  b.update(90,{camera:far,freeze:0});assert.deepEqual(state(b),late)
  assert.throws(()=>a.calve(1,{where:0}),RangeError)
  assert.throws(()=>a.calve(20,{where:900}),RangeError);assert.throws(()=>a.calve(20,{size:0}),RangeError);assert.throws(()=>a.calve(NaN),RangeError)
  a.dispose();a.dispose();b.dispose();assert.throws(()=>a.update(0),/disposed/)
})
test('events at one moment never take the same tower',async()=>{
  const at=[6,6,6,9],g=await createGlacier({...small,bergs:0,brash:0,events:at.map((at,i)=>({at,where:i<3?0:4,size:i?.4:.9}))})
  const cells=g.events.flatMap(e=>e.cells)
  assert.equal(new Set(cells).size,cells.length)
  g.update(12);assert.ok(g.events.every(e=>e.pieces.length))
  g.dispose()
})
test('cold closes the cove from the wall outwards and is reversible',async()=>{
  const g=await createGlacier(small),sheet=g.object.getObjectByName('Sheet ice'),falls=g.object.getObjectByName('Frozen falls'),melt=g.object.getObjectByName('Meltwater')
  const area=()=>{const p=sheet.geometry.attributes.position.array,x=sheet.geometry.index.array;let s=0
    for(let i=0;i<x.length;i+=3){const [a,b,c]=[x[i]*3,x[i+1]*3,x[i+2]*3];s+=Math.abs((p[b]-p[a])*(p[c+2]-p[a+2])-(p[b+2]-p[a+2])*(p[c]-p[a]))/4}
    return s}
  g.update(1,{freeze:0});const open=state(g)
  assert.equal(sheet.visible,false);assert.equal(falls.visible,false);assert.equal(melt.visible,true)
  let last=0
  for(const freeze of [.2,.5,.8,1]){g.update(1,{freeze});const a=area();assert.ok(a>last,freeze+': '+a);last=a}
  assert.equal(falls.visible,true);assert.equal(melt.visible,false)
  g.update(1,{freeze:0});assert.deepEqual(state(g),open)
  for(const freeze of [-.1,1.1,NaN])assert.throws(()=>g.update(1,{freeze}),RangeError)
  assert.throws(()=>g.update(NaN),RangeError)
  await assert.rejects(createGlacier({bergs:-1}),RangeError);await assert.rejects(createGlacier({detail:9}),RangeError);await assert.rejects(createGlacier({sea:{}}),TypeError)
  g.dispose()
})
test('the sea upload packs the same half floats as three.js',()=>{
  const v=Float32Array.from({length:4000},(_,i)=>(i&1?-1:1)*10**(-9+13.8*((i*.618)%1)))
  v.set([0,-0,1,65504,-65504,2**-24,2**-14,2**-15])
  assert.deepEqual([...encodeHalf(v,new Uint16Array(v.length))],[...v].map(x=>DataUtils.toHalfFloat(x)))
})
test('a sea burst runs outward, keeps true slopes and leaves calm water',()=>{
  const slots=Array.from({length:3},()=>[new Vector4(),new Vector4()]),b=createBursts(slots),q={},front=t=>{
    b.update(t);let far=0
    for(let r=0;r<600;r+=2)if(Math.abs(b.sample(r,0,q).height)>.1)far=r
    return far}
  const undo=b.add({x:0,z:0,at:2,height:3,length:40,speed:9})
  assert.equal(front(1.9),0);const near=front(6),away=front(20);assert.ok(near>0&&away>near+60)
  b.update(8);const h=(x,z)=>burstAt(x,z,...slots[0]).height,e=1e-3,s=burstAt(37,21,...slots[0])
  assert.ok(Math.abs(s.dx-(h(37+e,21)-h(37-e,21))/(2*e))<2e-3);assert.ok(Math.abs(s.dz-(h(37,21+e)-h(37,21-e))/(2*e))<2e-3)
  assert.equal(front(200),0);undo();assert.equal(front(6),0)
  for(const bad of [{height:-1},{length:0},{speed:0},{at:NaN}])assert.throws(()=>b.add(bad),RangeError)
})
test('a glacier refused for its events takes its material with it',async()=>{
  const {MeshStandardMaterial}=await import('three'),old=MeshStandardMaterial.prototype.dispose
  let gone=0
  MeshStandardMaterial.prototype.dispose=function(){gone++;old.call(this)}
  try{await assert.rejects(createGlacier({...small,events:[{at:9,where:0},{at:3,where:20}]}),RangeError)}
  finally{delete MeshStandardMaterial.prototype.dispose}
  assert.ok(gone>0)
})
test('the tile of broken ice repeats without a seam and depends on its seed',()=>{
  const a=runThrough(reliefData(7)),b=runThrough(reliefData(7)),c=runThrough(reliefData(8)),N=RELIEF
  assert.equal(a.length,N*N*4)
  assert.deepEqual(a,b)
  assert.notDeepEqual(a,c)
  // The step across the border is no larger than steps inside the tile.
  const jump=x=>{let s=0;for(let y=0;y<N;y++)s+=Math.abs(a[4*(y*N+x)+2]-a[4*(y*N+(x+1)%N)+2]);return s/N}
  const inside=Array.from({length:N-1},(_,x)=>jump(x))
  assert.ok(jump(N-1)<=Math.max(...inside))
})
