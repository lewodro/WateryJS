import test from 'node:test'
import assert from 'node:assert/strict'
import {createSurfZone,createBreaker,createRunout,surfBoundary,createOceanSpectrum,createCoastalForcing} from '../src/index.js'

const side=(a,b,c)=>(b.z-a.z)*(c.y-a.y)-(b.y-a.y)*(c.z-a.z)
test('phase-shifted crests share a single arrival with spray, runout and contacts',()=>{
  const spectrum=createOceanSpectrum({seed:6138,n:64,depth:4,lengths:[96,14,2.4],
    swell:{heading:[-.37,1],height:1.04,period:5.5,spread:18},
    wind:{heading:[.73,1],height:.52,period:3.74}})
  const forcing=createCoastalForcing({spectrum,boundaryZ:-24,period:4.8,referenceHeight:1.68})
  const sheet=createBreaker({seed:6138,forcing,columns:53,rows:85,impactTime:3.33})
  const {zone}=sheet,l=zone.transect(.4),seen=[]
  const first=zone.impact(l,0)
  assert.ok(Math.abs(first.time-l.arrival)>.02)
  assert.throws(()=>createSurfZone({forcing,period:7}))
  let prev=zone.impact(l,-4)
  for(let id=-3;id<30;id++){
    const hit=zone.impact(l,id)
    const dt=hit.time-prev.time
    assert.ok(dt>=zone.period*.8&&dt<=zone.period*1.2)
    assert.equal(zone.previousAt(l,hit.time-1e-6),id-1)
    assert.equal(zone.previousAt(l,hit.time),id)
    const p=zone.prepare(l,hit.time)
    assert.equal(p.hitAge,0)
    assert.ok(Math.abs(sheet.crest(l.x,hit.time)-p.front)<1e-9)
    if(hit.energy>.04)assert.ok(sheet.spray(l,hit.time+.025,{}))
    for(const t of [(hit.time+prev.time)*.5,hit.time]){
      for(const z of [-8,-3.3,-1.7,-.65]){
        const a=zone.point(zone.prepare(l,t-1e-6),z),b=zone.point(zone.prepare(l,t+1e-6),z)
        assert.ok(Math.abs(a.y-b.y)<.0001,'Discontinuous crest window '+[id,t,z,a.y,b.y])
      }
    }
    zone.events(.4,prev.time,hit.time,h=>seen.push(h.id))
    prev=hit
  }
  assert.deepEqual(seen,Array.from({length:33},(_,i)=>i-3))
  const calm=createSurfZone({forcing:createCoastalForcing({spectrum,windGain:0,swellGain:0})})
  const boundary=surfBoundary(calm),line=calm.transect(0)
  for(let i=0;i<60;i++){
    const t=i*.13
    const a=calm.prepare(line,t),p=calm.point(a,a.front)
    assert.equal(p.foam,0);assert.equal(p.y,0)
    assert.equal(boundary.foam(0,t),0);assert.equal(boundary.elevation(0,t),0)
  }
  sheet.dispose()
})
test('delayed troughs conserve the signed boundary impulse when wave groups overlap',()=>{
  const period=4.8,forcing={period,incident:(x,t,i)=>[.87,1.3,.55][(i%3+3)%3],phaseOffset:(x,t,i)=>[.46,-.46,.04][(i%3+3)%3]}
  const zone=createSurfZone({forcing}),b=surfBoundary(zone,{edge:-.2})
  let total=0,area=0
  for(let j=0;j<14400;j++){
    const h=b.elevation(.4,j*.001)
    total+=h*.001;area+=Math.abs(h)*.001
  }
  assert.ok(area>.1&&Math.abs(total)<1e-7,'Residual volume '+total)
})

test('Each peak rolls over an open cavity and collapses without crossing itself',()=>{
  const sea=createSurfZone({seed:6138})
  for(const x of [-4,-2,0,1.3,3]){
    const line=sea.transect(x)
    const points=Array.from({length:161},()=>({}))
    for(let i=-42;i<32;i++){
      const dt=i/50
      const t=line.arrival+dt
      const state=sea.prepare(line,t)
      for(let j=0;j<points.length;j++){
        const s=(j/160-.5)*7.2
        sea.point(state,state.front+s*state.height,points[j])
      }
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j]
        assert.ok(Math.hypot(a.z-b.z,a.y-b.y)>1e-6)
        for(let k=j+2;k<points.length;k++){
          const c=points[k-1],d=points[k]
          if(Math.min(a.z,b.z)>=Math.max(c.z,d.z)||Math.min(c.z,d.z)>=Math.max(a.z,b.z))continue
          if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)
            assert.fail('Overlapping sheet at '+[x,t,j,k])
        }
      }
    }
    const t=line.arrival-.18,a=sea.prepare(line,t),z=a.front+.78*a.height
    const hits=sea.intersections(x,z,t)
    assert.equal(hits.length,3)
    const [pool,ceiling,top]=hits
    assert.ok(ceiling-pool>.17&&top-ceiling>.035)
    const beneath=sea.columnAt(x,pool-.018,z,t)
    const pocket=sea.columnAt(x,(ceiling+pool)/2,z,t)
    const lip=sea.columnAt(x,(ceiling+top)/2,z,t)
    assert.ok(beneath.wet&&beneath.floor===beneath.bed&&beneath.ceiling===pool)
    assert.ok(!pocket.wet&&pocket.medium==='air'&&pocket.ceiling===ceiling)
    assert.ok(lip.wet&&lip.floor===ceiling&&lip.ceiling===top&&lip.bed===beneath.bed)
    assert.ok(lip.layers===2&&lip.vy<0&&Math.abs(lip.vy)>Math.abs(beneath.vy))
    assert.equal(sea.columnAt(x,top+.001,z,t).wet,false)
  }
})

test('First contact, single event delivery, splash and characteristic forcing use the same event time',()=>{
  const sheet=createBreaker({seed:900,columns:58,rows:85})
  const zone=sheet.zone,line=zone.transect(.4),hit=zone.impact(line,0)
  const tip=zone.point(zone.prepare(line,hit.time),hit.rest)
  assert.ok(Math.abs(tip.z-hit.z)<.00025)
  assert.ok(Math.abs(tip.vy-hit.vy)<.12)
  assert.ok(tip.y>=hit.y&&tip.y-hit.y<.001)
  const events=[]
  zone.events(.4,hit.time-.15,hit.time,e=>events.push(e))
  zone.events(.4,hit.time,hit.time+.15,e=>events.push(e))
  assert.equal(events.length,1);assert.equal(events[0].id,hit.id)
  assert.equal(sheet.spray({x:.4},hit.time-.001,{}),null)
  assert.ok(sheet.spray({x:.4},hit.time+.02,{}).speed>0)
  const {plume}=sheet
  for(let i=0;i<plume.mist.length/4;i++){
    const x=plume.span[0]+plume.span[1]*i,at=zone.impact(zone.transect(x),0)
    plume.update(at.time-.00001)
    assert.equal(plume.mist[4*i+3],0,'no mist before impact')
    plume.update(at.time+.13)
    const first=plume.mist.slice()
    assert.ok(first[4*i+3]>0&&first[4*i+2]>.1&&first[4*i]>at.z)
    plume.update(at.time+.99)
    assert.equal(plume.mist[4*i+3],0,'airborne spray disperses')
    plume.update(at.time+.13)
    assert.deepEqual(plume.mist,first)
  }
  const b=surfBoundary(zone,{edge:hit.z})
  assert.equal(b.foam(.4,hit.time),0)
  assert.ok(b.foam(.4,hit.time+.41)>0)
  let net=0
  for(let i=0;i<960;i++)net+=b.elevation(.4,hit.time+i*.005)*.005
  assert.ok(Math.abs(net)<1e-6)
  sheet.dispose()
})

test('A shallow beach spills and a sheltered reach carries less impact energy',()=>{
  const z=createSurfZone({slope:.037,exposure:x=>x>0?.19:1})
  const a=z.transect(-.6),b=z.transect(.6)
  assert.ok(z.impact(b).energy<.11*z.impact(a).energy)
  assert.equal(a.plunge,0)
  const f=z.prepare(a,a.arrival-.17)
  assert.equal(z.intersections(a.x,f.front,f.t).length,1)
})

test('cached launch pairs survive seeks and moving probes while custom forcing stays live',()=>{
  const cached=createSurfZone({seed:235,cacheLaunch:true}),raw=createSurfZone({seed:235,cacheLaunch:false})
  const line={},state={}
  for(const x of [1,-.8,.23,1])for(const t of [-5,0,2,2.1,3.8,12,2,-1]){
    const a=cached.prepare(cached.transect(x,line),t,state),b=raw.prepare(raw.transect(x),t)
    assert.deepEqual(a.old,b.old)
    assert.deepEqual(a.next,b.next)
    assert.deepEqual(cached.point(a,a.front),raw.point(b,b.front))
  }
  let gain=.21
  const live=createSurfZone({incident:()=>gain})
  const h=live.prepare(live.transect(0,line),3,state).height
  gain=.42
  assert.equal(live.prepare(line,3,state).height,2*h)
  assert.equal(live.cacheLaunch,false)
})

test('runout preparation honours the chosen backend, abort and texture ownership',async()=>{
  const zone=createSurfZone()
  const options={warm:0,cell:.13,minX:-1,maxX:1}
  assert.throws(()=>createRunout(zone,{...options,backend:'bad'}),RangeError)
  const gpu=createRunout(zone,{...options,backend:'webgpu'})
  await assert.rejects(gpu.prepare(null),/native WebGPU/)
  assert.throws(()=>gpu.update(0),/prepare/)
  gpu.dispose()
  const s=createRunout(zone,options),cancel=new AbortController()
  cancel.abort()
  await assert.rejects(s.prepare(null,cancel.signal),{name:'AbortError'})
  assert.equal(s.backend,null)
  assert.equal(await s.prepare(null),'cpu')
  const texture=s.texture
  s.update(1)
  assert.equal(await s.measureReach(),s.reach)
  assert.equal(s.probing,false)
  assert.equal(await s.prepare(null),'cpu')
  assert.equal(s.texture,texture)
  let releases=0
  texture.addEventListener('dispose',()=>releases++)
  s.dispose();s.dispose()
  assert.equal(releases,1)
  assert.throws(()=>s.update(2),/disposed/)
})

test('runout.prepare coalesces delayed init, honours aborts and disposal, and assertRenderer guards state',async()=>{
  const zone=createSurfZone(),options={warm:0,cell:.13,minX:-1,maxX:1}
  function fakeRenderer(backend){
    let release,inits=0
    const gate=new Promise(resolve=>{release=resolve})
    return {isWebGPURenderer:true,backend,finish:release,
      init(){inits++;return gate},get inits(){return inits}}
  }
  // Unprepared auto backend does not allocate or choose CPU on assertRenderer.
  const run=createRunout(zone,options)
  run.assertRenderer(null)
  assert.equal(run.backend,null)

  // Coalesce concurrent callers, guard another renderer, and isolate a joiner's abort.
  const r1=fakeRenderer({isWebGPUBackend:false}),r2=fakeRenderer({isWebGPUBackend:false})
  const p1=run.prepare(r1)
  assert.throws(()=>run.assertRenderer(r1),/prepare/)
  await assert.rejects(run.prepare(r2),/another renderer/)
  const c2=new AbortController()
  const p2=run.prepare(r1,c2.signal)
  const p3=run.prepare(r1)
  assert.equal(r1.inits,1)
  c2.abort()
  await assert.rejects(p2,{name:'AbortError'})
  r1.finish()
  assert.equal(await p1,'cpu')
  assert.equal(await p3,'cpu')
  assert.equal(r1.inits,1)
  run.assertRenderer(r1)
  run.dispose()
  assert.throws(()=>run.assertRenderer(r1),/disposed/)

  // Abort during delayed init must not fall back to CPU on an incapable renderer.
  const aborted=createRunout(zone,options),r3=fakeRenderer({isWebGPUBackend:false}),c3=new AbortController()
  const pa=aborted.prepare(r3,c3.signal)
  c3.abort()
  r3.finish()
  await assert.rejects(pa,{name:'AbortError'})
  assert.equal(aborted.backend,null)
  aborted.dispose()

  // Disposal while renderer.init is pending must not allocate GPU resources.
  const r4=fakeRenderer({get device(){throw Error('Access to GPU after disposal')}})
  const doomed=createRunout(zone,options)
  const pd=doomed.prepare(r4)
  doomed.dispose()
  r4.finish()
  await assert.rejects(pd,/disposed/)

  // Strict GPU backend throws from assertRenderer before prepare.
  const strict=createRunout(zone,{...options,backend:'webgpu'})
  assert.throws(()=>strict.assertRenderer(r1),/prepare/)
  strict.dispose()
})

test('Runout conserves nonnegative water and foam across frame rates, rewinds and repeated cameras',()=>{
  const z=createSurfZone({seed:6138})
  const run=createRunout(z,{minX:-2.2,maxX:2.2,warm:0,cell:.13})
  for(let i=0;i<=150;i++)run.update(i/30)
  const first=run.sim.depth.slice(),foamed=run.sim.foam.slice(),steps=run.sim.steps
  assert.ok(first.every(v=>Number.isFinite(v)&&v>=0))
  assert.ok(foamed.some(v=>v>.05))
  assert.ok(foamed.every(v=>v>=0&&v<=1.9))
  run.update(5)
  assert.equal(run.sim.steps,steps)
  const live=run.sample(.1,-.38),version=run.texture.version
  const replay=run.sample(.1,-.38,{},2.25)
  assert.equal(run.texture.version,version)
  assert.equal(run.sim.steps,steps)
  assert.deepEqual(run.sample(.1,-.38),live)
  run.update(2.25)
  assert.deepEqual(run.sample(.1,-.38),replay)
  for(let i=0;i<=300;i++)run.update(i/60)
  assert.deepEqual(run.sim.depth,first)
  assert.deepEqual(run.sim.foam,foamed)
  const prev=run.sim.steps
  run.update(7200)
  assert.ok(run.sim.steps-prev<=run.sim.rate)
  run.dispose()
})
