import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {waves,ripples,waterBands,waveEncoding,waveLayout,prepareSpectra,makeSpectrum,bakeWaveAtlasCPU,bakeWaterCPU} from '../src/spectrum.js';
import {bakeWaveAtlas,bakeWaveAtlasGPU} from '../src/wave-compute.js';

const settings=()=>[{...ripples,n:16,frames:1},{...waves,n:16,frames:11},{...ripples,n:16,frames:5}];
const hash=data=>createHash('sha256').update(data).digest('hex');

test('default two-band output retains the original byte layout and all pre-port samples',()=>{
  const values=bakeWaveAtlasCPU(undefined,1);
  assert.deepEqual(waveLayout(waterBands,1),{n:128,starts:[0,96],frames:192,layers:193,layerBytes:65536,bytes:12648448});
  assert.equal(hash(values),'4e349ab9dea00e712d4e39b861cf5f78dda7482086f4d4b60bec2215907c4a30');
  assert.ok(values.subarray(192*65536).every(x=>x===0));
  assert.ok(Object.isFrozen(waterBands)&&Object.isFrozen(waves)&&Object.isFrozen(waveEncoding));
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
