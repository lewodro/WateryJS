# WateryJS

Procedural water simulation and real-time Three.js water surface renderer for [FeldenEngine](https://github.com/maxliebscher/FeldenEngine).

## Features

- **`createWaterModule(options)`**: FeldenEngine `createModuleHost`-compatible hydrology module coupling `windSpeed`, `rainIntensity`, `temperatureC`, `snowDepth`, and `waterLevel` via `WorldSignals` (supports both `Map`-like and plain-object signal stores).
- **`createWaterSurface(THREE, options)`**: Real-time WebGL2 / Three.js `ShaderMaterial` water renderer featuring:
  - 4-wave Gerstner + FBM surface displacement and analytical normal perturbation (`uWindSpeed`, `uWindDir`, `uFlowDir`, `uFlowSpeed` for lakes, ponds, rivers, and streams).
  - Schlick Fresnel (`F0 = 0.02`) sky/sun reflection and GGX-like sun specular glints (`uSunDir`, `uSunColor`, `uSkyColor`).
  - Shallow-to-deep absorption (`uShallowColor`, `uDeepColor`, `uClarity`), dual-layer animated caustics (`uCausticsStrength`), and shoreline/crest foam (`uFoamStrength`).
  - Raindrop ripples (`uRainIntensity`) and sub-zero ice/frost surface blending (`uTemperatureC < 0`).
  - Zero-allocation per-frame uniform updates via `syncSignals(signals, dt)` and clean resource teardown via `dispose()`.

## Usage

```js
import * as THREE from 'three'
import { createWaterModule, createWaterSurface } from 'wateryjs'

// 1. Register hydrology module with FeldenEngine
const waterModule = createWaterModule({ id: 'lake', baseLevel: 0 })

// 2. Create real-time Three.js water surface
const waterSurface = createWaterSurface(THREE, {
  width: 200,
  depth: 200,
  segments: 128,
  waterLevel: 0,
})
scene.add(waterSurface.mesh)

// 3. In your render loop, sync FeldenEngine WorldSignals (zero allocations)
function animate(dt, worldSignals) {
  waterSurface.syncSignals(worldSignals, dt)
}

// Cleanup
waterSurface.dispose()
```

## Testing

```bash
npm test
```
