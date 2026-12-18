import test from 'node:test';
import assert from 'node:assert/strict';
import {createWaterSound,renderWaterSound} from '../src/sound.js';
import {waterDSP} from '../src/sound-dsp.js';

const rms=track=>Math.sqrt(track.reduce((sum,x)=>sum+x*x,0)/track.length);
const treble=track=>rms(track.map((x,i)=>i?x-track[i-1]:0))/rms(track);
const settings={duration:1.75,seed:901,sampleRate:32000,current:.37,rain:.45,wind:.25,gain:.81,pan:-.06};

test('one continuous stereo render matches uneven worklet blocks and unsorted cues',()=>{
  const events=[{time:1,current:.8,pan:.34},{time:813/32000,disturb:.59,pan:-.71}];
  const expected=renderWaterSound({...settings,events});
  const engine=waterDSP(settings.sampleRate,settings);
  const left=new Float32Array(expected[0].length),right=new Float32Array(left.length);
  let start=0;
  for(const end of [64,192,813,1071,32000,32001,left.length]){
    engine.process(left.subarray(start,end),right.subarray(start,end));
    if(end===813)engine.disturb(.59,-.71);
    if(end===32000)engine.set({current:.8,pan:.34});
    start=end;
  }
  assert.equal(left.length,56000);
  assert.deepEqual([left,right],expected);
  assert.deepEqual(renderWaterSound({...settings,events}),expected);
  assert.notDeepEqual(left,renderWaterSound({...settings,seed:902})[0]);
  assert.notDeepEqual(left,right);
  assert.equal(events[0].time,1);
});

test('near impact starts on cue, scatters at the selected bank and leaves ambience intact',()=>{
  const options={...settings,duration:3,rain:0};
  const time=.312,frame=Math.round(time*options.sampleRate);
  const base=renderWaterSound(options);
  const wet=renderWaterSound({...options,events:[{time,disturb:.77,pan:-1}]});
  const [left,right]=wet.map((track,ch)=>track.map((x,i)=>x-base[ch][i]));
  for(const difference of [left,right]){
    assert.equal(rms(difference.subarray(0,frame)),0);
    assert.ok(rms(difference.subarray(-16000))<1e-8);
  }
  assert.notEqual(left[frame],0);
  assert.ok(rms(left.subarray(frame,frame+3000))>4*rms(right.subarray(frame,frame+3000)));
  assert.ok(rms(right.subarray(frame+3500,frame+15300))>.0005);
});

test('rain, gravel current and wind carry distinct frequency distributions',()=>{
  const still={duration:2,current:0,wind:0,rain:0};
  const [calm]=renderWaterSound(still);
  const [wind]=renderWaterSound({...still,wind:1});
  const [gravel]=renderWaterSound({...still,current:1});
  const [rain]=renderWaterSound({...still,rain:1});
  assert.ok(rms(calm)>.002);
  for(const track of [wind,gravel,rain])assert.ok(rms(track)>rms(calm)*2);
  assert.ok(treble(rain)>treble(gravel)*1.25);
  assert.ok(treble(gravel)>treble(wind)*1.25);
});

test('sustained rain and many impacts are bounded at device and film sample rates',()=>{
  const events=Array.from({length:80},(_,i)=>({time:i*.005,disturb:2,pan:i%2?1:-1}));
  for(const sampleRate of [8000,44100,48000,96000,192000]){
    const stereo=renderWaterSound({duration:.5,sampleRate,events,gain:1,current:1,rain:1,wind:1});
    for(const track of stereo){
      assert.equal(track.length,sampleRate/2);
      assert.ok(track.every(x=>Math.abs(x)<1));
      assert.ok(rms(track)>.02);
    }
  }
});

test('mutes, pans and scene cuts obey the same smooth controls',()=>{
  const [left,right]=renderWaterSound({...settings,pan:1,events:[
    {time:.4,pan:-1},{time:1,gain:0}
  ]});
  assert.equal(rms(left.subarray(0,12800)),0);
  assert.ok(rms(right.subarray(0,12800))>.02);
  assert.ok(rms(left.subarray(28000,32000))>.02);
  assert.ok(rms(right.subarray(28000,32000))<.001);
  assert.ok(rms(left.subarray(32000,32128))>.001);
  assert.ok(rms(left.subarray(-8000))<1e-9);
  for(const track of renderWaterSound({...settings,gain:-1}))assert.equal(rms(track),0);
});

test('invalid inputs fail before rendering',async()=>{
  for(const bad of [{duration:0},{seed:.5},{gain:NaN},{sampleRate:100},{events:[{time:-1}]},
    {events:[{time:2}]},{events:[{time:.2,disturb:Infinity}]}]){
    assert.throws(()=>renderWaterSound({...settings,...bad}),RangeError);
  }
  await assert.rejects(createWaterSound({}),/AudioWorklet/);
});

test('worklet install retries, shares a context, and leaves the host alive',async t=>{
  const nodes=[];
  let installs=0;
  const context={
    state:'running',destination:{},
    audioWorklet:{async addModule(url){
      installs++;
      assert.equal(url,'/water.js');
      if(installs===1)throw new Error('module unavailable');
    }}
  };
  const original=Object.getOwnPropertyDescriptor(globalThis,'AudioWorkletNode');
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'AudioWorkletNode',original);
    else delete globalThis.AudioWorkletNode;
  });
  globalThis.AudioWorkletNode=class{
    constructor(host,name,options){
      assert.equal(host,context);
      assert.deepEqual(options.outputChannelCount,[2]);
      this.messages=[];
      this.port={postMessage:m=>this.messages.push(m),close:()=>{this.closed=true}};
      nodes.push(this);
    }
    connect(destination){this.output=destination}
    disconnect(){this.output=null}
  };
  const start=()=>createWaterSound(context,{moduleURL:'/water.js',rain:.5});
  await assert.rejects(start(),/unavailable/);
  const [a,b]=await Promise.all([start(),start()]);
  assert.equal(installs,2);
  assert.equal(nodes[0].output,context.destination);
  a.set({rain:.5});a.set({rain:2});a.disturb(.53,-.42);
  a.dispose();a.dispose();a.set({gain:1});a.disturb();
  assert.deepEqual(nodes[0].messages,[
    {set:{rain:1}},{strength:.53,pan:-.42},{stop:true,fade:true}
  ]);
  nodes[0].port.onmessage({data:'stopped'});
  assert.ok(nodes[0].closed&&!nodes[0].output);
  assert.equal(nodes[1].output,context.destination);
  context.state='suspended';
  b.dispose();
  assert.ok(nodes[1].closed&&!nodes[1].output);
  assert.equal(context.state,'suspended');
});

test('passing below the surface rolls off the treble without restarting the ambience',()=>{
  const [air]=renderWaterSound(settings);
  const [dive]=renderWaterSound({...settings,submerged:1});
  assert.ok(treble(dive)<.38*treble(air));
  assert.ok(rms(dive)>.16*rms(air));
  const [transit]=renderWaterSound({...settings,events:[{time:.53,submerged:1},{time:1.04,submerged:0}]});
  assert.deepEqual(transit.slice(0,16000),air.slice(0,16000));
  assert.ok(treble(transit.slice(22000,30000))<.4*treble(air.slice(22000,30000)));
  assert.ok(Math.abs(rms(transit.slice(-4000))/rms(air.slice(-4000))-1)<.01);
});
