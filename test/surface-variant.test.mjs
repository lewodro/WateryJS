import test from 'node:test'
import assert from 'node:assert/strict'
import { surfaceVariant, surfaceFeatures, activeFeatures } from '../src/surface-variant.js'
import { waterBody } from '../src/pass.js'
import surface from '../src/surface-wgsl.js'

const u = {waOptions:[0,0,0,0],waInspect:[0,0,0,0],waPort:[0,0,0,0],waMedium:[0,0,0,0],waChart:[0,0,0,0],waPlume:[0,0,0,0],
  waMistBox:[0,0,0,0],waShoreState:[0,0,0,0],waReservoirDepth:[0,0,0,0],waOccU0:[0,0,0,0],waTouch:[0,0,0,0]}
const state = changes => Object.fromEntries(Object.entries({...u,...changes}).map(([k,[x,y,z,w]])=>[k,{value:{x,y,z,w}}]))

test('every feature can be cut from GLSL and WGSL alike',()=>{
  const count=s=>[/\bfalse\b/g,/\btrue\b/g].map(r=>(s.match(r)||[]).length)
  for(const key of surfaceFeatures){
    const [a,b]=[waterBody,surface].map(s=>surfaceVariant(s,false,[key]))
    assert.ok(count(a)[0]>0,key);assert.deepEqual(count(a),count(b),key)
  }
  assert.equal(surfaceVariant(surface),surface)
  for(const s of [waterBody,surface]){
    assert.match(surfaceVariant(s,false),/wet>\.5/);assert.match(surfaceVariant(s,true),/wet<=\.5/)
  }
  assert.throws(()=>surfaceVariant('void main(){}',null,['port']))
})

test('a feature in use is never cut',()=>{
  assert.deepEqual(activeFeatures(state()),[])
  assert.deepEqual(activeFeatures(state({waMedium:[0,0,0,1],waChart:[2,0,0,0]})),['sheet','roll'])
  assert.deepEqual(activeFeatures(state({waMedium:[0,0,0,2],waChart:[1,0,0,0]})),['sheet','fall'])
  assert.deepEqual(activeFeatures(state({waOptions:[0,5,0,.4]})),['diagnostics','silt'])
  assert.deepEqual(activeFeatures(state({waPort:[.1,0,0,0]}),['mist',false]),['port','mist'])
})
