import test from 'node:test'
import assert from 'node:assert/strict'
import {createSpillway,createCascade,createWaterSpray} from '../src/index.js'

test('free nappe accelerates, thins and lands at the measured flight time',()=>{
  const s=createSpillway({flow:'normal'})
  let wet=0,under=0
  for(let i=0;i<83;i++){
    const l=s.lipAt(s.centre+s.width*(i/82-.5))
    const b=s.release(l,1.3)
    const p=s.flight(b,0),q=s.flight(b,b.duration)
    assert.ok(Math.abs(q.y-s.level)<1e-8)
    assert.ok(q.z>p.z && q.vy<p.vy)
    if(b.q>0){
      assert.ok(q.thickness<p.thickness)
      assert.ok(Math.abs(q.thickness*q.speed-b.q)<1e-7)
      const actual=s.impact(l,1.3+b.duration)
      assert.ok(Math.abs(actual.releaseTime-1.3)<.002)
      assert.ok(Math.abs(actual.z-q.z)<.007)
      wet++
    }else under++
  }
  assert.ok(wet>49 && under>4)
})

test('an inlet pulse reaches the pool after release and exposure is deterministic',()=>{
  const spill=createSpillway({flow:'cycle'})
  const f=createCascade({spill,bed:()=>-.5,columns:114,rows:61,poolRows:79})
  const run=t=>{f.update(t);return f.stats}
  const a=run(0),b=run(.9),c=run(1.95),d=run(3.3),e=run(4.5)
  assert.ok(b.inlet>2.5*b.outlet)
  assert.ok(c.outlet>10*a.outlet && c.wetWidth>a.wetWidth && c.holes<a.holes)
  assert.ok(d.outlet>d.inlet*1.6 && e.outlet<d.outlet*.28)
  const map=f.scene.children[0].material.uniforms.profileMap.value
  const ver=map.version
  f.update(4.5);assert.equal(map.version,ver)
  assert.deepEqual(run(1.95),c)
  assert.ok(map.image.data.every(Number.isFinite))
  const curtain=map.image.data
  let varying=0
  for(let i=0;i<f.lips.length;i++){
    const k=8*(60*f.lips.length+i),hit=f.land[i]
    if(hit.q<.01)continue
    assert.ok(Math.abs(curtain[k+1]-spill.level)<.001)
    assert.ok(Math.abs(curtain[k+2]-hit.z)<.018)
    if(i>0&&Math.abs(hit.z-f.land[i-1].z)>.01)varying++
  }
  assert.ok(varying>16,'laterally uneven impact')
  f.dispose();f.dispose()
})

test('spray is bounded and does not change the trajectory',()=>{
  const a=createCascade({spill:createSpillway(),bed:()=>-.35})
  const b=createCascade({spill:createSpillway(),bed:()=>-.35})
  const spray=createWaterSpray({emitters:a.emitters,track:a.track,budget:550,seed:9852})
  for(const t of [0,.5,1.4,1.9,3.8]){
    spray.update(t);a.update(t);b.update(t)
    assert.ok(spray.object.count>0 && spray.object.count<=550)
    assert.deepEqual(a.stats,b.stats)
    assert.ok(spray.object.instanceMatrix.array.every(Number.isFinite))
  }
  spray.dispose();a.dispose();b.dispose()
})
test('invalid spillway parameters fail before allocation',()=>{
  assert.throws(()=>createSpillway({width:-1}))
  assert.throws(()=>createSpillway({flow:'bad'}))
  assert.throws(()=>createCascade({spill:createSpillway(),columns:1025,bed:()=>0}))
})

test('a vertical probe distinguishes a suspended sheet, its air gap, the pool and the bed',()=>{
  const spill=createSpillway({centre:0,lip:()=>-1.6,sill:()=>.66})
  const f=createCascade({spill,bed:()=>-.5,columns:53,rows:43,poolRows:49})
  try{
    const t=2.7,z=-1.4
    const top=f.topAt(0,z,t)
    assert.equal(f.stats,undefined,'probing must not run the draw clock')
    assert.equal(top.layers,2)
    assert.ok(top.height>.6&&top.floor>.3&&top.vy<-.5&&top.vz>1)
    const q={}
    const at=y=>f.columnAt(0,y,z,t,q)
    assert.equal(at(top.height).medium,'air')
    assert.equal(at(top.floor).medium,'water')
    assert.equal(q.ceiling,top.height)
    assert.equal(q.vy,top.vy)
    assert.equal(at(.27).medium,'air')
    assert.equal(q.ceiling,top.floor)
    assert.ok(at(-.08).wet&&q.floor===-.5&&q.ceiling<.2&&q.vy!==top.vy)
    assert.equal(at(-.51).medium,'ground')
    assert.equal(q.wet,false)
    assert.equal(f.columnAt(15,.4,z,t,q).layers,0)
    assert.equal(q.foam+q.vx+q.vy+q.vz,0)
    f.update(t)
    const before=structuredClone({land:f.land,stats:f.stats})
    for(const clock of [1.73,1.8,4.2,0,t]){
      f.columnAt(0,.27,z,clock,q)
      f.columnAt(0,-.2,1.7,clock,q)
    }
    assert.deepEqual({land:f.land,stats:f.stats},before)
    assert.deepEqual(f.topAt(0,z,t),top)
  }finally{f.dispose()}
})

test('point queries reproduce projected triangles of the curved approach, jet and receiving pool',()=>{
  const spill=createSpillway({flow:'cycle'}),columns=91,rows=57,poolRows=67
  const f=createCascade({spill,bed:()=>-.45,center:z=>.4+.83*Math.sin(z*.68),columns,rows,poolRows,accelerate:false})
  try{
    for(const t of [1.8,4.5,9.3]){
      f.update(t)
      for(const [grid,from,to] of [[0,0,20],[0,23,45],[1,24,poolRows-1]]){
        const mesh=f.scene.children[grid],v=mesh.material.uniforms.profileMap.value.image.data
        let hits=0
        for(let j=from;j<to;j+=4)for(let i=8;i<columns-9;i+=7)for(let n=0;n<2;n++){
          const tri=mesh.geometry.index.array,k=6*(j*(columns-1)+i)+3*n
          const mean=c=>(v[8*tri[k]+c]+2*v[8*tri[k+1]+c]+3*v[8*tri[k+2]+c])/6
          if(mean(5)<.004)continue
          const x=mean(0),y=mean(1),z=mean(2)
          const q=f.columnAt(x,y-.0001,z,t)
          assert.ok(q.wet&&q.ceiling>=y-.00005,`miss at ${i} ${j} ${t} grid ${grid}`)
          if(grid||j<20){
            assert.ok(Math.abs(y-q.ceiling)<.00001)
            assert.ok(Math.abs(q.foam-(grid?mean(3):Math.max(0,(mean(3)-.37)/.63)))<.00001)
          }else if(q.layers===2&&q.floor>0&&q.ceiling-y<.00001){
            // Same material vertex, reversed winding on the return face.
            const first=Math.floor(.39*rows)
            const underside=k+6*(rows-1-first)*(columns-1)
            for(let c=0;c<3;c++)
              assert.equal(tri[underside+c]-columns*rows,tri[k+(3-c)%3])
            assert.ok(Math.abs(y-mean(6)-q.floor)<.00001)
            assert.ok(Math.abs(mean(7)-q.floor)<.00001)
          }
          hits++
        }
        assert.ok(hits>5,'must cover active water')
      }
    }
  }finally{f.dispose()}
})

test('a closed section leaves dry rock or air above the receiving pool',()=>{
  const spill=createSpillway({centre:0,sill:()=>1.5,lip:()=>-1.6})
  const f=createCascade({spill,bed:(x,z)=>x>1?.42:-.25,columns:36,rows:33,poolRows:39})
  try{
    const q=f.topAt(0,-1.47,1.85)
    assert.equal(q.layers,1)
    assert.ok(q.height<.06&&q.floor===-.25)
    f.plume.update(1.85)
    assert.equal(f.plume.mistBounds[3],0)
    assert.equal(f.plume.span[3],0)
    assert.equal(f.columnAt(1.6,.1,-1.47,1.85).medium,'ground')
    assert.equal(f.columnAt(1.6,.7,-1.47,1.85).layers,0)
  }finally{f.dispose()}
})

test('columnAt gap reports signed distance to exposed faces and skips supported bed',()=>{
  const spill=createSpillway({centre:0,lip:()=>-1.6,sill:()=>.66})
  const f=createCascade({spill,bed:()=>-.5,columns:53,rows:43,poolRows:49})
  try{
    const t=2.7,z=-1.4,d=1e-4,q={}
    const {height,floor}=f.topAt(0,z,t,q)
    assert.equal(q.gap,Infinity)
    const at=y=>f.columnAt(0,y,z,t,q)
    assert.equal(at(height).gap,0)
    const above=at(height+d).gap,below=at(height-d).gap
    assert.ok(above>0&&above<d&&below<0&&Math.abs(above+below)<1e-9)
    assert.ok(at(floor).wet&&q.gap<0&&q.gap>-1e-9)
    const inJet=at(floor+d).gap,inAir=at(floor-d).gap
    assert.ok(inJet<0&&inAir>0&&inAir<d&&Math.abs(inJet+inAir)<1e-9)
    assert.ok(!at(.27).wet&&q.gap>0)
    assert.ok(at(-.49).wet&&q.gap<-.3)
    assert.ok(at(-.5).wet&&q.gap<-.3)
    assert.ok(!at(-.51).wet&&q.medium==='ground'&&q.gap>.3)
    assert.equal(f.columnAt(15,.4,z,t,q).gap,Infinity)
    assert.ok(at(floor+d).wet&&q.gap<0)
  }finally{f.dispose()}
})

test('the pool answers each arriving strand and a seek rebuilds the same picture',()=>{
  const columns=96,poolRows=80
  const make=flow=>createCascade({spill:createSpillway({flow}),bed:()=>-.5,columns,rows:40,poolRows,accelerate:false})
  const f=make('cycle'),fresh=make('cycle')
  const shot=(f,t)=>{f.update(t);return f.scene.children[1].material.uniforms.profileMap.value.image.data.slice()}
  // Share of white water in a strip downstream of the landing line.
  const white=(v,from,to)=>{
    let sum=0,n=0
    for(let k=0;k<v.length;k+=8)if(v[k+2]>from&&v[k+2]<to){sum+=v[k+3];n++}
    return sum/n
  }
  try{
    // The pulse lands first at the foot and only later reaches the far pool.
    const before=shot(f,.6),landing=shot(f,1.75),later=shot(f,3.4)
    assert.ok(white(landing,-.9,-.5)>5*white(before,-.9,-.5))
    assert.ok(white(later,0,.5)>5*white(landing,0,.5))
    // Played frame by frame, rewound or opened at that instant.
    for(let i=0;i<30;i++)shot(f,5+i/60)
    f.columnAt(.3,0,-.9,17.2)
    const played=shot(f,5.5)
    assert.deepEqual(played,shot(fresh,5.5))
    // The thin flow between two pulses still marks the pool, gently.
    assert.ok(white(played,-1.3,-.9)>.01)
    let step=0,lift=0
    const next=shot(f,5.5+1/60)
    for(let k=0;k<next.length;k+=8){
      step=Math.max(step,Math.abs(next[k+1]-played[k+1]))
      lift=Math.max(lift,Math.abs(next[k+1]))
    }
    assert.ok(lift>.01&&lift<.2&&step<.03,`lift ${lift}, step ${step}`)
  }finally{f.dispose();fresh.dispose()}
})
