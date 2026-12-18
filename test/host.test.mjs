import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3, WebGPUCoordinateSystem, WebGLCoordinateSystem } from 'three'
import { waterBodies, bodyAt, waterWeather, createWaterSheet, createWaterSpray, createBreaker,
  createBedSurvey, mirrorCamera, waveLayout, detailedBands, currentMap } from '../src/index.js'

test('two water levels and a slope leave dry land between bodies',()=>{
  const bodies=waterBodies([{minX:-4,maxX:-1,minZ:-2,maxZ:2,shape:'ellipse'},
    {minX:1,maxX:6,minZ:-2,maxZ:2,slope:[0,-.1],offset:3}])
  assert.equal(bodyAt(bodies,-2,0,1),1)
  assert.equal(bodyAt(bodies,0,0,1),-Infinity)
  assert.equal(bodyAt(bodies,-4,1,1),-Infinity)
  assert.equal(bodyAt(bodies,4,2,1),3.8)
  assert.equal(bodyAt(bodies,4,-2,1),4.2)
  assert.equal(bodyAt([],0,0,0),-Infinity)
  assert.equal(bodyAt(null,0,0,2),2)
  assert.throws(()=>waterBodies(Array(5).fill({})),RangeError)
  assert.throws(()=>waterBodies([{minX:0,maxX:1,minZ:0,maxZ:1,slope:[1,0]}]),RangeError)
})
test('weather adapter copies a single external light and precipitation state',()=>{
  const s={sun:{x:1,y:2,z:3},horizon:{r:.2,g:.4,b:.6},tint:{r:1,g:.8,b:.3},sunlight:.67,rain:.45,wind:.25}
  const out=waterWeather(s)
  s.sun.y=0
  assert.deepEqual(out,{sun:[1,2,3],horizon:[.2,.4,.6],sunlight:[1,.8,.3],intensity:.67,rain:.45,wind:.25})
})
test('shifted reflected lens clips exactly at water for all depth conventions',()=>{
  for (const [coordinateSystem,reversed,edge] of [[WebGLCoordinateSystem,false,-1],[WebGPUCoordinateSystem,false,0],[WebGPUCoordinateSystem,true,1]]) {
    const eye=new PerspectiveCamera(50,1.8,.05,180)
    eye.coordinateSystem=coordinateSystem
    eye._reversedDepth=reversed
    eye.setViewOffset(1200,800,127,83,1000,620)
    eye.position.set(1,2.4,2)
    eye.lookAt(0,.3,0)
    eye.updateMatrixWorld()
    const mirror=mirrorCamera(eye,.3)
    const p=new Vector3(.32,.3,-1)
    const a=p.clone().project(eye), b=p.clone().project(mirror)
    assert.ok(Math.abs(a.x-b.x)<1e-6 && Math.abs(a.y+b.y)<1e-6)
    p.y=.299
    assert.ok(Math.abs(p.project(mirror).z-edge)<1e-5)
  }
})
test('custom sheets carry moving world normals and reuse unchanged frames',()=>{
  const sheet=createWaterSheet({columns:9,rows:6,sample(u,v,p){p.x=u;p.z=v},deform(p,t){p.y=t*p.x;p.foam=t}})
  const {color,position}=sheet.geometry.attributes
  sheet.update(0)
  assert.equal(color.getX(3),.5)
  const n=position.version
  sheet.update(0)
  assert.equal(position.version,n)
  sheet.update(1)
  assert.ok(color.getX(3)<.5)
  assert.equal(color.getZ(3),1)
  sheet.dispose();sheet.dispose()
  assert.throws(()=>sheet.update(0))
})
test('breaker grid is continuous, periodic in travel and denser near shore',()=>{
  const b=createBreaker({columns:31,rows:65,period:4.8})
  assert.equal(b.geometry.index.count,6*30*64)
  const p=b.geometry.attributes.position
  assert.ok(p.getZ(31)-p.getZ(0)>p.getZ(31*51)-p.getZ(31*50))
  assert.ok(Math.abs(b.crest(1,0)-b.crest(1,4.8))<1e-8)
  b.dispose()
  assert.throws(()=>createBreaker({period:0}))
})
test('spray recycles a strict budget, falls and expires',()=>{
  const spray=createWaterSpray({budget:19})
  spray.impact(0,0,0,1)
  spray.update(1.11)
  assert.equal(spray.object.count,19)
  spray.update(2.6)
  assert.equal(spray.object.count,0)
  spray.dispose()
})
test('survey restoration survives an interrupted offscreen draw',()=>{
  const previous={}, r={target:previous,autoClear:false,render(){throw Error('interrupted')},
    getRenderTarget(){return this.target},setRenderTarget(t){this.target=t}}
  const survey=createBedSurvey(r,{minX:-2,maxX:1,minZ:-1,maxZ:3})
  assert.throws(()=>survey.capture({}),/interrupted/)
  assert.equal(r.target,previous)
  assert.equal(r.autoClear,false)
  survey.dispose()
})
test('wet mask clamps in metres and the detailed atlas fits 256 layers',()=>{
  const field=currentMap({minX:0,minZ:0,maxX:1,maxZ:1,width:2,sample(x,z,v){v.depth=x-z}})
  assert.deepEqual([...field.depth],[0,255,0,0])
  assert.equal(waveLayout(detailedBands).layers,256)
  assert.throws(()=>currentMap({minX:0,minZ:0,maxX:1,maxZ:1,width:2,sample(){return {depth:NaN}}}))
})
