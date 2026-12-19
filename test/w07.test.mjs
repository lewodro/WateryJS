import test from 'node:test'
import assert from 'node:assert/strict'
import {createOceanSpectrum,createOceanReference,foamRunup,inverseOceanGrid,oceanFrequency,oceanWavenumber,oceanConjugate,oceanPhase} from '../src/offshore/spectrum.js'
import {gridAxis} from '../src/offshore/ocean.js'
import {hash01} from '../src/offshore/random.js'
import {createSea} from '../src/offshore/sea.js'
import {oceanPressure} from '../src/offshore/spectrum.js'

const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)
test('Gaussian radius and phase do not focus waves at label zero',()=>{
  const N=65536
  for(const seed of [0,6138,812340]){
    let a=0,b=0
    for(let i=0;i<N;i++){
      const r=Math.sqrt(-2*Math.log(Math.max(1e-14,hash01(i,seed,0)))),p=Math.PI*2*hash01(i,seed,1)
      a+=r*Math.cos(p);b+=r*Math.sin(p)
    }
    assert.ok(Math.hypot(a,b)/N<.018)
  }
})
test('surface query returns its residual and a gain-dependent tail estimate',()=>{
  const sea=createOceanSpectrum({n:128})
  near(sea.rmsError(0),sea.stats.significantHeight/4)
  near(sea.rmsError(0,0,1),1.75/4)
  near(sea.rmsError(0,1,0),1.47/4)
  near(sea.rmsError(64,0,0),0)
  for(let i=0;i<50;i++){
    const x=17*Math.sin(i),z=18*Math.cos(1.7*i)
    const p=sea.sample(x,z,i*.031,{},1536)
    near(p.residual,Math.hypot(x-p.labelX-p.dx,z-p.labelZ-p.dz),1e-11)
    assert.ok(p.residual<1e-5)
  }
})
test('conventional inverse DFT has unit DC and restores a conjugate sinusoid with phase',()=>{
  const n=16,m=n*n,a=new Float64Array(m),b=a.slice()
  a[0]=m
  inverseOceanGrid(a,b,n)
  assert.ok(a.every(x=>x===1));assert.ok(b.every(x=>x===0))
  const p=3+5*n,q=oceanConjugate(p,n),phase=.68
  a.fill(0);b.fill(0)
  a[p]=a[q]=.5*m*Math.cos(phase)
  b[p]=.5*m*Math.sin(phase);b[q]=-b[p]
  inverseOceanGrid(a,b,n)
  for(let i=0;i<m;i++){
    near(a[i],Math.cos(2*Math.PI*(3*(i%n)+5*Math.floor(i/n))/n+phase),1e-12)
    near(b[i],0,1e-12)
  }
})
test('finite depth dispersion is invertible, with an explicit zero mode',()=>{
  const sea=createSea({depth:7.5}),w=sea.attenuation(3)
  sea.table.k.forEach((k,i)=>{
    near(oceanFrequency(k,sea.depth),sea.table.w[i])
    near(w[i],Math.cosh(k*4.5)/Math.cosh(k*7.5))
  })
  near(oceanPressure(.6,2,Infinity),Math.exp(-1.2))
  near(oceanPressure(72,3,2000),Math.exp(-216),1e-99)
  near(oceanPressure(.25,7,5),1/Math.cosh(1.25))
  for(const d of [.1,1,16,280,Infinity])for(const w of [0,.054,.78,3,7,28])
    near(oceanFrequency(oceanWavenumber(w,d),d),w)
  assert.throws(()=>createOceanSpectrum({n:100}))
  assert.throws(()=>createOceanSpectrum({flow:[Infinity,0]}))
  assert.throws(()=>createOceanSpectrum({depth:0}))
  assert.throws(()=>gridAxis({step:0}))
  assert.throws(()=>gridAxis({growth:-.01}))
})
test('disjoint spectral rings, fixed seeds, Hermitian symmetry and no Nyquist alias',()=>{
  const n=32,s=createOceanSpectrum({n,seed:42}),a=s.modes
  const p=[0,0],q=[0,0]
  assert.deepEqual(a,createOceanSpectrum({n,seed:42}).modes)
  assert.notDeepEqual(a,createOceanSpectrum({n,seed:47}).modes)
  for(let b=0;b<3;b++){
    const band=s.stats.bands[b]
    assert.ok(band.variance>0&&band.high<Math.PI/band.cell)
    if(b)assert.equal(band.low,s.stats.bands[b-1].high)
    for(let i=0;i<n*n;i++){
      const u=8*(b*n*n+i),v=8*(b*n*n+oceanConjugate(i,n))
      if(a[u+7])assert.ok(a[u+7]>=band.low&&a[u+7]<band.high)
      if(!i||i%n===n/2||Math.floor(i/n)===n/2)assert.equal(a[u+7],0)
      oceanPhase(a,u,v,3.456,1.3,1,p);oceanPhase(a,v,u,3.456,1.3,1,q)
      near(p[0],q[0]);near(p[1],-q[1])
    }
  }
  const swell=createOceanSpectrum({n,swell:{height:1.55},wind:{height:0}})
  near(swell.stats.significantHeight,1.55)
  const fine=createOceanSpectrum({n:128,seed:42})
  near(Math.atan2(a[9],a[8]),Math.atan2(fine.modes[9],fine.modes[8]))
  assert.ok(s.rmsError(100)<s.rmsError(10))
})
test('eight packed fields match direct synthesis and the full Lagrangian normal',()=>{
  const s=createOceanSpectrum({n:32,depth:8}),sim=createOceanReference(s),t=4.567
  const d=sim.update(t,.64,1.25),p=s.displacement(0,0,t,{},undefined,.64,1.25)
  const keys=['dx','height','dz','xz','hx','hz','xx','zz']
  for(let i=0;i<8;i++){
    const j=i<4?i:12*32*32+i-4
    near(p[keys[i]],d[j]+d[j+4096]+d[j+8192],1e-6)
  }
  const h=.00001,x=1.03,z=-.84
  const u=s.displacement(x,z,t),xp=s.displacement(x+h,z,t),xm=s.displacement(x-h,z,t)
  const zp=s.displacement(x,z+h,t),zm=s.displacement(x,z-h,t)
  near((xp.height-xm.height)/(2*h),u.hx)
  near((xp.dz-xm.dz)/(2*h),u.xz)
  near((zp.dx-zm.dx)/(2*h),u.xz)
  near((zp.dz-zm.dz)/(2*h),u.zz)
  near((1+u.xx)*u.nx+u.hx*u.ny+u.xz*u.nz,0)
  near((1+u.zz)*u.nz+u.hz*u.ny+u.xz*u.nx,0)
  const point=s.sample(x+u.dx,z+u.dz,t,{},3*32*32)
  near(point.y,u.height,2e-5)
})
test('foam remains in the current after a crest, ages, then clears on replay without per-camera integration',()=>{
  const n=32,s=createOceanSpectrum({n,seed:77}),ref=createOceanReference(s)
  const initial=ref.update(1).slice()
  const coverage=d=>{let total=0;for(let i=24*n*n;i<d.length;i+=4)total+=d[i];return total}
  const before=coverage(initial)
  assert.ok(before>0)
  const after=ref.update(1.05,0,0)
  assert.ok(coverage(after)>0&&coverage(after)<before)
  assert.ok(after.some((v,i)=>i>=24*n*n&&i%4===1&&v>0))
  ref.update(1.05,0,0);assert.equal(ref.version,2)
  assert.deepEqual(initial,ref.update(1))
  assert.equal(coverage(ref.update(7200,0,0)),0)
  const sea=createOceanSpectrum({n,wind:{height:0},swell:{height:0}})
  assert.equal(sea.stats.variance,0)
  const p=sea.sample(2**30,-1e8,1234567)
  assert.equal(p.y,0);assert.equal(p.ny,1);assert.equal(p.jacobian,1)
})

test('foam after a jump matches foam after playing there', () => {
  const s=createOceanSpectrum({n:32,depth:30}),t=9,size=32*32*12
  const play=createOceanReference(s),jump=createOceanReference(s),bare=createOceanReference(s)
  for(let i=0;i<=540;i++)play.update(i/60)
  jump.update(0);for(const at of foamRunup(0,t,.2))jump.update(at)
  jump.update(t);bare.update(0);bare.update(t)
  const total=r=>{let v=0;for(let i=0;i<size/4;i++)v+=r.grid[2*size+4*i];return v}
  const whole=total(play)
  assert.ok(whole>0)
  assert.ok(Math.abs(total(jump)/whole-1)<.3,'shares '+total(jump)/whole+' '+total(bare)/whole)
  assert.ok(Math.abs(total(jump)-whole)<.5*Math.abs(total(bare)-whole),'shares '+total(jump)/whole+' '+total(bare)/whole)
  for(const [a,b] of [[0,.02],[3,3.25],[undefined,4],[9,2],[0,.7],[0,60]]){
    const way=[a,...foamRunup(a,b),b].filter(v=>v!==undefined)
    for(let i=(b>=a&&b-a<3.2)?1:2;i<way.length;i++)assert.ok(way[i]>way[i-1]&&way[i]-way[i-1]<=.2501)
  }
})
