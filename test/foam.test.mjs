import { strict as assert } from 'node:assert'
import test from 'node:test'
import { currentMap, sampleCurrent, shoreField, stoneCurrent } from '../src/index.js'
import { foamPaths, pathSteps } from '../src/foam-paths.js'

const domain={minX:-1,maxX:1,minZ:-1,maxZ:1.75,width:121,height:166}
const pier={s:0,y:0,radius:.24}
const dry=(x,z)=>Math.hypot(x,z)<pier.radius
const bank=shoreField({...domain,bed:(x,z)=>dry(x,z)?.12:-.36})
const inflow=(x,z)=>currentMap({...domain,range:1,sample(u,v,s){
  s.x=x;s.z=z;s.depth=dry(u,v)?0:.36;s.sun=.8-.15*u
}})
function around(x,z,options={}){
  return stoneCurrent({field:inflow(x,z),bank,obstacles:[pier],...options})
}

test('Surface flow splits, turns upstream and rejoins a forward current',()=>{
  const base=inflow(0,.35),old=base.data.slice()
  const f=stoneCurrent({field:base,bank,obstacles:[pier]})
  assert.deepEqual(base.data,old,'Keep the discharge survey intact')
  assert.equal(f.clipped,0)
  assert.ok(sampleCurrent(f,-.21,-.19).x<-.10)
  assert.ok(sampleCurrent(f,.21,-.19).x>.10)
  assert.ok(sampleCurrent(f,0,.42).z<-.16)
  assert.ok(sampleCurrent(f,.20,.42).z>.3)
  assert.ok(sampleCurrent(f,0,1.52).z>.32)
  assert.ok(sampleCurrent(f,.30,0).foam>.2)
  assert.ok(sampleCurrent(f,0,.42).sun>.79)
  for(const sign of [-1,1]){
    assert.ok(sign*sampleCurrent(f,sign*.109,.33).x>.11)
    assert.ok(sign*sampleCurrent(f,sign*.109,.58).x<-.06)
  }
  for(let i=0;i<f.depth.length;i++)if(!f.depth[i]){
    assert.equal(f.data[4*i],128)
    assert.equal(f.data[4*i+1],128)
    assert.equal(f.data[4*i+2],0)
  }
})

test('Wake follows the incoming vector, including a rotated and reversed reach',()=>{
  const horizontal=around(.35,0), reverse=around(0,-.35)
  assert.ok(sampleCurrent(horizontal,.42,0).x<-.16)
  assert.ok(sampleCurrent(horizontal,-.42,0).x>.24)
  assert.ok(sampleCurrent(reverse,0,-.42).z>.16)
  assert.ok(sampleCurrent(reverse,0,.42).z<-.24)
  assert.ok(sampleCurrent(around(0,.35,{strength:0}),0,.42).z>.10)
  assert.ok(sampleCurrent(around(0,.35,{obstacles:[{...pier,resistance:0}]}),0,.42).z>.2)
})

test('Baked parcels stay wet, circulate, travel and repeat exactly for a given seed',()=>{
  const field=around(0,.35)
  const options={bank,field,count:256,seed:6138}
  const a=foamPaths(options),b=foamPaths(options)
  assert.deepEqual(a,b)
  assert.ok(a.count>190&&a.count<=options.count)
  assert.notDeepEqual(a.seeds,foamPaths({...options,seed:16}).seeds)
  let turning=0,travelling=0
  for(let i=0;i<a.count;i++){
    const offset=i*(pathSteps+1)*4
    let turns=false
    for(let j=0;j<=pathSteps;j++){
      const k=offset+4*j
      const x=a.paths[k],z=a.paths[k+1]
      assert.ok(Math.hypot(x,z)>pier.radius-.002)
      if(a.paths[k+3]<-.07)turns=true
    }
    if(turns)turning++
    if(a.paths[offset+4*pathSteps+1]-a.paths[offset+1]>.32)travelling++
    assert.ok(a.seeds[i*4+1]>2&&a.seeds[i*4+1]<6)
  }
  assert.ok(turning>7&&travelling>55)
})

test('No wake in still water or without a source, invalid input rejected',()=>{
  const field=around(0,0)
  assert.equal(foamPaths({field,bank}),null)
  assert.equal(foamPaths({field:around(0,.3),bank,flow:0}),null)
  assert.equal(foamPaths({field:inflow(0,.3),bank}),null)
  assert.throws(()=>foamPaths({field,bank,count:4097}),RangeError)
  assert.throws(()=>stoneCurrent({field,bank,strength:NaN}),RangeError)
  assert.throws(()=>stoneCurrent({field,bank,obstacles:[{radius:0}]}),RangeError)
})
