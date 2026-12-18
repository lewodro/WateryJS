import test from 'node:test'
import assert from 'node:assert/strict'
import {createBuoyancy,createWaterInteractions,currentMap,sampleCurrent,sedimentTrace,
  createWaterField,createWaterListener,renderWaterSound} from '../src/index.js'

function field(){
  const kicks=[],contacts=new Map()
  return {kicks,contacts,
    query(x,z,q){
      return Object.assign(q,{valid:x>-1,wet:x>-1&&x<1,bodyId:'pool',material:'water',surface:0,
        vx:.52,vz:0,mobility:z>0?.9:0,depth:x<1?.14:0})
    },
    contact(id,s){if(s)contacts.set(id,{...s});else contacts.delete(id)},
    disturb(x,z,strength,t,e){kicks.push(e)}
  }
}
function run(z,x=0,rate=60){
  const water=field(),ears=[],seen=[],spray=[]
  const a=createWaterInteractions({water,listener:{hear:e=>ears.push(e)},emit:e=>seen.push(e),spray:{impact(...v){spray.push(v)}}})
  for(let i=0;i<rate*1.5;i++){
    const t=i/rate,y=Math.max(-.14,.12-.68*Math.min(t,1.3-t))
    const pose={x:x+.03*t,lowerY:y,z,radius:.09}
    const one=a.track('left',pose,t)
    assert.equal(a.track('left',pose,t),one)
    assert.ok(Number.isFinite(one.fy))
  }
  assert.deepEqual(ears,seen)
  assert.deepEqual(water.kicks,seen)
  assert.equal(spray.length,seen.length)
  assert.equal(water.contacts.size,0)
  return {a,water,event:seen[0]}
}

test('bed contact emits once even with two cameras, dry exits and stone are sediment free',()=>{
  const {a,water,event}=run(.23)
  assert.equal(water.kicks.length,1)
  assert.ok(event.silt>.66&&event.vx<0)
  assert.equal(a.impact(event),false)
  assert.equal(a.stats.events,1)
  assert.equal(run(-.26).event.silt,0)
  assert.equal(run(.26,-2).water.kicks.length,0)
  assert.equal(run(.26,2).water.kicks.length,0)
  for(const rate of [30,90,120]){
    const r=run(.23,0,rate)
    assert.equal(r.water.kicks.length,1)
    assert.ok(Math.abs(r.event.time-event.time)<=1/30&&Math.abs(r.event.strength-event.strength)<.001)
  }
  const motion=createWaterInteractions({water})
  motion.track('anchored',{x:0,z:.6,lowerY:-.14},0)
  for(let i=1;i<40;i++)motion.track('anchored',{x:0,z:.6,lowerY:-.14},i/30)
  assert.equal(motion.stats.events,0)
  motion.dispose();assert.equal(water.contacts.size,0)
})
test('material map and directed sediment advection share bounds and a finite lifetime',()=>{
  const map=currentMap({minX:0,maxX:1,minZ:0,maxZ:1,width:3,sample(x,z,v){v.mobility=x}})
  assert.equal(sampleCurrent(map,0,0).mobility,0)
  assert.equal(sampleCurrent(map,1,1).mobility,1)
  const {event:e}=run(1)
  const t=e.time+1,dx=.51+.142*(1-Math.exp(-4.6))*e.vx
  const p=sedimentTrace(e,e.x+dx,e.z,t,1,0)
  assert.ok(p>sedimentTrace(e,e.x,e.z,t,1,0)*5)
  assert.ok(sedimentTrace(e,e.x+dx+.2,e.z,t,1,0)>sedimentTrace(e,e.x+dx,e.z+.2,t,1,0))
  assert.equal(sedimentTrace(e,0,0,4),0)
  assert.equal(sedimentTrace({...e,silt:0},e.x,e.z,t),0)
})
test('four-point buoyancy returns hydrostatic force, restoring torque and current-relative drag',()=>{
  const b=createBuoyancy(field(),{length:1.75,width:1,draft:.18,coefficient:.71})
  const pose={x:0,y:-.09,z:0}
  const out=b.sample({...pose,vx:.52},0)
  assert.ok(Math.abs(out.fy-9810*.09*1.75*.71)<1e-8)
  assert.equal(out.wet,4)
  assert.equal(out.fx,0);assert.equal(out.mx,0);assert.equal(out.mz,0)
  assert.ok(b.sample({...pose,pitch:.052},0).mx>0)
  assert.ok(b.sample({...pose,roll:.052},0).mz<0)
  assert.ok(b.sample(pose,0).fx>0)
  assert.ok(b.sample({...pose,vx:.95},0).fx<0)
  assert.equal(b.sample({...pose,y:.05},0).wet,0)
  assert.ok(b.sample({...pose,y:-.2},0).stations.every(p=>p.grounded))
  assert.throws(()=>createBuoyancy(field(),{length:-1,width:.1,draft:0}))
})
test('a recycled collider ID can strike twice without replaying an old event',()=>{
  const water=field(),a=createWaterInteractions({water})
  for(let i=0;i<2;i++){
    a.track(7,{x:0,lowerY:.1,z:0},i)
    a.track(7,{x:0,lowerY:-.14,z:0},i+.16)
    a.release(7,i+.5)
  }
  assert.equal(water.kicks.length,2)
  assert.notEqual(water.kicks[0].id,water.kicks[1].id)
  assert.throws(()=>a.impact({id:3,x:0,y:0,z:0,time:2,floor:NaN}))
})
test('a body following vertical orbital velocity sees no vertical drag',()=>{
  const water=field(),sample=water.query
  water.query=(x,z,q)=>Object.assign(sample(x,z,q),{vy:.85})
  const b=createBuoyancy(water,{width:1,length:2,draft:.18,coefficient:1})
  const steady=b.sample({x:0,y:-.09,z:0,vy:.85},0)
  assert.ok(Math.abs(steady.fy-9810*.09*2)<1e-8)
  assert.ok(b.sample({x:0,y:-.09,z:0},0).fy>steady.fy)
})

test('hydrostatics, drag and entries integrate liquid on both sides of an air pocket',()=>{
  const water=field()
  water.query=(x,z,q)=>Object.assign(q,{layers:2,surface:.8,floor:.6,depth:.2,bed:-.5,
    valid:true,wet:true,material:'water',bodyId:'sheet',vx:0,vy:-2,vz:3})
  water.columnAt=(x,y,z,t,c)=>Object.assign(c,y<0?
    {wet:true,medium:'water',ceiling:0,floor:-.5,bodyId:'basin',vx:1,vy:0,vz:0}:y<.6?
    {wet:false,medium:'air',ceiling:.6}:{wet:true,medium:'water',ceiling:.8,floor:.6,bodyId:'sheet',vx:0,vy:-2,vz:3})
  const small=createBuoyancy(water,{width:1,length:1,draft:.18,coefficient:1})
  const gap=small.sample({x:0,y:.14,z:0},0)
  assert.equal(gap.wet,0)
  assert.ok(gap.stations.every(p=>!p.grounded)&&gap.fy===0)
  const below=small.sample({x:0,y:-.04,z:0,vx:1},0)
  assert.ok(below.stations.every(p=>p.id==='basin'&&!p.grounded&&p.height===0))
  assert.ok(Math.abs(below.volume-.04)<1e-8&&below.fx===0&&below.fz===0)
  const tall=createBuoyancy(water,{width:1,length:1,draft:1,coefficient:1})
  const both=tall.sample({x:0,y:-.2,z:0,vx:.5,vy:-1,vz:1.5},0)
  assert.ok(Math.abs(both.fy-9810*.4)<1e-8&&Math.abs(both.fx)+Math.abs(both.fz)<1e-8)
  const hit=createWaterInteractions({water,mobility:1})
  const step=(y,t,kind='splash')=>hit.track('sole',{x:0,lowerY:y,z:0,height:.12,kind},t)
  step(.63,0,'step')
  step(.59,.04,'step')
  assert.equal(water.kicks.length,0,'no phantom bed at the underside')
  assert.equal(step(.15,.16).wet,false)
  const wet=step(-.04,.25)
  assert.ok(wet.wet&&wet.surface===0&&Math.abs(wet.depth-.04)<1e-8)
  assert.equal(water.kicks.length,1)
  assert.equal(water.kicks[0].silt,0)
  assert.equal(water.kicks[0].bodyId,'basin')
  hit.dispose()
  const embedded=createBuoyancy(field(),{width:1,length:1,draft:.1,coefficient:1})
  assert.equal(embedded.sample({x:0,y:-.3,z:0},0).wet,0)
})
test('jump cuts do not fabricate water contacts and impact identity survives independent consumers',()=>{
  const water=field(),a=createWaterInteractions({water})
  const hit={id:'fall/3',kind:'break',time:4,x:0,y:0,z:0,inject:false}
  assert.equal(a.impact(hit),true)
  assert.equal(a.impact(hit),false)
  assert.equal(water.kicks.length,0)
  a.track('k',{x:0,lowerY:.2,z:0},0)
  a.track('k',{x:0,lowerY:-.14,z:0},3)
  assert.equal(water.kicks.length,0)
  assert.throws(()=>a.impact({...hit,id:'bad',silt:1.5}))
  a.reset()
  assert.equal(a.impact(hit),true)
})

test('listener selects audible sources, filters occluded cues, and blends the local medium',()=>{
  const sound={set(){},disturb(...event){heard.push(event)}},heard=[]
  const water={columnAt(x,y){return {wet:y<0,layers:1,ceiling:0,height:0}}}
  const field=createWaterField()
  field.add('brook',3,0,0,.83)
  const listener=createWaterListener({water,sound,field,limit:2,occlusion:(a,b)=>b.x>0?1:0})
  const p={x:0,y:.067,z:0}
  assert.equal(listener.listen(p,0).submerged,0)
  assert.ok(listener.stats.pan>0)
  const mid=listener.listen({...p,y:0},.2,[-1,0,0])
  assert.ok(mid.pan<0&&mid.submerged>.4&&mid.submerged<.6)
  assert.equal(listener.listen({...p,y:-.09},.4).submerged,1)
  const signal=x=>listener.hear({id:x,kind:'split',strength:.8,x,y:0,z:0})
  assert.equal(signal(48),false);signal(.1);signal(-1);signal(-2)
  listener.flush()
  assert.equal(heard.length,2)
  assert.ok(heard[0][1]<0&&heard[1][1]<0)
  assert.equal(signal(-1),false)
  listener.listen(p,0)
  assert.equal(signal(-1),true)
})

test('crack, ice release, impact, jet and step have distinct envelopes at 44.1 and 48 kHz',()=>{
  for(const sampleRate of [44100,48000]){
    const render=kind=>renderWaterSound({sampleRate,seed:64,duration:1.04,
      events:[{time:.2,disturb:.8,pan:.5,kind},{time:.53,submerged:1}]})[1]
    const base=render('splash')
    const powers=new Set()
    for(const kind of ['split','release','break','jet','step']){
      const a=render(kind)
      assert.deepEqual(a.slice(0,sampleRate*.2),base.slice(0,sampleRate*.2))
      assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<1))
      powers.add(a.reduce((n,x)=>n+x*x,0).toFixed(3))
    }
    assert.equal(powers.size,5)
  }
})


function iceLid(){
  const water=field()
  water.query=(x,z,q)=>Object.assign(q,{valid:true,material:'ice',wet:false,layers:1,
    iceThickness:.06,surface:.04,bed:-.5,floor:-.5,depth:.48,bodyId:'pond',vx:0,vy:0,vz:0})
  water.columnAt=(x,y,z,t,c)=>Object.assign(c,y<-.02?
    {wet:true,medium:'water',ceiling:-.02,floor:-.5,bodyId:'pond',vx:.6,vy:0,vz:0}:y<.04?
    {wet:false,medium:'ice',ceiling:.04,floor:-.02,bodyId:'pond',vx:0,vy:0,vz:0}:
    {wet:false,medium:'air',ceiling:Infinity,floor:.04,vx:0,vy:0,vz:0})
  return water
}
function submergedIce(){
  const water=field()
  water.query=(x,z,q)=>Object.assign(q,{valid:true,material:'water',wet:true,layers:2,
    iceThickness:.1,surface:0,bed:-.5,floor:-.08,depth:.08,bodyId:'basin',vx:.2,vy:0,vz:0})
  water.columnAt=(x,y,z,t,c)=>Object.assign(c,y<-.18?
    {wet:true,medium:'water',ceiling:-.18,floor:-.5,bodyId:'basin',vx:1,vy:0,vz:0}:y<-.08?
    {wet:false,medium:'ice',ceiling:-.08,floor:-.18,bodyId:'basin',vx:0,vy:0,vz:0}:y<0?
    {wet:true,medium:'water',ceiling:0,floor:-.08,bodyId:'basin',vx:.2,vy:0,vz:0}:
    {wet:false,medium:'air',ceiling:Infinity,floor:0,vx:0,vy:0,vz:0})
  return water
}

test('buoyancy integrates water under an ice lid and excludes submerged ice spans',()=>{
  const lid=createBuoyancy(iceLid(),{width:1,length:1,draft:.1,coefficient:1})
  // No liquid in the solid part of the column.
  const inIce=lid.sample({x:0,y:-.02,z:0},0)
  assert.equal(inIce.wet,0)
  assert.equal(inIce.volume,0)
  assert.equal(inIce.fy,0)
  // Hull spanning [-.1, 0) displaces only the .08 m water span under the lid and sees its flow.
  const under=lid.sample({x:0,y:-.1,z:0,vx:.6},0)
  assert.equal(under.wet,4)
  assert.ok(Math.abs(under.volume-.08)<1e-8&&Math.abs(under.fy-9810*.08)<1e-8)
  assert.ok(Math.abs(under.fx)<1e-8&&under.stations.every(p=>p.height===-.02&&!p.grounded))
  assert.ok(lid.sample({x:0,y:-.1,z:0},0).fx>0)

  const frag=submergedIce()
  const small=createBuoyancy(frag,{width:1,length:1,draft:.08,coefficient:1})
  assert.equal(small.sample({x:0,y:-.17,z:0},0).wet,0)
  // Draft [-.28, .02) spans both wet layers (.10 m + .08 m = .18 m), skipping [-.18, -.08).
  const tall=createBuoyancy(frag,{width:1,length:1,draft:.3,coefficient:1})
  const both=tall.sample({x:0,y:-.28,z:0,vx:(1*.1+.2*.08)/.18},0)
  assert.equal(both.wet,4)
  assert.ok(Math.abs(both.volume-.18)<1e-8&&Math.abs(both.fy-9810*.18)<1e-8)
  assert.ok(Math.abs(both.fx)<1e-8)
})

test('interactions under a floating ice lid apply buoyancy without wake binding or splash',()=>{
  const water=iceLid(),seen=[],spray=[]
  const a=createWaterInteractions({water,emit:e=>seen.push(e),spray:{impact(...v){spray.push(v)}}})
  assert.equal(a.track('diver',{x:0,z:0,lowerY:.02,height:.1,radius:.08,kind:'splash'},0).wet,false)
  const hit=a.track('diver',{x:0,z:0,lowerY:-.12,height:.1,radius:.08,kind:'splash'},.1)
  assert.ok(hit.wet&&hit.fy>0&&hit.event===null)
  const hold=a.track('diver',{x:0,z:0,lowerY:-.12,height:.1,radius:.08,kind:'splash'},.2)
  assert.ok(hold.wet&&Math.abs(hold.fy-9810*hold.volume)<1e-8)
  assert.equal(water.contacts.size,0)
  assert.equal(water.kicks.length,0)
  assert.equal(seen.length,0)
  assert.equal(spray.length,0)
  a.dispose()
})
