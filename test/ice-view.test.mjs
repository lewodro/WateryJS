import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene} from 'three'
import {createIceMaterial,createIceView} from 'wateryjs/ice'
import {flightTag} from '../src/plunge.js'

const host=fail=>{
  const log=[],r={autoClear:true,target:null,getDrawingBufferSize:v=>v.set(640,360),getRenderTarget:()=>r.target,setRenderTarget(t){r.target=t},
    render(){log.push({target:r.target,color:view.uniforms.seenColor.value,way:view.uniforms.seenWay.value.y});if(fail)throw Error('lost')}}
  const view=createIceView({scale:.5})
  return {r,view,log}
}
test('an ice view never reads the picture it draws',()=>{
  const {r,view,log}=host(),camera=new PerspectiveCamera(45,16/9,.1,50)
  view.capture(r,new Scene(),camera)
  assert.equal(log[0].target.texture,view.texture)
  assert.notEqual(log[0].color,view.texture)
  assert.equal(log[0].way,-1)
  assert.equal(view.uniforms.seenColor.value,view.texture)
  assert.equal(view.uniforms.seenWay.value.y,1)
  assert.deepEqual([log[0].target.width,log[0].target.height],[320,180])
  assert.equal(r.target,null)
  view.dispose();view.dispose()
  assert.throws(()=>view.capture(r,new Scene(),camera),/disposed/)
})
test('a failed capture leaves the ice opaque and the renderer as it was',()=>{
  const {r,view}=host(true)
  assert.throws(()=>view.capture(r,new Scene(),new PerspectiveCamera()),/lost/)
  assert.equal(view.uniforms.seenWay.value.y,0)
  assert.equal(r.target,null)
  view.dispose()
})
test('ice stays as it was without a view and refuses a wrong one',async()=>{
  const plain=await createIceMaterial({}),view=createIceView(),open=await createIceMaterial({within:view})
  assert.equal(plain.userData.uniforms.seenWay,undefined)
  assert.notEqual(plain.customProgramCacheKey(),open.customProgramCacheKey())
  await assert.rejects(createIceMaterial({within:{}}),TypeError)
  assert.throws(()=>createIceView({sight:0}),RangeError)
  assert.throws(()=>createIceView({scale:2}),RangeError)
  for(const x of [plain,open,view])x.dispose()
})
test('the time of flight stays below the pool and can be read back',()=>{
  let last=0
  for(let age=0;age<=2.1;age+=.01){
    const tag=flightTag(age),raw=(tag-.15)/.62,late=Math.max(0,raw-.5)
    assert.ok(tag>last&&tag<.65);last=tag
    assert.ok(Math.abs(Math.min(raw,.5)+late/(1-late/.3)-age)<1e-9)
    if(age<=.5)assert.ok(Math.abs(tag-.15-.62*age)<1e-12)
  }
})
