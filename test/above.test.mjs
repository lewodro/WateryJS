import {test} from 'node:test'
import assert from 'node:assert/strict'
import {relief,seaAtlas,crownField} from '../src/above/fields.js'
import {bankProfile} from '../src/above/profile.js'
import {drawFlight} from '../examples/above-flight.js'

test('relief is repeatable and has independent channels',()=>{
  const data=relief(1,64)
  assert.deepEqual(data,relief(1,64))
  assert.notDeepEqual(data,relief(2,64))
  assert.equal(data.length,64*64*4)
  assert.ok(data.some((x,i)=>i%4===0&&x!==data[i+1]))
})

test('light spectrum packs complete long and short layers',()=>{
  const {size,frames,data}=seaAtlas(true)
  assert.equal(data.length,2*frames*size*size*4)
  assert.equal(size,64)
  const half=data.length/2
  assert.notDeepEqual(data.subarray(0,half),data.subarray(half))
})

test('flight is seekable and descends monotonically to eye height at every site',()=>{
  const renderer={render(...args){return args}}
  for(let place=0;place<5;place++){
    const at=t=>drawFlight(renderer,t,place,1)
    const mid=at(50)
    assert.equal(at(0)[4],5000)
    assert.equal(at(100)[4],2)
    assert.equal(at(200)[4],5000)
    let previous=at(0)
    for(let i=1;i<=1000;i++){
      const frame=at(i/10)
      assert.ok(frame.every(Number.isFinite))
      assert.ok(frame[4]<=previous[4])
      assert.ok(Math.abs(frame[5]-previous[5])<.02)
      assert.ok(Math.abs(frame[6]-previous[6])<.025)
      previous=frame
    }
    assert.deepEqual(at(50),mid)
    const eye=drawFlight(renderer,100,place,3)
    assert.equal(Math.abs(at(0)[6]),0)
    assert.equal(at(100)[6],eye[6])
    const shore=drawFlight(renderer,12,place,5)
    assert.equal(shore[4],160)
    assert.equal(shore[5],Math.PI/2)
    assert.ok(Math.hypot(shore[2]-eye[2],shore[3]-eye[3])>50)
    assert.ok(Math.abs(at(65)[2]-eye[2])>5)
    if(place===0){
      const hook=at(39)
      assert.ok(hook[2]>300 && hook[2]<510)
      assert.ok(eye[3]<-150 && eye[3]>-270)
      assert.ok(eye[2]<-120 && eye[2]>-305)
    }
    assert.ok(Math.hypot(at(100)[2]-eye[2],at(100)[3]-eye[3])<1e-6)
    for(const view of [0,2,3,4,5]){
      assert.deepEqual(drawFlight(renderer,2,place,view).slice(1),drawFlight(renderer,16,place,view).slice(1))
    }
  }
})

test('radial profiles follow the origin and ignore pitch, time and height changes',()=>{
  const p=bankProfile(false)
  assert.equal(p.dirty(0,1,2,150),false)
  assert.equal(p.dirty(0,1,2,20),true)
  assert.equal(p.dirty(0,1,2,2),false)
  assert.equal(p.dirty(1,1,2,2),true)
  assert.equal(p.dirty(1,3,2,2),true)
  assert.equal(p.dirty(1,3,8,2),true)
  assert.equal(p.dirty(1,3,8,2,.81),true)
  assert.equal(p.dirty(1,3,8,2,.81),false)
  assert.ok(bankProfile(true).width<p.width)
})

test('canopy bake is stable and has openings and overlapping crowns',()=>{
  const data=crownField()
  assert.equal(data.length,512*512*4)
  assert.deepEqual(crownField(),data)
  assert.ok(data.some((x,i)=>i%4===0&&x===0))
  assert.ok(data.some((x,i)=>i%4===0&&x>190))
})

import {catchment,drainage} from '../src/above/catchment.js'

test('spill tree drains enclosed pits without losing discharge or wrapping rows',()=>{
  const terrain=Float32Array.from({length:128*128},(_,i)=>Math.sin(i*21.4)+Math.cos(i*.007))
  const {flux,parent,rank,length}=drainage(terrain,128,[64])
  assert.equal(flux[64],terrain.length)
  assert.ok(rank[64]>=5)
  assert.ok(length[64]>=127)
  for(let i=0;i<parent.length;i++)if(i!==64)assert.ok(length[parent[i]]>=length[i]+.999)
  for(let i=0;i<parent.length;i++)assert.ok(Math.abs(i%128-parent[i]%128)<=1)
})

test('catchment preserves wet oxbows outside the active channel and dry scrolls',()=>{
  const map=catchment()
  assert.equal(map.length,512*512*4)
  let pools=0,bars=0,river=0,drains=0
  for(let i=0;i<map.length;i+=4){
    const age=map[i+3],wet=map[i+2]>64
    if(age===255 && wet)pools++
    if(age===0 && wet)drains++
    if(age>64 && age<255 && !wet)bars++
    if(age>0 && age<64 && wet)river++
  }
  assert.ok(drains>100)
  assert.ok(pools>500 && bars>1000 && river>5000)
})

test('delta threads split around dry bars and pass through the eye approach',()=>{
  const field=new Uint8Array(512*512*4)
  const map=catchment(field)
  let clear=0,turbid=0
  for(let i=0;i<field.length;i+=4){
    if(field[i+2]<64)continue
    if(field[i]<135)clear++
    if(field[i]>188)turbid++
  }
  assert.ok(clear>100 && turbid>100)
  const depth=(x,y)=>map[(y*512+x)*4+1]-64
  let splitRows=0
  for(let y=190;y<400;y++){
    let arms=0
    for(let x=1;x<512;x++)if(depth(x,y)>0 && depth(x-1,y)<=0)arms++
    if(arms>2)splitRows++
  }
  assert.ok(splitRows>150)
  assert.ok(Math.abs(drawFlight({render:(...args)=>args},100,2,1)[2]-130)<1)
})

test('drift returns to survey framing without a camera jump',()=>{
  const renderer={render(...args){return args}}
  for(let place=0;place<5;place++){
    const pose=t=>drawFlight(renderer,t,place,6).slice(2)
    const start=drawFlight(renderer,0,place,0).slice(2)
    for(const t of [0,100,200])pose(t).forEach((value,i)=>assert.ok(Math.abs(value-start[i])<1e-10))
    assert.ok(pose(50)[2]<start[2])
    const before=pose(100-1/60),after=pose(100+1/60)
    assert.ok(Math.hypot(after[0]-before[0],after[1]-before[1])<.16)
    pose(125).forEach((v,i)=>assert.ok(Math.abs(v-pose(25)[i])<1e-10))
  }
})

test('the beacon stays in the left half of the harbour eye at the flight turnaround',()=>{
  const renderer={render(...args){return args}}
  for(const time of [98,100,102]){
    const [,,x,y,z,pitch,yaw]=drawFlight(renderer,time,0,1)
    const dx=-332-x,dy=-196-y
    const along=dx*Math.sin(yaw)+dy*Math.cos(yaw)
    const across=dx*Math.cos(yaw)-dy*Math.sin(yaw)
    for(const level of [2.56,9.12]){
      const depth=along*Math.cos(pitch)-(level-z)*Math.sin(pitch)
      const up=along*Math.sin(pitch)+(level-z)*Math.cos(pitch)
      assert.ok(depth>0 && across/depth>-.56*16/9 && across/depth<0)
      assert.ok(Math.abs(up/depth)<.56)
    }
  }
})
