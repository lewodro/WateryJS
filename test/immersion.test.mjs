import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3,Vector4 } from 'three'
import { createAirProbe, detailedBands, shoreField } from '../src/index.js'
import { images, bandTimes } from '../src/pass.js'
import { ripplePhase, waveHeight, waveTime, zeroTime } from '../src/wave-height.js'
import { foamCells } from '../src/textures.js'

test('surface and light interpolation preserves velocity and energy at every spectral wrap',()=>{
  let first=0
  for(const [band,{period,frames}] of detailedBands.entries()){
    const s=new Vector4()
    const value=t=>{
      bandTimes(t,s,band,first)
      for(const i of [s.x,s.y,s.z])assert.ok(i>=first&&i<first+frames)
      const u=.5-s.w,v=.5+s.w
      const w=[.5*u*u,1-.5*(u*u+v*v),.5*v*v]
      assert.ok(w.every(k=>k>=0)&&Math.abs(w[0]+w[1]+w[2]-1)<1e-10)
      return [s.x,s.y,s.z].reduce((sum,i,j)=>sum+Math.sin(7*i)*w[j],0)
    }
    const dt=period/frames,eps=1e-5
    for(let i=-1;i<=frames;i++){
      const centre=(i+.5)*dt
      const a=value(centre-eps*dt),b=value(centre),c=value(centre+eps*dt)
      assert.ok(Math.abs((b-a)-(c-b))<1e-8)
      assert.ok(Math.abs(b-value(centre+period))<1e-9)
    }
    first+=frames
  }
  assert.equal(first,256)
  assert.ok(Object.keys(images).length<=16,'Must fit the baseline fragment texture budget')
})

test('camera probe maps six unique faces and restores an interrupted host capture',()=>{
  for(const native of [true,false]){
    const previous={},calls=[],colourClears=[]
    const scene={background:{isColor:true}}
    let interrupted=false
    const renderer={isWebGPURenderer:native,autoClear:true,autoClearColor:false,target:previous,
      setRenderTarget(t){this.target=t},getRenderTarget(){return this.target},clear(){},
      render(scene,camera){
        colourClears.push(this.autoClearColor)
        if(interrupted)throw Error('stop')
        const d=camera.getWorldDirection(new Vector3()).toArray().map(x=>Math.round(x)||0)
        const v=this.target.viewport
        calls.push([v.x/64,native?1-v.y/64:v.y/64,...d])
      }}
    const probe=createAirProbe(renderer,{size:64})
    assert.equal(probe.capture(scene,7,1,-2),probe.texture)
    assert.equal(probe.texture.generateMipmaps,true)
    const guard=32*(1-probe.texture.userData.wateryProbeScale)
    assert.ok(guard>=1 && guard<4,'The smallest probe still needs a filter apron')
    assert.deepEqual(calls,[[0,0,0,0,-1],[1,0,1,0,0],[2,0,0,0,1],[0,1,-1,0,0],[1,1,0,1,0],[2,1,0,-1,0]])
    assert.deepEqual(colourClears,[true,false,false,false,false,false])
    interrupted=true
    assert.throws(()=>probe.capture(scene,7,1,-2),/stop/)
    assert.equal(renderer.target,previous)
    assert.equal(renderer.autoClear,true)
    assert.equal(renderer.autoClearColor,false)
    probe.dispose()
    assert.throws(()=>probe.capture(scene,7,1,-2),/disposed/)
  }
})

test('changing rates preserves all wave bands and the independent sun clock',()=>{
  const t=3300.01
  const original=waveTime(t,{surfaceSpeed:.27,causticSpeed:.24},zeroTime,{})
  const stopped={surfaceSpeed:0,causticSpeed:.24}
  assert.deepEqual(waveTime(t,stopped,original,{}),original)
  const later=waveTime(t+3,stopped,original,{})
  for(const key of ['phase','short','fine'])assert.equal(later[key],original[key])
  assert.equal(later.light,original.light+.72)
  const resumed=waveTime(t+4,{surfaceSpeed:1,causticSpeed:0},later,{})
  assert.equal(resumed.light,later.light)
  for(const key of ['phase','short','fine'])assert.equal(resumed[key],original[key]+1)
})

test('wave following wraps in metres and the runup remains when foam is disabled',()=>{
  const data=new Uint8Array(4*4*4)
  for(let i=0;i<16;i++)data[i*4+2]=128+2*i
  const bands=[0,1].map(()=>({n:2,frames:2,period:2,length:1}))
  const atlas={data,bands,layout:{starts:[0,2]}}
  const cfg={current:[0,0],level:2,wind:.25,flow:1,waves:1,runup:1,shoreFoam:0}
  const y=(x,z,t)=>waveHeight(atlas,cfg,x,z,t,{})
  // At the central knot, weights 1/8, 3/4, 1/8 include both
  // neighbours. In this two-frame atlas both point to the other frame.
  assert.equal(y(.25,.25,0),2+(2*(.00032+.00038*.25)+18*.00012))
  cfg.surfaceSpeed=.29
  assert.ok(ripplePhase(1.3,.29)<1.3)
  assert.equal(ripplePhase(1.3,1),1.3)
  cfg.surfaceSpeed=0
  assert.equal(y(-.24,.47,1.3),y(-.24,.47,6.1))
  cfg.surfaceSpeed=1
  assert.equal(y(.25,.25,0),y(-4.75,2.25,0))
  assert.ok(Math.abs(y(-.34,.235,-1e-6)-y(-.34,.235,1e-6))<1e-6)
  cfg.bank=shoreField({minX:-1,minZ:-1,maxX:1,maxZ:1,width:33,height:33,bed:x=>x})
  const front=y(0,.1,.4)
  cfg.runup=0
  assert.ok(front-y(0,.1,.4)>.003)
  cfg.waves=0
  assert.equal(y(-.21,.2,-1),2)
})

test('packed bubble centres and film highlights are deterministic and mip-filtered',()=>{
  const a=foamCells(44),b=foamCells(44)
  assert.deepEqual(a.image.data,b.image.data)
  assert.ok(a.generateMipmaps)
  const data=a.image.data
  let clear=0,rim=0
  for(let i=0;i<data.length;i+=4){if(data[i]>128)clear++;if(data[i+1]>135)rim++}
  assert.ok(clear>5000&&rim>1000&&clear+rim<60000)
  a.dispose()
  b.dispose()
})
