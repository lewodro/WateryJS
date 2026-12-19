import { strict as assert } from 'node:assert'
import test from 'node:test'
import { createThicket } from '../src/index.js'

const box={minX:-4,maxX:4,minZ:-3,maxZ:3,columns:65,rows:49}
// A block of piles, 1.6 m deep and 2 m wide.
const stems=[]
for(let x=-.8;x<=.8;x+=.2)for(let z=-1;z<=1;z+=.2)stems.push({x,z,radius:.03})

test('An empty belt leaves the stream and the waves alone',()=>{
  const open=createThicket({...box,current:[.2,-.1]}),v=open.velocity(.7,-1.1)
  assert.ok(Math.abs(v.x-.2)<1e-4&&Math.abs(v.z+.1)<1e-4)
  assert.equal(open.density(0,0),0)
  assert.ok(Math.abs(open.transmission(3,0)-1)<1e-6)
})

test('Waves lose height like 1/(1+bx) and recover nowhere on the way',()=>{
  const belt=createThicket({...box,stems,loss:1})
  let last=1
  for(let x=-3;x<=1.2;x+=.2){
    const h=belt.transmission(x,0)
    assert.ok(h<=last+1e-6)
    last=h
  }
  assert.ok(belt.transmission(-3,0)>.99)
  // Nine rows of .06 m on .2 m spacing: 2.7 m of width per metre of crest.
  assert.ok(Math.abs(last-1/3.7)<.05,String(last))
  assert.ok(belt.transmission(1.2,2.8)>.8)
})

test('The stream spreads around a cluster without losing water',()=>{
  const belt=createThicket({...box,stems,current:[.3,0]}),v={}
  // Discharge through the four sides of a box around half of the cluster.
  const side=(at,key)=>{let q=0;for(let i=0;i<80;i++)q+=at(-1+(i+.5)/40)[key]/40;return q}
  assert.ok(belt.velocity(0,0,v).x<.24)
  assert.ok(belt.velocity(0,1.9,v).x>.31)
  const into=side(s=>belt.velocity(-1.5,s,v),'x'),out=side(s=>belt.velocity(.5,s,v),'x')
  const sides=side(s=>belt.velocity(s-.5,1,v),'z')-side(s=>belt.velocity(s-.5,-1,v),'z')
  assert.ok(Math.abs(into-out-sides)<.015*into,[into,out,sides].join(' '))
})

test('Stems outside the grid and broken input',()=>{
  assert.doesNotThrow(()=>createThicket({...box,stems:[{x:40,z:0,radius:.1}]}))
  assert.throws(()=>createThicket({...box,stems:[{x:0,z:0}]}),RangeError)
  assert.throws(()=>createThicket({...box,waves:[0,0]}),RangeError)
})
