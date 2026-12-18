import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createWaterModule } from '../src/index.js'

test('createWaterModule exposes createModuleHost contract', () => {
  const mod = createWaterModule({ id: 'river', baseLevel: 1.5 })
  assert.equal(mod.id, 'river')
  assert.equal(mod.version, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version)
  assert.equal(mod.cadence, 1)
  assert.equal(typeof mod.init, 'function')
  assert.equal(typeof mod.update, 'function')
  assert.equal(typeof mod.dispose, 'function')
})

test('createWaterModule initializes and couples signals via Map-like signals', () => {
  const mod = createWaterModule({ baseLevel: 2.0 })
  const signals = new Map([
    ['windSpeed', 3],
    ['rainIntensity', 0.8],
    ['temperatureC', 12],
    ['snowDepth', 0.5],
  ])
  const ctx = { signals }

  mod.init(ctx)
  assert.equal(signals.get('waterLevel'), 2.0)

  mod.update(1.0, ctx)
  const levelAfterRain = signals.get('waterLevel')
  assert.ok(levelAfterRain > 2.0, `expected waterLevel > 2.0, got ${levelAfterRain}`)

  mod.dispose()
  mod.update(1.0, ctx)
  assert.equal(signals.get('waterLevel'), levelAfterRain, 'disposed module should not mutate signals')
})

test('createWaterModule works with plain object signals', () => {
  const mod = createWaterModule({ baseLevel: 0 })
  const signals = { windSpeed: 0, rainIntensity: 1, temperatureC: 5, snowDepth: 0 }
  const ctx = { signals }

  mod.init(ctx)
  assert.equal(signals.waterLevel, 0)

  mod.update(2.0, ctx)
  assert.ok(signals.waterLevel > 0)
  mod.dispose()
})
