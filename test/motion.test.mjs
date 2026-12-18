import test from 'node:test'
import assert from 'node:assert/strict'
import { currentMap, createRapids } from '../src/index.js'
import { createSurfZone } from '../src/surf-zone.js'
import { createRunout } from '../src/runout.js'
import { DataUtils } from 'three'
import { createContactField } from '../src/offshore/contact-field.js'
import { createSimulation } from '../demo/skiff/sim.js'
import { createOffshoreSim, TICK } from '../demo/offshore/sim.js'

test('rapids neither beat nor repeat with the advection cycle',()=>{
  const field=currentMap({minX:-2,maxX:2,minZ:-3,maxZ:3,width:32,height:48,sample(x,z,v){v.z=1.6;v.foam=.5}})
  const rapids=createRapids({field,bed:()=>-.3,columns:53,rows:85,skirt:0})
  const shot=t=>{const a=[];for(let z=-2.6;z<2.6;z+=.13)for(let x=-1.6;x<1.6;x+=.13)a.push(rapids.columnAt(x,-.1,z,t).height);return a}
  const spread=a=>{const m=a.reduce((s,v)=>s+v)/a.length;return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/a.length)}
  const apart=(a,b)=>Math.sqrt(a.reduce((s,v,i)=>s+(v-b[i])**2,0)/a.length)
  // Relief at the same phases of the cycle, averaged over many passes.
  const phase=Array.from({length:6},(_,k)=>{let s=0;for(let n=0;n<24;n++)s+=spread(shot(3+.81*(n+k/6)));return s/24})
  assert.ok(Math.max(...phase)/Math.min(...phase)<1.06,phase.join())
  const a=shot(3),far=apart(a,shot(4.13))
  for(const lag of [.27,.405,.54,.81])assert.ok(apart(a,shot(3+lag))>.6*far,'repeats after '+lag)
  // A change of the sample index must not be visible.
  for(const t of [.27,.54,.81,128*.81])assert.ok(apart(shot(t-1e-5),shot(t+1e-5))<1e-5)
  rapids.dispose()
})

test('runout picture moves between ticks while samples keep to them',()=>{
  const zone=createSurfZone({}),runout=createRunout(zone,{cell:.24,rate:60})
  const read=t=>{runout.update(t);return Array.from(runout.texture.image.data,v=>DataUtils.fromHalfFloat(v))}
  const a=read(100/60),height=runout.sample(0,zone.shore).height
  const half=read(100.5/60)
  assert.equal(runout.sample(0,zone.shore).height,height)
  const b=read(101/60)
  let moved=0,error=0
  for(let i=0;i<a.length;i+=4){moved=Math.max(moved,Math.abs(b[i]-a[i]));error=Math.max(error,Math.abs(half[i]-.5*(a[i]+b[i])))}
  assert.ok(moved>1e-4);assert.ok(error<.35*moved,[error,moved].join())
  runout.dispose()
})

test('skiff and work boat are shown between ticks without a jump',()=>{
  const skiff=createSimulation({seed:3})
  const at=t=>{skiff.voyage.advance(t);return {...skiff.display(t).boat}}
  at(5)
  let last=at(5.0001),steps=[]
  for(let i=1;i<60;i++){const p=at(5.0001+i/144);steps.push(Math.hypot(p.x-last.x,p.z-last.z));last=p}
  assert.ok(Math.max(...steps)<1.12*Math.min(...steps),'uneven skiff')
  const exact=at(6),c=skiff.voyage.craft.state
  assert.ok(Math.abs(exact.x-c.x)<1e-6&&Math.abs(exact.y-c.y)<1e-6)
  assert.deepEqual(at(5),at(5))

  const ship=createOffshoreSim({seed:3});ship.advance(1)
  const state={...ship.hull.state},before=ship.hull.matrix(new Float64Array(16))
  const shown=ship.hull.between(TICK*.999,()=>ship.hull.matrix(new Float64Array(16)))
  assert.deepEqual({...ship.hull.state},state)
  assert.deepEqual(ship.hull.matrix(new Float64Array(16)),before)
  ship.advance(1+TICK)
  const next=ship.hull.matrix(new Float64Array(16))
  assert.ok(Math.abs(shown[13]-next[13])<.2*Math.abs(before[13]-next[13])+1e-5)
})

test('contact field height is carried on at its own rate',()=>{
  const f=createContactField();f.splat(0,0,.4);f.advance(1/30);f.advance(1/30)
  const now=f.pack(new Uint8Array(f.bytes)),ahead=f.pack(new Uint8Array(f.bytes),.02)
  assert.deepEqual(f.pack(new Uint8Array(f.bytes),0),now);assert.notDeepEqual(ahead,now)
})
