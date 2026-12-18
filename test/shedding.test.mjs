import { strict as assert } from 'node:assert'
import test from 'node:test'
import { currentMap, sampleCurrent, shoreField, stoneCurrent } from '../src/index.js'
import { bankDistance, wakePeriod, wakeSchedule, wakeWidth } from '../src/shedding.js'
import { foamPaths, pathSteps, pathCycles } from '../src/foam-paths.js'

const grid={minX:-1.3,maxX:1.3,minZ:-1.2,maxZ:2.3,width:131,height:176}
const pier={s:0,y:0,radius:.28}
const bed=(x,z)=>Math.hypot(x,z)<pier.radius?.15:-.35
const bank=shoreField({...grid,bed})
const distance=bankDistance(bank)
const flow=.91
function model(u,v,enable=true){
  const reach=currentMap({...grid,range:1,sample(x,z,f){f.depth=-bed(x,z);f.x=u;f.z=v}})
  const field=stoneCurrent({field:reach,bank,obstacles:[pier],shedding:enable})
  const options={field,bank,flow,current:[0,0],seed:276}
  const wake=wakeSchedule(options)
  return {...options,wake}
}
function at(wake,event,p){
  const offset=event.slot*wakeWidth
  const a=wake.state(event.start+p*event.duration)
  return {x:a[offset],z:a[offset+1],spin:a[offset+3],gain:a[offset+6],radius:1/Math.sqrt(a[offset+2])}
}

test('Opposite curls form near a stone, detach, advect, expand and subside',()=>{
  for(const [vx,vz] of [[0,.4],[0,-.4],[.4,0]]){
    const {wake}=model(vx,vz)
    assert.ok(wake.events.length>=6)
    for(const [j,event] of wake.events.entries()){
      if(j)assert.equal(event.sign,-wake.events[j-1].sign)
      const birth=at(wake,event,0)
      const held=at(wake,event,.14)
      const mid=at(wake,event,.54)
      const old=at(wake,event,.86)
      const last=at(wake,event,.995)
      assert.ok(Math.abs(birth.spin)<1e-4)
      assert.ok(Math.sign(held.spin)===event.sign&&Math.abs(held.spin)>.2)
      assert.ok(Math.hypot(held.x-birth.x,held.z-birth.z)<.06)
      const travel=((old.x-held.x)*vx+(old.z-held.z)*vz)/.4
      assert.ok(travel>.49,'Centres must leave the lee along the incoming flow')
      assert.ok(mid.radius>held.radius && old.radius>mid.radius)
      assert.ok(old.gain<.22 && Math.abs(old.spin)<Math.abs(mid.spin)*.35)
      assert.ok(last.gain<.002&&Math.abs(last.spin)<.02)
      for(const p of [birth,held,mid,old,last])assert.ok(distance(p.x,p.z)>.02)
    }
  }
})

test('Wake motion is continuous across the phase wrap and independent of playback order',()=>{
  const {wake,field}=model(0,.4)
  const v=(x,z,t,bake=false)=>{
    const a=sampleCurrent(field,x,z)
    a.x*=flow;a.z*=flow
    return wake.perturb(x,z,t,a,bake)
  }
  for(const z of [.54,.94,1.42])for(const x of [-.24,0,.24]){
    const a=v(x,z,1.333)
    v(x,z,6.11)
    assert.deepEqual(v(x,z,1.333),a)
    const b=v(x,z,1.333+wakePeriod)
    assert.ok(Math.hypot(b.x-a.x,b.z-a.z)<1e-6)
    const l=v(x,z,-.00001),r=v(x,z,.00001)
    assert.ok(Math.hypot(l.x-r.x,l.z-r.z)<.00015)
    for(let i=0;i<1200;i+=19){
      const full=v(x,z,i/60),fast=v(x,z,i/60,true)
      assert.ok(Math.hypot(full.x-fast.x,full.z-fast.z)<1e-6)
    }
  }
  assert.equal(model(0,0).wake,null)
  assert.equal(model(0,.4,false).wake,null)
  assert.equal(wakeSchedule({field,bank,flow:0}),null)
})

test('Timed foam follows different currents on consecutive launches and stays out of the solid',()=>{
  const options=model(0,.38)
  const output=foamPaths({...options,count:192})
  const {paths,cycles,count}=output
  assert.equal(cycles,pathCycles)
  assert.equal(paths.length,count*cycles*4*(pathSteps+1))
  assert.deepEqual(output,foamPaths({...options,count:192}))
  let affected=0
  for(let i=0;i<count;i++){
    let maxDelta=0
    for(let c=0;c<cycles;c++){
      const index=(i*cycles+c)*4*(pathSteps+1)
      for(let j=0;j<=pathSteps;j++){
        const k=index+4*j,s=k-c*4*(pathSteps+1)
        assert.ok(distance(paths[k],paths[k+1])>0)
        maxDelta=Math.max(maxDelta,Math.hypot(paths[k]-paths[s],paths[k+1]-paths[s+1]))
      }
    }
    if(maxDelta>.10)affected++
  }
  assert.ok(affected>.1*count)
})
