import { readPlant } from '../plant-data.js'

export async function meadowPack(signal, reef = false) {
  const url = reef ? new URL('../land/reef.bin', import.meta.url) : new URL('../land/lagoon.bin', import.meta.url)
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Could not load the lagoon plants')
  return response.arrayBuffer()
}

// A bed stores three meshes followed by eight bytes per planted root.
// Shore views can skip detailed geometry without decoding its vertices.
export function* readBeds(packed, Geometry, standsOnly = false) {
  const data = new DataView(packed)
  if (data.getUint8(0) !== 1) throw Error('Unsupported meadow pack')
  let offset = 2
  for (let i=0; i<data.getUint8(1); i++) {
    const capacity=data.getUint16(offset,true), height=data.getFloat32(offset+2,true), flex=data.getFloat32(offset+6,true)
    offset+=10
    const levels=[]
    for (const tier of ['Near','Mid','Stand']) {
      const geometry=standsOnly && tier!=='Stand' ? null : new Geometry()
      offset=readPlant(packed,offset,geometry)
      if (geometry) {
        geometry.name='Canopy '+(i+1)+' · '+tier
        levels.push(geometry)
      }
    }
    const start=offset
    offset+=capacity*8
    if (offset>packed.byteLength) throw Error('Truncated meadow pack')
    function roots(visit) {
      for (let j=start; j<start+capacity*8; j+=8) {
        visit(data.getInt16(j,true)/1024, data.getInt16(j+2,true)/1024,
          data.getUint8(j+4)/128, data.getUint8(j+5)*Math.PI/128,
          data.getUint8(j+6)/255, data.getUint8(j+7)/255)
      }
    }
    yield {capacity,height,flex,levels,roots}
  }
  if (offset!==packed.byteLength) throw Error('Invalid meadow pack')
}
