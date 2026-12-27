import {drawFlight} from './above-flight.js'
import {createLandscape} from '../src/above/index.js'
const canvas=document.querySelector('canvas')
const [place,view]=document.querySelectorAll('select')
const button=document.querySelector('button')
const scrub=document.querySelector('input')
const query=new URLSearchParams(location.search)
const light=query.has('light')
const adapter=query.has('gpu')?await navigator.gpu?.requestAdapter():null
const device=await adapter?.requestDevice()
const landscape=await createLandscape(canvas,{light,device})
place.selectedIndex=choice('place',place)
view.selectedIndex=choice('view',view)
function choice(name,select){
  const value=Number(query.get(name))
  return Number.isInteger(value)&&value>=0&&value<select.length?value:0
}
let frameId
let time=Number(query.get('t')),playing=!query.has('t'),last=performance.now()
if(!Number.isFinite(time))time=0
function draw(){
  scrub.valueAsNumber=((time%200)+200)%200
  drawFlight(landscape,time,place.selectedIndex,view.selectedIndex)
}
function resize(){
  const scale=Math.min(devicePixelRatio, (light?810:1440)/innerHeight)
  canvas.width=Math.round(innerWidth*scale)
  canvas.height=Math.round(innerHeight*scale)
  draw()
}
function tick(now){
  if(playing){
    time+=(now-last)*.001
    draw()
    frameId=requestAnimationFrame(tick)
  }
  last=now
}
button.onclick=()=>{
  playing=!playing
  button.textContent=playing?'Pause':'Play'
  if(playing){
    last=performance.now()
    frameId=requestAnimationFrame(tick)
  }else cancelAnimationFrame(frameId)
}
scrub.oninput=()=>{
  if(playing)button.click()
  time=scrub.valueAsNumber
  drawFlight(landscape,time,place.selectedIndex,view.selectedIndex)
}
if(!playing)button.textContent='Play'
place.onchange=draw
view.onchange=()=>{
  if(view.selectedIndex===1)time=0
  draw()
}
window.onresize=resize
if(query.has('clean'))document.querySelector('nav').hidden=true
resize()
last=performance.now()
if(playing)frameId=requestAnimationFrame(tick)
