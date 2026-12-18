import test from 'node:test'
import assert from 'node:assert/strict'
import { createWaveTrain, createOffshore } from '../src/swash/waves.js'

// Depth grows seaward from 0.5 m at the edge (edge = 0, seaward is -z).
const profile = z => -(.5 - .04 * z)
const make = (seed = 3) => {
  const train = createWaveTrain({ seed })
  // A wrapper overriding `elevation` is a custom train: forced onto the plain path.
  const custom = { ...train, elevation: (x, t) => train.elevation(x, t) }
  const opts = { profile, edge: 0, columns: 17, rows: 40, distance: 60 }
  return { train, fast: createOffshore({ ...opts, train }), ref: createOffshore({ ...opts, train: custom }) }
}
const close = (a, b) => Math.abs(a - b) <= 2e-6 + 1e-5 * Math.abs(b)

function compare(fast, ref, t) {
  const a = fast.update(t), b = ref.update(t).slice()
  for (let i = 0; i < a.length; i++) assert.ok(close(a[i], b[i]), `t=${t} i=${i}: ${a[i]} vs ${b[i]}`)
}

test('fast offshore matches the generic path at signed times', () => {
  const { fast, ref } = make()
  for (const t of [-1234.5, -50, -7.1, -.001, 0, 8, 12.7, 999.3]) compare(fast, ref, t)
})

test('fast offshore matches the generic path at random times and seeds', () => {
  let s = 12345
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32
  for (let n = 0; n < 4; n++) {
    const { fast, ref } = make(Math.floor(rnd() * 1e6))
    for (let m = 0; m < 25; m++) compare(fast, ref, (rnd() - .5) * 4000)
  }
})

test('invalid or huge times are rejected before looping', () => {
  const { train, fast } = make()
  for (const t of [Infinity, -Infinity, NaN, 1e300, -1e300, 2 ** 60]) {
    assert.throws(() => fast.update(t), RangeError)
    assert.throws(() => train.elevation(0, t), RangeError)
  }
})
