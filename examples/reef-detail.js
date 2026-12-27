import {createReefLife} from '../src/reef-life.js'

// Cache just the last regional build. Change the key when the planting
// rules or the transferable layout changes. Storage is optional.
const revision='reef-17'
function openCache(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('wateryjs-reef',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('opening')
    request.onsuccess=()=>resolve(request.result)
    request.onerror=request.onblocked=()=>reject()
  })
}
function read(db,key){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('opening')
    const table=tx.objectStore('opening')
    const request=table.get(key)
    let data
    request.onsuccess=()=>{
      data=request.result
      if(!data)return
      for(const name of data.channels){
        const channel=table.get(name)
        channel.onsuccess=()=>{data.attributes[name]=channel.result}
      }
    }
    tx.oncomplete=()=>resolve(data)
    tx.onabort=()=>reject(tx.error)
  })
}
function store(db,key,data){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('opening','readwrite')
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
    const table=tx.objectStore('opening')
    table.clear()
    // Large combined records can exceed the browser's per-value limit.
    // Store the channels separately but commit the entire opening atomically.
    const channels=Object.keys(data.attributes)
    table.put({...data,attributes:{},channels},key)
    for(const name of channels)table.put(data.attributes[name],name)
  })
}

self.onmessage=async({data:focus})=>{
  const key=revision+'-'+focus
  const db=focus===null?null:await openCache().catch(()=>null)
  const hit=db&&await read(db,key).catch(()=>null)
  const data=hit||createReefLife({focus}).detail()
  // IndexedDB snapshots its input synchronously. Transfer immediately
  // and let the transaction finish in parallel with the first draw.
  const saved=db&&!hit?store(db,key,data).catch(()=>{}):null
  data.cached=!!hit
  const buffers=Object.values(data.attributes).map(attr=>attr.array.buffer)
  for(const section of data.sections)buffers.push(section.indices.buffer)
  buffers.push(data.lightField.buffer,data.leaves.buffer)
  self.postMessage(data,buffers)
  await saved
  db?.close()
  self.close()
}
