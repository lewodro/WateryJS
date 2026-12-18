import test from 'node:test'
import assert from 'node:assert/strict'
import {edgeResponse,fractureGraph,shardPose} from '../src/ice/fracture.js'
import {iceColumn,thermalStep,winterGrid} from '../src/ice/thermal.js'
import {stride,heelStrike,toeStrike} from '../demo/ice/stride.js'
import {createIceSheet} from '../src/ice/sheet.js'
import {createIceEdge} from 'wateryjs/ice'

test('Host controls the loading event and can query a gap in a translated, rotated patch',async()=>{
  const edge=await createIceEdge({x:1.26,z:2.43,level:3.71,yaw:.7})
  const x=1.26+.025*Math.sin(.7),z=2.43+.025*Math.cos(.7)
  edge.load({at:10})
  assert.equal(edge.query(x,z,{},9).covered,true)
  const p=edge.query(x,z,{},10)
  assert.ok(p.top>3.71&&p.bottom<3.71)
  assert.equal(edge.query(x,z,{},15).covered,false)
  const log=[]
  edge.events(9,11,e=>log.push(e.kind))
  edge.events(11,15,e=>log.push(e.kind))
  assert.deepEqual(log,['split','release'])
  assert.equal(edge.load({at:16}),false)
  edge.reset();edge.load({at:1});edge.release(1.03)
  assert.equal(edge.query(x,z,{},5).covered,true)
  edge.dispose();edge.dispose()
  assert.throws(()=>edge.update(0),/disposed/)
})

test('Ice edge · contiguous before load and closed solids after release',()=>{
  for(const seed of [0,42,6138,90731]){
    const graph=fractureGraph(seed)
    for(const [name,cut] of graph.edges){
      assert.equal(cut.uses,/[A-Z]/.test(name)?2:1,name)
    }
    const sheet=createIceSheet(graph,null)
    const {position,iceRest}=sheet.mesh.geometry.attributes
    for(const t of [0,1.3,1.68,2.4,4.2,0]){
      sheet.update(edgeResponse(t))
      assert.ok(position.array.every(Number.isFinite))
      if(t===0){
        for(let i=0;i<position.count;i++){
          assert.equal(position.getX(i),iceRest.getX(i))
          assert.equal(position.getZ(i),iceRest.getY(i))
        }
      }
    }
    sheet.dispose()
  }
})

test('UAL foot rolls down from heel, stress precedes plate release, lift leaves open water',()=>{
  assert.ok(stride(heelStrike).pitch>.26)
  assert.ok(stride(toeStrike).pitch<.01)
  assert.equal(edgeResponse(.42).stress,0)
  const {split,release}=edgeResponse(2)
  assert.ok(split>toeStrike&&split<release)
  const atSplit=edgeResponse(split+.01)
  assert.ok(atSplit.age>0&&atSplit.opened===0&&atSplit.drop===0)
  const lip=fractureGraph().pieces.find(p=>p.key==='lip')
  const up=shardPose(lip,edgeResponse(release+.24))
  assert.ok(up.rz>.42&&up.y>.012)
  const after=edgeResponse(5)
  assert.equal(after.drop,0);assert.equal(after.opened,1)
  const down=shardPose(lip,after)
  assert.ok(down.x>.012&&down.rz<.023&&Math.abs(down.y)<.0002)
})

test('A step on thicker ice and a zero impulse never launch shards',()=>{
  for(const options of [{thickness:.04},{force:0}]){
    for(const t of [0,1.3,1.71,2.6,4.9]){
      const state=edgeResponse(t,options)
      assert.equal(state.opened,0);assert.equal(state.drop,0)
      for(const piece of fractureGraph().pieces){
        const p=shardPose(piece,state)
        assert.ok(Object.values(p).every(Number.isFinite))
        assert.ok(p.x===0&&p.z===0&&p.rz===0)
      }
    }
  }
})

test('Cold water loses sensible heat before freezing, snow slows growth and open flow stays clear',()=>{
  const bare=iceColumn(.34),snowy=iceColumn(.34),stream=iceColumn(.34,2)
  const cold={air:-8}
  thermalStep(bare,cold,.01)
  assert.ok(bare.water>0&&bare.water<.87);assert.equal(bare.ice,0)
  for(let i=0;i<240;i++){
    const prior=bare.ice
    thermalStep(bare,cold,.025)
    thermalStep(snowy,{air:-8,snowfall:.009},.025)
    thermalStep(stream,cold,.025)
    assert.ok(bare.ice>=prior)
  }
  assert.ok(bare.ice>.09&&snowy.ice<bare.ice*.82)
  assert.equal(stream.ice,0)
  const h=bare.ice
  thermalStep(bare,{air:6},.1)
  assert.ok(bare.film>0&&bare.ice>.95*h&&bare.ice<h)
})

test('Freeze/thaw playback is seekable and has mixed cover at the winter maximum',()=>{
  const a=winterGrid(40,29),b=winterGrid(40,29)
  const first=a.sample(7.23).slice()
  for(let i=0;i<723;i++)b.sample(i*.01)
  assert.deepEqual(first,b.sample(7.23))
  const frozen=first.filter((v,k)=>!(k%4)&&v>.002).length*4/first.length
  assert.ok(frozen>.58&&frozen<.93)
  const thaw=a.sample(18)
  assert.ok(thaw.every((v,k)=>v>=0&&(k%4===3||v===0)))
  assert.deepEqual(first,a.sample(7.23))
})
