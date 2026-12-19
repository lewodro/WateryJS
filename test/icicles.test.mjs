import test from 'node:test'
import assert from 'node:assert/strict'
import {PlaneGeometry,Vector3} from 'three'
import {createIcicles,iceCrust,planIcicles} from 'wateryjs/ice'
import {toGLSL} from '../src/offshore/dialect.js'
import {deformSource} from '../src/ice/solid.js'

const line={line:[[0,2,0],{position:[1,2.2,.1],normal:[0,0,1],share:.4},{position:new Vector3(3,2,0)}]}
test('a row of icicles is seeded, stays on the lip and completes at full freeze',()=>{
  const a=planIcicles({anchors:line,count:40,seed:3,length:[.05,.8]}),b=planIcicles({anchors:line,count:40,seed:3,length:[.05,.8]})
  assert.deepEqual(a,b)
  assert.notDeepEqual(a.form,planIcicles({anchors:line,count:40,seed:4,length:[.05,.8]}).form)
  const starts=new Set()
  for(let i=0;i<40;i++){
    const [x,y]=a.root.subarray(4*i),[l,r,start,full]=a.form.subarray(4*i)
    assert.ok(x>=-.1&&x<=3.1&&y>=2&&y<=2.2+1e-6)
    assert.ok(l>=.05-1e-6&&l<=.8+1e-6&&r>0&&r<l)
    assert.ok(start>0&&start<full&&full<=1+1e-6)
    starts.add(start)
  }
  assert.ok(starts.size>30)
  // Crowded places and gaps, few long ones among many short.
  const x=Array.from({length:40},(_,i)=>a.root[4*i]).sort((p,q)=>p-q),gaps=x.slice(1).map((v,i)=>v-x[i])
  assert.ok(Math.max(...gaps)>4*3/40)
})
test('seeds mix in broken tips, blades and stumps within the asked length',()=>{
  const a=planIcicles({anchors:line,count:200,seed:3,length:[.05,.8]}),of=(k,f)=>Array.from({length:200},(_,i)=>a.cut[4*i+k]).filter(f).length
  const broken=of(0,v=>v>0),blades=of(2,v=>v===1)
  assert.ok(broken>15&&broken<60&&blades>2&&blades<40)
  assert.notDeepEqual(a.cut,planIcicles({anchors:line,count:200,seed:4,length:[.05,.8]}).cut)
  assert.throws(()=>planIcicles({anchors:line,blunt:2}),RangeError)
})
test('icicle state is bounded, repeatable and hidden without ice',async()=>{
  const row=await createIcicles({anchors:line,count:12,seed:3,length:.6,fall:1})
  const state=row.material.userData.uniforms.icState.value
  row.set({freeze:.4,seconds:7});const once=state.toArray()
  row.set({freeze:.9,seconds:2});row.set({freeze:.4,seconds:7});assert.deepEqual(state.toArray(),once)
  row.set({freeze:3});assert.equal(state.x,1)
  row.set({freeze:-1});assert.equal(state.x,0);assert.equal(row.mesh.visible,false)
  const box=row.mesh.geometry.boundingBox
  // Every root, tip and falling drop lies inside, wherever the row gathers.
  for(let i=0;i<row.count;i++){
    const [x,y,z]=row.plan.root.subarray(4*i),l=row.plan.form[4*i]
    for(const h of [y,y-l,y-l-1])assert.ok(box.containsPoint(new Vector3(x,h+(h<y?1e-6:0),z)))
  }
  assert.ok(row.mesh.customDepthMaterial)
  assert.throws(()=>row.set({freeze:NaN}),RangeError)
  row.dispose();row.dispose();assert.throws(()=>row.set({freeze:1}))
  for(const bad of [{},{anchors:[]},{anchors:{line:[[0,0,0]]}},{anchors:[[0,0,NaN]]},{anchors:line,count:0},{anchors:line,length:-1},{anchors:line,fall:NaN},{anchors:line,rows:2}])
    await assert.rejects(createIcicles(bad),RangeError)
})
test('glaze measures how its cover falls off and leaves the stone alone',async()=>{
  const geometry=new PlaneGeometry(2,2,8,8)
  const ice=await iceCrust({geometry,cover:p=>.5+.25*p.x})
  const g=ice.mesh.geometry.attributes.icGlaze
  for(let i=0;i<g.count;i++){
    assert.ok(Math.abs(g.getX(i)-.25)<1e-5&&Math.abs(g.getY(i))<1e-5&&Math.abs(g.getZ(i))<1e-5)
  }
  assert.equal(geometry.attributes.icGlaze,undefined)
  ice.set({freeze:0});assert.equal(ice.mesh.visible,false)
  ice.dispose()
  await assert.rejects(iceCrust({geometry:geometry.toNonIndexed()}),RangeError)
})
test('a deform expands to typed arguments for both shader languages',()=>{
  const source=deformSource({code:'fn icePlace($ARGS)->vec3f{ return p+bump*size; }',attributes:{bump:'vec3f'},types:{size:'f32'},uniforms:{size:{value:1}}})
  assert.equal(source,'fn icePlace(p:vec3f,n:vec3f,bump:vec3f,size:f32)->vec3f{ return p+bump*size; }')
  assert.match(toGLSL(source),/vec3 icePlace\(vec3 p, vec3 n, vec3 bump, float size\)/)
})
