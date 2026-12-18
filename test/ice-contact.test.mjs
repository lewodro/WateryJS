import test from 'node:test'
import assert from 'node:assert/strict'
import { createIceContact, createIceEdge } from 'wateryjs/ice'
import { createWaterInteractions } from 'wateryjs/interaction'
import { Group } from 'three'

async function setup(options, id) {
  const edge = await createIceEdge(options)
  const events = []
  const water = {
    disturbs: [], query() {},
    disturb(x,z,strength,time,event) { this.disturbs.push({x,z,strength,time,event}) }
  }
  const interactions = createWaterInteractions({ water, emit: e => events.push(e) })
  return { edge, water, events, contact: createIceContact(edge, interactions, {id}) }
}

function toWorld(edge, lx, lz) {
  const { x, z } = edge.object.position
  const yaw = edge.object.rotation.y
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return { x: x + lx * c + lz * s, z: z - lx * s + lz * c }
}

test('ignores stable plate, open water, contact from below, and level repeated frames', async () => {
  const {edge,water,events,contact} = await setup({},'actor-a')

  const dt = 1 / 60
  let t = 0

  // Descending onto stable plate (-1.0, 0.0)
  contact.track({ x: -1.0, z: 0.0, lowerY: 0.05, force: 1.2 }, t += dt)
  contact.track({ x: -1.0, z: 0.0, lowerY: -0.02, force: 1.2 }, t += dt)
  for (let i = 0; i < 60; i++) contact.track({ x: -1.0, z: 0.0, lowerY: -0.02, force: 1.2 }, t += dt)
  assert.equal(events.length, 0)

  // Descending onto open water (1.0, -1.0)
  contact.track(null, t += dt)
  contact.track({ x: 1.0, z: -1.0, lowerY: 0.05, force: 1.2 }, t += dt)
  contact.track({ x: 1.0, z: -1.0, lowerY: -0.02, force: 1.2 }, t += dt)
  for (let i = 0; i < 60; i++) contact.track({ x: 1.0, z: -1.0, lowerY: -0.02, force: 1.2 }, t += dt)
  assert.equal(events.length, 0)

  // Contact from below through breakable heel (-0.20, -0.01)
  contact.track(null, t += dt)
  contact.track({ x: -0.20, z: -0.01, lowerY: -0.08, force: 1.2 }, t += dt)
  contact.track({ x: -0.20, z: -0.01, lowerY: 0.04, force: 1.2 }, t += dt)
  for (let i = 0; i < 60; i++) contact.track({ x: -0.20, z: -0.01, lowerY: 0.04, force: 1.2 }, t += dt)
  assert.equal(events.length, 0)

  // Level repeated frames already at/below surface on breakable heel
  contact.track(null, t += dt)
  for (let i = 0; i < 60; i++) contact.track({ x: -0.20, z: -0.01, lowerY: -0.01, force: 1.2 }, t += dt)
  assert.equal(events.length, 0)
  assert.equal(water.disturbs.length, 0)

  edge.dispose()
})

test('interpolates 30Hz descending crossing, holds through flex/gap, pipes split and release', async () => {
  const {edge,water,events,contact} = await setup({},'step30')

  const q = edge.query(-0.20, -0.01, {}, 0)
  assert.equal(q.covered, true)
  assert.notEqual(q.piece, 'plate')
  assert.notEqual(q.piece, null)

  const dt = 1 / 30
  let state = contact.track({ x: -0.20, z: -0.01, lowerY: q.top + 0.03, force: 1.0 }, 0)
  assert.equal(state, edge.state)

  // Cross surface at 60% of the 30Hz interval (prevGap=0.03, gap=-0.02)
  state = contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.02, force: 1.0 }, dt)
  assert.equal(state, edge.state)

  // Hold load through flex and opening gap
  for (let i = 2; i <= 75; i++) {
    state = contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.01, force: 1.0 }, i * dt)
  }

  assert.ok(state.drop > .06 && state.unload === 0)
  assert.equal(events.length, 2)
  const [split, release] = events
  assert.equal(split.kind, 'split')
  assert.equal(release.kind, 'release')
  assert.equal(typeof split.id, 'string')
  assert.equal(typeof release.id, 'string')
  assert.notEqual(split.id, release.id)

  // Exact fracture times from edgeResponse (not quantized to 30Hz frame)
  assert.ok(Math.abs(split.time - state.split) < 1e-9)
  assert.ok(Math.abs(release.time - state.release) < 1e-9)

  // split has inject:false, release has inject:true
  assert.equal(water.disturbs.length, 1)
  assert.equal(water.disturbs[0].event.id, release.id)
  assert.equal(water.disturbs[0].time, release.time)

  // No second event after a broken plate
  const tLift = 76 * dt
  contact.track(null, tLift)
  contact.track({ x: -0.20, z: -0.01, lowerY: q.top + 0.05, force: 1.5 }, tLift + dt)
  contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.02, force: 1.5 }, tLift + 2 * dt)
  for (let i = 3; i <= 60; i++) {
    contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.02, force: 1.5 }, tLift + i * dt)
  }
  assert.equal(events.length, 2)
  assert.equal(water.disturbs.length, 1)

  edge.dispose()
})

test('reports world contact position for translated and yawed patch', async () => {
  const {edge,water,events,contact} = await setup({ x: 3.5, z: -2.2, level: 0.4, yaw: 0.85 },'yawed')

  const p = toWorld(edge, -0.20, -0.01)
  const q = edge.query(p.x, p.z, {}, 0)
  assert.equal(q.covered, true)
  assert.notEqual(q.piece, 'plate')

  const dt = 1 / 60
  contact.track({ x: p.x, z: p.z, lowerY: q.top + 0.02, force: 1.1 }, 0)
  contact.track({ x: p.x, z: p.z, lowerY: q.top - 0.02, force: 1.1 }, dt)
  for (let i = 2; i <= 120; i++) {
    contact.track({ x: p.x, z: p.z, lowerY: q.top - 0.01, force: 1.1 }, i * dt)
  }

  assert.equal(events.length, 2)
  for (const ev of events) {
    assert.ok(Math.abs(ev.x - p.x) < 1e-6)
    assert.ok(Math.abs(ev.z - p.z) < 1e-6)
    assert.ok(Math.abs(ev.y - q.top) < 1e-6)
  }
  assert.ok(Math.abs(edge.uniforms.strike.value.x+.20)<1e-6)
  assert.ok(Math.abs(edge.uniforms.strike.value.y+.01)<1e-6)
  assert.equal(edge.state.point.piece,'heel')

  edge.dispose()
})

test('the loaded fragment sinks under the actual point and the far side stays afloat',async()=>{
  const edge=await createIceEdge({x:4,z:1,level:2,yaw:-.59})
  const sites=[[-.20,-.01],[.054,.024],[-.2,.23]].map(([x,z])=>toWorld(edge,x,z))
  for(const p of sites){
    edge.reset()
    const piece=edge.query(p.x,p.z).piece
    assert.ok(edge.load({...p,at:.1,held:true}))
    const state=edge.update(1.7)
    assert.equal(state.point.piece,piece)
    for(const a of sites){
      const q=edge.query(a.x,a.z)
      assert.equal(q.covered,true)
      assert.ok(a===p?q.top<1.95:q.top>1.99)
    }
    assert.deepEqual(edge.uniforms.strike.value.toArray(),[state.point.x,state.point.z,state.point.x,state.point.z])
  }
  edge.reset()
  assert.equal(edge.load({...toWorld(edge,-1,0)}),false)
  assert.equal(edge.load({...toWorld(edge,1,-1)}),false)
  assert.throws(()=>edge.load({x:0}),RangeError)
  edge.dispose()
})

test('allows early light release and later stronger step, plus walk-off release', async () => {
  const {edge,water,events,contact} = await setup({},'two-step')

  const q = edge.query(-0.20, -0.01, {}, 0)
  const dt = 1 / 60
  let t = 0

  // Early light step (below split threshold 0.35), then walk off well away
  contact.track({ x: -0.20, z: -0.01, lowerY: q.top + 0.03, force: 0.2 }, t += dt)
  contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.01, force: 0.2 }, t += dt)
  for (let i = 0; i < 15; i++) contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.01, force: 0.2 }, t += dt)
  // Walk off well away (> 0.45m)
  contact.track({ x: 0.50, z: -0.01, lowerY: q.top - 0.01, force: 0.2 }, t += dt)
  assert.equal(events.length, 0)

  // Later stronger step breaks the ice
  contact.track({ x: -0.20, z: -0.01, lowerY: q.top + 0.04, force: 1.0 }, t += dt)
  contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.02, force: 1.0 }, t += dt)
  for (let i = 0; i < 120; i++) contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.01, force: 1.0 }, t += dt)

  assert.equal(events.length, 2)
  assert.equal(events[0].kind, 'split')
  assert.equal(events[1].kind, 'release')

  edge.dispose()
})

test('is idempotent at equal t and deterministic on rewind', async () => {
  const {edge,water,events,contact} = await setup({},'rewind')

  const q = edge.query(-0.20, -0.01, {}, 0)
  const dt = 1 / 60

  const s0 = contact.track({ x: -0.20, z: -0.01, lowerY: q.top + 0.02, force: 1.0 }, 0)
  assert.equal(contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.02, force: 1.0 }, 0), s0)

  contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.02, force: 1.0 }, dt)
  for (let i = 2; i <= 120; i++) {
    const s = contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.01, force: 1.0 }, i * dt)
    // Repeated call at equal t is idempotent
    assert.equal(contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.01, force: 1.0 }, i * dt), s)
  }
  assert.equal(events.length, 2)
  const firstSplitTime = events[0].time
  const firstReleaseTime = events[1].time

  // Rewind clock to 0 and replay identically
  contact.track({ x: -0.20, z: -0.01, lowerY: q.top + 0.02, force: 1.0 }, 0)
  contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.02, force: 1.0 }, dt)
  for (let i = 2; i <= 120; i++) {
    contact.track({ x: -0.20, z: -0.01, lowerY: q.top - 0.01, force: 1.0 }, i * dt)
  }

  assert.equal(events.length, 4)
  assert.ok(Math.abs(events[2].time - firstSplitTime) < 1e-9)
  assert.ok(Math.abs(events[3].time - firstReleaseTime) < 1e-9)
  assert.notEqual(events[2].id, events[0].id)
  assert.notEqual(events[3].id, events[1].id)

  edge.dispose()
})

test('a late lift or a shifted parent cannot replay, move or double the first impulse', async () => {
  const {edge, events, contact, water} = await setup({}, 'origin')
  const parent = new Group()
  parent.add(edge.object)
  const x = -.20, z = -.01
  contact.track({x,z,lowerY:.023696},0)
  assert.throws(()=>contact.track({x,z,lowerY:NaN},.04))
  contact.track({x,z,lowerY:-.016304},.04)
  parent.position.set(45,0,-13)
  const held = contact.track({x:x+45,z:z-13,lowerY:-.02},5)
  assert.equal(events.length,2)
  assert.equal(water.disturbs.length,1)
  assert.ok(Math.abs(events[1].x-(x+45))<1e-8 && Math.abs(events[1].z-(z-13))<1e-8)
  assert.ok(held.drop>.06)
  assert.equal(contact.track(null,5.1).detach,5.1)
  assert.ok(contact.track(null,6.1).drop===0)
  edge.dispose()
})

test('crossing at 30 and 60 Hz yields identical split and release times',async()=>{
  const {edge,events,contact} = await setup({},'rate')
  for(const hz of [30,60]){
    contact.reset()
    for(let i=0;i<=hz*1.3;i++){
      const t=i/hz
      contact.track({x:-.20,z:-.01,lowerY:Math.max(-.02,.051-.47*t)},t)
    }
  }
  assert.equal(events.length,4)
  assert.ok(Math.abs(events[2].time-events[0].time)<1e-12)
  assert.ok(Math.abs(events[3].time-events[1].time)<1e-12)
  edge.dispose()
})
