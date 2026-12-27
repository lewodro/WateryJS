import test from 'node:test'
import {whitewater} from '../tools/film/whitewater.mjs'
import {spectrum} from '../tools/film/spectrum.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createBarrel,indexBarrel} from 'wateryjs/barrel'
import {simulation} from '../tools/barrel/flip.mjs'

test('wet pressure projection reduces divergence and retains parcels',()=>{
  const sim=simulation(3,14,true)
  const n=sim.particles.length
  sim.frame()
  const initial=sim.stats.energy
  for(let f=1;f<54;f++)sim.frame()
  assert.equal(sim.particles.length,n)
  assert.ok(sim.particles.every(Number.isFinite))
  assert.ok(sim.stats.after<.15*sim.stats.before)
  assert.ok(sim.stats.energy<initial*1.05&&sim.stats.energy>initial*.85)
  let overhang=false
  for(let x=0;x<sim.nx;x++){
    let transitions=0
    for(let y=1;y<sim.ny;y++){
      const i=x+y*sim.nx
      if(sim.wet[i]&&!sim.wet[i-sim.nx])transitions++
    }
    if(transitions>=2)overhang=true
  }
  assert.ok(overhang)
})

test('worker restart restores FLIP history bit for bit',()=>{
  const root=mkdtempSync(join(tmpdir(),'watery-'))
  try{
    function run(name,end){
      const path=join(root,name)
      execFileSync(process.execPath,['tools/barrel/bake.mjs',path,'2','73',String(end)])
      return readFileSync(join(path,'state'))
    }
    run('resume',2)
    assert.deepEqual(run('resume',4),run('direct',4))
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('sample seeks independently and shares density between quality levels',async()=>{
  const file=readFileSync(new URL('./fixtures/barrel.wbc',import.meta.url))
  const cache=file.buffer.slice(file.byteOffset,file.byteOffset+file.length)
  assert.ok(cache.byteLength<2e6)
  assert.throws(()=>indexBarrel(cache.slice(0,-1)))
  assert.throws(()=>createBarrel({cache,quality:'low'}))
  const a=createBarrel({cache}),b=createBarrel({cache,quality:'film'})
  const f=await a.decode(12)
  assert.ok(f.volume.length===4*20*8*12*a.resolution**3)
  assert.ok(f.drops.length>0)
  a.update(await a.decode(1))
  a.update(f)
  assert.deepEqual(await b.decode(12),f)
  a.dispose()
  b.dispose()
})

test('WebGPU initialization uses identical CPU markers and supports a shortened crest',()=>{
  const cpu=simulation(3,6138,false)
  const gpu=simulation(3,6138,false,{initialOnly:true})
  assert.deepEqual(cpu.particles,gpu.particles)
  const short=simulation(3,6138,false,{initialOnly:true,width:4})
  assert.equal(short.nz,12)
  assert.ok(short.particles.length<gpu.particles.length)
})

test('moving windows do not compress stationary air pockets',async()=>{
  const {airPockets}=await import('../tools/barrel/pockets.mjs')
  const {measure,vent}=airPockets(3,16)
  const m=new Float32Array(60*24*36)
  const at=(z,y)=>z*60*24+y*60+32
  m[at(12,5)]=m[at(12,10)]=1
  measure(m,3)
  m.fill(0)
  m[at(13,5)]=m[at(13,10)]=1
  measure(m,2)
  assert.equal(vent[13],0)
  m[at(13,10)]=0
  m[at(13,7)]=1
  measure(m,2)
  assert.ok(vent[13]>0)
})

test('offline packing doubles resolution and yields a valid independent gzip member',async()=>{
  const root=mkdtempSync(join(tmpdir(),'watery-'))
  try{
    const out=join(root,'wave.wbc')
    execFileSync(process.execPath,['tools/barrel/bake.mjs',root,'2','22','25'])
    execFileSync(process.execPath,['tools/barrel/pack.mjs',root,out,'24','25'],{env:{...process.env,WATERY_WORKERS:'2'}})
    const single=join(root,'single.wbc')
    execFileSync(process.execPath,['tools/barrel/pack.mjs',root,single,'24','25'],{env:{...process.env,WATERY_WORKERS:'1'}})
    assert.deepEqual(readFileSync(single),readFileSync(out))
    const cache=readFileSync(out)
    const a=createBarrel({cache:cache.buffer.slice(cache.byteOffset,cache.byteOffset+cache.byteLength)})
    assert.equal(a.resolution,4)
    const frame=await a.decode(0)
    assert.equal(frame.volume.length,4*20*8*12*4**3)
    assert.ok(frame.volume.some((x,i)=>i%4===0&&x>110))
    a.dispose()
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('film surface is closed, consistently oriented and retains velocities',()=>{
  const root=mkdtempSync(join(tmpdir(),'watery-'))
  try{
    execFileSync(process.execPath,['tools/barrel/bake.mjs',root,'2','22','24'])
    execFileSync(process.execPath,['tools/film/wave-export.mjs',root,root,'24','24'])
    const data=readFileSync(join(root,'00024.wwf'))
    assert.equal(data.toString('ascii',0,4),'WWF1')
    const n=data.readUInt32LE(8),t=data.readUInt32LE(12),p=data.readUInt32LE(16)
    assert.equal(data.length,64+32*n+12*t+32*p)
    const vertices=new Float32Array(data.buffer,data.byteOffset+64,8*n)
    assert.ok(vertices.every(Number.isFinite))
    assert.ok(vertices.some((v,i)=>i%8===3&&v>0))
    const faces=new Uint32Array(data.buffer,data.byteOffset+64+32*n,3*t)
    const {energy,count}=spectrum(vertices,faces,2)
    assert.ok(count>=12)
    for(const power of energy)assert.ok(power<.002, String(power))
    const spray=new Float32Array(data.buffer,data.byteOffset+64+32*n+12*t,8*p)
    assert.ok(spray.every((v,i)=>Number.isFinite(v)&&(i%8!==3||v>0)))
    const edges=new Float64Array(3*t)
    for(let i=0;i<faces.length;i++){
      const a=faces[i],b=faces[i%3===2?i-2:i+1]
      assert.ok(a<n&&a!==b)
      edges[i]=2*(Math.min(a,b)*n+Math.max(a,b))+(a>b?1:0)
    }
    edges.sort()
    for(let i=0;i<edges.length;i+=2){
      assert.equal(edges[i]%2,0)
      assert.equal(edges[i+1],edges[i]+1)
      if(i)assert.ok(edges[i]>edges[i-1])
    }
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('tube lens clears interpolated water through the late preview frames',async()=>{
  const {tubeEye}=await import('../examples/barrel-eye.js')
  const bytes=readFileSync('test/fixtures/barrel.wbc')
  const wave=createBarrel({cache:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)})
  const r=wave.resolution
  for(let f=68;f<=71;f++){
    const {volume,origin}=await wave.decode(f-wave.first)
    const [x,y,z]=tubeEye(volume,r,2.34+.355*f-3-origin/r,8.9,f)
    const a=(x+10)*r-.5,b=y*r-.5,c=z*r-.5
    let wet=0
    for(let i=Math.floor(a);i<=Math.floor(a)+1;i++)
      for(let j=Math.floor(b);j<=Math.floor(b)+1;j++)
        for(let k=Math.floor(c);k<=Math.floor(c)+1;k++)
          wet+=volume[4*(i+20*r*(j+8*r*k))]*(1-Math.abs(a-i))*(1-Math.abs(b-j))*(1-Math.abs(c-k))
    assert.ok(wet<.193*255,'submerged lens at frame '+f)
  }
  wave.dispose()
})

test('film shoulders reflect interior samples and interpolate earlier foam and spray',async()=>{
  const {shoulders}=await import('../tools/film/shoulders.mjs')
  const r=3,wings=shoulders(r,6)
  const bytes=new Uint8Array(4*20*8*12*r**3)
  for(let f=0;f<=16;f++){
    for(let i=0;i<bytes.length;i+=4){
      bytes[i]=Math.floor(i/(4*20*8*r*r))
      bytes[i+2]=f*10
    }
    wings.save({bytes,origin:0},f,new Float32Array([1,-6,3,.01,2,1,-1,0]))
  }
  for(const sign of [-1,1]){
    const edge=6+sign*wings.half
    const a=wings.section(edge+sign*1.1),b=wings.section(edge-sign*1.1)
    assert.ok(Math.abs(a.source-b.source)<1e-6)
    assert.ok(a.delay>0&&a.delay<16)
    assert.ok(Math.abs(wings.sample(a,1,3,2)-(16-a.delay)*10)<1e-5)
    assert.ok(Math.abs(wings.sample(a,0,3,0)-wings.sample(b,0,3,0))<1e-5)
    assert.ok(wings.section(edge+sign*14).height===0)
  }
  const points=wings.extend(new Float32Array(0),[])
  assert.ok(points.length>=16)
  assert.ok(points.every(Number.isFinite))
  assert.ok(points.some((x,i)=>i%8===5&&x===-1))
})

test('facet spectrum detects grid-aligned ripple at each of three harmonics',()=>{
  const r=3,N=48*r
  const vertices=new Float32Array(16*(N+1)),indices=new Uint32Array(6*N)
  for(let k=0;k<N;k++){
    const a=2*k
    indices.set([a,a+1,a+2,a+2,a+1,a+3],k*6)
  }
  for(let f=1;f<=3;f++){
    for(let k=0;k<=N;k++)for(let j=0;j<2;j++)
      vertices.set([4+j*4,-4-k/(12*r),2+.008*Math.sin(2*Math.PI*k*f/12)],8*(k*2+j))
    const {energy}=spectrum(vertices,indices,r)
    assert.ok(energy[f-1]>.002)
    assert.equal(energy.indexOf(Math.max(...energy)),f-1)
  }
})

test('ejecta fade through expiry without negative or nonfinite radii',async()=>{
  const {dropRadius}=await import('../tools/film/ejecta.mjs')
  for(const type of [0,1,3]){
    for(const life of [-1,0,NaN,Infinity])assert.equal(dropRadius(type,life,.7),0)
    assert.equal(dropRadius(type,.3,NaN),0)
    const full=dropRadius(type,1,.65)
    assert.ok(full>0&&full<.008)
    assert.equal(dropRadius(type,1/12,.65),.5*full)
  }
})

test('custom bed is bilinear and recorded in the checkpoint identity',async()=>{
  const {readBed}=await import('../tools/barrel/bed.mjs')
  const root=mkdtempSync(join(tmpdir(),'watery-bed-'))
  try{
    const path=join(root,'scene.json')
    writeFileSync(path,JSON.stringify({bed:[[1,2],[3,4]]}))
    const bed=readBed(path)
    const {bottom}=simulation(3,6138,false,{initialOnly:true,bed})
    assert.equal(bottom[0],3)
    assert.equal(bottom.at(-1),12)
    const run=()=>execFileSync(process.execPath,['tools/barrel/bake.mjs',root,'2','6138','0'],
      {env:{...process.env,WATERY_SCENE:path},stdio:'pipe'})
    run()
    assert.deepEqual(JSON.parse(readFileSync(join(root,'config.json'))).bed,bed)
    writeFileSync(path,JSON.stringify({bed:[[1,3]]}))
    assert.throws(run,/new directory/)
    writeFileSync(path,JSON.stringify({bed:[[1],[1,2]]}))
    assert.throws(()=>readBed(path),/rectangular/)
  }finally{rmSync(root,{recursive:true,force:true})}
})


test('impact conserves the population across restart and respects the reef',()=>{
  const config={r:3,width:16,seed:6138}
  const create=()=>whitewater(config,10000)
  const field={origin:54,lateral:6,vent:new Float32Array(36).fill(1)}
  for(const name of ['mass','u','v','w'])field[name]=new Float32Array(60*24*36)
  for(let k=4;k<33;k++){
    const i=60*24*k+60*8+34
    field.mass[i]=.6
    field.u[i]=7
    field.v[i]=-4
  }
  const direct=create(),repeat=create(),resume=create()
  let count=0
  for(let f=24;f<=65;f++){
    if(f===42)resume.restore(direct.particles.slice(),direct.state)
    const stats=direct.advance(field,f)
    const other=f<42?repeat:resume
    assert.deepEqual(other.advance(field,f),stats)
    assert.deepEqual(other.particles,direct.particles)
    count+=stats.born-stats.expired
    const p=direct.particles
    assert.equal(p.length,count*11)
    for(let i=0;i<p.length;i+=11){
      assert.ok(Math.abs(p[i+10])<=1)
      assert.ok(p[i+6]>=.0003&&p[i+6]<=.015)
      assert.ok(p[i+1]-p[i+6]>=direct.floor(p[i],p[i+2]))
    }
  }
  assert.ok(count>1000)
})

test('impact checkpoint restores the exact sidecar and rejects a different budget',()=>{
  const root=mkdtempSync(join(tmpdir(),'watery-'))
  try{
    writeFileSync(join(root,'config.json'),JSON.stringify({r:2,seed:22,version:2}))
    // A plunging patch with both airborne ejecta and entrained liquid.
    const markers=[]
    for(let k=10;k<26;k++)for(let i=32;i<39;i++)for(let j=10;j<13;j++)
      for(let q=0;q<5;q++)markers.push(i+.5,j+.5,k+.5,7,-4,0)
    for(let f=24;f<=26;f++)writeFileSync(join(root,f+'.raw'),new Float32Array(markers))
    const run=(name,last,cap='10000')=>execFileSync(process.execPath,
      ['tools/film/impact.mjs',root,join(root,name),'24',last,cap],{stdio:'pipe'})
    run('full','26')
    const frame=readFileSync(join(root,'full','00026.wwa'))
    assert.equal(frame.toString('ascii',0,4),'WWA4')
    const bins=frame.readUInt32LE(8),drops=frame.readUInt32LE(12)
    assert.ok(bins>0&&drops>0)
    assert.equal(frame.length,64+16*bins+16*drops)
    let mist=0,foam=0
    for(let i=64;i<64+16*bins;i+=16){
      assert.ok(frame.readUInt32LE(i)<400*200*240)
      assert.ok(Math.abs(frame.readFloatLE(i+12))<=1)
      mist+=frame.readFloatLE(i+4)
      foam+=frame.readFloatLE(i+8)
    }
    assert.ok(mist>0&&foam>0)
    const erosion=new Set()
    for(let i=64+16*bins;i<frame.length;i+=16){
      erosion.add(frame.readUInt16LE(i+14))
      assert.ok(frame.readUInt16LE(i)<60001)
      assert.ok(frame.readUInt16LE(i+6)<=15000)
      assert.ok(frame.readUInt16LE(i+8)>32768)
    }
    assert.ok(erosion.size>1)
    run('split','25')
    run('split','26')
    for(const file of ['00026.wwa','impact.state']){
      assert.deepEqual(readFileSync(join(root,'split',file)),readFileSync(join(root,'full',file)))
    }
    assert.throws(()=>run('split','26','9999'),/Different impact run/)
    writeFileSync(join(root,'config.json'),JSON.stringify({r:2,seed:22,version:2,peel:1}))
    run('ids','26')
    run('resume','25')
    run('resume','26')
    const labelled=readFileSync(join(root,'ids','00026.wwa'))
    assert.deepEqual(labelled,readFileSync(join(root,'resume','00026.wwa')))
    assert.equal(labelled.toString('ascii',48,52),'ID32')
    assert.equal(labelled.toString('ascii',52,56),'AGE1')
    // Changing population must not move the birth labels or make
    // newly born drops appear at full size.
    const base=64+16*bins
    for(let i=0;i<drops;i++){
      const label=labelled.readUInt32LE(frame.length+4*i)
      const age=26-Math.floor(label/10000)
      assert.ok(age>=0&&age<=2)
      const u=(age+.5)/4
      assert.ok(labelled.readUInt16LE(base+i*16+6)<=Math.ceil(15000*Math.sqrt(u*u*(3-2*u))))
    }
    assert.equal(labelled.length,frame.length+4*drops)
    const keys=new Set()
    for(let i=frame.length;i<labelled.length;i+=4)keys.add(labelled.readUInt32LE(i))
    assert.equal(keys.size,drops)
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('peel retiming follows the crest, preserves a moving marker and fits sustained arrivals',async()=>{
  const {phase,marker}=await import('../tools/film/peel.mjs')
  const {contact}=await import('../tools/film/contact.mjs')
  for(let z=0;z<=16;z++)for(let f=24;f<80;f++){
    assert.ok(phase(f,z)>=24&&phase(f,z)<phase(f+1,z)&&phase(f+1,z)<=80)
  }
  assert.ok(phase(50,14)>phase(50,2))
  const out=new Float64Array(6)
  marker(out,0,[1,2,3,8.52,-6,0],[2.42,1,3,8.52,-6,0],.5,4,3,.5)
  assert.ok(Math.abs(out[0]-5.97)<1e-6&&Math.abs(out[3]-8.52)<1e-6)
  assert.equal(out[4],-3)
  const root=mkdtempSync(join(tmpdir(),'watery-'))
  try{
    writeFileSync(join(root,'config.json'),JSON.stringify({version:2,r:3,width:16}))
    for(let f=24;f<=80;f++){
      const data=[]
      for(let i=0;i<32;i++){
        const hit=Math.floor(78-i*1.5)
        data.push((.355*f+11)*3,16,i*1.5+.75,0,f===25||f===hit||f===hit+1?-3:0,0)
      }
      writeFileSync(join(root,f+'.raw'),new Float32Array(data))
    }
    assert.ok(Math.abs(contact(root).speed-8)<.05)
    execFileSync(process.execPath,['tools/film/peel.mjs',root,join(root,'out')])
    assert.equal(readFileSync(join(root,'out','48.raw')).length,32*24)
  }finally{rmSync(root,{recursive:true,force:true})}
})
