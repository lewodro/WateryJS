# Briefing for Astra 6.3 — WateryJS Showcase & Visual Polish

## Current State of `maxliebscher/WateryJS` (`main`)
All core water physics, shader building blocks, and `FeldenEngine` integrations are implemented and verified (**20/20 unit tests passing** via `node --test test/*.test.mjs`):

- **`src/index.js`** — ESM entrypoint re-exporting all modules (zero runtime dependencies, `three >=0.185.1 <0.188.0`).
- **`src/water-surface.js`** — `createWaterSurface`, `createWaterUniforms`, `syncWaterUniforms`, `WATER_VERTEX_GLSL`, `WATER_FRAGMENT_GLSL`:
  - 4-wave Gerstner + FBM waves with analytical normals, wind & river/stream flow (`uFlowDir`, `uFlowSpeed`)
  - Schlick Fresnel + GGX sun glints, shallow/deep absorption, animated dual-layer caustics
  - Analytic refraction (`refract(-V, N, 1/uIOR)`), depth-aware shoreline clipping (`uWaterDepth`, `uShoreFade`)
  - Underwater Total Internal Reflection / Snell's Window (`!gl_FrontFacing` + `DoubleSide`) + volumetric underwater light shafts (`uShaftStrength`)
  - Rain ripples (`uRainIntensity`), sub-zero ice/frost blend (`uTemperatureC`), and `uImpacts[16]` ring ripples
- **`src/buoyancy.js`** — Zero-allocation `sampleWaveHeight(x, z, time, params, out)` (CPU mirror of GPU Gerstner waves) + `createBuoyancySolver()` for floating boats/props.
- **`src/presets.js`** — `WATER_PRESETS` (`lagoon`, `river`, `pond`, `ocean`, `moor`, `glacier`) + `getWaterPreset(name)`.
- **`src/impacts.js`** — `createImpactRing()` (`uImpacts[16]`), zero-alloc SoA `createSplashPool()` (ballistic droplets & wave spray for 1 `InstancedMesh`), `computeShoreWetness()`, `SHORE_WETNESS_GLSL`.
- **`src/sota-water.js`** — 128×128 `RG16F` 2D SWE ping-pong ripple field (`SWE_STEP_GLSL`, `createSWERippleField` with obstacle reflection & flow advection), analytic 19.47° Kelvin V-wake (`KELVIN_WAKE_GLSL`, `sampleKelvinWake`), persistent wetness decay (`createWetnessTracker`), and zero-alloc audio hooks (`createWaterAudioBus`).

## What Needs to Be Built (Your Mission)
The quick placeholder `examples/lab.*` was removed because its low-poly placeholder geometry and dark lighting did not meet launch-trailer fidelity. Please build a **true launch-trailer-grade WateryJS showcase & 15s 1920×1080 FHD X trailer**:

1. **Real Art Direction & Lighting**:
   - Proper sky/IBL hemisphere + physical sun lighting + AgX / ACES Filmic tone mapping + atmospheric horizon fog (no dark/muddy ambient, no flat-shaded sphere boulders or box boats!).
   - High-craft coastal/cove environment (ideally leveraging sibling modules like `GeoloJS` rocks/cliffs, `ProcThreeTree`/`WeedsJS` coastal vegetation, or sculpted procedural coastal terrain + proper boat hull).
2. **Showcase the SOTA WateryJS Features in 1 Cohesive Scene**:
   - Golden-hour surface with crisp Gerstner waves, Fresnel sky reflections, refracted seabed caustics, and wet shoreline darkening (`createWetnessTracker`).
   - Buoyant boat (`createBuoyancySolver`) carving an analytic **19.47° Kelvin V-wake** (`KELVIN_WAKE_GLSL`) + **obstacle-reflecting SWE ripples** (`SWE_STEP_GLSL`) + **splash/spray particles** (`createSplashPool`).
   - Smooth underwater dive showing **Snell's Window (TIR)** + **volumetric light shafts** + **underwater caustics** looking up at the boat hull.
   - Minimal, sleek HUD (3–4 preset pills: `Lagoon`, `River`, `Ocean`, `Glacier`, plus `Dive / Surface` toggle — no bloated 200-slider UI).
3. **15-Second 1920×1080 Landscape Launch Trailer (`promo/`)**:
   - Dense, cinematic 15s camera choreography for X/Twitter showcasing surface → wake/splashes → preset morph → underwater Snell's Window dive → golden-hour finale at locked 60 FPS.

## Integration Note (`FeldenEngine`)
- `FeldenEngine` (`maxliebscher/FeldenEngine`, private) provides `createWorldSignals`, `createModuleHost`, `createCameraRig`, `createReflectionCache`, `PERCEPTUAL_HDR_GLSL` (`agxToneMap`), and `createSceneProfiler` if needed.
- Keep `WateryJS` **zero runtime dependencies** (`three` as `peerDependency` only).
