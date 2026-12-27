const params=new URLSearchParams(location.search),views=['Lake','Grazing','Puddle','Vessel']
const view=views.find(name=>name.toLowerCase()===params.get('view'))?.toLowerCase()||'lake'
if(params.has('view')&&params.get('view')!==view){
  const canonical=new URL(location.href)
  canonical.searchParams.delete('view')
  history.replaceState(null,'',canonical)
}
const kind=view==='grazing'?'lake':view
for(const name of views){
  const a=document.createElement('a'),url=new URL(location.href)
  url.searchParams.set('view',name.toLowerCase())
  url.searchParams.delete('angle')
  a.textContent=name;a.href=url
  if(view===name.toLowerCase())a.setAttribute('aria-current','page')
  document.querySelector('header').append(a)
}
// Display a frame from the same camera while the procedural material
// compiles. Explicit asset URLs let the production build fingerprint them.
const frames={
  lake:new URL('./ice-frames/lake.webp',import.meta.url),
  grazing:new URL('./ice-frames/grazing.webp',import.meta.url),
  puddle:new URL('./ice-frames/puddle.webp',import.meta.url),
  vessel:new URL('./ice-frames/vessel.webp',import.meta.url),
  needles:new URL('./ice-frames/needles.webp',import.meta.url)
}
const first=document.getElementById('first')
first.src=frames[view==='vessel'&&params.get('angle')==='close'?'needles':view].href
const modules=Promise.all([import('three/webgpu'),import('../src/ice/seasonal.js')])
// A missing frame must never prevent interactive rendering.
await first.decode().catch(()=>{})
await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
const [T,{createSeasonalIce}]=await modules
const renderer=new T.WebGPURenderer({forceWebGL:params.has('gl'),antialias:!params.has('light')})
const ready=renderer.init()
document.body.append(renderer.domElement)
const scene=new T.Scene(),quality=params.has('light')?'light':'high'
const tier=document.createElement('a'),link=new URL(location.href)
if(quality==='light')link.searchParams.delete('light')
else link.searchParams.set('light','')
tier.href=link
tier.textContent=quality==='light'?'Use high quality':'Use light quality'
document.querySelector('footer').append(tier)
const [ice]=await Promise.all([createSeasonalIce({kind,quality}),ready])
const s=ice.size,camera=new T.PerspectiveCamera(42,1,s*.001,s*100)
const width=ice.segments>1?1.12*s:s*30
const geometry=kind==='vessel'?new T.RingGeometry(0,width*.5,ice.segments,ice.segments/2)
  :new T.PlaneGeometry(width,width,ice.segments,ice.segments)
const sheet=new T.Mesh(geometry,ice.material)
if(kind==='vessel')sheet.frustumCulled=false
sheet.rotation.x=-Math.PI/2
scene.add(sheet)
if(ice.margin)sheet.add(new T.Mesh(ice.margin,ice.material))
const debris=ice.plates?new T.Mesh(ice.plates,ice.material):null
if(debris){
  debris.frustumCulled=false
  sheet.add(debris)
}
scene.background=new T.Color(.48,.62,.7)
const angle=params.get('angle')
const grazing=view==='grazing'||angle==='low',height=grazing?.057:kind==='lake'?.37:kind==='vessel'?.94:.68
if(grazing)scene.backgroundNode=ice.backgroundNode
camera.position.set(0,height*s,(grazing?.53:kind==='lake'?.265:kind==='vessel'?.69:.001)*s)
if(angle==='low'&&kind!=='lake')camera.position.set(0,.044*s,(kind==='vessel'?.30:.158)*s)
if(angle==='close')camera.position.set(0,.188*s,.065*s)
camera.lookAt(0,kind==='vessel'&&!grazing&&angle!=='close'?-.049*s:0,0)
function draw(){
  if(debris)debris.visible=ice.plates.drawRange.count>0
  renderer.render(scene,camera)
}
function sizeCanvas(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  renderer.setSize(innerWidth,innerHeight)
}
const input=document.querySelector('input'),u=ice.controls,h=u.thickness.value
let frame=0
if(params.has('age'))input.value=params.get('age')
function age(){
  cancelAnimationFrame(frame)
  const t=input.valueAsNumber/100
  u.thickness.value=h*(.04+1.48*t)
  u.age.value=t;u.snow.value=t*.54;u.cracks.value=t
  ice.reset()
  draw()
}
function syncLinks(){
  for(const a of document.links){
    const url=new URL(a.href)
    url.searchParams.set('age',input.value)
    a.href=url
  }
}
if(kind==='puddle'){
  document.querySelector('span').textContent='· Click to step'
  const ray=new T.Raycaster(),point=new T.Vector3(),plane=new T.Plane(new T.Vector3(0,1,0))
  let start=0
  function advance(time){
    const t=(time-start)*.001
    ice.update(t)
    draw()
    if(t<2.1)frame=requestAnimationFrame(advance)
  }
  renderer.domElement.onclick=e=>{
    ray.setFromCamera(new T.Vector2(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight),camera)
    if(!ray.ray.intersectPlane(plane,point))return
    cancelAnimationFrame(frame)
    ice.step(point.x,point.z)
    start=performance.now()
    frame=requestAnimationFrame(advance)
  }
}
if(kind==='vessel'){
  const detail=document.createElement('a'),url=new URL(location.href)
  if(angle==='close')url.searchParams.delete('angle')
  else url.searchParams.set('angle','close')
  detail.href=url
  detail.textContent=angle==='close'?'Show vessel':'Inspect needles'
  document.querySelector('footer').append(detail)
}
if(kind==='lake'){
  document.querySelector('span').textContent='· Drag to tilt'
  const canvas=renderer.domElement,home=camera.position.clone()
  let start=0
  canvas.style.touchAction='none'
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    start=e.clientX
  }
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    camera.position.x=s*.38*(e.clientX-start)/innerWidth
    camera.lookAt(0,0,0)
    draw()
  }
  canvas.onlostpointercapture=()=>{
    camera.position.copy(home)
    camera.lookAt(0,0,0)
    draw()
  }
}
input.oninput=age
input.onchange=syncLinks
window.onresize=()=>{sizeCanvas();draw()}
syncLinks();sizeCanvas();age()
first.remove()
document.querySelector('header small').remove()
document.body.dataset.ready='true'
