import test from 'node:test'
import assert from 'node:assert/strict'
import { currentMap, createRapids } from '../src/index.js'

const field=currentMap({minX:-2,maxX:2,minZ:-3,maxZ:3,width:64,height:96,
  sample(x,z,v){v.z=Math.hypot(x,z)<.4?0:1.5;v.foam=.5}})
const make=more=>createRapids({field,bed:()=>-.4,columns:133,rows:200,skirt:0,obstacles:[{s:0,y:0,radius:.4}],...more})
// Second differences of the moving part along the contour: the chop that
// used to cut teeth into the waterline. The standing head drops out.
const rough=(sheet,t)=>{
  const h=[];for(let i=0;i<180;i++){const a=i*Math.PI/90;h.push(sheet.columnAt(.4*Math.cos(a),0,.4*Math.sin(a),t).height-sheet.columnAt(.4*Math.cos(a),0,.4*Math.sin(a),t+.5).height)}
  return h.reduce((s,y,i)=>s+Math.abs(y-.5*(h.at(i-1)+h[(i+1)%180])),0)/180
}
test('the waterline of a stone is smooth, and laps when asked to',()=>{
  const sheet=make(),lap=make({calm:.8,lap:.02})
  for(const t of [1,2.3,7.7])for(const s of [sheet,lap])assert.ok(rough(s,t)<.00015,[t,rough(s,t)].join())
  const at=(s,t)=>s.columnAt(0,0,-.41,t).height,times=Array.from({length:200},(_,i)=>3+i*.02)
  const climb=times.map(t=>at(lap,t)),still=times.map(t=>at(sheet,t))
  const span=a=>Math.max(...a)-Math.min(...a)
  assert.ok(span(climb)>.006&&span(climb)<.025,span(climb));assert.ok(span(still)<.004,span(still))
  // It rises faster than it drains and never jumps.
  const d=climb.slice(1).map((y,i)=>y-climb[i])
  assert.ok(Math.max(...d)>2*-Math.min(...d));assert.ok(Math.max(...d)<.005)
  sheet.dispose();lap.dispose()
  for(const bad of [{calm:2},{bow:-1},{lap:NaN}])assert.throws(()=>make(bad),RangeError)
})
