import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CubeTexture, Data3DTexture, DataArrayTexture, DepthTexture,
  LessEqualCompare, RenderTarget, Texture
} from 'three'
import { checkAttachments } from '../src/attachments.js'

function makeTarget(w = 64, h = 64, opts = {}) {
  return new RenderTarget(w, h, { depthTexture: new DepthTexture(w, h), ...opts })
}

test('accepts resized targets, plain descriptors and different MSAA or output resolution',()=>{
  const src=makeTarget(32,32,{samples:4}),dst=makeTarget(128,96)
  src.setSize(64,48)
  checkAttachments(src,dst,{},true)
  checkAttachments({width:8,height:16,texture:new Texture(),depthTexture:new DepthTexture(8,16)},null,{},true)
  checkAttachments(makeTarget(1,1),dst,{},false)
})

test('rejects invalid external types and known dimension mismatches',()=>{
  const {texture,depthTexture}=makeTarget(64,64)
  const plain={width:64,height:64,texture,depthTexture}
  for(const dimensions of [{width:0},{height:-4},{width:64.5},{height:Infinity},{width:NaN},
    {depthTexture:new DepthTexture(32,64)},{texture:makeTarget(20,32).texture}])
    assert.throws(()=>checkAttachments({...plain,...dimensions},null,{},true),RangeError)
  const cmp=new DepthTexture(64,64)
  cmp.compareFunction=LessEqualCompare
  for(const source of [null,{texture},{...plain,depthTexture:texture},{...plain,depthTexture:cmp},
    {...plain,texture:depthTexture},...([new CubeTexture(),new DataArrayTexture(),new Data3DTexture()].map(texture=>({...plain,texture})))])
    assert.throws(()=>checkAttachments(source,null,{},true),TypeError)
})

test('no sampled colour or depth attachment may be written, even in a secondary MRT slot',()=>{
  const src=makeTarget(),dst=makeTarget(64,64,{count:3}),other=makeTarget()
  const check=(out,cfg,reason)=>assert.throws(()=>checkAttachments(src,out,cfg,true),reason)
  check(src,{},/separate textures/)
  check({depthTexture:src.depthTexture},{},/separate textures/)
  dst.textures[2]=src.texture
  check(dst,{},/separate textures/)
  dst.textures[2]=other.texture
  check(dst,{airProbe:other.texture},/Air probe feedback/)
  check(dst,{reflected:other.texture},/Mirror feedback/)
  check(dst,{survey:{target:other}},/Bed feedback/)
  check({depthTexture:other.depthTexture},{survey:{target:other}},/Bed feedback/)
})
