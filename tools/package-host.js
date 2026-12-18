// Executed in a standalone Vite project containing the unpacked dependency.
// Only package imports. No lab, demo globals, fixtures or renderer internals.
import * as T from 'three'
import {createWater, createWaterModule, createBreaker, createIceEdge, currentMap, createIceContact, createWaterInteractions} from 'wateryjs'
import {createWaterNetwork} from 'wateryjs/network'
import {createWaterWeather} from 'wateryjs/weather'
import {createOpenSea,createOceanSpectrum,createCoastalForcing} from 'wateryjs/offshore'
import {createLagoon} from 'wateryjs/lagoon'
import {createCascade,createSpillway} from 'wateryjs/plunge'
import {createBuoyancy} from 'wateryjs/interaction'
import {createSwashSimulation,createSwashWater,createOffshore,createBeach,createWaveTrain} from 'wateryjs/swash'
import {createWaves,createWake,createHullForm,createVoyage,createSkiffWater} from 'wateryjs/skiff'
import * as audio from 'wateryjs/sound'
import {verifyWaterAudio} from './verify-audio.mjs'
import {verifyOpenSea} from './sea-check.js'

const check=(v,m)=>{if(!v)throw Error(m)}
async function verifySkiff(renderer,scene,camera,target){
  const land={minX:-20,maxX:20,minZ:-20,maxZ:20,width:2,height:2,data:new Float32Array(4).fill(-2)}
  const optics={absorb:[.3,.14,.08],scatter:[.02,.05,.04],caustics:.6,refraction:.06}
  const sky={sun:[.3,.8,.5],sunColour:[1,.97,.9],intensity:1,glow:.4,
    zenith:[.2,.4,.7],horizon:[.6,.7,.8],ambient:[.3,.4,.5],fog:[.6,.7,.8],density:.002}
  const waves=createWaves({seed:7,count:6}),hull=createHullForm({stations:6,lanes:3})
  const wake=createWake({cells:32,cell:.5,trail:16,particles:120,seed:7})
  const voyage=createVoyage({hull,waves,wake,helm:()=>({throttle:.6,steer:0})})
  voyage.advance(1.5)
  let packs=0
  const pack=wake.pack
  wake.pack=()=>(packs++,pack())
  let skiff
  try{
    skiff=await createSkiffWater({renderer,waves,hull,wake,land,optics,sky,mirror:0})
    const {u,v,x,z}=voyage.craft.state,speed=Math.hypot(u,v),cover=wake.measure(x,z).cover
    const boat=new T.Object3D()
    boat.position.set(x,0,z)
    skiff.boat(boat,speed)
    skiff.render(scene,camera,1.5)
    skiff.render(scene,camera,1.5)
    check(skiff.stats.frame===2&&packs===1,'Skiff redundant wake write')
    check(renderer.getRenderTarget()===target,'Skiff lost host target')
    check(Number.isFinite(speed)&&speed>0&&Number.isFinite(cover)&&cover>0,'Skiff physics')
    return {renderer:skiff.stats.renderer,frame:skiff.stats.frame,packs,speed,cover}
  }finally{
    skiff?.dispose()
  }
}
async function exercise(){
  const module=createWaterModule(), host={signals:{rainIntensity:1}}
  module.init(host)
  module.update(1,host)
  check(host.signals.waterLevel>0,'Missing FeldenEngine water signal')
  module.dispose()
  const gl=location.search.includes('gl')
  const renderer=gl?new T.WebGLRenderer():new (await import('three/webgpu')).WebGPURenderer()
  if(!gl)await renderer.init()
  renderer.setSize(384,216)
  const report={api:gl?'webgl2':'webgpu'}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.025,240)
  const bed=new T.Mesh(new T.PlaneGeometry(72,72),new T.MeshBasicMaterial({color:0xb89c75}))
  bed.rotation.x=-Math.PI*.5;bed.position.y=-1;scene.add(bed)
  scene.background=new T.Color(.31,.44,.67)
  const RT=gl?T.WebGLRenderTarget:T.RenderTarget
  const src=new RT(384,216,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(384,216)})
  const dst=new RT(384,216)
  const network=createWaterNetwork({bodies:[{id:'lake',minX:-30,maxX:30,minZ:-30,maxZ:30,level:0,floor:-1}]})
  const weatherField=createWaterWeather({width:8,height:8})
  const incident=createCoastalForcing({spectrum:createOceanSpectrum({n:32,wind:{heading:[0,1]}}),boundaryZ:-12})
  const breaker=createBreaker({forcing:incident,columns:58,rows:85,runout:{warm:.36}})
  let water,ice,falls
  try{
    if(!gl)report.audio=await verifyWaterAudio(audio)
    report.sea=await verifyOpenSea(T,renderer,createOpenSea)
    const start=performance.now()
    water=await createWater({renderer,network,weatherField,backend:gl?'cpu':'auto',crossing:.045})
    const weather={wind:.26,rain:0,sun:new T.Vector3(.2,.8,.36),sunlight:1.04,
      tint:new T.Color(.9,.95,1),horizon:new T.Color(.63,.75,.9)}
    water.weather(weather)
    const transmission=water.stats.optics.transmission
    for(let i=0;i<100;i++)water.weather(weather)
    weather.windX=1;weather.gust=.7;weather.sun.y=.1
    water.weather(weather)
    check(water.stats.optics.transmission<transmission,'Stale sun after host update')
    const low=water.stats.optics.transmission
    weather.sun.y=.8
    check(water.stats.optics.transmission===low,'Aliased a mutable sun')
    let invalid=false
    try{water.weather({...weather,rain:2})}catch(e){invalid=e instanceof RangeError}
    check(invalid&&water.stats.optics.transmission===low,'Invalid weather was applied')
    water.weather(weather)
    camera.position.set(0,.72,2);camera.lookAt(0,0,-1)
    camera.updateMatrixWorld()
    water.advance(.25)
    check(weatherField.state.gust===.7,'Local forcing lost')
    check(water.query(0,0).bodyId==='lake'&&!water.query(33,0).valid,'Network binding')
    renderer.setRenderTarget(dst)
    water.render(scene,camera,.25)
    const read=()=>renderer.readRenderTargetPixelsAsync(dst,0,0,384,216,gl?new Uint8Array(384*216*4):0)
    const a=await read()
    report.startMs=Math.round(performance.now()-start)
    check(renderer.getRenderTarget()===dst,'Render target leak')
    const revision=network.revision
    renderer.setRenderTarget(src);renderer.render(scene,camera)
    water.compose(camera,src,.25,dst)
    const b=await read()
    let diff=0,lo=255,hi=0
    for(let i=0;i<a.length;i+=4){
      lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i])
      for(let j=0;j<3;j++)diff+=Math.abs(a[i+j]-b[i+j])
    }
    report.meanDiff=diff/(384*216*3)
    check(hi-lo>10&&report.meanDiff<.5&&network.revision===revision,'Unstable host frames')
    check(renderer.getRenderTarget()===src,'Composition leaked the output')
    ice=await createIceEdge({renderer})
    scene.add(ice.object)
    water.set({ice})
    water.render(scene,camera,.5,dst)
    const x=-.20,z=-.01,q={vy:444}
    water.query(x,z,q,.5)
    check(q.material==='ice'&&q.icePiece&&q.vy===0,'Ice coverage or stale velocity')
    check(water.columnAt(x,q.surface-.001,z,.5).medium==='ice','Ice top missing')
    const under=water.columnAt(x,-.3,z,.5)
    check(under.wet,'Water column below the ice')
    const iceSun=water.sunlight(x,q.surface-.001,z,{},.5),keelSun=water.sunlight(x,-.18,z,{},.5)
    check(!iceSun.submerged&&keelSun.submerged&&Math.abs(keelSun.level-under.iceBottom)<1e-6,'Under-ice sunlight')
    const keel=createBuoyancy(water,{width:.01,length:.01,draft:.04}).sample({x,y:-.18,z},.5)
    check(keel.wet===4&&keel.fy>0&&keel.stations.every(p=>p.height<0),'Lost under-ice buoyancy')
    const sounds=[],effects=createWaterInteractions({water,listener:{hear:e=>sounds.push(e)}})
    const step=createIceContact(ice,effects,{id:'host-step'})
    step.track({x,z,lowerY:q.surface+.02},.5)
    step.track({x,z,lowerY:q.surface-.015},.53)
    step.track({x,z,lowerY:-.04},1.66)
    water.render(scene,camera,1.66,dst)
    step.track(null,1.72)
    const fracture=water.columnAt(0,-.02,.025,2.7)
    report.ice={sounds:sounds.map(e=>e.kind),impulses:effects.stats.impulses,gap:fracture.iceTop==null}
    check(report.ice.sounds.join(',')==='split,release'&&report.ice.impulses===1&&report.ice.gap,'Ice events or gap')
    effects.dispose()
    scene.remove(ice.object)
    const field=currentMap({minX:-1,maxX:1,minZ:-1,maxZ:1,width:3,height:2,
      sample(x,z,p){p.depth=x<0?0:x>0?2:.4;p.z=.41;p.foam=.36}})
    water.set({ice:null,network:null,field})
    water.advance(2.7)
    const weatherVersion=weatherField.version
    const motion=water.query(0,0,{},2.7),waterAt=water.columnAt(0,-.08,0,2.7)
    check(weatherField.version===weatherVersion&&motion.vz>.3&&motion.vy===waterAt.vy&&waterAt.vz===motion.vz,
      'Surface and column disagree or moved the weather clock')
    water.set({weatherField:null})
    const moving=water.query(0,0,{},2.7)
    const follow=dt=>water.heightAt(dt*moving.vx,dt*moving.vz,2.7+dt)
    const rise=(follow(1/120)-follow(-1/120))*60
    check(Math.abs(moving.vy-rise)<1e-8&&Math.abs(rise)>1e-7,'Wave did not carry its vertical velocity')
    report.motion={rise,underIce:keel.volume}
    const dry=water.query(-1,0,q,2.7)
    check(!dry.wet&&dry.depth===0&&dry.vz===0&&dry.icePiece==null,'Dry cell mistaken for lake')
    check(water.columnAt(-1,-.01,0,2.7).medium==='ground','Water under bank')
    check(!water.sunlight(-1,-.01,0,{},2.7).submerged,'Sunlight entered dry cell')
    const wet=water.query(0,0,q,2.7)
    check(wet.wet&&wet.vz>.3&&Math.abs(wet.surface-wet.depth+.4)<1e-7,'Wave moved the bed')
    check(water.columnAt(0,-.399,0,2.7).wet&&!water.columnAt(0,-.401,0,2.7).wet,'Bed interval')
    check(water.query(1,0,q,2.7).depth===null,'Deep cell lost saturation')
    // Both probes must include the host drift, field and local reach flow.
    for(const tilted of [false,true]){
      water.set({network:tilted?null:network,current:[.25,.15],bodies:tilted?
        [{minX:-1,maxX:1,minZ:-1,maxZ:1,slope:[.08,-.14],current:[.02,.11]}]:null})
      const top=water.query(0,0,{},2.7),fluid=water.columnAt(0,-.08,0,2.7)
      check(top.wet&&fluid.wet&&fluid.vx>.2&&fluid.vz>.4&&fluid.foam>.25&&
        ['vx','vy','vz','foam'].every(k=>Math.abs(top[k]-fluid[k])<1e-6),
        'Water column and surface flow disagree')
      if(tilted)check(Math.abs(top.vy-(.08*top.vx-.14*top.vz))<1e-6,'Flow omitted the slope')
    }
    water.set({network:null,bodies:null,current:[0,0]})
    const spill=createSpillway({centre:0,lip:()=>-1.6,sill:()=>.66})
    falls=createCascade({spill,bed:()=>-.5,columns:53,rows:43,poolRows:49})
    water.set({field:null,sheet:falls,sheetOnly:true})
    const jet=water.query(0,-1.4,q,2.7)
    const gap=water.columnAt(0,.27,-1.4,2.7)
    const pool=water.columnAt(0,-.08,-1.4,2.7)
    const nappe=water.columnAt(0,jet.surface-.01,-1.4,2.7)
    check(jet.valid&&jet.surface===water.heightAt(0,-1.4,2.7)&&jet.vy<-.5&&jet.depth>0&&jet.floor>.3,'Top sheet query')
    check(nappe.medium==='water'&&nappe.layers===2&&nappe.vy===jet.vy&&nappe.ceiling===jet.surface,'Falling water')
    check(gap.medium==='air'&&!gap.wet&&gap.ceiling===jet.floor,'Air under free sheet')
    check(pool.wet&&pool.floor===-.5&&pool.ceiling<.2&&pool.depth===pool.ceiling+.5,'Pool behind free sheet')
    check(!water.sunlight(0,.27,-1.4,{},2.7).submerged&&
      water.sunlight(0,jet.surface-.01,-1.4,{},2.7).submerged,'Light entered the wrong water interval')
    const float=createBuoyancy(water,{width:.04,length:.08,draft:.085})
    const suspended=float.sample({x:0,y:.27,z:-1.4},2.7)
    check(suspended.wet===0&&suspended.stations.every(p=>!p.grounded),'False buoyancy under the jet')
    const afloat=float.sample({x:0,y:-.04,z:-1.4},2.7)
    check(afloat.wet===4&&afloat.stations.every(p=>p.height<.1&&p.submerged<.06),'Buoyancy picked the wrong surface')
    check(!water.query(80,0,{},2.7).valid&&water.columnAt(0,-.8,-1.4,2.7).medium==='ground','Cascade bounds')
    water.set({sheetOnly:false})
    const outside=water.query(80,0,{},2.7)
    check(outside.valid&&outside.surface===water.levelAt(80,0)&&outside.material==='water'&&
      water.columnAt(80,-.1,0,2.7).wet,'Base plane outside a local sheet')
    report.falls={surface:jet.surface,under:gap.ceiling,pool:pool.ceiling,vy:nappe.vy}
    const backend=gl?'cpu':'webgpu'
    const strict=createBreaker({columns:18,rows:24,runout:{backend:'webgpu',warm:0}})
    let refused=false
    try{water.set({sheet:strict,sheetOnly:true})}catch(e){refused=/prepare/.test(e.message)}
    finally{strict.dispose()}
    check(refused&&water.columnAt(0,.27,-1.4,2.7).medium==='air'&&water.query(80,0,{},2.7).valid,
      'Invalid GPU attachment changed the active surface')
    await breaker.prepareRunout(renderer)
    water.set({field:null,sheet:breaker,sheetOnly:true})
    water.advance(2.74)
    water.render(scene,camera,2.74,dst)
    await read()
    report.frames=water.stats.frame
    report.contact=breaker.zone.impact(breaker.zone.transect(0),0).time
    check(Number.isFinite(report.contact)&&report.frames===5,'Broken surface lifecycle')
    check(water.stats.runout===backend&&!breaker.runout.probing,'Unexpected runout backend or CPU probe')
    const reach=await breaker.runout.measureReach()
    check(Number.isFinite(reach)&&!breaker.runout.probing,'Runout reach')
    report.runout={backend,reach}
    const beach=createBeach({seed:17}),waves=createWaveTrain({seed:17,anchor:2})
    const sim=await createSwashSimulation({renderer,backend,beach,waves,cell:.13,warm:.7})
    const offshore=createOffshore({train:waves,edge:sim.minZ,profile:z=>beach.profileAt(0,z)-beach.level})
    let shore,lagoon
    try{
      shore=await createSwashWater({renderer,swash:sim,offshore})
      sim.advance(1.7)
      shore.render(scene,camera,1.7,dst)
      shore.render(scene,camera,1.7,dst)
      const state=await shore.measure()
      check(shore.stats.uploads===1&&sim.backend===backend&&Number.isFinite(state.front),'Swash clock or backend')
      check(renderer.getRenderTarget()===src,'Swash lost host target')
      report.swash={backend:sim.backend,front:state.front,foamArea:state.foamArea}
      lagoon=await createLagoon({renderer,backend,samples:0,seed:17,caustics:{texels:256},sea:{ripple:{size:128}},
        bed:{minX:-10,maxX:10,minZ:-10,maxZ:10,size:64,height:()=>-1}})
      const original=bed.material
      bed.material=lagoon.groundMaterial()
      lagoon.render(scene,camera,1.7,dst)
      lagoon.render(scene,camera,1.7,dst)
      bed.material=original
      const data=await read()
      check(data.some((x,i)=>i%4!==3&&x>0),'Empty lagoon')
      const stats=lagoon.stats.sea
      check(stats.backend===backend&&(gl||stats.version===1&&stats.bound===null),'Lagoon clock or lazy probe '+JSON.stringify(stats))
      const height=lagoon.heightAt(.2,-.4)
      check(Number.isFinite(height)&&Math.abs(height)<=lagoon.stats.sea.bound,'Lagoon probe')
      check(renderer.getRenderTarget()===src,'Lagoon lost host target')
      report.lagoon={backend:stats.backend,height}
    }finally{
      lagoon?.dispose();shore?.dispose();sim.dispose?.()
    }
    report.skiff=await verifySkiff(renderer,scene,camera,src)
  }finally{
    renderer.setRenderTarget(null)
    water?.dispose();ice?.dispose();falls?.dispose();breaker.dispose();weatherField.dispose()
    src.dispose();dst.dispose();bed.geometry.dispose();bed.material.dispose();renderer.dispose()
  }
  return report
}
window.hostResult=exercise().then(data=>({data}),e=>({error:e.stack||String(e)}))
