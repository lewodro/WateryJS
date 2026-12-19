import test from 'node:test'
import assert from 'node:assert/strict'
import { createPacer } from '../demo/pace.js'

test('the frame cap waits whole refreshes and paces evenly',()=>{
  for(const [hz,fps,want] of [[60,60,60],[75,60,75],[90,60,45],[120,60,60],[144,60,72],[165,60,55],[240,60,60],[360,60,60],[60,30,30],[144,30,28.8],[50,60,50]]){
    const pacer=createPacer(fps),drawn=[]
    // Browsers round the timestamps and deliver them a little uneven.
    for(let i=0;i<hz*3;i++){const now=1000*i/hz+.12*Math.sin(i*2.3);if(pacer.due(now))drawn.push(now)}
    const late=drawn.filter(t=>t>500),gaps=late.slice(1).map((t,i)=>t-late[i])
    assert.ok(Math.max(...gaps)-Math.min(...gaps)<.6,hz+' Hz is uneven')
    const rate=1000*gaps.length/(late.at(-1)-late[0])
    assert.ok(Math.abs(rate-want)<.7,hz+' Hz gives '+rate)
  }
})

test('a late frame does not change the pace',()=>{
  const pacer=createPacer(60)
  let now=0
  for(let i=0;i<200;i++){now+=i===150?30:1000/144;pacer.due(now)}
  assert.equal(pacer.every,2)
})
