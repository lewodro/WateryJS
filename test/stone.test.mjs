import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {Euler,InstancedBufferAttribute,Matrix4,Quaternion,Triangle,Vector3} from 'three';
import {cobbleShape,cobbleForm,cobblePlaneWriter,shadeCobble} from '../src/stone.js';

test('tilted wet line in instance coordinates works with any up vector and nonuniform scale',()=>{
  const normal=new Vector3(.26,.41,.82).normalize();
  const distance=point=>normal.dot(point)-.21;
  const write=cobblePlaneWriter(distance);
  const a=new InstancedBufferAttribute(new Float32Array(4*11),4);
  const m=new Matrix4(),q=new Quaternion();
  for(let i=0;i<11;i++){
    q.setFromEuler(new Euler(i,.7*i,.41*i));
    m.compose(new Vector3(.021*i,.08,-.013*i),q,new Vector3(.021+i*.037,.141,.32));
    write(m,a,i);
    const n=new Vector3().fromBufferAttribute(a,i);
    for(let k=0;k<29;k++){
      const local=new Vector3(Math.sin(k),Math.cos(k),Math.cos(k*3.1)).normalize();
      const wet=n.dot(local)+a.getW(i);
      assert.ok(Math.abs(wet-distance(local.applyMatrix4(m)))<1e-7);
    }
  }
  assert.throws(()=>cobblePlaneWriter(()=>NaN)(m,a,0),RangeError);
  assert.throws(()=>cobblePlaneWriter(()=>1)(m,a,0),RangeError);
});

test('the upright stone adapter still accepts the two-component level',()=>{
  for(const plane of [false,true]){
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:''};
    shadeCobble(shader,{uniforms:{}},plane?{plane}:undefined);
    assert.ok(shader.vertexShader.includes('attribute vec'+(plane?4:2)+' cobbleLevel'));
  }
});

test('bank variants remain reproducible across camera cuts',()=>{
  const keys=Array.from({length:29},(_,i)=>'brook-'+i+'--8');
  assert.equal(new Set(keys.map(cobbleForm)).size,4);
  assert.deepEqual(keys.map(cobbleForm),[...keys].reverse().map(cobbleForm).reverse());
});

for(let i=0;i<4;i++)test('sealed submerged boulder '+i,()=>{
  const g=cobbleShape(i);
  const position=g.attributes.position;
  const half=new Set(),tri=new Triangle(),centre=new Vector3(),face=new Vector3();
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.y<-.91);
  assert.ok(g.boundingBox.max.y<.94&&g.boundingBox.max.y>.69);
  assert.ok(g.index.count<=1500);
  for(let j=0;j<position.count;j++){
    const p=centre.fromBufferAttribute(position,j);
    assert.ok(Math.hypot(p.x,p.z)<1.065,'outside plant exclusion rim');
    assert.ok(Math.abs(face.fromBufferAttribute(g.attributes.normal,j).length()-1)<1e-5);
  }
  for(let j=0;j<g.index.count;j+=3){
    const [a,b,c]=g.index.array.subarray(j,j+3);
    tri.setFromAttributeAndIndices(position,a,b,c);
    tri.getNormal(face);
    assert.ok(face.dot(tri.getMidpoint(centre))>.07,'inverted or collapsed facet');
    for(const [a,b] of [[tri.a,tri.b],[tri.b,tri.c],[tri.c,tri.a]]){
      const k=a.toArray()+'>'+b.toArray();
      assert.ok(!half.has(k));
      half.add(k);
    }
  }
  assert.equal(half.size,g.index.count);
  for(const key of half)assert.ok(half.has(key.split('>').reverse().join('>')));
  g.dispose();
});
