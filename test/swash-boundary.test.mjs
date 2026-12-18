import test from 'node:test'
import assert from 'node:assert/strict'
import { createWaveTrain, swashBoundary } from '../src/swash/waves.js'

test('the batched edge agrees with elevation and incoming foam at signed times',()=>{
  const waves=createWaveTrain({seed:17,anchor:8,period:7.1,jitter:1.1})
  for(const xs of [Float64Array.from({length:120},(_,i)=>-4.2+.07*(i+.5)),[-3,1,.4,8],[.54]]){
    const sample=swashBoundary(waves,xs)
    const out=new Float32Array(xs.length*2+3).fill(-5)
    for(const t of [-124.3,-1,0,1.14,7.89,8,8.52,9.1,14.2,277011.17]){
      sample(t,out,2)
      assert.ok(out[0]===-5&&out[1]===-5&&out.at(-1)===-5)
      xs.forEach((x,i)=>{
        assert.ok(Math.abs(out[2+2*i]-waves.elevation(x,t))<2e-6)
        assert.ok(Math.abs(out[3+2*i]-waves.foam(x,t))<2e-6)
      })
    }
  }
})
test('overriding a built-in train at runtime keeps the receiver of both methods',()=>{
  const waves=createWaveTrain({seed:17})
  const xs=[-8,-2,4,10],write=swashBoundary(waves,xs)
  const out=new Float32Array(xs.length*2)
  waves.gain=1.5
  waves.foam=function(x,t){return this.gain*Math.cos(x-t)}
  write(1,out)
  xs.forEach((x,i)=>assert.equal(out[2*i+1],Math.fround(waves.foam(x,1))))
  waves.elevation=function(x,t){return this.gain*Math.sin(x+t)}
  write(2,out)
  xs.forEach((x,i)=>assert.equal(out[2*i],Math.fround(waves.elevation(x,2))))
})
