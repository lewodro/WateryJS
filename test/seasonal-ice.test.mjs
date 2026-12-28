import test from 'node:test'
import assert from 'node:assert/strict'
import {createSeasonalIce} from 'wateryjs/ice'
import {freezeNoise,gasLayers} from '../src/ice/freeze.js'

test('seasonal gas maps repeat by seed with separate extinction and scatter',()=>{
  const bake=seed=>gasLayers(seed,192,3,false)
  const layers=bake(23)
  assert.deepEqual(layers,bake(23))
  assert.notDeepEqual(layers,bake(24))
  for(const layer of layers){
    assert.ok(layer.some((x,i)=>i%2===0&&x>0))
    assert.ok(layer.some((x,i)=>i%2===1&&x>0))
  }
  const noise=freezeNoise(23)
  assert.equal(noise(-.25,4),noise(255.75,4))
})

test('loads can be replayed and thicker ice resists failure',async t=>{
  const ice=await createSeasonalIce({kind:'puddle'})
  t.after(()=>ice.dispose())
  const margin=ice.margin
  assert.ok(margin.index.count>0)
  assert.ok(margin.index.array.every(i=>i<margin.attributes.position.count))
  assert.ok(margin.attributes.position.array.every(Number.isFinite))
  assert.equal(margin.attributes.uv.count,margin.attributes.position.count)
  assert.ok(ice.backgroundNode.isNode)
  const release=ice.step(.1,0)
  assert.ok(release>0&&release<.7)
  assert.equal(ice.update(release),0)
  assert.ok(ice.update(release+.1)>0)
  assert.equal(ice.update(1),1)
  assert.equal(ice.update(0),0)
  ice.controls.thickness.value=.04
  assert.equal(ice.step(0,0),Infinity)
  assert.equal(ice.update(1),0)
  assert.throws(()=>ice.step(NaN,0),RangeError)
  for(const seconds of [NaN,Infinity,-Infinity,undefined])assert.throws(()=>ice.update(seconds),RangeError)
})

test('seasonal presets reject invalid setup',async()=>{
  for(const options of [{seed:NaN},{kind:'other'},{quality:'ultra'}])
    await assert.rejects(createSeasonalIce(options),RangeError)
})

test('impact plates retain a stationary perimeter and split at the contact',async()=>{
  const {impactField}=await import('../src/ice/freeze.js')
  const n=96,field=impactField(913,n)
  assert.deepEqual(field,impactField(913,n))
  assert.notDeepEqual(field,impactField(914,n))
  const centre=(n/2*n+n/2)*4
  assert.ok(field[centre]>0)
  assert.equal(field[centre+1],255)
  assert.equal(field[centre+2],255)
  assert.ok(field.every((value,i)=>i%4!==2||value===0||value===255))
  for(let i=0;i<n;i++){
    for(const j of [i,n*n-1-i,i*n,(i+1)*n-1]){
      assert.equal(field[j*4],0)
      assert.equal(field[j*4+1],0)
    }
  }
})

test('vessel growth retains elongated scattering features across layers',()=>{
  const layers=gasLayers(6138,512,3,true)
  for(const field of layers){
    let paired=0
    for(let i=1;i<field.length-2;i+=2)
      if(field[i]>60&&field[i+2]>60)paired++
    assert.ok(paired>100)
  }
})

test('fractured prisms are replayable, reuse buffers and stay hidden for dry loads',async t=>{
  const ice=await createSeasonalIce({kind:'puddle',quality:'light'})
  t.after(()=>ice.dispose())
  const {plates}=ice,positions=plates.attributes.position
  assert.equal(plates.drawRange.count,0)
  assert.equal(ice.step(-.65,.2),Infinity)
  assert.equal(ice.update(1),0)
  ice.step(0,0)
  ice.update(.65)
  const frame=positions.array.slice()
  assert.ok(frame.every(Number.isFinite))
  assert.equal(plates.drawRange.count,plates.index.count)
  assert.ok(plates.index.array.every(i=>i<positions.count))
  ice.update(1)
  assert.notDeepEqual(positions.array,frame)
  ice.update(.65)
  assert.equal(positions,plates.attributes.position)
  assert.deepEqual(frame,positions.array)
  ice.reset()
  assert.equal(plates.drawRange.count,0)
})

test('lake vents leave a disc core at every sampled depth',()=>{
  const n=1024
  for(const layer of gasLayers(6138,n,5,false)){
    for(const [x,y] of [[.426,.517],[.602,.413],[.392,.459],[.517,.572]]){
      const offset=2*(Math.floor(x*n)+n*Math.floor(y*n))
      // Include the lateral wander of the vent over the freeze cycle.
      let core=0
      for(let j=-1;j<=2;j++)for(let i=-1;i<=2;i++)
        core=Math.max(core,layer[offset+2*(j*n+i)])
      assert.ok(core>128)
    }
  }
})

test('snow crests have a sunward slope and a projected shadow',async t=>{
  const ice=await createSeasonalIce({kind:'lake',quality:'light'})
  t.after(()=>ice.dispose())
  const {position,uv}=ice.margin.attributes
  let sections=0
  for(let i=0;i<position.count;i+=5){
    if(uv.getX(i)<4)continue
    sections++
    const crest=i+2,shadow=i+9,h=position.getZ(crest)
    assert.ok(h>=position.getZ(i+1))
    assert.ok(Math.abs(position.getX(shadow)-position.getX(crest)-1.6*h)<1e-6)
    assert.ok(Math.abs(position.getY(shadow)-position.getY(crest)+6.2*h)<1e-6)
    assert.equal(uv.getY(shadow),uv.getY(crest))
  }
  assert.ok(sections>0)
})

test('lake hoar grows above the plane with stable colony thresholds',async t=>{
  const ice=await createSeasonalIce({kind:'lake',quality:'light'})
  t.after(()=>ice.dispose())
  const {position,uv}=ice.margin.attributes
  assert.ok(position.count>0)
  assert.equal(uv.count,position.count)
  assert.ok(ice.margin.index.array.every(i=>i<position.count))
  for(let i=0;i<position.count;i+=5){
    const root=position.getZ(i)
    assert.ok(root>=0&&position.getZ(i+4)>root)
    if(root>0)assert.ok(uv.getX(i)>2)
    assert.equal(uv.getY(i),uv.getY(i+4))
    assert.ok(uv.getY(i)>0&&uv.getY(i)<1)
  }
})

test('winter skyline preserves three seeded crown bands and open sky',async()=>{
  const {winterSkyline}=await import('../src/ice/treeline.js')
  const {data,width,height}=winterSkyline(6138,2048)
  assert.deepEqual(data,winterSkyline(6138,width).data)
  assert.notDeepEqual(data,winterSkyline(6139,width).data)
  assert.equal(data.length,width*height*4)
  for(let layer=0;layer<3;layer++){
    assert.ok(data.some((value,i)=>i%4===layer&&value>128))
  }
  assert.ok(data.subarray(-width*4).every(value=>value===0))
})

test('puddle pieces rebound after release and replay on a reverse seek',async()=>{
  const {impactPlates}=await import('../src/ice/plates.js')
  const plates=impactPlates(6138)
  const buffer=plates.geometry.attributes.position.array
  plates.pose(0,0,.014,1,.31)
  const depressed=buffer.slice()
  plates.pose(0,0,.014,1,.53)
  assert.ok(buffer.some((v,i)=>i%3===2&&v>depressed[i]+.012))
  plates.pose(0,0,.014,1,.31)
  assert.deepEqual(buffer,depressed)
  plates.geometry.dispose()
})

test('impact cores stay on opposite sides of the load through rebound',async()=>{
  const {impactPlates}=await import('../src/ice/plates.js')
  const plates=impactPlates(6138)
  const {position}=plates.geometry.attributes
  // Follow triangle connectivity from the first two cap centres.
  const index=plates.geometry.index.array
  const neighbours=Array.from({length:position.count},()=>new Set())
  for(let i=0;i<index.length;i+=3)for(let k=0;k<3;k++){
    const a=index[i+k],b=index[i+(k+1)%3]
    neighbours[a].add(b)
    neighbours[b].add(a)
  }
  function connected(start){
    const ids=new Set([start])
    for(const i of ids)for(const j of neighbours[i])ids.add(j)
    return ids
  }
  const right=connected(0),left=connected(Math.max(...right)+1)
  assert.ok(right.size>10&&left.size>10)
  const x=.17
  for(const time of [.04,.18,.31,.42,.55,.78,1.1]){
    plates.pose(x,-.09,.014,Math.min(1,time/.29),time)
    for(const i of right)assert.ok(position.getX(i)>x)
    for(const i of left)assert.ok(position.getX(i)<x)
  }
  plates.geometry.dispose()
})

test('the typed seasonal entry and the ice module share a factory',async()=>{
  const entry=await import('wateryjs/ice/seasonal')
  assert.equal(entry.createSeasonalIce,createSeasonalIce)
})
