import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, PlaneGeometry, BufferAttribute } from 'three'
import { raisedFronds } from '../src/living/fronds.js'
import { movingCarpet } from '../src/living/layers.js'
import { advectFilm } from '../src/living/film.js'
import { runoff } from '../src/living/foam.js'
import * as living from 'wateryjs/living'
import * as root from 'wateryjs'
const { createClingingFoam, createDuckweed, createSurfaceFilm, shoreSampler } = living

function withCanvas(run) {
  const gradient = { addColorStop(){} }
  const context = canvas => ({
    canvas, createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
    putImageData(){}, drawImage(){}, setTransform(){}, rotate(){}, scale(){},
    beginPath(){}, ellipse(){}, fill(){}, stroke(){}, fillRect(){}, save(){}, restore(){},
    moveTo(){}, lineTo(){}, quadraticCurveTo(){}, bezierCurveTo(){}, arc(){},
    createRadialGradient(){return gradient}, createLinearGradient(){return gradient}, translate(){}
  })
  const previous = globalThis.document
  globalThis.document = { createElement(){const canvas={width:0,height:0};canvas.getContext=()=>context(canvas);return canvas} }
  try { return run() } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

test('living water exposes the same public functions through both package entries',()=>{
  const names=['createClingingFoam','createDuckweed','createSurfaceFilm','shoreSampler']
  assert.deepEqual(Object.keys(living).sort(),names)
  for(const name of names){
    assert.equal(typeof living[name],'function')
    assert.equal(root[name],living[name])
  }
})

test('film characteristics preserve area and leave the boundary anchored', () => {
  const h=.00001, base=new Float64Array([.48,.46,.48+h,.46,.48,.46+h,0,.4,1,.62])
  const uv=base.slice()
  advectFilm(uv,base,6)
  assert.deepEqual(uv.slice(6),base.slice(6))
  assert.ok(Math.abs(uv[0]-base[0])>.01)
  const area=(uv[2]-uv[0])*(uv[5]-uv[1])-(uv[4]-uv[0])*(uv[3]-uv[1])
  assert.ok(Math.abs(area/(h*h)-1)<.001)
  advectFilm(uv,base,0)
  assert.deepEqual(uv,base)
})

test('runoff drains open boundaries without wrapping between rows', () => {
  const state=runoff(new Float32Array(25),5)
  state.water[9]=1
  state.step(.03)
  assert.equal(state.water[10],0)
  assert.ok(state.water[8]>0)
  assert.ok(state.water.reduce((a,b)=>a+b)<1)
  assert.ok(state.water.every(x=>x>=0))
})

test('a hollow stays wet, evaporates and retains a mineral trace', () => {
  const h=new Float32Array(25).fill(.1)
  h[12]=0
  const state=runoff(h,5)
  state.wash(.04)
  for(let i=0;i<60;i++) state.step(1/60)
  assert.ok(state.water[12]>.03)
  assert.equal(state.wet[12],1)
  for(let i=0;i<900;i++) state.step(1/60)
  assert.equal(state.water[12],0)
  assert.equal(state.wet[12],0)
  assert.ok(state.salt[12]>0)
  state.wash(.06)
  state.step(.01)
  assert.equal(state.salt[12],0)
})

test('raised fronds stay attached to both triangles and follow openings', () => {
  const mesh = new Mesh(new PlaneGeometry(2,2).rotateX(-Math.PI/2))
  const grid = mesh.geometry
  grid.setAttribute('color', new BufferAttribute(new Float32Array(16).fill(1),4))
  const fronds = raisedFronds({ mesh }, [.25,.25,.01,0,1, .75,.75,.01,0,1],1)
  const { position, color } = mesh.children[0].geometry.attributes
  assert.equal(position.getX(0),-.5)
  assert.equal(position.getZ(9),.5)
  grid.attributes.position.setY(3,1)
  grid.attributes.color.setW(3,0)
  fronds.sync()
  assert.ok(Math.abs(position.getY(9)-position.getY(0)-.5)<1e-6)
  assert.equal(color.getW(0),1)
  assert.equal(color.getW(9),.5)
  fronds.dispose()
  grid.dispose()
  mesh.material.dispose()
})

test('a moving carpet rejects non-finite touches, dents and time', () => {
  const geometry = new PlaneGeometry(2,2,4,4).rotateX(-Math.PI/2)
  const carpet = movingCarpet({ mesh: new Mesh(geometry), dispose(){ geometry.dispose() } },4)
  const position = geometry.attributes.position, original = position.array.slice()
  assert.throws(()=>carpet.touch(NaN,0),RangeError)
  assert.throws(()=>carpet.touch(0,Infinity),RangeError)
  carpet.touch(.2,.3)
  assert.throws(()=>carpet.update(NaN),RangeError)
  assert.deepEqual(position.array,original)
  for(const args of [[0,0,0,.01],[0,0,NaN,.01],[NaN,0,1,.01],[0,0,1,Infinity]])
    assert.throws(()=>carpet.dent(...args),RangeError)
  assert.deepEqual(position.array,original)
  carpet.update(.016)
  assert.ok(position.array.every(Number.isFinite))
  assert.notDeepEqual(position.array,original)
  carpet.dispose()
})

test('living layers refuse invalid construction options', () => {
  for(const make of [createDuckweed,createSurfaceFilm,createClingingFoam]){
    assert.throws(()=>make({size:0}),RangeError)
    assert.throws(()=>make({size:NaN}),RangeError)
    assert.throws(()=>make({quality:'ultra'}),RangeError)
    assert.throws(()=>make({seed:Infinity}),RangeError)
  }
  assert.throws(()=>createDuckweed({coverage:1}),TypeError)
  assert.throws(()=>createDuckweed({sunlight:'x'}),TypeError)
  assert.throws(()=>createClingingFoam({height:null}),TypeError)
  assert.throws(()=>createClingingFoam({segments:1}),RangeError)
})

test('living layers refuse non-finite updates, washes and foam heights', () => {
  const foam = withCanvas(()=>createClingingFoam({quality:'low'}))
  for(const value of [NaN,Infinity,-Infinity]){
    assert.throws(()=>foam.update(value),RangeError)
    assert.throws(()=>foam.wash(value),RangeError)
  }
  foam.wash(.05)
  foam.update(1/60)
  assert.ok(foam.mesh.geometry.attributes.position.array.every(Number.isFinite))
  foam.dispose()
  const film = withCanvas(()=>createSurfaceFilm({quality:'low'}))
  assert.throws(()=>film.update(NaN),RangeError)
  assert.throws(()=>film.update(Infinity),RangeError)
  film.update(1/60)
  assert.ok(film.mesh.geometry.attributes.uv.array.every(Number.isFinite))
  film.dispose()
  const cover = withCanvas(()=>createDuckweed({quality:'low'}))
  assert.throws(()=>cover.update(NaN),RangeError)
  cover.dispose()
  for(const height of [()=>NaN,()=>Infinity])
    assert.throws(()=>withCanvas(()=>createClingingFoam({quality:'low',height})),RangeError)
})

test('a partial wash reaches only the newly crossed rows', () => {
  const state = runoff(new Float32Array(16),4)
  state.wash(.25,1,3)
  assert.deepEqual([...state.water], [0,0,0,0,.25,.25,.25,.25,.25,.25,.25,.25,0,0,0,0])
  state.wash(.5,3,4)
  assert.equal(state.water[15],.5)
  assert.equal(state.water[11],.25)
})

test('bubble trajectories follow the same pigment through overlapping eddies', () => {
  const anchors = new Float64Array([.45,.52,.57,.45,.2,.6,.81,.45])
  const centres = anchors.slice(), pigment = anchors.slice()
  for (const t of [0,5,14,27,83]) {
    advectFilm(centres, anchors, t, true)
    advectFilm(pigment, centres, t)
    for (let i=0;i<anchors.length;i++) assert.ok(Math.abs(anchors[i]-pigment[i])<1e-12)
  }
})

import { crestPaths } from '../src/living/crest.js'

test('a crest detours around a sill and leaves sealed hollows dry', () => {
  const h=new Float32Array(25)
  h[6]=h[7]=h[8]=h[17]=h[11]=h[13]=2
  const paths=crestPaths(h,5), seen=[]
  paths.start(1,2)
  paths.advance(2,i=>seen.push(i))
  assert.ok(!seen.includes(12))
  assert.ok(seen.indexOf(10)<seen.indexOf(22))
  assert.equal(new Set(seen).size,18)
  paths.start(3,1)
  paths.advance(1,i=>seen.push(i))
  assert.ok(seen.includes(12))
  assert.throws(()=>paths.start(1,0),RangeError)
})

test('entrained air travels with runoff and decays in a sealed pool', () => {
  const state=runoff(new Float32Array(25),5)
  state.fill(12,.08)
  state.step(.025)
  assert.ok(state.air[11]>0 && state.air[11]<=state.water[11])
  assert.ok(state.air.reduce((sum,d)=>sum+d)<.08)
  const h=new Float32Array(25).fill(1)
  h[12]=0
  const pool=runoff(h,5)
  pool.wash(.4)
  for(let i=0;i<600;i++) pool.step(1/60)
  assert.ok(pool.water[12]>.3)
  assert.ok(pool.air[12]<.6*pool.water[12])
})

test('shore contacts follow both triangular faces and include the far corner',()=>{
  const p=new BufferAttribute(new Float32Array(12),3)
  p.setY(1,1)
  p.setY(2,2)
  p.setY(3,6)
  const height=shoreSampler(p,1)
  assert.equal(height(-1.5,-1.5),.75)
  assert.equal(height(0,0),1.5)
  assert.equal(height(1.5,1.5),3.75)
  assert.equal(height(3,3),6)
  const small=shoreSampler(p,1,2)
  assert.equal(small(.5,.5),3.75)
})

import { ventWaves } from '../examples/vent-waves.js'

test('vent waves radiate symmetrically, damp and respect fixed time steps',()=>{
  const a=ventWaves(80,8), b=ventWaves(80,8)
  const centre=40*81+40
  a.pop(0,0,.02)
  b.pop(0,0,.02)
  a.advance(1/30)
  b.advance(1/60)
  b.advance(1/60)
  assert.deepEqual(a.height,b.height)
  assert.ok(a.height[centre-1]<0)
  assert.equal(a.height[centre-1],a.height[centre+81])
  const peak=Math.abs(a.height[centre])
  for(let i=0;i<240;i++) a.advance(1/60)
  assert.ok(a.height.every(v=>Math.abs(v)<peak*.01))
  assert.throws(()=>ventWaves(100,1),RangeError)
})

test('point washes address the local bed and ignore out-of-patch wave samples',()=>{
  const h=new Float32Array(25)
  h[8]=.125
  const state=runoff(h,5,4)
  state.washAt(1.1,-.9,.25)
  assert.equal(state.water[8],.125)
  assert.equal(state.air[8],.125)
  state.washAt(2,2,.5)
  state.washAt(-2,-2,.25)
  assert.equal(state.water[24],.5)
  assert.equal(state.water[0],.25)
  const before=state.water.slice()
  state.washAt(2.01,2,1)
  state.washAt(0,-2.01,1)
  state.washAt(1,-1,NaN)
  state.washAt(1,-1,.16)
  assert.deepEqual(state.water,before)
})
