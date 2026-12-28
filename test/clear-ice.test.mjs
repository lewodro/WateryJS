import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {MeshStandardNodeMaterial} from 'three/webgpu'
import {iceMarks,createClearIce} from 'wateryjs/ice/clear'

const sample=file=>readFileSync(new URL('../examples/ice/'+file,import.meta.url))
const own=JSON.parse(sample('scene.json')),light=sample('light.bin')

function testScene(){
  const out=mkdtempSync(join(tmpdir(),'watery-test-'))
  try{
    execFileSync(process.execPath,['tools/film/bake.mjs','--scene','test','--res','128','--out',out])
    return JSON.parse(readFileSync(join(out,'scene.json')))
  }finally{rmSync(out,{force:true,recursive:true})}
}
const meta=testScene()

test('optical bake matches the small cache after a partial restart',t=>{
  const out=mkdtempSync(join(tmpdir(),'watery-'))
  t.after(()=>rmSync(out,{force:true,recursive:true}))
  const run=(...options)=>execFileSync(process.execPath,['tools/film/bake.mjs','--res','128','--out',out,...options])
  run()
  unlinkSync(join(out,'WIC2m-own-6138-128-own-32.json'))
  unlinkSync(join(out,'WIC2m-own-6138-128-7.raw'))
  run('--resume')
  for(const name of ['light.bin','scene.json'])assert.deepEqual(readFileSync(join(out,name)),sample(name))
  assert.ok(light.length+sample('scene.json').length<2000000)
})

test('flux, depth grading and six seconds of continuous travel',()=>{
  const area=meta.n**2
  for(let i=0;i<3;i++){
    const plane=light.subarray(i*area,(i+1)*area)
    assert.ok(Math.abs(plane.reduce((a,b)=>a+(b/72)**2,0)/area-1)<.01)
  }
  const [r,g,b]=meta.loss.map(x=>Math.exp(-5*x))
  assert.ok(r<g&&g<b&&r<.04)
  assert.equal(meta.views.glide.length,144)
  for(const [i,frame] of meta.views.glide.entries()){
    if(i)assert.ok(Math.abs(24*(meta.views.glide[i-1][2]-frame[2])-2)<.0001)
    for(let j=0;j<meta.sparkles.glide[i].length;j+=2)assert.ok(meta.marks.chips[meta.sparkles.glide[i][j]])
  }
})

test('inclusions stay inside both slab boundaries and host materials remain owned',async()=>{
  for(const thickness of [.1,.15,.2]){
    const marks=iceMarks({thickness})
    for(const [,y,,,h] of marks.air)assert.ok(y+h<0&&y-h>-thickness)
  }
  await assert.rejects(createClearIce({light,n:32}),RangeError)
  const ice=await createClearIce({...meta,light})
  const host=new MeshStandardNodeMaterial()
  assert.equal(ice.submerged(host),host)
  const flakes=ice.object.children.find(m=>m.count===meta.marks.chips.length)
  const buffer=flakes.instanceMatrix.array
  const radius=buffer[0]
  ice.update([0,240])
  assert.ok(Math.abs(buffer[0])>Math.abs(radius))
  ice.update([])
  assert.equal(buffer[0],radius)
  assert.equal(buffer,flakes.instanceMatrix.array)
  host.addEventListener('dispose',()=>assert.fail('host disposed'))
  ice.dispose()
  ice.dispose()
})

test('clear ice refuses malformed slabs, marks and optical constants',async()=>{
  await assert.rejects(createClearIce({...meta,marks:null}),TypeError)
  for(const patch of [
    {size:0},{size:Infinity},{seed:null},{seed:NaN},
    {marks:{...meta.marks,thickness:0}},
    {marks:{...meta.marks,cuts:[[0,0,1]]}},
    {marks:{...meta.marks,faults:[[0,0,1,2,NaN]]}},
    {marks:{...meta.marks,chips:[[0,0,1,2,3]]}},
    {marks:{...meta.marks,air:[[0,0,0,1,NaN]]}},
    {loss:[1,2]},{loss:'abc'},{loss:[1,2,NaN]},
    {fog:[null,0,0]},{fog:null}
  ])await assert.rejects(createClearIce({...meta,...patch}),RangeError)
})

test('clear ice validates highlight rows before moving chips',async t=>{
  const ice=await createClearIce({...meta,light})
  t.after(()=>ice.dispose())
  const flakes=ice.object.children.find(m=>m.count===meta.marks.chips.length)
  const buffer=flakes.instanceMatrix.array,initial=buffer.slice()
  for(const hits of [null,undefined,[0],[0,240,1],[meta.marks.chips.length,1],[-1,1],[.5,1],[0,NaN],[0,Infinity],[0,-1]])
    assert.throws(()=>ice.update(hits),RangeError)
  assert.deepEqual(buffer,initial)
  ice.update([0,240])
  assert.ok(Math.abs(buffer[0])>Math.abs(initial[0]))
  ice.update([])
  assert.deepEqual(buffer,initial)
})

test('transport fans contain six populated strata and remain below the ice',()=>{
  const boles=meta.wood.filter(row=>row[6]>=.028)
  assert.equal(boles.length,1202)
  const layers=new Uint16Array(6)
  let standing=0
  for(const [x,y,z,u,v,w,r] of boles){
    const verticalRadius=r*Math.hypot(u-x,w-z)/Math.hypot(u-x,v-y,w-z)
    assert.ok(Math.max(y,v)+verticalRadius< -meta.marks.thickness)
    if(y===-10.7){standing++;continue}
    const k=Math.floor((-y-1.24)/1.35)
    if(k>=0)layers[k]++
    assert.ok(Math.hypot(u-x,w-z)<10)
  }
  assert.ok(standing>20)
  assert.ok(layers.every(n=>n>80))
})

test('groove widths, adjacent tracks and directional crumbs survive the cache',()=>{
  const {cuts,chips}=meta.marks
  assert.ok(cuts.every(row=>row[4]>=.002&&row[4]<=.025))
  assert.ok(cuts.some(row=>row[4]>.012))
  assert.ok(cuts.some(row=>row[4]===.002))
  assert.ok(chips.every(row=>Number.isFinite(row[3])&&row[2]>0))
  assert.ok(chips.filter(row=>row[2]<.0015).length>chips.length/2)
  const a=iceMarks({seed:77}),b=iceMarks({seed:77})
  assert.ok(a.cuts.every(row=>row[4]<=.015))
  assert.deepEqual(a.cuts,b.cuts)
  assert.deepEqual(a.chips,b.chips)
  assert.notDeepEqual(a.cuts,iceMarks({seed:78}).cuts)
})

test('all views enter water before leaving the lower interface and reach the bed before a side wall',()=>{
  const {lens,sheet,water,depth,bed,iceIOR,waterIOR,overlap}=JSON.parse(
    readFileSync(new URL('../tools/film/lake.json',import.meta.url)))
  // sin(theta_air) <= 1 bounds the lateral path even at the horizon.
  // The maximum bed depth follows from the three bounded harmonics and jitter.
  const floor=10.3+.94+.57+.13+.08,h=meta.marks.thickness
  const top=Math.fround(-h+overlap-depth/2)+depth/2
  assert.ok(top> -h+.001&&top<0&&top-depth< -floor)
  const spread=(d,n)=>d/Math.sqrt(n*n-1)
  const reach=sheet+spread(h,iceIOR)+spread(floor-h,waterIOR)
  assert.ok(reach<bed&&bed<water&&depth>floor)
  const projected=new Set()
  for(const [name,frames] of Object.entries({...meta.views,...own.views})){
    for(const [x,y,z,yaw,pitch] of frames){
      // Check the principal ray and a 16:9 frustum including all four corners.
      let entered=0
      for(let j=-9;j<=9;j++)for(let i=-16;i<=16;i++){
        const u=i*18/(16*lens),v=j*18/(16*lens)
        const f=Math.cos(pitch)-v*Math.sin(pitch)
        const dy=Math.sin(pitch)+v*Math.cos(pitch)
        if(dy>=0)continue
        const dx=u*Math.cos(yaw)+f*Math.sin(yaw),dz=u*Math.sin(yaw)-f*Math.cos(yaw)
        let a=x-y*dx/dy,b=z-y*dz/dy
        if(Math.max(Math.abs(a),Math.abs(b))>sheet)continue
        const norm2=u*u+v*v+1
        for(const [path,n,limit] of [[h,iceIOR,water],[floor-h,waterIOR,bed]]){
          const k=path/Math.sqrt(n*n*norm2-dx*dx-dz*dz)
          a+=dx*k;b+=dz*k
          assert.ok(Math.max(Math.abs(a),Math.abs(b))<limit)
        }
        entered++
      }
      assert.ok(entered>0,name)
      projected.add(name)
    }
  }
  assert.equal(projected.size,6)
})

test('deep cuts coexist with lighter tracks, fine dust and flat gas lenses',()=>{
  const {cuts,chips,air,thickness}=meta.marks
  assert.ok(cuts.filter(c=>c[4]>.015).length>100)
  assert.ok(cuts.filter(c=>c[4]<.01).length>1000)
  assert.ok(chips.filter(c=>c[2]<.001).length>1000)
  const discs=air.filter(a=>a[3]>=.01&&a[4]<a[3]*.15)
  assert.ok(discs.length>40)
  assert.equal(Math.max(...discs.map(a=>2*a[3])),.3)
  for(const [,y,,,height] of air)assert.ok(y+height<0&&y-height> -thickness)
})

test('solar glints persist on the same chips as the eye moves',()=>{
  let total=0,shared=0,changing=0
  let previous=new Map()
  for(const hits of meta.sparkles.glide){
    const current=new Map()
    for(let i=0;i<hits.length;i+=2){
      const id=hits[i],strength=hits[i+1]
      assert.ok(Number.isInteger(strength)&&strength>0&&strength<=255)
      assert.ok(!current.has(id))
      current.set(id,strength)
      if(previous.has(id)){
        shared++
        if(previous.get(id)!==strength)changing++
      }
    }
    total+=current.size
    previous=current
  }
  assert.ok(shared>total*.7)
  assert.ok(changing>shared*.8)
})

test('the public bay follows a smooth ten-second rise independent of the test forest',()=>{
  assert.deepEqual(Object.keys(own.views),['own'])
  const path=own.views.own
  assert.equal(path.length,240)
  assert.equal(own.sparkles.own.length,path.length)
  assert.notDeepEqual(own.wood[0],meta.wood[0])
  assert.ok(path[0][1]<.5&&path.at(-1)[1]>3)
  assert.ok(path[0][4]<-.75&&path.at(-1)[4]>=0)
  for(let i=1;i<path.length;i++){
    const [x,y,z,yaw,pitch]=path[i].map((v,j)=>v-path[i-1][j])
    if(i===1||i===path.length-1)assert.ok(Math.hypot(x,y,z)*24<.02)
    if(i>1)assert.ok(Math.abs(y-path[i-1][1]+path[i-2][1])*24**2<.22)
    assert.ok(y>=0&&z<0&&Math.hypot(x,y,z)*24<1.3)
    assert.ok(pitch>=0&&Math.hypot(yaw,pitch)*24<.17)
  }
  for(const scene of [meta,own]){
    for(const [x,y,z,u,v] of scene.wood)if(y===-10.7)assert.ok(v<=-.59)
  }
})

test('the granite instances share valid meshes above and beneath the ice',()=>{
  const {rocks,blocks,land}=own
  assert.equal(land.cm.length,land.xs.length*land.zs.length)
  assert.ok(Math.max(...land.cm)>5000)
  assert.ok(rocks.length>=3)
  for(const {positions,indices} of rocks){
    assert.ok(positions.every(v=>Number.isFinite(v)&&Math.abs(v)<=.5))
    assert.ok(indices.length%3===0&&indices.every(i=>i>=0&&i<positions.length/3))
  }
  let wet=0
  for(const [id,x,z,y,w,h,d] of blocks){
    assert.ok(rocks[id]&&w>0&&h>0&&d>0)
    if(y<0){
      assert.ok(y+h/2< -own.marks.thickness)
      wet++
    }
  }
  assert.ok(wet>5&&wet<blocks.length)
})

test('the divide stays connected and the summit fits both sides of the horizon',()=>{
  const {xs,zs,cm}=own.land
  const crest=xs.map((_,i)=>Math.max(...zs.map((_,j)=>cm[j*xs.length+i])))
  const k=cm.indexOf(Math.max(...crest)),x=xs[k%xs.length],z=zs[Math.floor(k/xs.length)]
  assert.ok(x>12&&x<50)
  assert.ok(crest.every((h,i)=>Math.abs(xs[i])>90||h>1800))
  const [u,v,w,yaw,pitch]=own.views.own.at(-1)
  const along=(x-u)*Math.sin(yaw)-(z-w)*Math.cos(yaw)
  const half=Math.atan(36*9/(16*2*21))
  const angle=Math.atan((cm[k]/100+v)/along)
  assert.ok(angle+pitch<half)
  assert.ok(Math.atan((cm[k]/100-v)/along)-pitch<half)
})

test('shore stones span gravel to blocks, and gas lenses stay in the slab',()=>{
  const shore=own.blocks.filter(row=>row[3]>=0)
  assert.ok(shore.some(row=>row[4]<=.21))
  assert.ok(shore.some(row=>row[4]>3.8))
  assert.ok(shore.filter(row=>row[3]<row[5]*.5).length>50)
  const {air,thickness}=own.marks
  assert.ok(air.every(([,y,,r,b])=>r<=.125&&y+b<0&&y-b> -thickness))
  assert.ok(air.some(([,,,r,b])=>r===.125&&b<r*.1))
})

test('the opening gas column has transparent gaps between thick lenses',()=>{
  const stack=own.marks.air.filter(([x,,z,r])=>Math.hypot(x+1.76,z-1.82)<.05&&r>.01)
  assert.ok(stack.length>=2)
  stack.sort((a,b)=>a[1]-b[1])
  for(let i=1;i<stack.length;i++){
    const [,y,,,h]=stack[i], [,lower,,,b]=stack[i-1]
    assert.ok(y-h-(lower+b)>.04)
  }
})
