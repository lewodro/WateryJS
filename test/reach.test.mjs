import test from 'node:test';
import assert from 'node:assert/strict';
import {bakeReach} from '../src/reach.js';

const sections=[[0,2,.22],[4,2,.22],[8,1,0],[10,1,0],[14,2,-.3],[18,2,0],[26,2,0]]
  .map(([s,halfWidth,bend])=>({s,halfWidth,bend,depth:.4}));
const testReach={sections,obstacles:[{s:18,y:0,radius:.35}],speed:.52,columns:33,maxStep:.15};
const row=(f,s)=>f.station.findIndex(t=>t>=s);
const at=(f,s,i=16)=>row(f,s)*f.columns+i;
function conserved(f){
  for(let j=0;j<f.rows;j++){
    let flow=0;
    for(let i=0;i<f.columns;i++){
      const k=j*f.columns+i;
      assert.ok(Number.isFinite(f.across[k])&&Math.abs(f.across[k])<=f.along[k]);
      if(!f.depth[k])assert.equal(Math.abs(f.along[k])+Math.abs(f.across[k]),0);
      flow+=f.depth[k]*f.along[k]*2*f.half[j]/f.columns;
    }
    assert.ok(Math.abs(flow-f.flow)<1e-6,'flux at '+f.station[j]);
    if(j&&f.flow>0)assert.ok(f.travel[j]>f.travel[j-1]);
  }
}

test('S-bend, constriction and pier conserve discharge at every wet section',()=>{
  const f=bakeReach(testReach),u=f.along,v=f.across;
  assert.ok(f.open);
  assert.ok(Math.abs(f.flow-4*.4*.52)<1e-12);
  conserved(f);
  assert.ok(u[at(f,0,26)]>u[at(f,0,6)]&&u[at(f,14,26)]<u[at(f,14,6)]);
  assert.ok(u[at(f,0,0)]<.12*u[at(f,0)]);
  assert.ok(u[at(f,8)]>1.95*u[at(f,0)]);
  assert.ok(v[at(f,5,6)]>0&&v[at(f,5,26)]<0);
  assert.ok(v[at(f,12,6)]<0&&v[at(f,12,26)]>0);
  assert.ok(Math.abs(f.travel[row(f,10)]-f.travel[row(f,8)]-1)<1e-6);
  assert.equal(f.depth[at(f,18)],0);
  assert.ok(v[at(f,17.4,13)]<0&&v[at(f,17.4,19)]>0);
  assert.ok(u[at(f,18.75)]<.4*u[at(f,18.75,26)]);
  assert.ok(Math.abs(u[at(f,26)]-u[at(f,0)])<1e-6);
  assert.deepEqual(f,bakeReach(testReach));
});

test('dry bank, shallow bed and permeable obstruction preserve a custom flow',()=>{
  const f=bakeReach({...testReach,discharge:.3,
    depthAt:(_s,y,w,h)=>y/w<-.85?-.02:Math.max(.00001,h*(1-y/w)),
    obstacles:[{s:18,y:0,radius:.35,resistance:.55}]});
  assert.equal(f.flow,.3);
  assert.equal(f.along[at(f,0,1)],0);
  assert.ok(f.along[at(f,18)]>0&&f.along[at(f,18)]<f.along[at(f,26)]);
  conserved(f);
});

test('a short pier between stations refines its own interval without changing discharge',()=>{
  const clear=bakeReach({sections,maxStep:.5});
  const fine=bakeReach({sections,maxStep:.5,obstacles:[{s:8.25,y:0,radius:.08}]});
  assert.equal(fine.flow,clear.flow);
  assert.equal(fine.first[2],clear.first[2]);
  assert.ok(fine.first[3]>clear.first[3]);
  assert.equal(fine.along[at(fine,8.25,10)],0);
  conserved(fine);
});

test('retain centimetre sections and nonzero origins, stop at a blocked cross section',()=>{
  const short=[30,30.01,30.02,30.03,34].map(s=>({s,halfWidth:.04,depth:.018}));
  const f=bakeReach({sections:short});
  for(const [k,{s}] of short.entries())assert.equal(f.station[f.first[k]],s);
  assert.ok(Math.abs(f.travel.at(-1)-4)<1e-6);
  conserved(f);
  for(const options of [{depthAt:s=>s===30.01?0:.1},{obstacles:[{s:30.02,y:0,radius:.16}]}]){
    const shut=bakeReach({sections:short,...options});
    assert.equal(shut.open,false);
    assert.equal(shut.flow,0);
    conserved(shut);
  }
  const still=bakeReach({sections:short,discharge:0});
  assert.ok(still.open&&still.flow===0);
  conserved(still);
});

test('malformed and excessive bakes fail before texture creation',()=>{
  for(const options of [{sections:[]},{sections:[sections[1],sections[0]]},
    {columns:2},{maxStep:0},{maxStep:.0002},{discharge:-1},{depthAt:()=>NaN},
    {obstacles:[{s:2,y:1,radius:0}]}]){
    assert.throws(()=>bakeReach({sections,...options}),RangeError);
  }
});
