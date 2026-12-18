import test from "node:test";
import assert from "node:assert/strict";
import { lift, liftWeight, swell, surfaceGLSL, windX, windZ } from "../src/surface.js";
import { swash, swashGLSL, swashReach } from "../src/runup.js";

test("wind basis, exposed lift and bounded response", () => {
  assert.ok(Math.abs(windX - Math.sin(0.48)) < 1e-14);
  assert.ok(Math.abs(windZ - Math.cos(0.48)) < 1e-14);
  assert.equal(liftWeight(0, 3, 1, 0), 0);
  const open = liftWeight(5, 1, 1, 0);
  assert.ok(Math.abs(open - 0.22) < 0.001);
  assert.ok(liftWeight(5, 3, 1, 0) > open);
  assert.ok(liftWeight(5, 1, 0.04, 0) < open);
  assert.ok(liftWeight(5, 1, 1, 1) < open);
  assert.equal(lift(5, 8, 7.3, 1, open), 0.045);
  assert.equal(lift(5, 8, 7.3, -1, open), -0.045);
  assert.equal(lift(1, 2, 3, 7, 0, 0), 0, "swell is gated with local lift exposure");
  const expected = Math.max(-0.045, Math.min(0.045, open * (0.025 + swell(1, 2, 3)) + 0.004));
  assert.equal(lift(1, 2, 3, 0.025, open, 0.004), expected);
});

test("four long deep-water modes retain a 13 mm scale", () => {
  let sum = 0, sum2 = 0, count = 0;
  for (let i = 0; i < 2048; i++) {
    const x = ((i * 73) % 997) * 0.83;
    const z = ((i * 193) % 991) * 0.71;
    const t = ((i * 317) % 983) * 0.061;
    const h = swell(x, z, t);
    assert.ok(Number.isFinite(h) && Math.abs(h) < 0.05);
    sum += h;
    sum2 += h * h;
    count++;
  }
  const rms = Math.sqrt(sum2 / count - (sum / count) ** 2);
  assert.ok(rms > 0.010 && rms < 0.017, "swell RMS was " + rms);
});

test("shore swash has a bounded pulse with a smooth bank envelope", () => {
  assert.equal(swash.length, 5);
  assert.equal(swash(1, 2, 0.01, 3, 1), 0);
  assert.equal(swash(1, 2, 2.56, 3, 1), 0);
  assert.equal(swash(NaN, 2, 1, 3, 1), 0);
  let min = Infinity, max = -Infinity;
  for (let t = 0; t < 32; t += 0.13) {
    for (let d = 0.02; d <= 2.55; d += 0.11) {
      const h = swash(0.7, -1.3, d, t, 1);
      assert.ok(Number.isFinite(h));
      min = Math.min(min, h);
      max = Math.max(max, h);
    }
  }
  assert.ok(Math.max(Math.abs(min), Math.abs(max)) < 0.045);
  assert.ok(max - min > 0.01, "pulse and packets should move the surface");
  const left = swash(0.7, -1.3, 1.14 - 1e-5, 5.2, 1);
  const right = swash(0.7, -1.3, 1.14 + 1e-5, 5.2, 1);
  assert.ok(Math.abs(left - right) < 1e-5);
});

test("reach, derivatives and WebGL snippets keep their public contracts", () => {
  assert.equal(swashReach(), 0.005);
  assert.equal(swashReach(0.19, 0.81), (0.005 + 0.019 * 0.19) * 0.81);
  for (const [wind, runup] of [[-1, 1], [1, -0.1], [NaN, 1], [Infinity, 1], [1, NaN]]) {
    assert.throws(() => swashReach(wind, runup), RangeError);
  }
  assert.match(swashGLSL, /const vec2 basinCross=vec2\(basinWind\.y,-basinWind\.x\);/);
  assert.match(swashGLSL, /vec3 shoreWaves\(vec2 p,float d,float t,float strength\)/);
  assert.match(swashGLSL, /return strength\*vec3\(env\.x\*\(pulseAlongSlope\+packetAlongSlope\)/);
  assert.match(surfaceGLSL, /const vec2 basinWind=vec2/);
  assert.match(surfaceGLSL, /const vec4 swellX=/);
  assert.match(surfaceGLSL, /const vec4 swellZ=/);
  assert.match(surfaceGLSL, /const vec4 swellAmp=/);
  assert.match(surfaceGLSL, /vec4 swellPhase\(vec2 p,float t\)/);
  assert.match(surfaceGLSL, /vec2 swellSlope\(vec2 p,float t\)/);
  assert.match(surfaceGLSL, /float liftWeight\(vec4 flow,float wind\)/);
  assert.match(surfaceGLSL, /float lift\(vec2 p,float t,float wave,float weight,float runup\)/);
});
