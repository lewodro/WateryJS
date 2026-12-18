import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {depressionStorage,filledDepth,triangleStorage} from '../src/drainage.js';

// Independent relaxation over the actual triangle edges. Every point
// starts with a closed outlet. Open just the perimeter, then look for
// improving paths without relying on the heap or on traversal order.
function outlet(z,w){
  const n=z.length;
  const best=z.map((h,i)=>i<w||i>=n-w||i%w===0||i%w===w-1?h:Infinity);
  let progress=true;
  function relax(a,b){
    const value=Math.max(z[a],best[b]);
    if(value<best[a]){best[a]=value;progress=true;}
  }
  function triangle(a,b,c){
    for(const i of [a,b,c])for(const j of [a,b,c])if(i!==j)relax(i,j);
  }
  while(progress){
    progress=false;
    for(let i=0;i<n-w;i++)if(i%w<w-1){
      triangle(i,i+1,i+w);
      triangle(i+1,i+w+1,i+w);
    }
  }
  return best.map((h,i)=>h-z[i]);
}

test('drains along the real mesh diagonal, not through the other corner',()=>{
  const spill=corner=>{
    const z=[8,8,8,8,1,8,8,8,8];z[corner]=0;
    return depressionStorage(z,3)[4];
  };
  assert.equal(spill(0),7);assert.equal(spill(2),0);
  assert.equal(spill(6),0);assert.equal(spill(8),7);
  assert.throws(()=>depressionStorage([1,2,3],2));
  assert.throws(()=>depressionStorage([1,2,3,NaN],2));
});
test('all escape heights agree with independent paths through the triangles',()=>{
  let seed=247913;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>21)-1024;
  for(const w of [2,3,6,9,23])for(const rows of [2,3,9,16,24])for(let i=0;i<9;i++){
    const ramp=Array.from({length:rows*w},(_,j)=>Math.floor(j/w)*rampSign(i)-.03*(j%w));
    assert.deepEqual([...depressionStorage(ramp,w)],Array(ramp.length).fill(0));
    const z=ramp.map(v=>v*.002+Math.floor(random()/5)*.0001);
    assert.deepEqual([...depressionStorage(z,w)],outlet(z,w));
  }
  function rampSign(i){return i%2?1:-1;}
});
test('a water plane cuts through a sloping triangle before the high dry vertex',()=>{
  const bed=(x,y,z)=>triangleStorage(.01,.02,0,13.99,13.98,14.03,x,y,z);
  assert.ok(Math.abs(bed(.5,.4,.1)-.010)<1e-10);
  assert.equal(bed(.2,.3,.5),0);
  assert.equal(bed(0,0,1),0);
  assert.equal(triangleStorage(0,0,0,-1,-2,-3,.4,.5,.1),0);
  assert.ok(Math.abs(triangleStorage(.01,0,0,-.01,.03,0,.7,.1,.2)-.004)<1e-12);
});
test('dry surfaces, uptake in loess and progressive wetting',()=>{
  for(const sealed of [false,true]){
    assert.equal(filledDepth(.021,0,sealed),0);
    assert.equal(filledDepth(0,1,sealed),0);
    for(const height of [.001,.005,.01,.03]){
      let previous=0;
      for(let i=0;i<=100;i++){
        const d=filledDepth(height,i*.01,sealed);
        assert.ok(d>=previous&&d<=height);
        previous=d;
      }
    }
  }
  assert.equal(filledDepth(.001,1,false),0);
  assert.ok(filledDepth(.001,1,true)>0);
});
