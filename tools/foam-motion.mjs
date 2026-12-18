import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'

// Track visible foam with a water parcel. A pattern glued to the bank
// would correlate best at the same pixel, even if it flickered in place.
const base=process.argv[2]??'http://127.0.0.1:4173/'
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL??'chromium',
  args:['--enable-gpu','--enable-unsafe-webgpu','--force_high_performance_gpu']})
await mkdir('test-results',{recursive:true})
try {
  const page=await browser.newPage({viewport:{width:832,height:486}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GPUValidationError|INVALID_OPERATION|CONTEXT_LOST/i.test(m.text()))errors.push(m.text().slice(0,460))})
  for(const api of ['gpu','gl']){
    await page.goto(base+'?scene=creek&frame=2.1&dpr=1&'+api+(api==='gl'?'&bake=cpu':''))
    await page.waitForFunction(()=>window.ready||window.failure,null,{timeout:60000})
    assert.equal(await page.evaluate(()=>window.failure),undefined)
    const result=await page.evaluate(()=>{
      const {water,r,camera}=study, w=innerWidth,h=innerHeight
      const canvas=document.createElement('canvas')
      canvas.width=w;canvas.height=h
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const read=t=>{
        renderAt(t)
        ctx.drawImage(r.domElement,0,0)
        return ctx.getImageData(0,0,w,h).data
      }
      const dt=.10
      study.look([.84,1.32,-1.06],[.84,0,-1.0601])
      const p=camera.position.clone()
      function pixel(x,z){
        p.set(x,0,z).project(camera)
        return 4*(Math.floor((1-p.y)*h*.5)*w+Math.floor((1+p.x)*w*.5))
      }
      const v={},mid={}
      function track(x,z,sign,t){
        for(let i=0;i<4;i++){
          const step=sign*dt/4
          const time=t+i*dt/4
          water.sample(x,z,v,time)
          water.sample(x+v.x*step*.5,z+v.z*step*.5,mid,time+dt/8)
          x+=mid.x*step;z+=mid.z*step
        }
        return pixel(x,z)
      }
      const points=[]
      for(let x=.37;x<=1.287;x+=.006)for(let z=-1.275;z<=-.743;z+=.006){
        points.push([pixel(x,z),x,z])
      }
      function measure(debug){
        water.clear()
        water.set({debug})
        const sum=Array.from({length:2},()=>[0,0,0,0,0,0])
        let a=read(2.1)
        for(let j=1;j<=32;j++){
          const b=read(2.1+dt*j)
          const t=2.1+dt*(j-1)
          for(const [i,x,z] of points){
            const m=a[i]
            if(m<51)continue
            const speed=water.sample(x,z,v,t).z
            if(Math.abs(speed)<.068)continue
            const next=track(x,z,1,t),back=track(x,z,-1,t)
            const d=sum[Number(speed<0)]
            d[0]++
            d[1]+=m
            d[2]+=b[i]
            d[3]+=b[next]
            d[4]+=b[back]
            d[5]+=Math.abs(b[next]-m)
          }
          a=b
        }
        return sum.map(([n,initial,still,along,against,diff])=>({n,
          stay:+(still/initial).toFixed(3),follow:+(along/initial).toFixed(3),
          reverse:+(against/initial).toFixed(3),error:+(diff/n).toFixed(2)}))
      }
      const drift=measure('drift'),foam=measure('foam')
      // Follow each sign of *rendered* curl as it leaves the lee. A
      // static spiral with moving flecks would pass advection alone.
      water.set({debug:'vorticity'})
      function core(t,side){
        const rgba=read(t),start=side>0?.79:.39
        let peak=0,station=0
        for(let x=start;x<start+.28;x+=.005)for(let z=-1.31;z<-.5;z+=.005){
          const i=pixel(x,z)
          const strength=side*(rgba[i]-rgba[i+2])
          if(strength>peak){peak=strength;station=z}
        }
        return {station:+station.toFixed(3),peak}
      }
      const curls=[[core(1.9,-1),core(3.2,-1),core(4.8,-1)],
                   [core(4.6,1),core(6,1),core(7.5,1)]]
      water.set({debug:'drift'})
      const first=read(19.2),same=read(19.2)
      const stable=first.every((x,i)=>x===same[i])
      const live=water.stats.foamDrift
      if(!water.stats.shedding)throw Error('Missing moving current')
      water.set({shoreFoam:0})
      read(19.3)
      const disabled=water.stats.foamDrift
      water.set({shoreFoam:1,debug:'final'})
      study.look([.665,1.09,-.505],[.82,-.02,-1.23],4.7)
      return {drift,foam,curls,stable,live,disabled,renderer:water.stats.renderer}
    })
    console.log(api,JSON.stringify(result))
    assert.deepEqual(errors,[])
    assert.ok(result.stable&&result.live>500&&result.disabled===0)
    assert.equal(result.renderer,api==='gpu'?'webgpu':'webgl2')
    for(const [early,mid,late] of result.curls){
      assert.ok(mid.station>early.station+.12 && late.station>mid.station+.16,'Rendered core must travel downstream')
      assert.ok(early.peak>mid.peak && mid.peak>late.peak,'Rendered rotation must weaken after release')
    }
    for(const group of [result.drift,result.foam])for(const point of group){
      assert.ok(point.n>300,'Missing foam on one side of the eddy')
      assert.ok(point.follow>point.stay+.055&&point.follow>point.reverse+.08,'Foam should travel with the flow')
    }
    await page.screenshot({path:'test-results/flow-'+api+'.jpg',quality:94})
  }
}finally{await browser.close()}
