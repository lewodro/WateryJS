# WateryJS

**WebGPU water for Three.js** · [Run the demo](#run-the-demo) · [Engine integration](docs/rendering.md) · [Audio](docs/sound.md)

This 0.6.0-next.0 preview covers flowing inland water, diving, ice and local breaking waves. The host supplies the renderer, clock, scene, weather and cameras. `createWater` can capture your opaque scene or composite an existing colour and depth pair. The engine includes a WebGL 2 fallback.

The open sea, ship, skiff, beach and lagoon also have dedicated entry points. They use different surface representations. See [choosing a surface](docs/rendering.md#choosing-a-surface) for their input data, update order and limits.

## Run the demo

Use Node 22.12+ and the locked dependencies in this checkout.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Choose **Creek**, **Rapids**, **Falls**, **Rain**, **Lake** or **Surf**. Drag to orbit, pinch or scroll to zoom, tap the water to splash. Sound starts only after a gesture. The example prefers native WebGPU and falls back to WebGL 2. Use `?gpu` to require WebGPU or `?gl&bake=cpu` for WebGL without a WebGPU bake.

In **Creek**, select **Eddy** or start at `?scene=creek&swim=eddy` to follow the foam as it leaves the large stone. Try `?scene=creek&view=eddy` for a lower angle, `?scene=creek&view=release` for the side view or `?scene=creek&view=stone` for the smaller bank stone. Add `&debug=drift` for foam, `&debug=vorticity` for the two directions of rotation, or `&shedding=0` for the steady current.

In **Creek** and **Lake**, select **Waterline** to sit at the surface. Drag the height slider continuously through zero. After selecting a view, scroll to change depth and drag the image to look around. **Look up** shows the refracted sky. **Bank** moves close to the foam. Press **D** to dive or rise, **X** to return to the waterline, and use the reset icon to orbit again.

Start directly with `?scene=creek&swim=surface`, `?scene=lake&swim=sky` or `?scene=creek&swim=bank`. Set `?scene=lake&view=transit` for repeated crossings. Use `?scene=lake&height=.04&yaw=.594&pitch=-.08` for the low reflection view. [Surface motion](docs/rendering.md#surface-motion) uses a separate `surfaceSpeed` of 0.27 in the lake and 0.34 in the creek. The two swimming scenes use `causticSpeed=0.18`. The module default is 0.24.

For a reproducible view append `?scene=creek&frame=2.1&seed=6138`. Try `&view=near`, `&view=low`, `&view=far`, `&view=split`, `&view=bottom`, `&view=window`, `&debug=shore` or `&debug=caustics`. The demo caps animation at 60 fps, supports `?fps=30`, pauses in hidden tabs and honours reduced motion. The compact path is `?lean&mirror=0`.

### Study cameras

Append one of these routes to the Vite address. The neutral setting keeps colour in the water, sky and transmitted light. Use `&env=original` for the older inland scenery. Add `&moment=1.68` for a paused interactive start or `&frame=1.68` for fixed-time captures.

| Route | What to watch |
|---|---|
| `?scene=creek&study=contact&view=eddy` | Flow separates around the bodies and transports shed foam. |
| `?scene=creek&study=bank&view=near` | The stream recedes, leaving wet ground and trapped pools. |
| `?scene=creek&study=wade&view=ford` | Strides displace water and disturb suspended sediment. |
| `?scene=lake&study=optics&view=transit` | The waterline moves across the lens above the same lit bed. |
| `?scene=lake&study=gust` | Local wind changes the wave bands at different rates. |
| `?scene=falls&study=plunge&view=long` | A changing head controls jet thickness, breakup, mist and pool impact. |
| `?study=connected&view=lower` | A suspended reach feeds a lake through an air gap. |
| `?study=freeze&view=step` | Loading bends the rim, cracks run out and pieces separate. |
| `?study=swell&view=cross` | Cross the spectral ocean surface. |
| `?study=offshore&view=bow` | Watch the moving waterline on a working hull. |
| `?study=skiff&view=stern` | The propeller wash follows the turn and decays behind the boat. |
| `?scene=shore&study=barrel&view=tube` | The breaking lip curls over the camera near 3.07 s. |
| `?scene=shore&study=impact&view=crash` | Follow the phase from crest to impact and shoreline. |
| `?study=swash&view=macro` | Foam flows around stones and drains off the sand. |
| `?study=lagoon&view=reef` | Light refracted through the waves concentrates on the sandbar. |

## First frame

FeldenEngine hosts can keep importing `createWaterModule` from `wateryjs`. Its `init(ctx)` and `update(dt, ctx)` publish `waterLevel` to the host signals. For a single gauge, pass that level to `water.set({level})` before rendering. A water network owns its levels separately.

Use the package name in a host project. In this checkout import from `./src/index.js`.

```js
import { WebGPURenderer } from 'three/webgpu'
import { createWater } from 'wateryjs'

const renderer = new WebGPURenderer()
await renderer.init()
renderer.setSize(innerWidth, innerHeight)
document.body.appendChild(renderer.domElement)

// Use your existing scene and perspective camera. Y is up, units are metres.
const water = await createWater({
  renderer, level: 0, wind: 0.25, seed: 6138, detail: true,
  crossing: 0.105, lightField: 448, surfaceSpeed: 0.34, causticSpeed: 0.18
})
water.render(scene, camera, elapsedSeconds)
```

This example lets the opaque terrain bound a single level. For full offscreen refraction, underwater reflections and shore foam add the [air probe, bottom survey and shoreline field](docs/rendering.md#crossing-the-surface). Call the last line from your existing frame loop. Call `water.dispose()` at teardown. For WebGL 2 supply a Three.js `WebGLRenderer`. No water mesh or second animation loop is required for horizontal or gently sloped bodies.

Refracted and reflected receivers are found by a metric search in world metres with a per-pixel confidence. Submerged sunlight is traced back from each receiver to its own entry through the surface, so caustics, Fresnel transmission, extinction and declared `shades` share that point. `water.sunlight(x, y, z)` is the CPU estimate for a single receiver. Open `?scene=lake&study=optics&view=transit` for the striped basin study with confidence, path and receiver insets. See [from the air to the bed](docs/rendering.md#from-the-air-to-the-bed).

For a changing level, `shoreStages` moves the shoreline with `water.set({level})` and a host-owned `createShoreMemory` keeps water in cut-off hollows and dries the exposed film. See [shore level and slow memory](docs/rendering.md#shore-level-and-slow-memory).

The optional displaced sheet represents a free jet, a running channel or an overturning beach wave. Use `water.query(x, z)` for the highest surface and `water.columnAt(x, y, z)` for the immersed interval at a given elevation. See the [rendering contract and limitations](docs/rendering.md), [wave encoding](src/waves.md), [lower-level optics](src/optics.md), [current survey](src/reach.md) and [stereo sound](docs/sound.md).

## Development

- `node WATERY.mjs check` checks the generated shader, runs the numerical suite and builds the demo. `npm test` runs the shader and unit checks alone.
- `node WATERY.mjs pack` creates a local archive under `test-results/watery/`, imports its exports and tests a separate Three.js consumer on both renderer paths.
- `node tools/ocean-verify.mjs` compares native GPU grids with the reference calculations. `node WATERY.mjs compare W04 W08 R01 R03` renders matched camera sequences. `node WATERY.mjs legacy W12` exercises camera, optical, transport and host integration regressions.
- `npm run shader` regenerates WGSL after edits to the shared optical, simulation or displacement equations.
- `npm run build:pages` prepares a static site in `dist/`, with notices and the local preview media. No publishing is performed.
- With Playwright Chromium installed, run `npm run test:browser -- --preview` and `npm run test:webgpu -- --preview`. Both accept `--software` for a software smoke test.
- With the development server running, use `node tools/host.mjs http://127.0.0.1:5173/` for lifecycle and interaction checks. For timings run `npm run bench -- http://127.0.0.1:5173/ 100 creek` on hardware with timestamp queries.
- With a built preview on port 4173, use `npm run test:immersion` for camera and depth checks, `npm run test:temporal` for underwater light, `npm run test:surface` for reflection motion and `npm run test:foam` for transport in both directions. Each accepts the server URL after `--`.
- For a comparison reel run `npm run film:compare -- http://127.0.0.1:5335/ http://127.0.0.1:5337/` with the 0.4.0 and 0.5.0 previews respectively. Both views use identical host times and camera poses at 60 fps. Requires native WebGPU and FFmpeg with libx264 and AAC. Rebuild Pages to include the new media.

## Credits

MIT. [Sierra Water](https://patch.gg/rehan/sierra-water) by Rehan and contributors provides wave and optical primitives. Retain the [MIT notice](SierraWater.txt). The demo uses [GeoloJS](https://github.com/maxliebscher/GeoloJS/commit/b634f3b3ea13c9a62a46fed70a32103f01bc8370) stones under MIT (`demo/land/LICENSE` in the checkout) and six geometry prototypes from [WeedsJS](https://github.com/maxliebscher/WeedsJS/commit/402008b3d6c0963514a0c50bf97635c78f50a1da) under MIT (`demo/land/WeedsJS.txt` in the checkout). Rebuild those with `node tools/plants.mjs /path/to/WeedsJS` on Node 24. Demo geometry, captures and sound media stay outside the runtime package.
