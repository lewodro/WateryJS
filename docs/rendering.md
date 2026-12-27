# Rendering and host contract · 0.8.4

## Choosing a surface

Choose one surface owner per view. The optional sheets and ice plug into `createWater`. The specialist renderers below can also run without the inland compositor.

| Use | Module and update order |
|---|---|
| Streams, lakes, ice, connected reservoirs | `wateryjs` → `createWater`. Supply flow, local measurements and optional geometry. Render or composite. |
| Free jet, rapids, overturning wave | `createCascade`, `createRapids` or `createBreaker` as `sheet` on the same water instance. The host owns the sheet. |
| Open sea | `wateryjs/offshore` → `await createOpenSea({renderer, spectrum})`. Add `sea.object` to the scene and call `sea.update(camera, seconds)` before drawing. Use `sea.rebase(worldX, worldZ)` after an origin shift. `optics: {calm: 1}` trades fine glitter for a broad, slow sun path. |
| Working ship | `wateryjs/offshore` → `createShipSimulation` and `await createOcean`. Share the sea, contact field and hull plan. After advancing physics, apply the hull transform and call `ocean.update`, `ocean.uploadField({skipUnchanged:true})` and `ocean.uploadSpray(sim.spray)`. Add `ocean.sky`, `ocean.object` and `ocean.spray` once. For the water the bow pushes up, create `createBowWave({sim})` and call `bow.update(seconds, ahead)` before `ocean.uploadField()`. `await createBowSplash({ocean, bow, wind, flow})` adds the spray of a hard slam. `demo/offshore/study.js` shows both. |
| Small motorboat | `wateryjs/skiff` → `createVoyage` and `await createSkiffWater`. Advance the voyage, apply the vessel pose and pass the hull object and speed to `skiff.boat`. Call `skiff.render(scene, camera, seconds)` with your output bound. `createWake({calm: true})` gives two broad foam shoulders, dark water between them and a quieter sun path. |
| Draining beach | `wateryjs/swash` → `await createSwashSimulation` then `await createSwashWater`. Advance the solver before calling `shore.render(scene, camera, seconds, output)`. |
| Clear shallow water | `wateryjs/lagoon` → `await createLagoon`. Register the surveyed bed and assign `lagoon.groundMaterial()` to its mesh for projected caustics. Call `lagoon.render(scene, camera, seconds, output)`. |

The simulation adapters take host data. The ship requires the plan, keel, deck, sheer, flare, rake and breadth functions for its hull. The skiff renderer expects a sampled land rectangle, optical coefficients and sky parameters. The package excludes the demo assets. In the source checkout, `tools/package-host.js` exercises the installed entry points. `demo/offshore/study.js` and `demo/skiff/study.js` show complete scene wiring.

## Submerged vegetation

[![Sunlight on the channel between red algae and green seagrass](media/seagrass.webp)](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=meadow)

[Swim through the meadow](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=meadow) or select **Lagoon → Seagrass**. The first visit loads a compact WeedsJS layout. [The study](../demo/lagoon/study.js) samples the current bed, leaves the stone footprints empty and uses one instanced draw per visible form and detail level. The camera, pause and time controls belong to the same host as the sandbar.

[Reef garden](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=coral) and [Reef dive](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=glide) share a second layout. It uses six forms. At planting time each site samples the local bed. Low cushion sponges give way to antler algae and violet coral weed as the water deepens. A small variation in the transition depth keeps the colonies from forming a straight line. Both beds use the same material instances. Changing beds updates one sand color buffer and switches the coverage texture. A sheltered patch supports taller growth. Plants thin out at the steep seaward edge.

[Coral garden](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=garden) is a separate dive. It loads `garden.bin` only when selected. The nine instanced groups pair turtle grass and antler algae with a cushion sponge, bubble-tip anemone, sea fan, table coral, grooved brain coral, knobby sea star and pineapple sea cucumber. They share the sunlight, water and sand receivers of the other lagoon cameras. A sea star and a sea cucumber are fixed poses on a sloping bed.

The demo remembers **Quality** per browser. The URL parameter `q` selects Eco (0), High (1) or Ultra (2) for the current visit. Without a saved or explicit choice, hardware WebGPU selects Ultra and WebGL 2 selects High. Ultra increases sampling on standard displays, capped at 5.12 million pixels for the water passes. An explicit `dpr` takes precedence for captures. Resolution and plant detail switch live. The lab prepares fixed resources such as shadow maps, survey textures and glacier meshes at scene entry. Reload with the chosen setting to rebuild those as well.

The [asset builder](../tools/plants.mjs) reads the [WeedsJS geometry API](https://github.com/maxliebscher/WeedsJS/blob/main/docs/API.md#coral-garden) at build time. Run `node tools/plants.mjs ../WeedsJS --garden` with a checkout that exposes `getLagoonPlan({ biome: 'coralGarden' })`. It stores the near, mid and stand meshes with quantized roots and vertex colors. The binary uses version 1 so the depth-based cushion substitution stays specific to the shared version 2 reef. The demo samples the actual bed normal once at each candidate, then reuses that slope as the camera moves. The 208 KiB garden pack excludes the specimen macro meshes and detail maps. When exporting the near anemone only, the builder splits edges above the tentacle stems and rounds each new midpoint along the two vertex normals. This costs no extra draw call.

On Ultra, entering **Coral garden** also loads `corals.bin` (816 KiB). It adds seven macro meshes and a shared 128 × 128 surface map. All tiers use the same positions, bed gradients and current. A soft contact and sunlight mask is baked once from the planted shapes and sampled on the sand. Switching to High reuses the original sand and batches. Inland vegetation uses an independent `banks.bin` (163 KiB) on Ultra. Both additions are demo assets.

[Beach → Reef lagoon](https://maxliebscher.github.io/WateryJS/?study=swash&view=reef) fits that layout to the much shallower cove. [The coastal example](../demo/swash/reef.js) cuts winding sand channels through the shelf. High and Eco skip the two finer meshes. Ultra uses the close meshes from the same download and culls offscreen colonies with a margin for refraction. Cushions shrink along those edges. The default beach seed uses 887 cushion sponges and 119 branching algae, a total of 36,792 triangles on High in three instanced batches. The swash pass refracts the sand and stationary growth together. The deeper lagoon animates the algae in the current.

The coast builds three mipmapped textures once per bed. A 512 × 512 map tints the sand, a 96 × 96 map adds lobes and openings to the cushions, and one 64 × 64 cutout rounds the tips of both branching forms. The [reef pack](../demo/lagoon/bed.js) carries two UV bytes per vertex on these three stand meshes. The dive skips those bytes. The original seagrass pack still uses version 1.

For wider bands of focused sunlight on a shallow bed, set `causticScale` on `createSwashWater` or call `water.set({ causticScale: 1.39 })`. Positive values scale the pattern in world space with a minimum of 0.125. Zero restores the default fine pattern. Both paths use the same wave texture and two filtered samples.

Use `lagoon.groundMaterial('foliage')` for double-sided, opaque instances. It applies the lagoon's projected sunlight and encodes distance for the water pass. Supply local positions and normals, linear RGB vertex colors, and `uv.x` from zero at the root to one at the tip. Use these four-component instance attributes on an `InstancedBufferGeometry`.

| Attribute | Components |
| --- | --- |
| `lagoonRoot` | Local X, Y, Z in meters and a uniform scale |
| `lagoonHabit` | Cosine and sine of the yaw from +X towards +Z, brightness, and current response |
| `lagoonRange` | Start and end of the fade in, then start and end of the fade out, all in camera distance in meters. Use increasing values such as `[-1, -0.5, 12, 13]`. |

Set `lagoon.groundMaterial('foliage', { bedSlope: true })` for colonies attached to a slope. Supply a two-component instance attribute `lagoonSlope` containing the local bed gradients `[-normal.x / normal.y, -normal.z / normal.y]` for an upward normal. Set `uv.y` to 1 for full attachment. A flexible stem can taper to 0 toward its top. Both renderers shear the horizontal displacement into the height and adjust the normals. The default material needs no slope attribute.

For close shots, `groundMaterial('foliage', { detailMap })` accepts a repeating WeedsJS `reefSkin` data texture. The shader blends three projections in undeformed object space. `groundMaterial('sand', { occlusionMap })` reads a linear visibility multiplier from the red channel using the mesh UVs. Both textures are optional and owned by the caller.

The host culls and batches the roots. Overlap the two adjacent detail levels across the same fade interval. Bending happens in the vertex shader. For soft contact shadows on a sand mesh, supply a linear color multiplier per vertex and use `lagoon.groundMaterial('sand', { vertexColors: true })`.

For reflected and refracted views call `lagoon.setCanopy({ map, minX, minZ, maxX, maxZ, height, shafts })`. The top-down texture covers the given XZ rectangle, with premultiplied linear RGB and coverage in alpha. The first row is at `minZ`. The height in meters bounds the gap between a visible leaf and the bed. The shader uses the actual opaque pass where available and the overhead approximation outside the frame. Individual blades in this fallback stay static. The optional nonnegative `shafts` strength controls three filtered samples of the refracted sunlight along the underwater sight line. Zero disables them.

Call `lagoon.setCanopy(null)` to return to the bare bed. The host owns the texture and instance buffers. `lagoon.dispose()` releases the materials it created. [The meadow example](../demo/lagoon/meadow.js) shows placement and cleanup.

## Owning a frame

WateryJS uses metres, Y up, linear RGB and host elapsed seconds. Supply an updated perspective camera with finite near and far planes. The renderer and all host textures, scenes, camera matrices, timing and audio permissions belong to the caller. Three.js 0.185.1 is the tested revision. Use the native WebGPU backend or a WebGLRenderer for WebGL 2. Log depth, WebXR arrays, nested rendering and an orthographic viewing camera are unsupported.

```js
import { createWater, currentMap } from 'wateryjs'

const field = currentMap({
  minX: -4, maxX: 4, minZ: -8, maxZ: 5, width: 192, height: 312,
  sample(x, z, v) {
    v.depth = Math.max(0, gauge - groundAt(x, z))
    v.z = v.depth > 0 ? 0.43 : 0
    v.sun = visibilityAt(x, z)
  }
})
const water = await createWater({
  renderer, field, level: gauge, dynamics: 384, sediment: 0.55,
  detail: true, seed: 56, backend: 'auto'
})

function composite(camera, opaque, output, weatherState) {
  water.weather(weatherState)
  water.advance(weatherState.time)
  water.compose(camera, opaque, weatherState.time, output)
}
```

- **First frame.** The surface shader takes seconds to compile on a cold browser cache. `await water.prepare(scene, camera, seconds, output)` compiles it in the background, so the page keeps responding. Call it once after the scene, settings and output size are final, with the same output you will render to, and do not render water until it resolves. The first shader holds only the features in use. The complete one follows in the background, so call `prepare()` again after a large change of settings in the first seconds.
- **Late objects.** `await water.compile(object, scene, camera)` compiles a host object for the opaque pass, the mirror and, on WebGL 2, its own shadow material while frames go on. Add it to the scene afterwards. The shadow pipelines of WebGPU still compile in the first frame that uses them.
- **Capture path.** `water.render(scene, camera, seconds, output)` draws the scene into a linear colour target with depth and composites to the supplied output, defaulting to the current renderer target. It resizes its internal target automatically. Do not put an opaque water plane in this scene.
- **Composition path.** `water.compose(camera, source, seconds, output = null)` uses an existing opaque frame. Supply matching full-frame linear `texture`, nearest `depthTexture`, `width` and `height`. Update camera matrices first. Pass the original scene camera including view offsets and reversed depth. The source colour and depth must be distinct from every output attachment. Use the same renderer for all targets.
- **Output.** Tone map and convert to display colour once, at the end of the host pipeline. The composite writes colour only. Retain the original depth for later passes and separately depth-test any translucent foregrounds. A screen-space HUD can follow directly.
- **Lifecycle.** Use `set(partial)` to change settings. `clear()` discards impacts, the actor path and simulation history. `dispose()` frees owned resources and is idempotent. Explicitly dispose external probes, sheets, surveys, spray and mirrors. The module has no requestAnimationFrame, clock, event listeners or device ownership. Pass an AbortSignal as `signal` during creation to cancel a bake.
- **Renderer state.** The pass restores the previous render target, cube face, mip level and auto-clear flag in a finally block. Use a full viewport per target. The engine is responsible for handling device loss, rebuilding context-dependent resources and creating a fresh module.

## Crossing the surface

For a single pool surrounded by opaque banks, leave `bodies` and `sheet` unset. Set `crossing` in metres. A camera-centred grid of 192 × 192 cells concentrates vertices at the lens, with a radius of 66.61 m on each axis. A separate depth pass clips the waves to the front of the virtual camera window. The composite evaluates the instantaneous height at each pixel on that window. Pitch, roll, lens shift and the displaced waves determine the split. Crossing the mean gauge does not switch the whole frame. The underwater path resolves total internal reflection, a refracted Snell window, attenuation, submerged light and suspended sediment.

```js
import { createAirProbe, createBedSurvey, createWater, sampleCurrent, shoreField } from 'wateryjs'

// Reuse the current map and gauge above. The obstacles are stoneSection results.
const area = { minX: -4, maxX: 4, minZ: -8, maxZ: 5 }
const bank = shoreField({
  ...area, width: 384, height: 624, level: gauge, bed: groundAt,
  obstacles, velocity: (x, z, v) => sampleCurrent(field, x, z, v)
})
const probe = createAirProbe(renderer, { size: 512 })
const survey = createBedSurvey(renderer, { ...area, width: 1024, level: gauge })
const water = await createWater({
  renderer, field, bank, level: gauge, detail: true, dynamics: 384,
  crossing: 0.105, lightField: 448, surfaceSpeed: 0.34, causticSpeed: 0.24,
  airProbe: probe.capture(scene, entryX, gauge, entryZ),
  survey: survey.capture(scene), shoreFoam: 1, runup: 1, sediment: 0.72
})

// In the host loop, before drawing the opaque scene
buoy.position.y = water.heightAt(buoy.position.x, buoy.position.z, seconds)
water.render(scene, camera, seconds)

// At teardown
water.dispose()
probe.dispose()
survey.dispose()
```

- **Survey.** The bed callback returns absolute Y. Obstacle contours from `stoneSection` use pairs of [Z, X]. A signed distance in metres, its gradient toward water, local curvature and incoming flow control swash, foam and a wet film. Shore distance saturates at ±1 m. The flow solver moves the foam between steps. Rebuild the field if the gauge or the channel geometry changes materially.
- **Optical captures.** The six faces capture the shore, sky and bed near an entry point. The downward face supplies a fallback for total internal reflection when screen and survey rays miss. Depth interpolation across four adjacent texels keeps the bed smooth without blending across high steps. The bed survey supplies offscreen underwater receivers. Capture both from an opaque scene before adding spray. Refresh them after significant changes of location or lighting. The demo captures them on scene changes. These caches approximate offscreen parallax and omit subsequent animation.
- **Sampling.** `heightAt(x,z,seconds)` samples the same spectral atlas, current and bank runup on the CPU. The default time is the last advanced or rendered time. This avoids GPU readback, so transient waves from the local dynamics buffers are excluded. Custom meshes without a query interface use the analytical level. Built-in profiles have their own surface queries. Terrain can still be higher than this value.
- **Light.** A small world-aligned target stores the deviation of refracted sun rays from still water and the trace and determinant of their spatial derivative. At receiver depth d the area ratio is estimated by 1 + d × trace + d² × determinant. A finite source width limits peaks. A quadratic three-frame blend and a separate light clock soften temporal changes. Surface motion and impacts run independently. The underwater path samples canopy visibility and sunlight along the submerged ray.

## Foam in a creek

```js
import { stoneCurrent } from 'wateryjs'

// Reuse the currentMap, shoreField and stoneSection results above.
// Keep the original survey for discharge and depth-integrated transport.
const surface = stoneCurrent({ field, bank, obstacles, shedding: true })
water.set({ field: surface, bank, foamDrift: 2150, shoreFoam: 1.1 })
water.clear()
```

The surface map follows the surveyed contour in world XZ metres. Use matching coverages and a bank grid fine enough to resolve each stone. Stones smaller than two grid intervals in radius are skipped. The surface map steers water around the flanks and marks the shoulders and bank as foam sources. The contact film follows the advancing front. Two recent wave peaks approximate the drying delay. Keep the original survey for discharge.

`shedding` defaults to false for steady pairs of return currents. When enabled on a single level with a renderable half-float target, up to eight sites release alternating vortices. Priority depends on local speed and stone width. A core grows in the lee for roughly a second. It then accelerates downstream, bends with the current sampled on both sides, stretches, expands and loses circulation. A short reach tapers the vortex before it runs into the bank. `strength` controls rotation from 0 to 2, default 1. This model assumes fixed stones and a surveyed stream. It approximates surface transport and omits feedback into the reach discharge.

A seeded 20-second schedule holds up to 24 simultaneous vortices, with interpolated centres and strengths at 60 Hz. A single pass projects their velocities at map resolution once per distinct host time. The composite, displaced interface and local solver reuse the current texture slot. `water.sample(x, z, out, seconds)` evaluates the same moving field on the CPU. Time defaults to the last render. `water.stats.shedding` indicates whether the pass was active on that frame.

At setup a midpoint integrator follows the velocity at each parcel's position and time. The atlas holds four consecutive five-second paths per trail, each with 65 positions and tangents. Birth times are staggered. One instanced draw produces the density and soft edges in world space, visible from both sides of the waterline. Older streaks thin into flecks. The underlying currents repeat every 20 seconds, while the foam brightness and small offsets vary across repeats. The steady option needs only one path per trail. Pausing and seeking work without replaying the transport. Replace the field and bank when terrain or gauge changes materially. Changing the field, bank, uniform current, flow or packet budget rebuilds trajectories on the next active draw.

The demo uses 2150 trails in Creek and 960 below 700 px on load. The desktop scene at seed 6138 produces 2131 live trails. Its RG8 density target is 1103 by 2048 with mips (5.75 MiB). The half-float path atlas is 260 by 2131 (4.23 MiB). The moving RGBA16F current is 344 by 640 (1.68 MiB). The smaller budget halves the density target dimensions. Use `?shedding=0` for steady transport, `?drift=0` to skip the foam draw, or `?lean` to skip both the moving field and the foam draw. Other scenes retain their existing current maps.

### Level around fixed stones

`stoneCurrent` also bakes the pressure head of the steady current, v²/2g, into `surface.head`: a cushion on the upstream face, a drawdown along the flanks and in the lee, and a drop through narrow gaps. `head` scales it (default 1, 0 keeps the level flat). Pass `depthAt(x, z)`, the depth in metres, so a shallow margin does not drain. The same page holds the share of contact foam: a thin line at the bow, shear at the shoulders, rafts in the lee and almost none between. `water.heightAt` includes the head and its slow breathing. `head.breath` scales the swing of that breathing (default 1, set it before `createWater`).

The page shares the texture of the bank, so it needs no binding and no loop over stones. Each visible water pixel reads it once. The cost does not depend on the number of obstacles. For posts or roots, call `stoneHead({ field, bank, obstacles, depthAt })` with plain circles `{ s: z, y: x, radius }` and set `field.head` to the result. The obstacles need at least one grid cell of radius. A staged bank (`shoreStages`) keeps the previous level without the page. `obstacleHead({ field, obstacles })` returns the analytic sampler, which `createRapids({ obstacles })` uses for its own mesh.

## Belts of thin obstacles

`stoneCurrent` and `shoreField` treat each root, reed or pile on its own. `createThicket` adds what many of them do together. It is a CPU bake at setup, without a pass of its own.

```js
const belt = createThicket({ minX, maxX, minZ, maxZ, stems, current: [0.31, 0.11], waves: [1, 0] })
const reach = currentMap({ ...area, sample(x, z, v) { belt.velocity(x, z, v); v.depth = -bed(x, z) } })
const weatherField = createWaterWeather({ ...box, roof: (x, z) => 1 - belt.transmission(x, z) ** 2, source })
```

`stems` lists `{x, z, radius}` at the waterline. `velocity` is a porous flow: it conserves water, slows inside dense clusters and speeds up in the gaps. `drag` sets the resistance. `transmission` is the remaining wave height, 1 / (1 + `loss` × frontal width along the path), averaged over a narrow fan of directions. It is a height, so square it for the energy that `roof` expects. `density` returns the frontal width per area in 1/m. Pass the same stems as contours to `shoreField` and `stoneCurrent` for the film, the local head and the eddies. A root needs a radius of two grid cells to steer the flow. Wave reflection and the mean set-up of the belt are omitted.

The study `?study=mangrove` uses this with a local weather field. That field occupies the texture slot of `foamDrift`, so the study draws its few foam lines itself. After a jump in time it replays the last five seconds.

## Surface motion

The surface uses the same [periodic three-slice blend](../src/waves.md) as the light field. Shading normals, interface height and the CPU floater sampler share the surface phase. At `surfaceSpeed` below 1, each successively shorter band runs at a further factor of `0.52 + 0.48 * surfaceSpeed`. At 1, all bands advance at their baked rates. The demo uses 0.27 for Lake, 0.34 for Creek and 1 for the other scenes. The local solver, bank wash, foam transport, spray, impacts, rain and sound keep their original time base.

Changing either speed via `water.set()` preserves the phase at the last render. `clear()` restores absolute elapsed time for deterministic replay. To stop the entire scene, hold host time constant and stop requesting frames until an input changes.

In crossing mode the shortest slopes contribute less near grazing angles. The shader broadens subpixel solar highlights and uses mip-filtered reflections. A small angular margin around each air-probe face prevents the filter from reading the next panel. Near the lens the probe supplies the reflection. The planar or traced contribution fades in between 7.5 and 21 cm above the gauge. With a probe present the internal mirror draw is skipped below that range. External mirror textures without mipmaps are supported at level zero.

## Water coverage

`level` is the world gauge. Without `bodies` the analytical interface extends to the far plane. The optional displaced crossing grid has the local extent given above. An empty array disables the analytical surface. For up to four visible patches per pass, supply local boxes or ellipses, with offsets in metres and slopes in metres per metre. The first valid ray intersection wins. Select visible patches upstream in a large world.

```js
water.set({ bodies: [
  { minX: -9, maxX: -2, minZ: -4, maxZ: 4, shape: 'ellipse' },
  { minX: 1, maxX: 6, minZ: -15, maxZ: 6, offset: 0.24, slope: [0, -0.015] }
] })
water.set({ level: gauge + 0.08 })
const surfaceY = water.levelAt(x, z)
```

The patch equation is gauge + offset + dot(slope, XZ − centre). `levelAt` returns the highest local analytical surface or negative infinity in gaps. A finite value describes the footprint, not whether terrain emerges there. Terrain still occludes the pass. Each pass shares a weather state, current map and optical settings. Boundaries do not create vertical side walls. Keep camera transitions inside a pool. Re-survey flow, depth, contact geometry and sunlight when a level change materially alters the channel.

### Curved and overturning sheets

Pass `sheet` to use the nearest rasterized water surface where the sheet is visible. Set `sheetOnly: true` to suppress the analytical plane outside it. The caller retains the sheet. Use `createWaterSheet({columns, rows, sample(u,v,p,index), deform(p,seconds,index)})` for custom geometry. Set `p.x, p.y, p.z, p.foam` in the sampler, then optionally deform the rest pose at a given time. The parameter grid uses +X across and +Z downstream. Tangents come from neighbouring displaced points. This custom callback runs on the CPU.

```js
import { createBreaker } from 'wateryjs'
const surf = createBreaker({ width: 28, height: 0.58, period: 4.8, length: 10, seed: 6138, runout: true })
await surf.prepareRunout(renderer)
water.set({ sheet: surf, sheetOnly: true, wetSand: true })
```

The crest travels toward +Z. `shore` sets its shoreline and `level` its gauge. `surf.crest(x,t)` supplies the launch phase for spray. For incident sea energy use `createCoastalForcing({spectrum, boundaryZ})` and pass the result as `forcing`. The breaker is a local profile. Where the lip lands it dents the trough and lifts a second, lower swell just shoreward, which rolls on as an uneven foam front. Its overhang, underside, entrainment and foam share the impact phase with the shallow-water boundary.

With `runout: true`, `createWater({renderer, sheet: surf})` prepares the solver on creation. Before attaching a new sheet with `set`, await `prepareRunout(renderer, signal)` as above. Early synchronous texture use selects CPU on the automatic path. The GPU path is renderer-specific. An unsupported renderer can use `runout: {backend: 'cpu'}`. Use `await surf.runout.measureReach()` for an occasional front measurement. A synchronous probe inside the active film, or reading `surf.stats.landward`, can build a CPU simulation on demand. A host sampling that edge continuously can choose the CPU path at startup.

`createCascade({spill, bed})` draws a waterfall and its receiving pool. The pool answers the water that lands. Strong strands raise boils and send out rings, and their foam drifts downstream in patches. All of it is a function of the landing history, so a seek reproduces the same picture. The free jet has a lower surface from section discharge and speed. For a suspended channel use `local: true` and `inletFloor` in metres. Link the same spillway to its feeding reach. The reach supplies the flow and floor in the overlap. In the overhang the receiving bed and the underside of the channel remain distinct. A custom discharge history can require CPU evaluation of the falling surface. The fall may be 20 m high. Use the sampling API for live geometry. The GPU grid retains a rest mesh on the CPU.

### Travelling barrel

See [offline baking and playback](barrel.md) for the worker commands, frame cache, cameras and limits. Keep the group at the origin and the camera inside the volume from (−10, 0, 0) to (10, 8, 12). Use Three’s WebGPURenderer with its WebGL 2 fallback.

```js
import {createBarrel} from 'wateryjs/barrel'

const cache=await (await fetch('/.barrel-cache/5.wbc')).arrayBuffer()
const wave=createBarrel({cache,quality:'film'})
scene.add(wave.group)
const frame=await wave.decode(0)
wave.update(frame)
renderer.render(scene,camera)
```

Decode ahead of display when possible. Indices start at zero within the cache. Update binds a decoded volume and reuses the spray buffers. Remove the group and call wave.dispose() at teardown.

### Water queries and contact

```js
// One simulation tick, then any number of cameras at the same time.
water.advance(t)
const top = water.query(x, z, {}, t)
const here = water.columnAt(x, y, z, t, {})
water.render(scene, camera, t, target)
```

- `levelAt(x,z)` samples the analytical gauge. `heightAt(x,z,t)` also considers waves or a built-in free sheet. An empty footprint has height `-Infinity`. A partial sheet falls back to the analytical surface outside its footprint unless `sheetOnly` is set.
- `query(x,z,out,t)` selects the uppermost interval. Check `valid` before using `surface` and `wet` before applying fluid forces. The record includes `bodyId`, velocity in m/s, normal, foam, sediment, material, ice piece and an accuracy label. A dry measured bed has depth 0. Unknown deep water has depth `null`.
- `columnAt(x,y,z,t,out)` selects the medium at a height. The wet span is bounded by `floor` and `ceiling`. In an air gap, `ceiling` is the next underside. `bed` is the underlying ground and `layers` counts water intervals. Under an intact floe, `iceBottom` cuts the water ceiling. Use a separate output object for each retained result.
- `createBuoyancy(water,{width,length,draft})` integrates wet spans at four stations. Its `sample(pose,t)` returns forces, torques, submerged volume and reusable station records. The host integrates the rigid body. For moving contact volumes call `createWaterInteractions({water,bed,mobility,listener})` and track each persistent id at simulation time.

### Networks, pressure and clocks

Connect reservoirs with `createWaterNetwork({bodies,links})`. Use absolute world XZ for the network, local XZ for the host camera and `water.query`, and `originXZ` for the translation. A network owns its levels. Leave the global level at zero and the manual `bodies` option unset. The fixed 60 Hz balance includes water in transit. Per-camera selection retains up to four visible bodies and reports dropped entries through `water.stats.network`. CPU sampling uses the complete index.

```js
import { createIceEdge, createIceContact, createWaterInteractions } from 'wateryjs'

const edge = await createIceEdge({ renderer, x: 0, z: 0, level: 0, thickness: 0.016 })
scene.add(edge.object)
water.set({ ice: edge })
const effects = createWaterInteractions({ water, listener })
const foot = createIceContact(edge, effects, { id: 'left' })
// Each physics tick, pass the lowest sole point in metres, or null on lift.
foot.track({ x, z, lowerY }, t)
water.advance(t)
```

The ice adapter detects a descending crossing against a breakable edge fragment. It keeps pressure while the anchored fragment flexes. Crack and release have separate events. Only release injects a water impulse. This is a bounded, prefractured patch with a load history and articulated pieces. The host places the patch and supplies contact poses. Use `foot.reset()` for a fresh load, then detach with `water.set({ice:null})` and dispose the effects and edge at teardown.

### Solid ice and icicles

`createIceMaterial` shades any closed mesh as ice. It is an opaque, lit three.js material: it writes depth, takes shadows and fog, and a water pass sees it as plain geometry. Thickness drives the colour from pale to deep blue. Cracks and air sit inside the body and shift with the view. `tint` is the colour left after `depth` metres and `scale` sizes the pattern. Optional per-vertex data comes in a vec4 attribute `ice`: thickness in metres (above zero), crack whiteness, snow and wetness. Live values are in `material.userData.uniforms`. `clarity` darkens the middle of thin, clear pieces and `ribs` adds growth rings along the local Y axis, `stretch` draws the inner pattern out along it. `wind: [x, z]` works snow into ridges, ripples and crust along that direction, and `crag` (metres per tile) makes the body old, broken glacier ice: a white, crumbled skin over blocks and splinters, blue where `ice.x` is above a metre, and more light through it where `ice.y` is high.

```js
import { createIceMaterial, createIcicles } from 'wateryjs/ice'

const ice = await createIceMaterial({ renderer, seed: 7, snow: 0.6, frost: 0.15 })
scene.add(new THREE.Mesh(blockGeometry, ice))
```

`createIcicles` hangs a seeded row of icicles on exact points, or `count` of them along `{line: [...]}`. An anchor is a position or `{position, normal, share}` with the outward normal and the share of drip water. Wet places freeze first and grow longest. Each icicle starts at its own threshold as a thin spike, then thickens and joins its neighbours at the root. The seed also picks a share of broken tips, stumps, twins on one root and broad cloudy blades. `blunt` from 0 to 1 rounds the ends: turn the object upside down with it and the row grows up from the floor. Drops hang and fall as a function of `seconds`. `iceCrust` grows a glaze over an indexed stone mesh, led by `cover(position, normal)`. It is a transparent film: thin parts wet and darken the stone, thick parts pool pale blue, and the edge is cut per pixel. With `snow: 1` it makes a soft snow cap. Both take `freeze` from 0 to 1. Lower it again to melt them. Anchors are in the space of the returned object. Gravity is its -Y axis.

```js
const row = await createIcicles({ renderer, anchors: { line: lipPoints }, count: 60, length: [0.06, 0.9] })
cliff.add(row.object)
row.set({ freeze, seconds: t }) // the same values always give the same picture
row.dispose()
```

#### Things inside the ice

`createIceView({sight, scale})` lets an ice material show opaque objects that stand inside it. Pass the view as `within` to `createIceMaterial` or `createCascadeIce`, and call `capture` before every picture with the same camera. It draws the host scene once more without that ice. The material then bends the picture, tints it by the way through the ice and blurs it with depth and cloud. Snow, frost and cracks cover it. `sight` is the way in metres after which a third is left, and can be changed at any time. `clarity: 1` with low `cracks` and `frost` shows the most. One view serves any number of ice materials. Without `within` nothing changes and nothing is drawn twice.

```js
import { createIceMaterial, createIceView } from 'wateryjs/ice'

const view = createIceView({ sight: .5 })
const material = await createIceMaterial({ renderer, clarity: 1, within: view })
// Each picture:
view.capture(renderer, scene, camera)
renderer.render(scene, camera)
```

The picture depends only on the scene and the camera. Ice behind ice of the same view is left out. With `shadowMap.autoUpdate` the shadows are drawn twice, so refresh them by hand where the cost matters.

### Glacier front

`createGlacier` builds a calving ice wall with its field, bergs and brash. `height` and `width` are metres, the wall faces +Z and stands at `waterline`. Give it a `sea` from `createOpenSea({scene: true})` and all floating ice rides that sea. `events` or `calve(at, {where, size, style})` break towers off at a given second. Add them in order of time. An event is prepared in small steps during the 14 seconds before it, or at once after a jump. `where` is metres along the wall, `size` runs to 1 and `style` is `auto`, `drop` or `lean`. The course is closed form, so any time can be shown directly. `freeze` closes sheet ice from the wall outwards, stops the meltwater and grows icicles. A falling tower breaks the sheet and pushes it aside. `update` returns true when a static shadow map must be drawn again.

With `scene: true` the sea also reflects and refracts solid objects: call `sea.capture(scene, camera)` after `sea.update`. Its option `skip` lists objects with no part below the surface. `glacier.simple(true)` before and `glacier.simple(false)` after the capture use lighter meshes for it. `sea.burst({x, z, at, height, length, speed, foam})` sends out a ring wave and returns a function that takes it back. The last three bursts are drawn.

```js
import { createGlacier } from 'wateryjs/ice'

const glacier = await createGlacier({ renderer, sea, seed: 7, events: [{ at: 5, where: -18, size: 0.9 }] })
scene.add(glacier.object)
sea.advance(t)
if (glacier.update(t, { camera, freeze: 0 })) light.shadow.needsUpdate = true
sea.update(camera, t)
sea.capture(scene, camera)
```

Pack ice floats on the open sea. Create the sea with `ice:true` and a probe grid, then hand it to `createPackIce`. Floes, pancake ice, brash and pressure ridges ride the waves that the sea draws, and the sea in turn loses its swell inside the ice, shows the submerged feet and mirror images of the floes and freezes over between them. `freeze` runs from loose floes (0) over grease ice, thin dark ice and pancakes to one sheet (1). `melt` is a second number for the season: it rounds the floes, opens ponds and breaks the new ice along cracks, so the way down looks different from the way up. The picture depends on the time and these two numbers only. Contact between floes is solved from the drift at that instant and keeps no history. Pass the camera to skip pieces that cannot be seen. Pass the sea's `swell: { period, heading }` and the floes answer it a little late, so it washes over their rims. `pack.landmarks` lists the raised slabs with their place and height.

```js
import { createOpenSea } from 'wateryjs/offshore'
import { createPackIce } from 'wateryjs/ice'

const sea = await createOpenSea({ renderer, ice: true, physicsGrid: 64 })
const pack = await createPackIce({ renderer, sea, extent: [300, 240], position: [0, -90],
  concentration: 0.82, thickness: 1.9, size: 19 })
scene.add(sea.object, pack.object)
// Each frame, after the camera has moved.
sea.update(camera, t)
pack.update(t, { freeze: 0.4, melt: 0, camera })
const { covered, top, bottom, nx, ny, nz, floe } = pack.query(x, z)
```

By default the open water lies towards +Z, 30 m inside the extent. `edge: { heading, offset, waviness }` moves that border, `edge: false` fills the extent. Beyond the extent the sea shader repeats the pattern without solids. Queries cover the floes, not pancakes, brash or ridge blocks. Do not combine pack ice with `sea.rebase`.

For the ship and skiff, `advance(t)` runs a fixed number of ticks. A rewind restarts deterministic replay, including the ship's initial settling interval. The default `maxSteps` is 36,000 per call. Checkpoint external controls separately if they change with time. For the independent beach solver use `primeAt(t)` for a long seek. Its normal replay limit is 16,384 steps. The ocean, swash and lagoon keep render data on the GPU where supported. Explicit asynchronous measurements can require readback. The ocean's cropped pressure grid omits short wavelengths and reports its RMS estimate.

## Optical controls and budgets

For underwater close-ups, `particleScale` multiplies the physical radius of suspended grains (0.25–4, default 1). The suspended material still requires `sediment` and a nonzero `crossing`. A wider lens can see the full ring of total internal reflection. In the demo use `?scene=lake&view=snell&env=original` for the continuous move from the illuminated bed to the sky.

| Setting | Meaning |
| --- | --- |
| `backend` | Wave baker only. `auto`, `cpu`, or `webgpu`. The draw backend follows the renderer. |
| `detail` | Creation option. Add a 64-layer short-wave band. The two-band atlas uses 12 MiB, the three-band atlas 16 MiB before mipmaps. |
| `samples` | Creation option, `0` (default) or `4`. Multisample the opaque scene that `render()` draws, so thin leaves and twigs stop blinking. Depth stays one sample per pixel. Costs about 48 bytes per pixel of GPU memory. `createAirProbe` takes the same option. |
| `crossing` | 0 disables the displaced camera window. A positive value up to 0.45 m uses at least the camera near distance. Use 0.105 m for the demo. Requires one unbounded level with terrain occlusion. |
| `foamDrift` | Integer 0 to 4096. Default 0. Positive counts need a bank, a current map with nonzero foam sources, a single level and no displaced sheet. Budgets up to 1024 use a 1024-pixel long edge, larger budgets use 2048. |
| `bank`, `shoreFoam`, `runup` | Optional `shoreField` and independent foam and wash gains from 0 to 2. |
| `airProbe` | Optional linear 3 × 2 atlas from `createAirProbe`. Without it the environment is the transmitted sky. |
| `lightField` | 0 disables the local pass. Use 64–768 cells per side over a 5.76 m square. Requires a renderable HDR target, sunlight, waves and a single level. The spectral fallback still lights the bed outside its bounds. |
| `surfaceSpeed` | 0 to 2, default 0.34. At 0, free spectral waves hold their phase. |
| `causticSpeed`, `scattering` | 0–2 for the spectral light clock, default 0.24. At 0, impacts still affect the light. The 0–3 scattering gain scales submerged sunlight with an active light field. |
| `resolution` | Internal opaque target scale (0.125–2). The host's external targets keep their size. |
| `sun`, `sunlight`, `intensity` | World direction to light, linear RGB and strength. Submerged direct light is traced back from the receiver to its own refracted entry (see [From the air to the bed](#from-the-air-to-the-bed)). |
| `directShare` | 0–1, default 0.6. Estimated share of direct sun in the radiance of the opaque scene. Only this share passes the surface with Fresnel transmission, can be blocked by `shades` and is modulated by caustics. |
| `shades` | Up to two sun occluders `{centre, u, v}`: rectangles with half axes in metres. Their penumbra follows the finite solar disc. `null` (default) disables them. |
| `inspect` | Up to three diagnostic names (not `final` or `wetness`) drawn as minified insets in the lower right corner, first name leftmost. `null` (default) disables them. |
| `environment` | Equirectangular texture, −Z at U = 0.5, +Y at V = 1. `horizon` and `zenith` supply the analytic fallback. |
| `environmentIntensity` | 0.01–8, default 1. Brightness of the reflected `environment`. Use the factor the visible sky is drawn with. |
| `reflections`, `mirror` | Screen trace by default. A positive mirror scale up to 1 enables an extra clipped camera in `render` for the unbounded mean plane. Use 0.46 for the demo tier. |
| `reflected` | Optional host mirror texture for `compose`. Use `createWaterMirror(renderer).capture(scene,camera,level,width,height)` after updating the camera. |
| `survey` | Optional static top-down colour/depth capture. Offscreen refraction and reflected underwater rays can read this layer. |
| `wind`, `rain`, `waves`, `caustics` | Wind energy 0–2, precipitation 0–1, wave multiplier 0–4, refracted irradiance gain 0–10. |
| `tint`, `density`, `haze` | In-scatter colour, underwater attenuation, aerial attenuation. |
| `debug` | `final`, `height`, `normal`, `flow`, `reflection`, `receiver`, `depth`, `caustics`, `foam`, `fresnel`, `silt`, `waterline`, `shore`, `drift`, `source`, `wetness`, `vorticity`, `contact`, `confidence`, `path`, `receiverId`. Confidence shows the transmitted receiver weight in green (screen or survey), the pixel's own point with its offset withdrawn in red and the Fresnel-weighted reflected receiver in blue. Path ramps the underwater optical path from blue (0) to red (1.2 m). Receiver ID shows the strongest source: own point red, screen green, survey blue, mirror or local trace yellow, air probe magenta, sky cyan; below the surface the dark teal is the water column alone. Contact shows the hull lift (solver history plus analytic head, ×70) in red for a raise and blue for a drawdown; green is entrained air plus the speed of the velocity delta. Vorticity shows opposite signs of local rotation in red and blue. Drift shows the moving density and its halo. Source shows field emission in red and bank potential in green. Wetness shows the exposed damp band. Height visualizes spectral and local perturbations. |

```js
import { createBedSurvey } from 'wateryjs'
const bottom = createBedSurvey(renderer, {
  minX: -4, maxX: 4, minZ: -6, maxZ: 4, level: gauge,
  depth: 4, width: 1024, height: 1024
})
water.set({ survey: bottom.capture(scene) })
```

A 512-pixel air probe uses six atlas tiles, about 22 MiB with HDR colour, mipmaps and depth. The 448² light field uses about 1.53 MiB. The interface depth pass reuses the sheet target. The default HDR opaque pair costs approximately 12 bytes/pixel including depth. A sheet adds about 8 bytes/pixel and the mirror adds another opaque pair at its scaled resolution plus about 2.67 bytes per mirror pixel for filtered HDR colour in crossing mode. A 1024² HDR bed capture is approximately 12 MiB. The survey is static until explicitly recaptured. A view-dependent material in this orthographic cache may look different from its perspective shading.

## Current, impacts and weather

`currentMap` stores X/Z velocity in m/s, foam potential and direct sunlight visibility. The optional `depth` input encodes the first metre in one extra byte. Use 0 for dry and solid cells. Without a depth channel the dynamic solver treats the map as fully wet. `current: [x,z]` adds uniform drift. `flow` scales the map. `water.sample(x,z,out,seconds)` includes the optional moving wake. Its result excludes transient GPU simulation history. See [bakeReach and stoneSection](../src/reach.md) for the survey.

- `dynamics: 0` disables the simulation. Use 32–768 cells along the larger axis with a current map and renderable half floats. Two RGBA16F targets retain height, velocity, transported foam and suspended sediment. The wave speed is capped by grid spacing. Steps run at 60 Hz with up to three updates per frame. Larger clock jumps or rewinds reset the field. For repeatable motion replay the same time sequence.
- `disturb(x,z,strength=1,seconds)` queues one of six bounded pulses, strength 0–4. `wade(x,z,seconds,strength)` emits by path length. Pass zero to break a track. `sediment` scales turbidity and the faint submerged flecks from 0 to 1. `createWaterSpray` provides a separate instanced object. Add it to the host scene, call `impact(x,y,z,seconds,strength)` on contact and `update(seconds)` before rendering. Cap its instance count with `budget`. For a calmer look pass `families: true`: 6 to 14 drops share a launch, rest for an irregular `pause` (mean seconds, default 0.45), and fade near the end of their flight or below about two pixels, judged from `update(seconds, camera, height)` with the output height in pixels. Add `blend: true` for soft alpha where the water writes depth, as in the skiff pass (hand that object to `skiff.render(scene, camera, seconds, spray.object)`); with `createWater` leave it off.

### Splashes

`await createSplash({renderer, source, sun, diffuse, ambient, level})` draws torn sheets, drop clusters and mist. Attach it with `await water.setSplash(splash)`, on either `createWater()` or `createSwashWater()`. The water pass draws it after its own surface and fades it against the opaque scene and the folded sheet. Call `water.setSplash(null)` before `splash.dispose()`.

- `createSurfSplash(breaker.zone)` follows each plunging front: the splash-up at touchdown and the drops stripped from the lip. `wind` and `amount` scale them.
- `createShoreSplash(createSwash({beach, waves, cell:.14, rate:60}))` runs a coarse CPU twin of the visible waves and throws water up where its surface jumps against rock. It works with the WebGPU solver without a readback.
- A custom source is `{rate, history, reset?(), step(time, emit, random)}`. Emission runs on fixed ticks and each flight has a closed form, so the result does not depend on the frame rate.
- `contact(id, {x, z, radius, depth} | null, seconds)` registers up to four moving bodies by persistent id: waterline radius 0.005–2 m and immersed depth 0–3 m. Unknown fields throw. Send a sample whenever the host moves the body; fixed 1/60 s ticks interpolate between samples, so long path segments are subdivided. `null` lifts a body out over 0.3 s; a new body ramps in over 0.18 s. A jump over 0.75 m, a speed over 8 m/s or a rewind restarts the source instead of sweeping through the gap (`stats.contact.jumps`). Each tick the solver receives the change of the displaced column at the departure point of its own transport: volume ahead of the hull, relief behind it, in the water frame, on wet cells only. A body held still in a current therefore keeps damming it; a body at rest in still water adds nothing. A momentum map at the current-map rectangle (two RGBA16F targets, 320 cells on the longer axis, 2 × width × height × 8 bytes, about 0.84 MiB for the 320 × 172 creek map) carries the velocity delta, entrained air from shoulder shear and immersion speed, and a foam clearance under the hull. It drives drifting foam, the moving wake and the solver's foam, then stops itself 4.5 s after the last body. The steady bow bulge, flank drawdown and a Kelvin wake are added analytically in the composite. Floaters can call `water.query(x, z, out, seconds)` for `surface`, `depth`, `vx`, `vz` and the normal; it includes the analytic hull head and an approximate CPU estimate of the velocity delta (`accuracy: 'analytic'`). `advance(seconds)` runs the fixed ticks without drawing, for deterministic replay.
- Contact limits: the analytic head and Kelvin wake do not feed back into the solver. Without half-float targets or a current map the momentum map is skipped and only the CPU estimate remains (`stats.contact.mode`). The static survey is withheld where a refracted ray can reach a registered hull before it passes beneath its draught (miss distance of the hull axis from the ray's horizontal track), but not for other moving objects. A sphere is the only modelled hull shape.
- `water.weather(weatherState)` reads AllWeatherJS wind energy, rain, sun, sunlight, tint and horizon. Supply the returned state from the host update, and the same elapsed seconds to the water renderer. Wind changes energy at the precomputed spectrum heading. No weather library is imported by WateryJS. For spatial variation attach a `createWaterWeather` field. A sheet using a bank or runout, and a creek using the drift atlas, can occupy the same sample slot. Check `water.stats.localWeather` to see whether local forcing is active.
- `water.stats` reports backend, atlas bytes, simulation dimensions and step count, internal target size, mirror activity and frame time coordinate. For frame cost use actual GPU timestamps, as in `tools/bench.mjs`.

### Standing time and hanging drops

A picture is a function of the seconds you pass, never of the frames drawn. Hold the clock at `t`, or advance it at a hundredth of its speed, and the fall stands or creeps: sheet, pool, rings, spray, mist and light. Move only the camera. Call `water.render(scene, camera, t)` each frame as before, pass the same `t` to `spray.update`, and leave `dt` out of everything the scene itself animates. The local wave solver steps at 60 Hz of host time, so ripples from `disturb()` hold between two ticks of a very slow clock. After a jump it starts calm. Disturbances from before the jump do not return.

`createDropletCloud({renderer, cascade, count, seed})` hangs up to 300,000 single drops in the air around the fall. Each follows its own ballistic flight off the sheet or the landing line, computed in the vertex stage. They leave in bursts: crowns at the foot, threads off the lip that pinch into beads, a little dust, and empty air between. Near drops show the scene behind them upside down, far ones are faint points that burn only against the sun. They cast no shadow, and nothing is uploaded per frame. `size` scales them, `count` can be lowered at any time.

```js
const cloud = createDropletCloud({ renderer, cascade, count: 100000, seed: 6138 })
await water.setSplash(cloud)
// Time stands, the camera flies.
water.render(scene, camera, 4.3)
```

### A fall that freezes

`createCascadeIce({renderer, cascade, seed, bulk, icicles, snow, ...look})` builds the solid twin of a cascade: fused columns on the streamlines of the water, splash cones, a shelf and a lid on the pool. Add `object` to the host scene. `set({freeze, wet, seconds})` moves the water and the solid together from 0 (liquid) to 1 (standing ice). Edges and thin places go first, the last strands run until about 0.8, the pool near the fall closes last. Lower the value to melt, with `wet` for the sheen. Spray, rings and foam end where their source is frozen. The picture depends on time and freeze alone. The mesh is built once and grows in the vertex stage, and only the frozen part is drawn. The build is cut into short tasks, so a running host can start it without `await` and add the object later. `await water.compile(ice.object, scene, camera)` before `scene.add` compiles its shaders without blocking, and `await cascade.compileFrost(renderer, camera)` does the same for the half-frozen water once the first frame is drawn. `set` returns true when the level changed: refresh a cached shadow map then. Without it, `cascade.setFreeze(value)` stops the water only. At 0 the tables and the second shader are never built.

```js
const ice = await createCascadeIce({ renderer, cascade, seed: 6138 })
scene.add(ice.object)
if (ice.set({ freeze: .5, seconds: t })) renderer.shadowMap.needsUpdate = true
water.render(scene, camera, t)
```

The lab shows it with `?scene=falls&study=frost` (`view=front`, `arc`, `foot` or `lip`). `freeze=` holds one level and `speed=` slows the water for stills.

## Shore level and slow memory

A varying level needs a shoreline that follows it, water that stays behind and ground that dries afterwards. These are kept apart:

- `shoreStages({...shoreFieldOptions, levels, obstacles})` bakes one shore map per level (2–16 increasing levels, pass `obstacles(level)` to cut the stones at each level). Bed heights and current samples are shared between stages. The result is a valid `bank`. With such a bank `water.set({level})` blends the two neighbouring stages in 1/32 steps on a change of quantized level. A supported WebGPU renderer uploads the stack once and blends on the GPU. WebGL 2 uses the CPU blend. Inspect `stats.shore.uploads` and `stats.shore.blends`. Use `bank.fork(level)` to share the immutable stages across independent level cursors. The signed distance crosses zero between stages, so the contact film, shore foam and wash follow the actual contour without a second edge. A stage at level 0 is byte-identical to `shoreField`. CPU consumers that read `bank.data` once (stone current, vortex schedule, foam paths) keep the map of the level at which they were built.
- `createShoreMemory({minX, maxX, minZ, maxZ, cell, ground, low, high, swash, drying, seep, capillary, seed})` is a host-owned CPU tile (at most 262144 cells, about 33 bytes per cell). `advance(seconds, levelAt)` replays fixed 1/20 s steps from a known start; a rewind restarts it. Each cell keeps its last wetting time and a water surface. The lowest escape height to a free tile edge (`depressionStorage`) decides whether a hollow is connected: cells whose spill stands above the level keep water, which then only sinks by `seep` m/s. A film dries with `exp(-age/life)`, where `life = drying × porosity × (1 + 2.5 exp(-height above the water table / capillary))`. Nothing is wetted above the highest level plus `swash` (`swashReach(wind, runup)` gives the edge wash amplitude). `summary()` reports retained volume in litres, wet and film areas, the run-up and up to four hollows.
- `water.set({memory})` copies the summary into uniforms: 16 height bins of wetting age, the run-up, the drying constants and four pond ellipses with their surface height. The composite darkens and glosses ground by the same life time with per-pixel porosity noise, and draws each retained pond as its own plane above the stream: Fresnel sky and screen-space reflection, a silt floor, a meniscus and absorption over the real path. The visible outline comes from the opaque depth below the pond surface. The composite already uses all 16 sampled texture slots, so the memory travels in 14 vec4 uniforms and adds no texture. Without a memory the 0.5 path is unchanged.
- `stream` (0–1, default 1) gates the current without re-baking: velocities, foam energy and the solver use `flow × stream`, and the vortex window and drifting foam follow a flow clock that stands still while the stream is off. `wakePeriod` (20, 40 or 60 s) lengthens the vortex window with the same release density and new surge phases per 20 s group, so a long watch does not repeat the same spiral; foam paths get 4 releases per 20 s. The 20 s window remains the cheap reference profile.
- Memory: a seven-stage creek bank holds 7 × 0.84 MiB on the CPU plus the 0.84 MiB blended map. A 60 s vortex window keeps about 4.8 MiB of CPU tables. Its foam path atlas is three times wider (about 13 MiB RGBA16F for 2150 trails instead of 4.5 MiB). The 106 × 111 study tile uses about 0.4 MiB.
- Limits: the shader receives wetting age by height, not per cell, so spatial differences come from porosity noise and the pond rims, not from local splashes. Pond outlines are bounded by ellipses around the CPU components; a pond spilling over its saddle can show a thin sheet a few centimetres beyond the rim. The pond reflection uses screen-space rays and the sky, not the mirror capture. The current map and its depth byte are baked at one level. Drying and seepage are time-compressed for the study (3 s life, 0.6 mm/s).

The study `?scene=creek&study=bank&view=near` lowers a gravel bar with two hollows and a cut bank by 12 cm, turns the stream off and on and raises the level again in a 20 s cycle with a 60 s vortex window. `view=far` shows the bend. `window.study.proof()` returns the retained volume in the hollows in litres, with level, run-up, stream gate, wet and film areas, wetted discharge through the bar section in L/s and the pond list.

## From the air to the bed

Refraction, reflection and sunlight share one metric space: world metres along rays, eye depth from the same clip planes, and one sun direction.

- Refracted receivers. From the displaced surface point the transmitted ray is marched in metres with six quadratically spaced steps, up to 2.8 times the estimated water path. The first step behind the opaque layer brackets a crossing, and five Illinois regula falsi steps on the local tangent keep the best point. A receiver is accepted only below the level, inside the clip range and the screen margin, with a depth residual within the pixel footprint. A ray almost parallel to the layer and a large overshoot with a large residual (a thin foreground occluder) are rejected. Rejected or off-screen rays fall back to the bed survey, then to the pixel's own submerged point with its offset withdrawn. Positions are never interpolated towards a dry foreground.
- Below the surface, total internal reflection uses the same metric search, then the survey, then the probe. Above the surface, reflection uses a planar mirror or local screen trace, the air probe near the lens, then the sky. The Snell window edge is softened over about one pixel of the critical angle. Each frame uses its own captures (`stats.optics.history` is `'none'`).
- For floating leaves, the submerged view reuses opaque colour and depth at the water exit. A camera-ray hit within 12 mm of the interface masks the distant sky in the transmitted light, fading out by 36 mm. Only the first 6 mm can mask total internal reflection. This short-range approximation uses no additional capture.
- Sunlight starts at the actual receiver. Two fixed-point steps on the stored ray field find the entry whose refracted sun ray reaches the receiver. Visibility (declared `shades`, then the canopy gate of the current map at the entry), Fresnel transmission at the sun's incidence, extinction along the true refracted leg and the focus of the ray bundle all use that entry. Caustics are only drawn on receivers that pass the same confidence test as their colour, and are filtered by the pixel footprint. They keep the 0.24 light clock. The diffuse share `1 − directShare` follows the depth with an average cosine of 0.83.
- Underwater, extinction runs over the submerged part of each path only, and the waterline is resolved per pixel at the lens. There is no whole-image switch at camera height 0.

`water.sunlight(x, y, z, out, seconds)` is the CPU twin for one receiver. It solves the entry with Newton steps on the light-clock wave slopes and returns `irradiance` relative to the dry unshaded sun, with `entryX`, `entryZ`, `leg`, `det` (areal magnification), `focus`, `transmission`, `transmittance`, `open`, `canopy`, `iterations`, `residual`, `converged` and `conditioned` (false at a caustic fold). It reads no GPU state (`accuracy: 'analytic'`), so mip filtering and local solver history are absent. The helpers `waterRefract`, `waterReflectance`, `waterExtinction`, `sunEntry`, `sunFocus`, `sunBend`, `shadeCover`, `sunOpen` and `packShades` are exported for tests and hosts.

```js
water.set({
  directShare: 0.55,
  shades: [{ centre: [1.92, 0.095, 0.55], u: [0.36, 0, 0], v: [0, 0.065, 0] }],
  inspect: ['confidence', 'path', 'receiverId']
})
const light = water.sunlight(2.3, -0.2, 1.26)
```

The study `?scene=lake&study=optics&view=transit` (also `scene=creek`) builds a striped basin with a slanted, ringed post through the surface and a shadow blind against the backlight. In a 12 s cycle the camera descends from a dry view through a rolled split view to the bed, looks up into the Snell window and pans fast past the depth jump at the image edge. `inspect=0` hides the insets. `window.study.proof()` returns the direct sun flux at a submerged receiver on the sunlit side of the post relative to the dry unshaded sun, with its entry, leg, focus and the CPU march through the image centre (air and water lengths, receiver and interface).

Limits: one opaque depth layer, so a receiver hidden behind a foreground object is replaced, not reconstructed. The survey is a static top-down layer. Occluders are rectangles; other scene objects do not cast refracted shadows. The water surface orientation used for the sun entry is the light-clock wave field, not the local solver or hull heads. The GPU entry uses two fixed-point steps without a fold test; the CPU twin reports folds.

## Light streams and ponds

`createWaterSurface` draws one transparent surface for `WebGLRenderer` without captures or simulation. By default it is a rectangle. Two geometry builders fit it to a landscape:

```js
import * as THREE from 'three'
import { createWaterSurface, createCourseGeometry, createPondGeometry } from 'wateryjs/surface'

const brook = createWaterSurface(THREE, {
  geometry: createCourseGeometry(THREE, [
    { x: 0, y: 12.4, z: 0 }, { x: 20, y: 12.1, z: 6, width: 4 }, { x: 45, y: 11.6, z: 2 }
  ], { width: 2.6 }),
  flowSpeed: 0.7, windSpeed: 0.6, matchScene: true
})
const pond = createWaterSurface(THREE, {
  geometry: createPondGeometry(THREE, outline, { shelf: 3 }), waterLevel: 11.6, matchScene: true
})
scene.add(brook.mesh, pond.mesh)
brook.syncSignals(null, deltaSeconds)
```

Order the points of a course downstream. `y` is the water level and `width` the distance between the banks, both in metres. The curve passes through every point. Ripples run along the bed, turn with it and slow down towards the banks. `ripple` scales the fine ripples, for example 0.4 for a sheltered pond. A pond lies flat at `waterLevel`. Its centre has to see the whole outline. Let both surfaces reach a little into the ground, so that the terrain draws the shoreline.

`matchScene: true` applies the tone mapping and output colour space of the renderer and the fog of the scene. The banks need a carved bed in the terrain: the shader has no scene depth and estimates it from the distance to the edge. The sky reflection is one colour, `skyColor`. For reflections, refraction and waves with a bed, use `createWater`. Try [examples/courses.html](https://github.com/maxliebscher/WateryJS/blob/main/examples/courses.html).

## Still ponds with a mirror

`createStillSurface` draws a calm pond as one ordinary opaque mesh for a `WebGLRenderer` host that owns its frame, for example with accumulated stills or its own tone mapping. It reflects the scene in a planar mirror.

```js
import { createStillSurface } from 'wateryjs/still'

const pond = createStillSurface({ outline: [[0, 0], [30, 0], [30, 18], [0, 18]], level: 11.6, ripple: 0.05 })
scene.add(pond.mesh)
pond.update({ seconds, sun: directionToSun, sunlight: 0xfff0d6 })
pond.capture(renderer, scene, camera, width / 2, height / 2)
renderer.render(scene, camera)
```

`outline` is a simple polygon of `[x, z]` points and may be concave. `holes` lists islands. `ripple` is the steepest slope of the small waves and `drift` their speed in metres per second. Call `capture` before every picture with the camera of that picture. Its last argument lists objects to leave out of the mirror. The camera has to stay above the water. There is no refraction, bed or shoreline foam: `deep` is the one colour that comes back out of the water. Try [examples/still.html](https://github.com/maxliebscher/WateryJS/blob/main/examples/still.html).

## Limits and technical references

The main ray sees one opaque depth layer. Reprojection rejects foreground and limits screen-edge displacement. The survey adds a second direction, so hidden receivers still rely on the available captures. A mirror is exact only at the reference plane. Off-plane waves perturb it by an estimated ray length. River and lake crossings use the displaced interface. Jets and overturning profiles sample the lens against layered columns. A native runout samples the film texture. The lens grid interpolates across small features, and a very thin fold or isolated droplet can change sides within one cell. The crest model, advected foam and shallow-water solver approximate a local break. The package has no general three-dimensional fluid solver.

Research used to compare approaches includes [SIGGRAPH 2016, Water Technology of Uncharted 4](https://www.advances.realtimerendering.com/s2016/index.html), [GDC 2023, Open-World Water Rendering and Real-Time Simulation](https://media.gdcvault.com/gdc2023/Slides/Open-World%2BWater%2BRendering%2Band%2BReal-Time%2BSimulation_Mao_Zhenyu%26Wu_Kui.pdf), [McGuire and Mara on screen-space ray tracing](https://jcgt.org/published/0003/04/04/), and [screen-space refraction via Newton's method](https://jcgt.org/published/0015/01/03/). WateryJS uses a limited height correction, not the full tangent-plane solver. The [Game World Art shoreline commentary](https://www.youtube.com/watch?v=pmCU5BedjIs) motivated an independent experiment with continuous folds, opposing flow and wet sand. Its account of the original implementation is speculative.

The inland composite uses all 16 baseline sampled texture slots in its fragment stage. It has been tested on desktop Chromium. On Windows the WebGL 2 shader compiler can emit X4000 warnings about translated functions. Both the depth masks and rendered colours were checked against WebGPU. Mobile layouts were tested in desktop viewports.

## Historical timing sample · 0.5.0

Production build 0.5.0, Windows, RTX 3080 Laptop GPU, native WebGPU, headless Chromium, Three.js 0.185.1, 1920 × 1080 at DPR 1 and seed 6138. Each row uses 24 warm-up frames and 100 measured frames. CPU measures submission with performance.now(). GPU sums the timestamps of recorded render passes, including the test scene. Both columns give mean / p95 in milliseconds. These timings exclude asset preparation, atlas baking, static surveys, path baking, query readback, unrecorded GPU work such as mip generation and presentation.

Dry draws the same scene without the composite. Screen uses screen-space reflections. Mirror uses a reflected scene at 46% linear resolution. The creek adds the moving current pass and one instanced foam draw. The pool camera looks down on the wake, with the mirror enabled. The crossing views skip the extra mirror draw near and below the waterline. Wet views include a 448² sun-ray field, a displaced interface, the detailed spectral atlas and the local simulation.

| Scene | View | Mode | CPU ms | GPU ms | Passes | Draws |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| creek | hero | dry | 0.923 / 1.400 | 0.520 / 0.526 | 2 | 24 |
| creek | hero | screen | 1.542 / 2.000 | 1.387 / 1.834 | 8 | 30 |
| creek | hero | mirror | 1.933 / 2.600 | 1.342 / 1.350 | 9 | 53 |
| lake | hero | dry | 0.623 / 0.800 | 0.604 / 0.609 | 2 | 26 |
| lake | hero | screen | 0.781 / 1.000 | 1.512 / 2.086 | 6 | 30 |
| lake | hero | mirror | 1.149 / 1.600 | 1.193 / 1.203 | 7 | 55 |
| creek | split | crossing | 1.353 / 2.000 | 0.940 / 0.966 | 8 | 30 |
| lake | split | crossing | 0.738 / 1.000 | 1.017 / 1.086 | 6 | 30 |
| creek | bottom | crossing | 1.376 / 2.100 | 1.189 / 1.537 | 8 | 30 |
| lake | bottom | crossing | 0.726 / 1.000 | 1.378 / 1.592 | 6 | 30 |
| lake | window | crossing | 0.732 / 0.900 | 1.336 / 1.764 | 6 | 29 |
| creek | pool | mirror | 1.829 / 2.400 | 1.344 / 1.348 | 9 | 53 |

For example, run `npm run bench -- http://127.0.0.1:4173/ 100 lake bottom` with a local preview. Omit the view argument for the default camera.

## Historical motion checks · 0.5.0

The foam test follows visible pixels behind the large creek stone at 100 ms intervals. It compares the rendered mask at the predicted position with the original pixel and a point moved against the current. In native WebGPU the signal remaining after 100 ms is 87.5% along the current and 60.7% at the same pixels. In the return flow it is 86.7% and 52.2% respectively. WebGL 2 gives the same rounded percentages. In the WebGPU top-down vorticity view the blue peak moved 57 cm downstream from 1.9 to 4.8 s, and the red peak moved 56 cm from 4.6 to 7.5 s. Both weakened along the way. These are positions of the strongest local rotation within each search area. Run `npm run test:foam` against a preview on port 4173.

The camera test samples 41 heights, with a step of 3.5 mm, in the creek and the lake. It compares the visible underwater fraction and the CPU height estimate to the rendered waterline. It runs both renderers with ordinary and reversed depth. The peak change of underwater area was 3.93 percentage points, with the CPU estimate within 0.11 mm of the rasterised mask in this undisturbed test.

The surface test measures fixed water patches at 896 by 630 from 2.1 to 10.1 s (481 frames at 60 Hz or 241 frames at 30 Hz) with seed 6138 and native WebGPU. The lake camera is 4 cm above the gauge near the lilies. The creek patch lies downstream of two rocks. A jump is an absolute change of more than 24 display luma codes out of 255 between adjacent frames. Percentages pool all sampled pixel pairs. Motion is the mean absolute change in luma codes.

| Patch | Motion 0.4.0 | Motion 0.5.0 | Jumps 0.4.0 | Jumps 0.5.0 | 99th percentile 0.5.0 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Lake 60 Hz | 2.608 | 2.608 | 1.109% | 1.109% | 26 |
| Creek 60 Hz | 1.537 | 1.726 | 0.127% | 0.204% | 15 |
| Lake 30 Hz | 4.791 | 4.791 | 3.483% | 3.483% | 45 |
| Creek 30 Hz | 2.797 | 3.088 | 0.749% | 1.014% | 25 |

The creek patch includes moving wakes and foam, so local motion increases. The lake result is unchanged. At 60 Hz the lake and creek views changed by 16.05 and 11.43 codes on average over the first quarter second. The surface test checks this longer interval and contrast to catch frozen or overly blurred water. Results apply to these views, times and render settings. Use `npm run test:surface` for 60 Hz or `npm run test:surface -- http://127.0.0.1:4173/ current 241 gpu "{}" final 30` for 30 Hz.

The light test keeps the camera stationary and samples the lower half of a 768 × 432 frame at 60 Hz. In the 121-frame sequence the mean absolute difference of successive 8-bit display luma values was 0.99 for the creek and 1.14 for the lake. The respective 99th percentiles were 5 and 6. Over the two seconds the first-to-last mean difference was 14.28 and 17.95. This tests temporal smoothness alongside visible movement. It does not measure reflections, the entire view or dropped presentation frames.

## Clear ice

Start Vite with `npm run dev` and open
`/examples/ice.html?view=own` for the ten-second bay shot.
Append `&gl` to force WebGL 2 or `&frame=96` to hold a frame.
Append `&cache=/test-results/ice2048` for a [local optical bake](film.md).
The browser reads the film cache with simpler shading and geometry.
The separate regression cache described in the film workflow supports
`/examples/ice.html?view=glide&cache=/test-results/ice-test`.

```js
import {createClearIce,iceMarks} from 'wateryjs/ice/clear'
import {MeshStandardNodeMaterial} from 'three/webgpu'

const marks = iceMarks({seed: 6138, thickness: .15})
const ice = await createClearIce({marks, size: 160})
scene.add(ice.object)
mesh.material = ice.submerged(new MeshStandardNodeMaterial({color: 0xb6c666}))
scene.add(mesh)
```

Use Three's WebGPURenderer with either backend. Keep the eye above y=0,
the slab at the origin and submerged meshes entirely below the bottom
face. Size is the side length in metres. The default mark patch covers
the camera path near the origin. Pass your own directed cuts, faults,
air and chip arrays for other locations. The host supplies lighting,
shoreline and a bed or background. The mirror adds a second scene pass.

Call submerged once per dedicated material before compilation. It replaces
the position and emissive nodes and grades colorNode or the base color.
Meshes and instances can share the result. Subdivide long faces because
Snell refraction is evaluated at vertices. The browser approximates
extinction using vertical depth. The film renderer traces full paths.
Optional loss, fog, light and n follow WIC2. Call ice.update with an
immutable highlight row when the frame changes. Without a cache the
slab is static. Dispose host meshes and materials separately. Calling
ice.dispose removes the group and releases its own resources.
