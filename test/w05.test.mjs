import test from 'node:test'
import assert from 'node:assert/strict'
import {createWaterWeather,readWeather} from 'wateryjs/weather'
import {createRapids,currentMap} from 'wateryjs'

const source=t=>({wind:t>.5?1:0,windX:t<5?1:0,windZ:t<5?0:1,rain:t>6&&t<9?1:0,gust:.82*Number(t>1&&t<9)})
const params={depthAt:x=>x> -3?1:0,roof:(x,z)=>z>1?1:0,source}

test('Fetch, shelter, two response times, delayed drying and a continuous wind turn',()=>{
  const b=createWaterWeather(params)
  b.advance(.75)
  const open=b.sample(4,0)
  assert.ok(open.short>open.long*1.6)
  assert.ok(open.short>1.5*b.sample(-2.6,0).short)
  b.advance(5.3)
  for(const band of [b.first,b.second]){
    assert.ok(Math.abs(Math.hypot(band[2],band[3])-1)<1e-6)
    assert.equal(Math.hypot(band[0],band[1]),1)
  }
  b.advance(7.5);assert.equal(b.sample(2,4).rain,0)
  assert.ok(b.sample(3,0).rain>.96)
  b.advance(10);assert.ok(b.sample(3,0).rain>.1&&b.sample(3,0).rain<.5)
  b.dispose()
})

test('Weather replay, orientation and host event ownership',()=>{
  const b=createWaterWeather(params)
  for(let i=0;i<468;i++)b.advance(i/60)
  const gl=b.texture(false).image.data.slice(),gpu=b.texture(true).image.data
  for(let j=0;j<48;j++)
    assert.deepEqual(gl.slice(j*192,(j+1)*192),gpu.slice((47-j)*192,(48-j)*192))
  const version=b.version
  b.advance(467/60);assert.equal(b.version,version)
  b.advance(0);b.advance(467/60)
  assert.deepEqual(b.texture(false).image.data,gl)
  b.dispose()
  const src={rain:1,wind:1,windX:3,windZ:4,snow:.33,night:.9,strike:{id:5}}
  const saved=readWeather(src)
  const ext=createWaterWeather({externalDrops:true})
  ext.set(src);src.wind=0;src.strike.id=33
  ext.advance(1)
  assert.equal(saved.strike,5);assert.equal(ext.state.wind,1)
  assert.equal(ext.sample(0,0).rain,0);assert.equal(ext.state.rain,1)
  ext.dispose()
})

test('Rapids sample pressure, dry ground and texture phase without a render loop',()=>{
  const field=currentMap({minX:-2,maxX:2,minZ:-3,maxZ:3,width:32,height:48,
    sample(x,z,v){v.z=z<0?1.7:.5;v.foam=Math.abs(z)<.08?.7:0}})
  const bed=x=>Math.abs(x)>1?.41:-.1
  const rapids=createRapids({bed,field,columns:53,rows:85,skirt:0})
  assert.ok(rapids.stats.supercritical>0&&rapids.stats.supercritical<rapids.stats.wet)
  const a=rapids.columnAt(0,-.067,0,1.35)
  assert.ok(a.wet&&a.height>.0)
  assert.ok(!rapids.columnAt(1.43,.2,0,1.35).wet)
  assert.notEqual(a.height,rapids.columnAt(0,-.067,0,1.47).height)
  const before=rapids.columnAt(0,-.06,.07,.80999),after=rapids.columnAt(0,-.06,.07,.81001)
  assert.ok(Math.abs(after.height-before.height)<.00015)
  rapids.dispose()
})
