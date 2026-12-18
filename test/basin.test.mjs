import test from 'node:test';
import assert from 'node:assert/strict';
import {basinChart} from '../src/basin.js';
import {liftWeight,lift} from '../src/surface.js';
import {solveShoaling} from '../src/shoaling.js';

test('Shoaling converges continuously with depth for both pond bands and longer waves',()=>{
  for(const period of [4.6,5.82,26.4,65,100,200]){
    const reference=2*Math.PI/period;
    for(const depth of [.06,.65,2.4,5.3,15.999,16.001,25,90,128,400,1e4]){
      const {k,gain}=solveShoaling(depth,reference),t=Math.tanh(k*depth);
      assert(Math.abs(k*t/reference-1)<1e-10);
      assert(Math.abs((t+k*depth*(1-t*t))*gain**2-1)<1e-10);
    }
  }
});

test('Shoaling rejects invalid physical inputs',()=>{
  for(const args of [[0,1],[1,0],[-1,1],[1,NaN],[Infinity,1]]){
    assert.throws(()=>solveShoaling(...args),RangeError);
  }
});

const extent={minX:-30,maxX:30,minZ:0,maxZ:80,cell:.36};
const open=(x,z)=>z<0?-1:3;
const island=(x,z)=>Math.hypot(x,z-28)<6?-1:open(x,z);

test('incoming plane has zero delay in deep water, bounded scratch grid',()=>{
  const sea=basinChart({...extent,maxX:490,depthAt:()=>18});
  assert.ok(sea.stats.nx<=256&&sea.stats.nz<=256&&sea.stats.change<1e-6);
  for(let z=12;z<80;z+=.73){
    const [delay,fetch]=sea.sample(21,z,[]);
    assert.ok(delay>=0&&delay<1e-7&&fetch>=0&&fetch<=1);
  }
  assert.throws(()=>basinChart({...extent,depthAt:()=>NaN}),RangeError);
  assert.throws(()=>basinChart({...extent,cell:0,depthAt:open}),RangeError);
});

test('sampling clamps to its bounds and keeps shoreline exposure at zero',()=>{
  const sea=basinChart({...extent,depthAt:island});
  assert.deepEqual(sea.sample(-1e6,-1e6,[]),sea.sample(extent.minX,extent.minZ,[]));
  const scratch=[-1,-1];
  assert.equal(sea.sample(0,28,scratch),scratch);
  assert.deepEqual(scratch,[0,0]);
  assert.throws(()=>sea.sample(NaN,1,[]),RangeError);
  assert.throws(()=>basinChart({...extent,recovery:0,depthAt:open}),RangeError);
});

test('shelter behind an island recovers across open water',()=>{
  const sea=basinChart({...extent,depthAt:open});
  const lake=basinChart({...extent,depthAt:island});
  assert.ok(sea.sample(0,35,[])[1]>.95);
  assert.equal(lake.sample(0,28,[])[1],0);
  assert.ok(lake.sample(0,35,[])[1]<.04);
  assert.ok(lake.sample(0,43,[])[1]<lake.sample(0,50,[])[1]);
  assert.ok(lake.sample(0,73,[])[1]>.9);
  const displaced=basinChart({...extent,minX:140,maxX:200,minZ:307,maxZ:387,
    depthAt:(x,z)=>island(x-170,z-307)});
  for(const z of [1,24,28,34,41,57,79]){
    const a=lake.sample(0,z,[]),b=displaced.sample(170,z+307,[]);
    assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.001);
  }
});

test('shallow bed increases wave number without a phase seam',()=>{
  const lake=basinChart({...extent,depthAt:(x,z)=>z>40?.38:open(x,z)});
  const phase=z=>lake.sample(0,z,[])[0];
  assert.ok(phase(38)<.04);
  assert.ok(phase(50)-phase(44)>2.5);
  for(let z=34;z<46;z+=.04)assert.ok(Math.abs(phase(z+.04)-phase(z))<.04);
});

test('shoreline is pinned, tree and upwind shelter are independent',()=>{
  const open=liftWeight(5,1,1,0);
  assert.equal(liftWeight(0,3,1,0),0);
  assert.ok(liftWeight(5,1,.04,0)<open);
  assert.ok(liftWeight(5,1,1,1)<open);
  assert.ok(liftWeight(5,3,1,0)>open);
  assert.equal(lift(5,8,7.3,1,open),.045);
  assert.equal(lift(5,8,7.3,-1,open),-.045);
});
