import {Scene,PerspectiveCamera,WebGPURenderer,Vector3} from 'three/webgpu'
import {createReefLife} from '../src/reef-life.js'

const query=new URLSearchParams(location.search)
const light=query.get('quality')==='light'
const renderer=new WebGPURenderer({forceWebGL:query.get('gpu')!=='1',antialias:!light})
const progressive=!query.has('time')&&!light&&typeof Worker!=='undefined'
const views=['Thorns','Garden','Roots','Grass','Dive']
const first=Math.max(0,views.findIndex(v=>v.toLowerCase()===query.get('view')))
function load(focus){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./reef-detail.js',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>resolve(data)
    worker.onerror=event=>{
      worker.terminate()
      reject(event)
    }
    worker.postMessage(focus)
  })
}
let local=progressive?load((first%4)*5).catch(()=>null):null
await renderer.init()
const canvas=renderer.domElement
let opening=!query.has('time')
if(opening)canvas.dataset.opening=''
document.body.append(renderer.domElement)
const scene=new Scene(), camera=new PerspectiveCamera(58,1,.025,60)
let initial=await local
local=null
const life=createReefLife({light,initial})
let pending=initial!==null,arrival=Infinity
initial=null
scene.add(life.group)
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth*(light?.75:1),innerHeight*(light?.75:1),false)
}
resize()
addEventListener('resize',resize)
let mode,start,travelDelay=0
const buttons=views.map((name,i)=>{
  const button=document.createElement('button')
  button.textContent=name
  button.disabled=pending
  button.onclick=()=>{
    select(i)
    if(query.has('time'))draw(+query.get('time'))
  }
  document.querySelector('nav').append(button)
  return button
})
function select(i){
  mode=i
  start=performance.now()
  travelDelay=0
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
}
select(first)
const target=new Vector3()
function draw(t){
  const travel=mode===4&&progressive&&first===4?Math.max(0,t-travelDelay):t
  const x=mode===4?7.5-7.5*Math.cos(travel*.096):mode*5
  const lift=Math.exp(-((x-10)**2)/3)
  const garden=Math.exp(-((x-5)**2)/2)
  const z=1.45+lift*.91+garden*.54
  const eyeX=x+.38*lift
  const wave=.022*Math.sin(eyeX*2.7+t*.93+z*1.9)+.004*Math.sin(z*8.6-t*1.47-eyeX*4.2)
  camera.position.set(eyeX,1.05+garden*.23+lift*(1.027+wave),z)
  target.set(x-.03*lift,.35+garden*.18+.69*lift-.34*Math.exp(-((x-15)**2)/2),-.5)
  camera.lookAt(target)
  life.update(t)
  renderer.render(scene,camera)
  if(opening){
    opening=false
    delete canvas.dataset.opening
    canvas.dataset.ready=''
    performance.mark('reef-opening-drawn')
  }
}
if(pending){
  // Let the first habitat reach the compositor before growing the coast.
  requestAnimationFrame(()=>requestAnimationFrame(async()=>{
    const full=await load(null).catch(()=>createReefLife().detail())
    life.refine(full,true)
    arrival=performance.now()
    performance.mark('reef-detail-ready')
  }))
}
if(query.has('time')){
  draw(+query.get('time'))
}else renderer.setAnimationLoop(now=>{
  if(pending)travelDelay=(now-start)*.001
  if(pending&&now>=arrival){
    const t=Math.min(1,(now-arrival)/1200)
    life.reveal(t*t*(3-2*t))
    if(t===1){
      pending=false
      for(const button of buttons)button.disabled=false
    }
  }
  // Start Garden with the passing banner fish clear of the upper edge.
  draw((now-start)*.001+(mode===1?2.7:0))
})
