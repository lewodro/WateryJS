import {reefClearance,planShoal,shoalLift,spreadShoal} from '../src/reef-swim.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createReefLife} from 'wateryjs/reef-life'

test('reef sections share finite buffers and shoals rewind without rebuilding geometry',()=>{
  const reef=createReefLife({seed:423,light:true})
  const meshes=reef.group.children
  const tiles=meshes.filter(m=>m.frustumCulled&&m.geometry.attributes.bend)
  assert.ok(tiles.length>10)
  const {attributes}=tiles[0].geometry
  for(const a of Object.values(attributes))assert.ok(a.array.every(Number.isFinite))
  assert.ok(attributes.relief.array.includes(-1))
  assert.ok(attributes.relief.array.includes(1))
  assert.equal(attributes.relief.count,attributes.position.count)
  for(const {geometry:g} of tiles){
    assert.equal(g.attributes.position,attributes.position)
    assert.equal(g.index.count%3,0)
    assert.ok(g.index.array.every(i=>i<attributes.position.count))
    const indices=g.index.array
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      assert.ok(a!==b&&a!==c&&b!==c)
    }
    const {center,radius}=g.boundingSphere
    assert.ok(Number.isFinite(radius))
    const {position,bend}=attributes
    for(const i of g.index.array){
      const distance2=(position.getX(i)-center.x)**2+(position.getY(i)-center.y)**2+(position.getZ(i)-center.z)**2
      assert.ok(distance2<=(radius-(position.getX(i)>12?2.02:1.07)*Math.abs(bend.getX(i)))**2)
    }
  }
  // Bound the turning envelopes including the largest allowed radius.
  const {lanes}=reef.detail()
  for(const [front,back] of [[0,1],[2,1],[6,2]]){
    const near=lanes[front],far=lanes[back]
    const gap=near[2]-near[4]*(front===6?1:1.19)-far[2]-far[4]*1.19
    assert.ok(gap>(front===6?.32:.21))
  }
  const state=()=>meshes.map(m=>m.position.toArray())
  reef.update(1)
  const first=state()
  const school=meshes.find(m=>m.isInstancedMesh)
  const buffer=school.instanceMatrix.array
  const initial=buffer.slice()
  assert.ok(initial.every(Number.isFinite))
  // Members take the turn at different times rather than rotating as a unit.
  const heading=i=>Math.atan2(-buffer[16*i+2],buffer[16*i])
  assert.ok(Math.abs(heading(0)-heading(school.count-1))>.01)
  reef.update(2)
  assert.notDeepEqual(first,state())
  assert.equal(buffer,school.instanceMatrix.array)
  assert.notDeepEqual(initial,buffer)
  reef.update(1)
  assert.deepEqual(first,state())
  assert.deepEqual(initial,buffer)
  let disposed=0
  for(const mesh of meshes)mesh.geometry.addEventListener('dispose',()=>disposed++)
  reef.dispose()
  assert.equal(disposed,meshes.length)
})

test('schools anticipate moving cover and pass a tall obstacle without a seam',()=>{
  const cover=reefClearance([0,.9,.55,.09,.9,.55,0,.9,.59],[0,1,2],[.24,.24,.24])
  assert.ok(cover(.45,.55)>.89)
  assert.ok(cover(1,.55)<0)
  const fish={radius:1,offset:0}
  const lane=[0,.7,0,1,.55]
  planShoal(lane,[fish],cover)
  assert.ok(shoalLift(fish,0)>.38)
  assert.ok(shoalLift(fish,Math.PI)<.01)
  assert.equal(shoalLift(fish,0),shoalLift(fish,2*Math.PI))
  const tree=(x,z)=>Math.abs(x)<.14&&Math.abs(z-.55)<.25?2.1:0
  planShoal(lane,[fish],tree)
  assert.ok(Math.abs(lane[2])>=.25)
  for(let i=0;i<512;i++){
    const a=2*Math.PI*i/512
    assert.ok(lane[1]+shoalLift(fish,a)>tree(Math.sin(a),lane[2]+.55*Math.cos(a)))
  }
})

test('progressive terrain replacement preserves fish, clock poses and shared geometry',()=>{
  const full=createReefLife({light:true})
  const first=createReefLife({light:true,preview:true})
  const fish=reef=>reef.group.children.filter(m=>m.isInstancedMesh)
  const original=fish(first)
  const detail=full.detail()
  assert.ok(first.detail().attributes.position.array.length<detail.attributes.position.array.length)
  const transfer=Object.values(detail.attributes).map(a=>a.array.buffer)
  for(const s of detail.sections)transfer.push(s.indices.buffer)
  transfer.push(detail.lightField.buffer)
  const payload=structuredClone(detail,{transfer})
  assert.equal(payload.lightField.length,512*320*4)
  assert.ok(payload.lightField.some(value=>value>128))
  first.refine(payload)
  assert.deepEqual(first.detail().lightField,payload.lightField)
  const tiles=first.group.children.filter(m=>m.geometry.attributes.relief)
  assert.equal(tiles.length,payload.sections.length)
  for(const m of tiles)assert.equal(m.geometry.attributes.position.array,payload.attributes.position.array)
  const upgraded=fish(first),expected=fish(full)
  assert.ok(upgraded.some(m=>m.count===1))
  assert.equal(upgraded.length,8)
  for(const t of [0,5.75,-.4]){
    first.update(t)
    full.update(t)
    upgraded.forEach((m,i)=>{
      assert.equal(m,original[i])
      assert.deepEqual(m.position,expected[i].position)
      assert.deepEqual(m.instanceMatrix.array,expected[i].instanceMatrix.array)
      assert.ok(m.instanceMatrix.array.every(Number.isFinite))
    })
  }
  first.dispose()
  full.dispose()
})

test('school spacing persists over a bank at the narrow end of a turn',()=>{
  const lane=[0,.8,0,.7,.35]
  const members=Array.from({length:12},(_,i)=>({
    delay:0,offset:0,radius:1,beat:i*2.4,length:.1
  }))
  spreadShoal(lane,members)
  planShoal(lane,members,()=>1.1)
  for(const a of [0,Math.PI/2,Math.PI]){
    const points=members.map(f=>{
      const phase=a+f.delay
      return [.7*f.radius*Math.sin(phase),.8+f.offset+shoalLift(f,phase),.35*f.radius*Math.cos(phase)]
    })
    for(let i=0;i<points.length;i++){
      const [x,y,z]=points[i]
      assert.ok(y>=1.34)
      for(let j=0;j<i;j++){
        const [u,v,w]=points[j]
        assert.ok(Math.hypot(x-u,y-v,z-w)>.04)
      }
    }
  }
})

test('opening habitat survives worker transfer and cache replay at full local density',()=>{
  const local=createReefLife({light:true,focus:5})
  const full=createReefLife({light:true})
  const data=local.detail()
  const complete=full.detail()
  assert.equal(data.focus,5)
  assert.equal(data.sections.length,1)
  assert.equal(data.swimSeed,complete.swimSeed)
  assert.deepEqual(data.leaves,complete.leaves)
  assert.deepEqual(data.shelters,complete.shelters)
  // The cut removes remote grids only. The brain, brackets and garden
  // plates in the centre retain the exact planting order and positions.
  function foreground(detail){
    const p=detail.attributes.position.array
    const points=[]
    for(let i=0;i<p.length;i+=3){
      if(Math.abs(p[i]-5)<.63&&Math.abs(p[i+2])<.76&&p[i+1]>.32)points.push(p[i],p[i+1],p[i+2])
    }
    return new Float32Array(points)
  }
  assert.ok(data.sections.length<complete.sections.length)
  const garden=foreground(data)
  assert.ok(garden.length>10000)
  assert.deepEqual(garden,foreground(complete))
  const transfer=Object.values(data.attributes).map(a=>a.array.buffer)
  for(const s of data.sections)transfer.push(s.indices.buffer)
  transfer.push(data.lightField.buffer,data.leaves.buffer)
  const saved=structuredClone(data)
  const first=createReefLife({light:true,initial:structuredClone(data,{transfer})})
  const replay=createReefLife({light:true,initial:saved})
  const schools=reef=>reef.group.children.filter(m=>m.isInstancedMesh)
  for(const reef of [first,replay]){
    reef.update(1.37)
    assert.deepEqual(foreground(reef.detail()),garden)
  }
  const expected=schools(first)
  schools(replay).forEach((m,i)=>assert.deepEqual(m.instanceMatrix.array,expected[i].instanceMatrix.array))
  first.refine(complete,true)
  first.reveal(1)
  assert.equal(first.detail().focus,null)
  for(const reef of [first,replay,local,full])reef.dispose()
})
