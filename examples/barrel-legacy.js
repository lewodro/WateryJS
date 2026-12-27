import {tubeEye} from './barrel-eye.js'
import {filmDraw} from './barrel-film.js'
import {Scene,PerspectiveCamera,WebGPURenderer} from 'three/webgpu'
import {openBarrel} from '../src/barrel.js'

export async function startBarrel(){
  const params=new URLSearchParams(location.search)
  const view=params.get('view')??'outside'
  const renderer=new WebGPURenderer({forceWebGL:params.has('gl'),preserveDrawingBuffer:true})
  document.body.appendChild(renderer.domElement)
  await renderer.init()

  const scene=new Scene(),camera=new PerspectiveCamera(48,1,.02,100)
  const url=params.get('cache')
  const wave=await openBarrel({url,quality:params.get('quality')??'film'})
  scene.add(wave.group)
  const samples=Number(params.get('samples')??1)
  if(!Number.isInteger(samples)||samples<1||samples>64)throw RangeError('Expected 1 to 64 samples')
  const draw=filmDraw(renderer,scene,camera,samples)
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth,innerHeight)
  }
  resize()
  addEventListener('resize',resize)
  const start={outside:47,tube:52,collapse:60,sheet:68}[view]??39
  if(view==='tube'){
    camera.position.set(2.34,2.85,8.9)
    camera.lookAt(2.45,3.05,1)
  }else if(view==='sheet'){
    camera.position.set(6.45,3.67,8.25)
    camera.lookAt(3.2,2.95,6.9)
  }else{
    camera.position.set(9.2,3.65,7.85)
    camera.lookAt(1.25,3.84,6.5)
  }
  const baseX=camera.position.x,baseZ=camera.position.z
  async function render(t){
    const i=Math.max(0,Math.min(wave.count-1,start-wave.first+Math.round(t*24)))
    const frame=await wave.decode(i)
    camera.position.x=baseX+.355*(wave.first+i)-3-frame.origin/wave.resolution
    camera.position.z=frame.lateral<0?baseZ:baseZ+Math.min(4,Math.max(0,2+(52-wave.first-i)*.12))-frame.lateral/wave.resolution
    if(view==='tube'){
      const r=wave.resolution,shift=camera.position.x-baseX
      const [x,y,z]=tubeEye(frame.volume,r,camera.position.x,Math.min(baseZ,11.2+frame.lateral/r),wave.first+i)
      camera.position.set(x,y,z)
      const closing=Math.max(0,Math.min(1,(wave.first+i-58)/10))
      camera.lookAt(2.73+shift-.91*closing,3.18-.48*closing,1)
    }
    wave.update(frame)
    draw()
  }
  if(params.has('frame')){
    await render(Number(params.get('frame')))
    console.log(renderer.backend.constructor.name,renderer.info.render.triangles,renderer.info.render.drawCalls)
    window.draw=async t=>{await render(t);return renderer.domElement.toDataURL()}
  }else{
    // Let slow renderers lengthen the shot without skipping the impact.
    let playing=false
    async function play(){
      if(playing)return
      playing=true
      const frames=Math.max(1,wave.first+wave.count-Math.max(wave.first,start))
      for(let i=0;i<frames;i++){
        const before=performance.now()
        await render(i/24)
        await new Promise(resolve=>setTimeout(resolve,Math.max(0,1000/24-(performance.now()-before))))
      }
      playing=false
    }
    renderer.domElement.addEventListener('click',play)
    await play()
  }
}
