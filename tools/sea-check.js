// Client-side conformance check for WateryJS openSea on WebGLRenderer and WebGPURenderer.
export async function verifyOpenSea(T, renderer, createOpenSea) {
  const ok = (cond, msg) => { if (!cond) throw Error(msg) }
  const gpu = !!renderer?.isWebGPURenderer
  ok(gpu || renderer?.isWebGLRenderer, 'Expected a ready Three.js renderer')

  const w = 64, h = 48, level = 0, t = 2.5
  const ox0 = 2 ** 31, oz0 = -(2 ** 30), dx = 16, dz = 32
  const Target = gpu ? T.RenderTarget : T.WebGLRenderTarget
  const target = new Target(w, h), prior = new Target(16, 16)
  prior.scissor.set(2, 2, 12, 12); prior.scissorTest = true; prior.viewport.set(2, 2, 12, 12)
  const prevTarget = renderer.getRenderTarget(), prevAutoClear = renderer.autoClear
  const scene = new T.Scene()
  let sea = null

  const readPixels = async () => {
    const buf = await renderer.readRenderTargetPixelsAsync(
      target, 0, 0, w, h, gpu ? 0 : new Uint8Array(w * h * 4)
    )
    let lo = 255, hi = 0
    for (let i = 0; i < buf.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const v = buf[i + c]
        ok(Number.isFinite(v), 'Non-finite pixel value')
        if (v < lo) lo = v
        if (v > hi) hi = v
      }
    }
    ok(hi - lo > 10, `Blank or uniform frame (range ${hi - lo})`)
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength).slice()
  }

  const meanRgbDiff = (a, b) => {
    let sum = 0
    for (let i = 0; i < a.length; i += 4)
      sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
    return sum / (w * h * 3)
  }

  const bandMean = (buf, y0, y1) => {
    let r = 0, g = 0, b = 0, n = 0
    for (let y = y0; y < y1; y++)
      for (let x = 0; x < w; x++, n++) {
        const i = (y * w + x) * 4
        r += buf[i]; g += buf[i + 1]; b += buf[i + 2]
      }
    return [r / n, g / n, b / n]
  }

  const makeCam = (p, l, sx = 0, sz = 0) => {
    const c = new T.PerspectiveCamera(55, w / h, 0.1, 2000)
    c.position.set(p[0] - sx, p[1], p[2] - sz)
    c.lookAt(l[0] - sx, l[1], l[2] - sz)
    c.updateMatrixWorld()
    return c
  }

  const renderFrame = async (cam, seconds) => {
    renderer.setRenderTarget(target); renderer.autoClear = false
    sea.update(cam, seconds)
    ok(renderer.getRenderTarget() === target && !renderer.autoClear, 'Host renderer state leaked')
    renderer.autoClear = true
    renderer.render(scene, cam)
    return readPixels()
  }

  try {
    sea = await createOpenSea({ renderer, n: 64, physicsGrid: 64, level, originXZ: [ox0, oz0] })
    scene.add(sea.object)
    ok(Number.isFinite(sea.stats.errorRms), 'Non-finite RMS error')

    // Check host state preservation on advance() with a sentinel target bound.
    renderer.setRenderTarget(prior); renderer.autoClear = false
    sea.advance(t)
    ok(renderer.getRenderTarget() === prior && !renderer.autoClear &&
      prior.scissorTest && prior.viewport.z === 12, 'Host renderer state leaked')

    // Two fixed absolute poses evaluated before and after origin rebase.
    const pA = [[2, 3.2, 4], [2, 0, -12]], pB = [[-5, 4.5, -2], [6, 0.2, 10]]
    const frameA0 = await renderFrame(makeCam(pA[0], pA[1]), t)
    const stepsAfterA = sea.stats.steps
    const frameB0 = await renderFrame(makeCam(pB[0], pB[1]), t)
    ok(sea.stats.steps === stepsAfterA, 'Duplicate sim step across two cameras')

    const q0 = sea.query(2, 4, {}, t)
    ok(Number.isFinite(q0.surface) && Number.isFinite(q0.labelX), 'Non-finite sample')

    // Rebase world origin by +[16, 32] and shift local coords by -[16, 32] to keep absolute pose fixed.
    sea.rebase(ox0 + dx, oz0 + dz)
    const frameA1 = await renderFrame(makeCam(pA[0], pA[1], dx, dz), t)
    const frameB1 = await renderFrame(makeCam(pB[0], pB[1], dx, dz), t)
    const q1 = sea.query(2 - dx, 4 - dz, {}, t)

    ok(sea.probes.stats().ticks === 1, 'Rebasing or second camera repeated CPU work')
    const sampleDrift = Math.abs(q0.surface - q1.surface)
    const rebaseMeanDiff = Math.max(meanRgbDiff(frameA0, frameA1), meanRgbDiff(frameB0, frameB1))
    ok(sampleDrift < 1e-4, `Origin rebase sample drift ${sampleDrift}`)
    ok(rebaseMeanDiff < 2.5, `Origin rebase image drift ${rebaseMeanDiff}`)

    // Flat sea near-plane crossing: WebGPU readback is top-down (dry=low rows), WebGL is bottom-up (dry=high rows).
    sea.set({ wind: 0, swell: 0 })
    const flatBuf = await renderFrame(makeCam([0, level, 0], [0, level, -10]), t + 0.5)
    ok(sea.stats.errorRms === 0 && sea.heightAt(0,0) === level, 'Calm sea retained energy')
    const loHalf = bandMean(flatBuf, 0, (h >> 1) - 2), hiHalf = bandMean(flatBuf, (h >> 1) + 2, h)
    const dryRgb = gpu ? loHalf : hiHalf, wetRgb = gpu ? hiHalf : loHalf
    const luma = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    const dryLuma = luma(dryRgb), wetLuma = luma(wetRgb)
    const dryWetDiff = (Math.abs(dryRgb[0] - wetRgb[0]) + Math.abs(dryRgb[1] - wetRgb[1]) + Math.abs(dryRgb[2] - wetRgb[2])) / 3
    ok(dryWetDiff > 12 && dryLuma > wetLuma + 8,
      `Inverted or indistinct wet/dry halves (dry=${dryLuma.toFixed(1)}, wet=${wetLuma.toFixed(1)})`)

    return {
      renderer: sea.stats.renderer, waves: sea.stats.waves, n: sea.stats.n,
      steps: sea.stats.steps, sampleDrift, rebaseMeanDiff, dryLuma, wetLuma, dryWetDiff,
    }
  } finally {
    renderer.setRenderTarget(prevTarget); renderer.autoClear = prevAutoClear
    sea?.dispose(); target.dispose(); prior.dispose()
  }
}
