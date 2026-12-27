import {createDrops} from './barrel-drops.js'
import {Data3DTexture,Group,Mesh,BoxGeometry,LinearFilter} from 'three/webgpu'
import {uniform} from 'three/tsl'
import {waterMaterial} from './barrel-material.js'

function header(buffer,total){
  const data=new DataView(buffer)
  if(data.getUint32(0)!==0x57424331)throw Error('Invalid WBC1 signature')
  const r=data.getUint32(4,true),first=data.getUint32(8,true),count=data.getUint32(12,true)
  if(r<2||r>48||!count||count>(total-16)/8)throw Error('Invalid barrel dimensions')
  return {r,first,count}
}

export function indexBarrel(buffer){
  const {r,first,count}=header(buffer,buffer.byteLength)
  const data=new DataView(buffer)
  let pos=16
  const frames=[]
  for(let i=0;i<count;i++){
    const length=data.getUint32(pos,true),origin=data.getInt16(pos+4,true),lateral=data.getInt16(pos+6,true)
    frames.push({origin,lateral,chunk:new Uint8Array(buffer,pos+8,length)})
    pos+=length+8
  }
  if(pos!==buffer.byteLength)throw Error('Invalid barrel length')
  return {r,first,frames}
}

// A long film cache may exceed the browser ArrayBuffer limit. Read the
// small index records on demand and inflate directly into one frame.
export async function openBarrel({url,quality='film'}){
  const range=(start,end)=>fetch(url,{headers:{Range:'bytes='+start+'-'+end}})
  const response=await range(0,15)
  if(response.status===200)return createBarrel({cache:await response.arrayBuffer(),quality})
  if(response.status!==206)throw Error('Cannot open barrel cache: '+response.status)
  const size=Number(response.headers.get('Content-Range')?.split('/')[1])
  if(!Number.isSafeInteger(size))throw Error('Invalid cache byte range')
  const {r,first,count}=header(await response.arrayBuffer(),size)
  const frames=[]
  let pos=16
  for(let i=0;i<count;i++){
    const record=await range(pos,pos+7)
    if(record.status!==206)throw Error('Missing frame index')
    const data=new DataView(await record.arrayBuffer())
    const length=data.getUint32(0,true)
    frames.push({start:pos+8,end:pos+7+length,origin:data.getInt16(4,true),lateral:data.getInt16(6,true)})
    pos+=length+8
  }
  if(pos!==size)throw Error('Invalid cache length')
  return player(r,first,count,quality,async i=>{
    const f=frames[i]
    const payload=await range(f.start,f.end)
    if(payload.status!==206)throw Error('Missing barrel frame')
    return inflate(payload.body,f,r)
  })
}

async function inflate(stream,frame,r){
  const n=20*8*12*r**3*4
  const bytes=new Uint8Array(n+6*65535)
  const reader=stream.pipeThrough(new DecompressionStream('gzip')).getReader()
  let offset=0
  for(;;){
    const {value,done}=await reader.read()
    if(done)break
    bytes.set(value,offset)
    offset+=value.length
  }
  if(offset<n||(offset-n)%6)throw Error('Invalid volume payload')
  return {volume:bytes.subarray(0,n),drops:bytes.subarray(n,offset),origin:frame.origin,lateral:frame.lateral}
}

export function decodeBarrel(frame,r){
  return inflate(new Blob([frame.chunk]).stream(),frame,r)
}

export function createBarrel({cache,quality='realtime'}){
  const {r,frames,first}=indexBarrel(cache)
  return player(r,first,frames.length,quality,i=>decodeBarrel(frames[i],r))
}

function player(r,first,count,quality,decode){
  if(!['film','realtime'].includes(quality))throw RangeError('Invalid quality')
  const map=new Data3DTexture(null,20*r,8*r,12*r)
  map.minFilter=map.magFilter=LinearFilter
  const clock=uniform(0),lateral=uniform(0)
  const material=waterMaterial(map,quality==='film',r,clock,lateral)
  const box=new BoxGeometry(28,10,26)
  const group=new Group(),volume=new Mesh(box,material)
  volume.position.set(0,4,6)
  const spray=createDrops(map,quality==='film')
  group.add(volume,spray.mesh)
  function update(frame){
    spray.update(frame.drops)
    map.image.data=frame.volume
    map.needsUpdate=true
    clock.value=frame.origin/r
    lateral.value=frame.lateral/r
  }
  function dispose(){spray.dispose();map.dispose();material.dispose();box.dispose()}
  return {group,update,dispose,first,resolution:r,count,decode}
}
