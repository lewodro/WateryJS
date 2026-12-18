import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry, Euler, Matrix4, Quaternion, Vector3} from 'three';
import {bakeReach, stoneSection} from '../src/reach.js';

function bounds(section){
  const points=section.contours.flat();
  return {
    minS:Math.min(...points.map(p=>p[0])),maxS:Math.max(...points.map(p=>p[0])),
    minY:Math.min(...points.map(p=>p[1])),maxY:Math.max(...points.map(p=>p[1]))
  };
}

test('stoneSection slices the transformed world mesh into downstream and cross-stream coordinates',()=>{
  const geometry=new BoxGeometry(2,2,4),position=geometry.attributes.position.array,index=geometry.index.array;
  const matrix=new Matrix4().compose(new Vector3(5,0,7),new Quaternion().setFromEuler(new Euler(0,Math.PI/2,0)),new Vector3(1,1,1));
  const section=stoneSection(position,index,matrix.elements,0);
  assert.ok(section);
  assert.deepEqual(bounds(section),{minS:6,maxS:8,minY:3,maxY:7});
  assert.equal(section.resistance,1);
  assert.equal(stoneSection(position,index,matrix.elements,2),null);
  geometry.dispose();
});

test('real stone outline splits discharge and leaves a narrow decaying foam and eddy wake',()=>{
  const geometry=new BoxGeometry(2,2,4),position=geometry.attributes.position.array,index=geometry.index.array;
  const matrix=new Matrix4().compose(new Vector3(0,0,0),new Quaternion().setFromEuler(new Euler(0,Math.PI/2,0)),new Vector3(.35,.35,.35));
  const obstacle=stoneSection(position,index,matrix.elements,0);
  const sections=[-5,8].map(s=>({s,halfWidth:3,depth:.5}));
  const input={sections,obstacles:[obstacle],columns:61,maxStep:.3,speed:.4};
  const f=bakeReach(input),again=bakeReach(input),clear=bakeReach({...input,obstacles:[]});
  const row=s=>f.station.findIndex(v=>v>=s),at=(s,i=30)=>row(s)*f.columns+i;
  assert.ok(f.open&&f.flow>0);
  assert.equal(f.depth[at(0)],0);
  assert.ok(f.along[at(-.5,20)]>0&&f.along[at(-.5,40)]>0,'water passes on both sides');
  assert.ok(f.across[at(.25,20)]*f.across[at(.25,40)]<0,'wake curls in opposite directions');
  assert.ok(f.foam[at(1)]>0&&f.foam[at(1)]<=1);
  assert.ok(f.foam[at(1)]>f.foam[at(6)]);
  assert.equal(f.foam[at(-1)],0);
  assert.ok(f.foam.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.deepEqual(f,again);
  assert.equal(clear.foam.reduce((sum,v)=>sum+v,0),0);
  for(let j=0;j<f.rows;j++){
    let discharge=0;
    for(let i=0;i<f.columns;i++){
      const k=j*f.columns+i;
      discharge+=f.depth[k]*f.along[k]*2*f.half[j]/f.columns;
      assert.ok(Math.abs(f.across[k])<=f.along[k]+1e-6);
    }
    assert.ok(Math.abs(discharge-f.flow)<1e-6);
  }
  geometry.dispose();
});

test('malformed mesh inputs fail with a useful range error',()=>{
  assert.throws(()=>stoneSection([0,0,0],[0,1,9],new Matrix4().elements,0),RangeError);
  assert.throws(()=>stoneSection([0,0,0,1,0,0,0,1,0],[0,1,2],new Matrix4().elements,NaN),RangeError);
});
