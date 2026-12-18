import test from 'node:test'
import assert from 'node:assert/strict'
import {createWaterNetwork,createSpillway,createCascade,bodyAt} from '../src/index.js'

const basin=(id,x=0,level=1,floor=0)=>({id,minX:x-1,maxX:x+1,minZ:-1,maxZ:1,level,floor,area:1})
const near=(a,b,e=1e-10)=>assert.ok(Math.abs(a-b)<e,a+' != '+b)

test('the material velocity follows both the filling gauge and a sloped reach',()=>{
  const n=createWaterNetwork({bodies:[{...basin('a'),source:.4,area:2,slope:[.16,-.02],direction:[3,4],section:1}]})
  const q={}
  n.advance(1)
  n.query(.1,.2,q)
  near(q.vy,.2+.16*q.vx-.02*q.vz)
  near(q.vy,n.state('a').vy)
  n.query(30,40,q)
  assert.equal(q.vy,0)
  n.advance(0)
  near(n.query(0,0,q).vy,0)
})

test('a spillway dispatches each strand by its ballistic travel time into the receiving pool',()=>{
  const spillway=createSpillway({stage:1,width:1.75,centre:0,headAt:t=>n.level('stream',t),tailAt:t=>n.level('pond',t)})
  const n=createWaterNetwork({bodies:[{...basin('stream'),area:6,source:t=>t<1?.5:.2},
    {...basin('pond',2,0,-1),area:20}],links:[{id:'jet',from:'stream',to:'pond',spillway,stations:65}]})
  const cascade=createCascade({spill:spillway,bed:()=>-1,local:true,columns:65,rows:24,poolRows:24})
  assert.ok(n.supplies(spillway,0,0))
  assert.ok(!n.supplies(spillway,2,0)&&!n.supplies({},0,0))
  assert.equal(cascade.columnAt(0,.22,-2.1,0).medium,'air')
  const trace=[]
  for(let i=0;i<130;i++){
    const time=i/60
    n.advance(time);trace.push(n.state('stream').level)
    if(i===12||i===30||i===120)cascade.update(time)
    n.advance((i+1)/60)
    if(i===12||i===30||i===120)near(n.port('jet').flow,cascade.stats.inlet,1e-8)
    if(i===12)assert.equal(n.port('jet').arrival,0)
    if(i===30)assert.ok(n.port('jet').arrival>0)
    near(n.stats.residual,0)
  }
  near(n.level('stream',.4),trace[24])
  near(n.level('stream',.425),.5*(trace[25]+trace[26]))
  const end=n.stats
  n.advance(0);n.advance(130/60)
  assert.deepEqual(n.stats,end)
  cascade.dispose()
})

test('network uses altitude and bed, including air under a suspended channel',()=>{
  const sea={...basin('sea'),shape:'ellipse',bed:(x,z)=>Math.abs(x-.5)<.2?1.24:-1}
  const duct={...basin('duct',0,4,3.8),slope:[.1,0],minZ:-.3,maxZ:.3}
  const n=createWaterNetwork({bodies:[sea,duct,basin('dry',6,2,2)]})
  const q={}
  assert.equal(n.query(0,0,q).bodyId,'duct')
  assert.equal(n.query(0,0,q,.6).bodyId,'sea')
  assert.equal(q.wet,true)
  assert.equal(q.layers,2)
  assert.equal(n.query(0,0,q,3.92).bodyId,'duct')
  assert.equal(n.query(0,0,q,1.8).wet,false)
  assert.equal(q.ceiling,3.8)
  assert.equal(q.bed,0) // basin floor clips the deeper survey
  assert.equal(n.query(0,0,q,q.ceiling).bodyId,'duct')
  assert.ok(q.wet)
  assert.equal(n.query(.5,.4,q).wet,false)
  assert.equal(n.query(6,0,q).body,-1)
  assert.equal(n.query(.85,.85,q).body,-1)
  assert.equal(n.query(.2,0,q).height,4.02)
  assert.equal(n.query(12,0,q).bodyId,null)
  assert.deepEqual([q.vx,q.vz,q.wet,q.layers],[0,0,false,0])
})
test('conservative fractional flight and reproducible seek with a delayed pulse',()=>{
  const a={...basin('lip',0,1.5,1.3),direction:[0,1],section:1}
  const n=createWaterNetwork({bodies:[a,basin('pool',2,0)],links:[
    {id:'fall',from:'lip',to:'pool',delay:4.5/60,rate:t=>t<.3?.5:0}]})
  n.advance(4/60)
  near(n.state('pool').volume,0)
  near(n.port('fall').inFlight,2/60)
  assert.ok(n.query(0,0).vz>2)
  n.advance(5/60)
  near(n.state('pool').volume,.25/60)
  near(n.port('fall').arrival,.25)
  n.advance(.42)
  near(n.state('pool').volume,.15)
  near(n.port('fall').inFlight,0)
  const ref=n.stats,rev=n.revision
  for(let i=0;i<8;i++)n.advance(.42)
  assert.equal(n.revision,rev)
  n.advance(.12);n.advance(.42)
  assert.deepEqual(n.stats,ref)
  near(ref.residual,0)
})
test('donor limits multiple outlets, including a high weir and a dry sump',()=>{
  for(const swapped of [false,true]){
    const links=[{id:'one',from:'a',to:'b',sill:.9,rate:250},{id:'two',from:'a',to:'c',sill:.9,rate:500}]
    const n=createWaterNetwork({bodies:[basin('a'),basin('b',2,0),basin('c',4,0)],links:swapped?links.reverse():links})
    n.advance(1)
    near(n.state('a').volume,.9)
    near(n.state('b').volume,1/30)
    near(n.state('c').volume,1/15)
    near(n.stats.residual,0)
  }
  const sump=createWaterNetwork({bodies:[{...basin('a'),source:-80},basin('b',2,0),basin('c',4,0)],links:[
    {id:'one',from:'a',to:'b',rate:40},{id:'two',from:'a',to:'c',rate:80}]})
  sump.advance(3)
  near(sump.stats.drained,.4);near(sump.stats.residual,0)
  near(sump.state('c').volume,.4);near(sump.state('a').volume,0)
  assert.equal(sump.query(0,0).wet,false)
})
test('weather pulse, submerged weir equilibrium and a 300 s ledger',()=>{
  const n=createWaterNetwork({bodies:[{...basin('reach'),source:t=>t<2?.7:.02},
    {...basin('lake',4,0),area:20,source:-.02}],links:[{id:'step',from:'reach',to:'lake',width:1.75,delay:.33}]})
  n.advance(300)
  near(n.stats.supplied,7.36);near(n.stats.residual,0,1e-9)
  assert.ok(n.state('lake').level>0)
  const m=createWaterNetwork({bodies:[basin('a'),basin('b',4,.8)],links:[{id:'spill',from:'a',to:'b',width:8000}]})
  m.advance(1)
  near(m.state('a').level,.9);near(m.state('b').level,.9)
  near(m.port('spill').flow,0)
})
test('stable bounded visible sets, sloping and rotated patches, large origin, two lenses',()=>{
  const ox=2**31,oz=-(2**30)
  const bodies=Array.from({length:7},(_,i)=>({...basin('p'+i,ox+6*i),minZ:oz-.45,maxZ:oz+.45,
    slope:[.1,.07],yaw:Math.PI/2}))
  const n=createWaterNetwork({bodies})
  const a=n.createView(),b=n.createView()
  const v=a.select(.125,.1,.75,{origin:[ox,oz]})
  const h=n.query(ox+.125,oz+.75).height
  near(bodyAt(v,.125,.75,0),h)
  assert.equal(v[0].id,'p0');assert.equal(v.length,4);assert.equal(a.dropped,3)
  assert.equal(n.query(ox+.8,oz).valid,false)
  b.select(36,1,0,{origin:[ox,oz],far:5})
  assert.deepEqual(b.ids,['p6'])
  b.select(36,1,0,{origin:[ox,oz],far:5.6})
  assert.deepEqual(b.ids,['p6','p5'])
  assert.deepEqual(a.ids,['p0','p1','p2','p3'])
  near(bodyAt(a.select(-74.875,.1,18.75,{origin:[ox+75,oz-18]}),-74.875,18.75,0),h)
  assert.equal(a.select(100,3,33,{origin:[ox,oz],far:2}).length,0)
  assert.equal(n.stats.tick,0)
})
test('invalid input cannot commit an incomplete step or unbounded replay',()=>{
  const n=createWaterNetwork({bodies:[{...basin('a'),source:t=>t>0?NaN:.3},basin('b',4,0)],maxSteps:8})
  n.advance(1/60)
  const before=n.stats
  assert.throws(()=>n.advance(2/60),/source/)
  assert.throws(()=>n.advance(1e8),/smaller/)
  assert.deepEqual(n.stats,before)
  assert.throws(()=>createWaterNetwork({bodies:[basin('b'),basin('b')]}))
  assert.throws(()=>createWaterNetwork({bodies:[basin('b')],links:[{from:'b',to:'no'}]}))
  assert.throws(()=>createWaterNetwork({bodies:[{...basin('b'),direction:[0,0]}]}))
})
