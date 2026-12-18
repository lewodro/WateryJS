export {
  WATER_VERTEX_GLSL,
  WATER_FRAGMENT_GLSL,
  createWaterUniforms,
  syncWaterUniforms,
  createWaterSurface,
} from './water-surface.js'

export {
  sampleWaveHeight,
  createBuoyancySolver,
} from './buoyancy.js'

export {
  WATER_PRESETS,
  getWaterPreset,
} from './presets.js'

export {
  MAX_IMPACTS,
  IMPACT_RIPPLE_GLSL,
  SHORE_WETNESS_GLSL,
  createImpactRing,
  createSplashPool,
  computeShoreWetness,
} from './impacts.js'

export {
  MAX_SWE_IMPULSES,
  KELVIN_HALF_ANGLE_RAD,
  KELVIN_TAN_ANGLE,
  SWE_STEP_GLSL,
  createSWERippleField,
  KELVIN_WAKE_GLSL,
  sampleKelvinWake,
  createWetnessTracker,
  createWaterAudioBus,
} from './sota-water.js'

/**
 * Create a FeldenEngine-compatible water module implementing the createModuleHost contract.
 *
 * @param {object} [options]
 * @param {string} [options.id='wateryjs']
 * @param {number} [options.baseLevel=0]
 */
export function createWaterModule({ id = 'wateryjs', baseLevel = 0 } = {}) {
  let waterLevel = baseLevel
  let initialized = false
  let disposed = false
  let lastState = {
    windSpeed: 0,
    rainIntensity: 0,
    temperatureC: 15,
    snowDepth: 0,
    waterLevel: baseLevel,
  }

  return {
    id,
    version: '0.1.0',
    cadence: 1,

    init(ctx) {
      disposed = false
      initialized = true
      waterLevel = baseLevel
      if (ctx?.signals && typeof ctx.signals.set === 'function') {
        ctx.signals.set('waterLevel', waterLevel)
      } else if (ctx?.signals && typeof ctx.signals === 'object') {
        ctx.signals.waterLevel = waterLevel
      }
      lastState = {
        windSpeed: 0,
        rainIntensity: 0,
        temperatureC: 15,
        snowDepth: 0,
        waterLevel,
      }
    },

    update(dt, ctx) {
      if (disposed || !initialized) return
      const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0
      const signals = ctx?.signals
      const read = (key, fallback) => {
        if (!signals) return fallback
        const val = typeof signals.get === 'function' ? signals.get(key) : signals[key]
        return Number.isFinite(val) ? val : fallback
      }

      const windSpeed = read('windSpeed', 0)
      const rainIntensity = read('rainIntensity', 0)
      const temperatureC = read('temperatureC', 15)
      const snowDepth = read('snowDepth', 0)

      // Rain raises water level; warm temperatures with snowpack add meltwater;
      // gentle drainage relaxes water level back toward baseLevel.
      const meltRate = temperatureC > 0 && snowDepth > 0
        ? Math.min(snowDepth, temperatureC * 0.002 * safeDt)
        : 0
      const rainGain = Math.max(0, rainIntensity) * 0.05 * safeDt
      const windEvap = Math.max(0, windSpeed) * 0.001 * safeDt
      const drainage = (waterLevel - baseLevel) * 0.02 * safeDt

      waterLevel = Math.max(baseLevel - 0.5, waterLevel + rainGain + meltRate - windEvap - drainage)

      if (signals && typeof signals.set === 'function') {
        signals.set('waterLevel', waterLevel)
      } else if (signals && typeof signals === 'object') {
        signals.waterLevel = waterLevel
      }

      lastState = { windSpeed, rainIntensity, temperatureC, snowDepth, waterLevel }
    },

    getState() {
      return { ...lastState }
    },

    dispose() {
      disposed = true
      initialized = false
    },
  }
}
