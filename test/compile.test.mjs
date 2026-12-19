import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Mesh, PerspectiveCamera, RenderTarget, Scene } from 'three'
import { compileAhead } from '../src/compile.js'

test('compiling ahead shows hidden parts to the compiler and leaves no trace', async () => {
  const group = new Group(), mesh = new Mesh(), target = new RenderTarget(1, 1, { depthBuffer: false }), scene = new Scene()
  group.add(mesh); mesh.visible = false
  let bound = 'screen', polls = 0, seen
  const renderer = {
    getRenderTarget: () => bound, setRenderTarget: t => { bound = t },
    properties: { get: () => ({ programs: new Map([['a', { isReady: () => ++polls > 2 }]]) }) },
    compile(object, camera, lit) { seen = [bound, mesh.visible, mesh.frustumCulled, lit]; return new Set([mesh.material]) }
  }
  const job = compileAhead(renderer, group, new PerspectiveCamera(), scene, target)
  assert.deepEqual([bound, mesh.visible, mesh.frustumCulled], ['screen', false, true])
  await job
  assert.deepEqual(seen.slice(0, 3), [target, true, false])
  assert.equal(seen[3], scene)
  assert.equal(polls, 3)

  const native = { isWebGPURenderer: true, depth: true, stencil: true, getRenderTarget: () => bound, setRenderTarget: t => { bound = t },
    async compileAsync() { seen = [this.depth, this.stencil]; throw new Error('lost') } }
  await assert.rejects(compileAhead(native, group, new PerspectiveCamera(), scene, target), /lost/)
  assert.deepEqual([seen, native.depth, native.stencil, bound, mesh.visible], [[false, false], true, true, 'screen', false])
})
