import test from 'node:test'
import assert from 'node:assert/strict'
import { shoreField } from '../src/shore-field.js'

const texel=(field,i,j)=>field.data.subarray(4*(j*field.width+i),4*(j*field.width+i)+4)

test('A sloping bed stores metric signed distance and points toward deeper water',()=>{
  const f=shoreField({minX:-1,maxX:1,minZ:-1,maxZ:1,width:5,height:5,level:0,bed:x=>x,
    velocity:(_x,_z,out)=>{out.x=.4;out.z=0}});
  const exposed=texel(f,1,2),sheltered=shoreField({minX:-1,maxX:1,minZ:-1,maxZ:1,width:5,height:5,
    bed:x=>x,velocity:(_x,_z,out)=>{out.x=-.4;out.z=0}});
  assert.ok(Math.abs((exposed[0]-128)/127-.5)<.01);
  assert.ok(exposed[1]<128&&exposed[2]===128);
  assert.ok(exposed[3]>texel(sheltered,1,2)[3]);
});

test('Closed [z,x] stone contours create an island shoreline',()=>{
  const stone={contours:[[
    [-.25,-.25],[-.25,.25],[.25,.25],[.25,-.25]
  ]]};
  const f=shoreField({minX:-1,maxX:1,minZ:-1,maxZ:1,width:9,height:9,bed:()=>-2,obstacles:[stone]});
  assert.ok(texel(f,4,4)[0]<128,'stone interior is dry');
  assert.ok(texel(f,6,4)[0]>128,'water outside the island is wet');
  assert.ok(texel(f,6,4)[3]<32,'a quiet lee side has only a weak geometric source');
});

test('Anisotropic grids keep distance in metres and the water direction in world axes',()=>{
  const f=shoreField({minX:-3,maxX:3,minZ:-.6,maxZ:.9,width:4,height:4,bed:(_x,z)=>z});
  const near=texel(f,1,1);
  assert.ok(Math.abs((near[0]-128)/127-.1)<.01);
  assert.equal(near[1],128);
  assert.ok(near[2]<128);
});

test('Flat water needs no obstacles or velocity and validates the bed sampler',()=>{
  const f=shoreField({minX:0,maxX:2,minZ:0,maxZ:1,width:3,height:2,bed:()=>-1});
  assert.deepEqual([f.width,f.height,f.data.constructor],[3,2,Uint8Array]);
  for(let i=0;i<f.data.length;i+=4){assert.equal(f.data[i],255);assert.equal(f.data[i+3],0)}
  assert.throws(()=>shoreField({minX:0,maxX:1,minZ:0,maxZ:1,width:2,height:2}),RangeError);
});
