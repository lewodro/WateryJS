import test from 'node:test'
import assert from 'node:assert/strict'
import {plan} from '../tools/film/render.mjs'

test('film render reuses the stable exports by default',()=>{
  const {steps,impact}=plan([])
  assert.equal(steps.length,1)
  assert.equal(impact,'.barrel-cache/impact16-stable')
  assert.deepEqual(steps[0].slice(-6),['.barrel-cache/film15','tube','50','50','.barrel-cache/png20/tube','96'])
})
test('film build keeps full simulation history for short shots',()=>{
  const args=['headland','52','57','8']
  const {steps}=plan([...args,'build'])
  assert.deepEqual(steps.slice(1),plan([...args,'export']).steps)
  assert.deepEqual(steps[0].slice(-4),['14','6138','80','16'])
  assert.deepEqual(steps[2].slice(-2),['32','79'])
  assert.deepEqual(steps[3].slice(-3),['32','79','8000000'])
  for(const invalid of [['bad'],['tube','56','52'],['tube','80'],[...args,'bad']])
    assert.throws(()=>plan(invalid))
})

import {interpolate} from '../tools/film/subframe.mjs'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('fractional tube has a separate sequence and rejects submerged frames',()=>{
  const {steps,slow}=plan(['tube','56','58','96','--slow=4'])
  assert.equal(slow,'4')
  assert.equal(steps[0].at(-2),'.barrel-cache/png20/tube-x4')
  assert.throws(()=>plan(['tube','41']),/lens/)
  assert.throws(()=>plan(['headland','56','58','96','--slow=4']))
})
test('raw marker rows survive a crossing with exact endpoints and monotone motion',t=>{
  const dir=mkdtempSync(join(tmpdir(),'watery-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const a=new Float32Array([0,2,0,1,0,0,4,0,0,-1,0,0])
  const b=new Float32Array([4,2,0,1,0,0,0,0,0,-1,0,0])
  writeFileSync(join(dir,'56.raw'),a)
  writeFileSync(join(dir,'57.raw'),b)
  for(let i=0;i<=4;i++)interpolate(dir,56+i/4)(p=>{
    assert.equal(p[0],i)
    assert.equal(p[6],4-i)
    assert.equal(p[1],2)
    if(i===0||i===4)assert.deepEqual(p,i?b:a)
  })
})
