import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {waves,ripples,waterBands,detailedBands,waveEncoding,waveLayout,prepareSpectra,makeSpectrum,bakeWaveAtlasCPU,bakeWaterCPU} from '../src/spectrum.js';
import {bakeWaveAtlas,bakeWaveAtlasGPU} from '../src/wave-compute.js';

const settings=()=>[{...ripples,n:16,frames:1},{...waves,n:16,frames:11},{...ripples,n:16,frames:5}];
const hash=data=>createHash('sha256').update(data).digest('hex');

test('default two-band output retains the host layout and reproduces the 0.7 reference atlas',()=>{
  const values=bakeWaveAtlasCPU(undefined,1);
  assert.deepEqual(waveLayout(waterBands,1),{n:128,starts:[0,96],frames:192,layers:193,layerBytes:65536,bytes:12648448});
  assert.equal(hash(values),'ff6db96f9d667d47e56a4ae6ef8be4d28a4e008eee9a881f05c5ffb2f94316d2');
  assert.ok(values.subarray(192*65536).every(x=>x===0));
  assert.ok(Object.isFrozen(waterBands)&&Object.isFrozen(waves)&&Object.isFrozen(waveEncoding));
});

test('wind reversal mirrors travelling modes without locking opposite phases',()=>{
  const bands=detailedBands.map(b=>({...b,n:64}));
  const forward=prepareSpectra(bands,{seed:6138});
  const reverse=prepareSpectra(bands,{seed:6138,reverseWind:true});
  for(const [j,{n,length}] of bands.entries()){
    const a=forward[j],b=reverse[j];
    let power=0,moment=0,locked=0;
    for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      const i=4*(z*n+x),opposite=4*(((n-z)%n)*n+(n-x)%n);
      assert.equal(a[i],b[opposite]);
      assert.equal(a[i+1],b[opposite+1]);
      assert.equal(a[i+2],b[opposite+2]);
      const kx=x>=n/2?x-n:x,kz=z>=n/2?z-n:z;
      const k=2*Math.PI*Math.hypot(kx,kz)/length;
      const energy=.5*k*k*(a[i]**2+a[i+1]**2);
      if(!energy)continue;
      power+=energy;
      moment+=kz*energy;
      const d=Math.atan2(a[i+1],a[i])-Math.atan2(a[opposite+1],a[opposite]);
      if(Math.abs(d)<1e-5)locked++;
    }
    assert.ok(moment>0 && locked<4);
    assert.ok(Math.abs(Math.sqrt(power)-[.091,.058,.156][j])<1e-6);
  }
});

test('resizing preserves height amplitudes, changes dispersion and accepts authored seed pairs',()=>{
  const spec={...ripples,n:16};
  const [a,b]=prepareSpectra([spec,{...spec,length:spec.length/2}]);
  const data=new Float32Array(4*spec.n**2);
  data.set([.03,-.01,-.02,.04],4);
  const custom=makeSpectrum(spec,data);
  assert.deepEqual(custom.slice(4,6),data.slice(6,8));
  assert.ok(b[6]>a[6]);
  for(let i=0;i<a.length;i+=4){
    assert.equal(a[i],b[i]);
    assert.equal(a[i+1],b[i+1]);
  }
});

test('fine irradiance stays mobile with unit mean and headroom for bright folds',()=>{
  const band=detailedBands[2], [field]=prepareSpectra([band],{seed:6138});
  const pixels=bakeWaterCPU(field,band);
  let total=0,clipped=0,motion=0;
  for(let i=3;i<pixels.length;i+=4){
    const v=pixels[i];
    total+=v;
    if(v===0||v===255)clipped++;
    motion+=Math.abs(v-pixels[(i+4*band.n**2)%pixels.length]);
  }
  const count=pixels.length/4;
  assert.ok(Math.abs(total/count-waveEncoding.light)<.05);
  assert.ok(clipped/count<.001);
  assert.ok(motion/count>5 && motion/count<21);
});

test('one harmonic propagates through a periodic wrap with the centred physical gradient',()=>{
  const n=16,band={...waves,n,length:4,frames:n,focus:0};
  const field=new Float32Array(4*n*n);
  field[4]=.03;field[6]=1;
  const pixels=bakeWaterCPU(field,band);
  const k=2*Math.PI/n;
  for(let f=0;f<n;f++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(x+n*(y+n*f)),a=k*(x-f);
    const height=field[4]*Math.cos(a);
    const slope=-field[4]*Math.sin(a)*Math.sin(k)*n/band.length;
    assert.equal(pixels[i],Math.round(128+slope*waveEncoding.slope));
    assert.equal(pixels[i+1],128);
    assert.equal(pixels[i+2],Math.round(128+height*band.heightScale));
    assert.equal(pixels[i+3],waveEncoding.light);
  }
});

test('variable frame counts and reordered channels use consecutive, disjoint slices',async()=>{
  const bands=settings(),progress=[];
  const job=bakeWaveAtlas({bands,extraLayers:2,seed:419,backend:'cpu',onProgress:(f,n)=>progress.push([f,n])});
  const {data,layout,backend}=await job;
  assert.equal(backend,'cpu');
  assert.deepEqual(layout,{n:16,starts:[0,1,12],frames:17,layers:19,layerBytes:1024,bytes:19456});
  assert.deepEqual(progress,Array.from({length:17},(_,i)=>[i+1,17]));
  const fields=prepareSpectra(bands,{seed:419});
  for(const [i,s]of bands.entries()){
    const start=layout.starts[i]*layout.layerBytes;
    const expected=bakeWaterCPU(fields[i],s);
    assert.deepEqual(data.subarray(start,start+expected.length),expected);
  }
  assert.ok(data.subarray(17*1024).every(x=>x===0));
  assert.deepEqual(data,(await bakeWaveAtlas({bands,spectra:fields,backend:'cpu',extraLayers:2})).data);
});

test('phase seeds are repeatable, order independent and preserve spectral power',()=>{
  const bands=settings(),fields=prepareSpectra(bands,{seed:9427}),initial=prepareSpectra(bands);
  assert.deepEqual(fields[0],fields[2]);
  assert.deepEqual(fields[1],prepareSpectra([bands[1]],{seed:9427})[0]);
  assert.deepEqual(initial[1],makeSpectrum(bands[1]));
  assert.notDeepEqual(fields[1],initial[1]);
  assert.notDeepEqual(initial,prepareSpectra(bands,{reverseWind:true}));
  for(const [j,a]of fields.entries())for(let i=0;i<a.length;i+=4){
    const b=initial[j];
    assert.equal(a[i+2],b[i+2]);
    assert.ok(Math.abs(Math.hypot(a[i],a[i+1])-Math.hypot(b[i],b[i+1]))<1e-7);
  }
});

test('reject invalid layouts and spectra before invoking the device',async()=>{
  const bands=settings(),fields=prepareSpectra(bands);
  let requests=0;
  const gpu={requestAdapter(){requests++}};
  for(const spec of [{n:24},{frames:0},{frames:2.5},{length:0},{focus:-1},{heightScale:NaN},{period:0},{band:3}]){
    await assert.rejects(bakeWaveAtlas({gpu,bands:[{...waves,...spec}]}),RangeError);
  }
  assert.throws(()=>waveLayout([]),RangeError);
  assert.throws(()=>waveLayout([waves,...bands]),RangeError);
  assert.throws(()=>waveLayout(bands,-1),RangeError);
  assert.throws(()=>waveLayout(bands,2**32),RangeError);
  assert.throws(()=>prepareSpectra(bands,{seed:-1}),RangeError);
  assert.throws(()=>makeSpectrum({...bands[0],period:1e30}),RangeError);
  assert.throws(()=>makeSpectrum(bands[0],new Float32Array(4*16*16).fill(Infinity)),RangeError);
  assert.throws(()=>bakeWaveAtlasCPU([fields[0]],0,bands),RangeError);
  await assert.rejects(bakeWaveAtlas({gpu,bands,backend:'none'}),RangeError);
  fields[0][2]=.5;
  await assert.rejects(bakeWaveAtlas({gpu,bands,spectra:fields}),RangeError);
  assert.equal(requests,0);
});

test('automatic fallback retains the requested seed, metadata and custom layout',async()=>{
  const bands=settings(),expected=await bakeWaveAtlas({bands,backend:'cpu',seed:543});
  assert.equal(await bakeWaveAtlasGPU(prepareSpectra(bands),bands,null,0,{gpu:null}),null);
  const gpu={requestAdapter(){throw Error('offline')}};
  await assert.rejects(bakeWaveAtlas({bands,backend:'webgpu',gpu}),/offline/);
  const recovered=await bakeWaveAtlas({bands,gpu,seed:543});
  assert.equal(recovered.issue,'offline');
  assert.deepEqual(recovered.data,expected.data);
  const pending=bakeWaveAtlas({bands,seed:543,gpu:{requestAdapter:async()=>null}});
  bands[0].frames=900;
  const late=await pending;
  assert.deepEqual(late.data,expected.data);
  assert.deepEqual(late.bands,expected.bands);
});

test('abort and observer errors terminate a bake without retrying',async()=>{
  const bands=settings(),control=new AbortController(),reason=Error('cancelled');
  let visits=0;
  await assert.rejects(bakeWaveAtlas({bands,backend:'cpu',signal:control.signal,onProgress(){
    if(++visits===3)control.abort(reason);
  }}),e=>e===reason);
  assert.equal(visits,3);
  await assert.rejects(bakeWaveAtlas({bands,signal:control.signal}),e=>e===reason);
  await assert.rejects(bakeWaveAtlas({bands,backend:'cpu',onProgress(){throw reason}}),e=>e===reason);
});
