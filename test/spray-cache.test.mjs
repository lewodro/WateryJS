import test from 'node:test'
import assert from 'node:assert/strict'
import { createWaterSpray } from '../src/spray.js'

const emitters=[{x:0,z:0,radius:.1,speed:1.2},{x:1,z:0,fall:true,size:.006}]
// Launch response depends only on launch time, like a real moving emitter.
function makeTrack(cache,stats,nullAll=false) {
  const f=(s,t,out)=>{
    stats.calls++
    if(nullAll) return null
    out.x=s.x+.1*t;out.y=0;out.z=0;out.vx=.05;out.vy=.2;out.vz=0;out.speed=1.2;out.duration=.6
    return out
  }
  if(cache) f.cacheLaunch=true
  return f
}
const run=(spray,t)=>{spray.update(t);return {n:spray.object.count,m:Array.from(spray.object.instanceMatrix.array.slice(0,spray.object.count*16))}}
const close=(a,b)=>{
  assert.equal(a.n,b.n)
  a.m.forEach((v,i)=>assert.ok(Math.abs(v-b.m[i])<1e-9,`element ${i}: ${v} vs ${b.m[i]}`))
}

test('cache matches uncached output across seeks and reversals, with fewer track calls',()=>{
  const a={calls:0},b={calls:0}
  const cached=createWaterSpray({emitters,budget:64,track:makeTrack(true,a)})
  const plain=createWaterSpray({emitters,budget:64,track:makeTrack(false,b)})
  for(const t of [1.3,1.3,1.3001,0.2,5.7,1.3,0.2,-0.4,-0.4,5.7]) close(run(cached,t),run(plain,t))
  assert.ok(a.calls<b.calls)
  const before=a.calls
  run(cached,5.7);run(cached,5.7)
  assert.equal(a.calls,before,'repeated seek to a cached cycle must not call track')
})

test('null launch results are cached',()=>{
  const s={calls:0}
  const spray=createWaterSpray({emitters,budget:16,track:makeTrack(true,s,true)})
  assert.equal(run(spray,2).n,0)
  const first=s.calls
  assert.ok(first>0)
  run(spray,2);run(spray,2.0001)
  assert.equal(s.calls,first)
  assert.equal(spray.object.visible,false)
})

test('rewinding a player-driven spray source clears cached launches and impacts',()=>{
  const stats={calls:0},spray=createWaterSpray({emitters,budget:64,track:makeTrack(true,stats,true)})
  try{
    run(spray,.5)
    const calls=stats.calls
    spray.impact(0,0,0,.4,1)
    assert.ok(run(spray,.5).n>0)
    spray.clear()
    assert.equal(spray.object.count,0)
    assert.equal(run(spray,.5).n,0)
    assert.equal(stats.calls,2*calls)
  }finally{spray.dispose()}
})

test('burst hits keep order and only seeds after the burst use the cache',()=>{
  const a={calls:0},b={calls:0}
  const cached=createWaterSpray({emitters,budget:128,track:makeTrack(true,a)})
  const plain=createWaterSpray({emitters,budget:128,track:makeTrack(false,b)})
  for(const s of [cached,plain]) s.impact(0,0,0,1,1.5)
  for(const t of [1.1,1.2,1.1,0.9,1.25]) close(run(cached,t),run(plain,t))
  assert.ok(a.calls<=128*3)
})

test('tracks without opt-in are called every update',()=>{
  const s={calls:0}
  const spray=createWaterSpray({emitters,budget:16,track:makeTrack(false,s)})
  run(spray,1);const one=s.calls
  run(spray,1)
  assert.equal(s.calls,2*one)
})
