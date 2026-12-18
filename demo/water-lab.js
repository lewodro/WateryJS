import * as T from 'three'

const params = new URLSearchParams(location.search)
const fixed = params.has('frame')
const seed = Number(params.get('seed') ?? 6138) >>> 0
const $ = id => document.getElementById(id)
const state = $('state'), panel = $('panel')
const fail = e => { window.failure = String(e?.message || e); state.textContent = window.failure; console.error(e) }

async function renderer() {
  const options = { antialias: true, trackTimestamp: params.has('bench') }
  if (!params.has('gl') && navigator.gpu) {
    try {
      const { WebGPURenderer } = await import('three/webgpu')
      const r = new WebGPURenderer(options)
      await r.init()
      if (r.backend.isWebGPUBackend) return r
      r.dispose()
    } catch (e) { if (params.has('gpu')) throw e }
  }
  if (params.has('gpu')) throw new Error('WebGPU fehlt auf diesem Gerät.')
  return new T.WebGLRenderer(options)
}

export async function open(build,{label,views}) {
  const r = await renderer()
  r.toneMapping = T.ACESFilmicToneMapping
  r.toneMappingExposure = 1.1
  r.shadowMap.enabled = true
  r.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(48, 1, .035, 500)
  const inputs = { keys: new Set(), yaw: 0, pitch: 0, zoom: 1, height: null }
  let view = Object.hasOwn(views, params.get('view')) ? params.get('view') : Object.keys(views)[0]
  let playing = !fixed && !matchMedia('(prefers-reduced-motion: reduce)').matches
  let time = Math.max(0,Number(params.get('frame'))||0), previous = 0, last = null, dirty = false, request = 0, lab, drawing = false
  let due = 0, transport
  const step = 1000 / (params.get('fps') === '30' ? 30 : 60)
  document.body.prepend(r.domElement)
  function resize() {
    const dpr = Math.min(1.5, Math.max(.5, Number(params.get('dpr')) || devicePixelRatio), Math.sqrt(2380000 / Math.max(1, innerWidth * innerHeight)))
    r.setPixelRatio(dpr)
    r.setSize(innerWidth,innerHeight)
    camera.aspect = innerWidth/innerHeight
    camera.updateProjectionMatrix()
    if (lab) { lab.resize?.(innerWidth,innerHeight,dpr); invalidate() }
  }
  resize()
  function draw(t) {
    const dt = t < previous ? 0 : t - previous
    previous = time = t
    inputs.playing = playing
    drawing = true
    try { lab.draw(t,dt,view); transport?.reflect() } finally { drawing = false }
  }
  function schedule() {
    if (!fixed && !document.hidden && !request && (playing || dirty)) request = requestAnimationFrame(update)
  }
  function invalidate() { if (drawing) return; dirty = true; if (lab) schedule() }
  function update(now) {
    request = 0
    if (document.hidden) return
    if (last == null || now >= due-.25) {
      due = last == null || now-due>step ? now+step : due+step
      const dt = last == null ? 0 : Math.min(.09,(now-last)/1000)
      last = now
      dirty = false
      try { draw(time + (playing ? dt*(transport?.speed()??1) : 0)) } catch (e) { return fail(e) }
    }
    schedule()
  }
  lab = await build({r,scene,camera,params,seed,fixed,inputs,invalidate})
  const water = lab.water
  if (water?.stats?.renderer !== (r.isWebGPURenderer ? 'webgpu':'webgl2')) throw Error('Wasser-Backend nicht initialisiert')
  function choose(next) {
    if (!Object.hasOwn(views,next)) return
    const old = view
    view = next
    $('view').value = view
    transport?.change(old)
    Object.assign(inputs,{yaw:0,pitch:0,zoom:1,height:null})
    if (!fixed) {params.set('view',view);history.replaceState(null,'','?'+params)}
    invalidate()
  }
  const restart = () => { inputs.keys.clear(); lab.reset?.(); previous = time; draw(0); last = null; invalidate() }
  const toggle = () => { playing = !playing; last = null; $('play').textContent = playing ? 'Pause' : 'Start'; schedule() }
  window.study = {r,scene,camera,water,inputs,lab,choose,reset:restart,proof:()=>lab.proof(),get time(){return time},get view(){return view}}
  window.renderAt = draw
  document.title = 'WateryJS · '+label
  for (const [k,v] of Object.entries(views)) $('view').add(new Option(v,k))
  $('view').value = view
  $('view').onchange = e => { choose(e.target.value); e.target.blur() }
  $('keys').textContent = lab.hint || 'Ziehen · Zoomen'
  $('play').onclick = toggle
  $('play').textContent = playing ? 'Pause' : 'Start'
  if(lab.timeline && !fixed) {
    const {duration,rate,sound}=lab.timeline
    const bar=document.createElement('div')
    bar.id='timeline'
    const track=document.createElement('input')
    track.type='range';track.step='.005';track.min='0'
    track.setAttribute('aria-label','Zeit in Sekunden')
    const stamp=document.createElement('span')
    const slow=document.createElement('button')
    slow.type='button';slow.textContent='Zeitlupe'
    const audio=document.createElement('button')
    audio.type='button';audio.textContent='Ton'
    bar.append(track,stamp,slow)
    if(sound)bar.append(audio)
    panel.append(bar)
    let slowed=false
    const updateSpeed=()=>slow.setAttribute('aria-pressed',String(slowed))
    updateSpeed()
    slow.onclick=()=>{slowed=!slowed;updateSpeed()}
    audio.setAttribute('aria-pressed','false')
    audio.onclick=async()=>audio.setAttribute('aria-pressed',String(await sound()))
    track.oninput=()=>{
      if(playing)toggle()
      draw(Number(track.value))
      last=null
    }
    const change=old=>{
      const length=duration(view)
      track.max=String(length||1)
      bar.hidden=!length
      if(old && duration(old)!==length){time=0;last=null}
    }
    transport={
      change,
      speed:()=>slowed?.23:(rate?.(time,view)??1),
      reflect(){
        const length=duration(view)
        if(!length)return
        const local=lab.timeline.loop?.(view)?time%length:Math.min(length,time)
        track.value=String(local)
        stamp.textContent=local.toFixed(2).replace('.',',')+' s'
      }
    }
    change()
    $('keys').hidden=true
  }
  const moment=Number(params.get('moment'))
  if(!fixed && params.has('moment') && Number.isFinite(moment)){
    time=Math.max(0,Math.min(lab.timeline?.duration(view)||Infinity,moment))
    if(playing)toggle()
  }
  const replay=()=>{restart();if(transport&&!playing)toggle()}
  $('reset').onclick = replay
  if (!fixed) {
    panel.hidden = params.has('clean')
    addEventListener('keydown',e=>{
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('select, input, textarea')) return
      if (e.code === 'Space') {e.preventDefault(); if (!e.repeat) toggle()}
      if (e.code === 'KeyH' && !e.repeat) panel.hidden = !panel.hidden
      if (e.code === 'KeyR' && !e.repeat) replay()
      if (e.code.startsWith('Digit')) choose(Object.keys(views)[Number(e.key)-1])
      inputs.keys.add(e.code);invalidate()
    })
    addEventListener('keyup',e=>{inputs.keys.delete(e.code);invalidate()})
    addEventListener('blur',()=>inputs.keys.clear())
    const canvas = r.domElement
    let x,y
    canvas.onpointerdown = e=>{canvas.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY}
    canvas.onpointermove = e=>{
      if (!canvas.hasPointerCapture(e.pointerId)) return
      inputs.yaw -= (e.clientX-x)*.005
      inputs.pitch = T.MathUtils.clamp(inputs.pitch+(e.clientY-y)*.005,-1.28,1.28)
      x=e.clientX;y=e.clientY;invalidate()
    }
    canvas.onwheel = e=>{
      e.preventDefault()
      inputs.zoom = T.MathUtils.clamp(inputs.zoom*Math.exp(e.deltaY*.00085),.42,2.7);invalidate()
    }
    document.addEventListener('visibilitychange',()=>{
      last = null
      if (document.hidden) {inputs.keys.clear();cancelAnimationFrame(request);request=0} else schedule()
    })
  }
  addEventListener('resize',resize)
  addEventListener('pagehide',e=>{
    if (e.persisted) return
    removeEventListener('resize',resize)
    cancelAnimationFrame(request)
    lab.dispose?.()
    r.dispose()
  })
  draw(time)
  state.textContent = ''
  window.ready = true
  schedule()
}
