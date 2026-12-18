import test from 'node:test';
import assert from 'node:assert/strict';
import {DepthTexture,HalfFloatType,Mesh,OrthographicCamera,PerspectiveCamera,UnsignedIntType,
  Vector3,WebGLRenderTarget} from 'three';
import {createWaterCapture} from '../src/capture.js';

const target=(w=384,h=216)=>new WebGLRenderTarget(w,h,{type:HalfFloatType,depthTexture:new DepthTexture(w,h,UnsignedIntType)});

test('direct capture retains the exact off-axis projection and inverse depth',()=>{
  const capture=createWaterCapture(),view=new PerspectiveCamera(51,16/9,.06,1900);
  const scene=target(),u=capture.uniforms;
  for(const [x,y]of [[0,0],[.4,.15],[26,-7],[-42,12]]){
    view.setViewOffset(scene.width,scene.height,x,y,scene.width,scene.height);
    assert.ok(capture.bind(view,scene));
    assert.equal(u.waterCapture.value,1);
    assert.equal(u.waterBedDepth.value,scene.depthTexture);
    assert.equal(u.waterBedColor.value,scene.texture);
    const clip=u.waterClip.value,offset=u.waterProjectionOffset.value;
    for(const z of [.06,.21,1,42,987,1800]){
      const p=new Vector3(.3*z,-.04*z,-z),ndc=p.clone().project(view);
      assert.ok(Math.abs(.5*ndc.x-(offset.x+p.x*clip.z/z))<1e-12);
      assert.ok(Math.abs(.5*ndc.y-(offset.y+p.y*clip.w/z))<1e-12);
      const depth=.5+.5*ndc.z;
      assert.ok(Math.abs(clip.x/((1-depth)+depth*clip.x/clip.y)-z)<1e-7);
    }
  }
  assert.equal(capture.stats.resolves,0);
  assert.deepEqual(capture.stats.allocation,[0,0]);
  assert.deepEqual(u.waterPixel.value.toArray(),[1/384,1/216]);
  scene.dispose();
  assert.equal(u.waterCapture.value,0);
  capture.dispose();
});

test('unsupported inputs clear the previous capture and leave caller assets intact',()=>{
  const capture=createWaterCapture(),view=new PerspectiveCamera(),a=target(),b=target();
  let disposed=0;
  a.addEventListener('dispose',()=>disposed++);
  assert.ok(capture.bind(view,a));
  assert.equal(capture.bind(new OrthographicCamera(),a),false);
  assert.equal(capture.stats.active,false);
  b.viewport.z--;
  assert.equal(capture.bind(view,b),false);
  assert.equal(capture.bind(view,null),false);
  assert.ok(capture.bind(view,a));
  capture.dispose();capture.dispose();
  assert.equal(disposed,0);
  assert.equal(capture.bind(view,a),false);
  assert.equal(capture.uniforms.waterCapture.value,0);
  a.dispose();b.dispose();
});

test('watching, detaching and disposing do not stack hooks or overwrite later changes',()=>{
  const capture=createWaterCapture(),mesh=new Mesh();
  let calls=0;
  const previous=mesh.onBeforeRender=function(){assert.equal(this,mesh);calls++};
  mesh.renderOrder=17;
  const release=capture.watch(mesh,-5);
  assert.equal(release,capture.watch(mesh,-5));
  mesh.onBeforeRender();
  assert.equal(calls,1);
  assert.equal(mesh.renderOrder,-5);
  release();release();
  assert.equal(mesh.onBeforeRender,previous);
  assert.equal(mesh.renderOrder,17);
  capture.watch(mesh,-7);
  const other=mesh.onBeforeRender=()=>{};
  mesh.renderOrder=22;
  capture.dispose();
  assert.equal(mesh.onBeforeRender,other);
  assert.equal(mesh.renderOrder,22);
  mesh.geometry.dispose();mesh.material.dispose();
});
