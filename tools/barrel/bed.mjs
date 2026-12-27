import {readFileSync} from 'node:fs'

// Uniform rows span the tank along the crest. Each row runs from
// offshore to inshore. One row supplies an extruded profile.
export function readBed(path=process.env.WATERY_SCENE){
  if(!path)return
  const {bed}=JSON.parse(readFileSync(path))
  if(bed===undefined)return
  if(!Array.isArray(bed)||!bed.length||bed.some(row=>!Array.isArray(row)||
    row.length<2||row.length!==bed[0].length||
    row.some(y=>!Number.isFinite(y)||y<.5||y>4.9)))
    throw Error('Expected rectangular bed elevations from 0.5 to 4.9 metres')
  return bed
}
