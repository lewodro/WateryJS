import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createIceMaterial} from 'wateryjs/ice'
import {makeIceVolume} from '../src/ice/solid.js'

test('the ice volume is seeded and keeps its mean',()=>{
  const a=makeIceVolume(11),b=makeIceVolume(11),c=makeIceVolume(12)
  assert.equal(a.length,4*64**3)
  assert.deepEqual(a,b)
  assert.notDeepEqual(a,c)
  // The exact bytes are part of the look of every seed.
  assert.equal(createHash('sha256').update(makeIceVolume(6138)).digest('hex').slice(0,16),'7ed103aef0c16714')
  // Distant ice fades to these values in the shader.
  for(const [k,want,slack] of [[0,.5,.05],[1,.36,.05],[2,.03,.02],[3,.5,.05]]){
    let sum=0
    for(let i=k;i<a.length;i+=4)sum+=a[i]
    assert.ok(Math.abs(sum/64**3/255-want)<slack,k+': '+sum/64**3/255)
  }
})
test('solid ice exposes live uniforms, shares its volume and rejects bad input',async()=>{
  const a=await createIceMaterial({seed:5,snow:.4}),b=await createIceMaterial({seed:5,tint:'#1a8fc7'})
  assert.equal(a.userData.uniforms.field.value,b.userData.uniforms.field.value)
  assert.equal(a.userData.uniforms.amount.value.x,.4)
  assert.equal(a.transparent,false);assert.equal(a.depthWrite,true);assert.equal(a.toneMapped,true)
  let gone=0
  a.userData.uniforms.field.value.addEventListener('dispose',()=>gone++)
  a.dispose();a.dispose();assert.equal(gone,0)
  b.dispose();assert.equal(gone,1)
  // Two callers at once wait for one and the same volume.
  const [p,q]=await Promise.all([createIceMaterial({seed:9}),createIceMaterial({seed:9})])
  assert.equal(p.userData.uniforms.field.value,q.userData.uniforms.field.value)
  p.dispose();q.dispose()
  for(const bad of [{seed:NaN},{snow:2},{frost:-1},{bubbles:NaN},{tint:[1,2,3]},{tint:[1]},{thickness:0},{scale:Infinity}])
    await assert.rejects(createIceMaterial(bad),RangeError)
})
