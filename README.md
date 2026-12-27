<h1 align="center">WateryJS</h1>
<p align="center">Rivers, lakes, breaking waves and ice for <strong>Three.js</strong> · WebGPU &amp; WebGL&nbsp;2</p>

<p align="center">
  <a href="https://maxliebscher.github.io/WateryJS/"><img src="docs/media/open-lab.svg" width="328" alt="Launch live demo"></a>
</p>

<p align="center">
  <a href="https://maxliebscher.github.io/WateryJS/WateryJS-Launch.mp4"><picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/launch.jpg">
    <img src="docs/media/launch.webp" width="100%" alt="A skiff crosses a cove. Rapids, a curling breaker, a workboat bow, a waterfall, cracking ice and surf on a beach follow. The loop ends on a pink lake.">
  </picture></a>
</p>

<p align="center">
  <a href="https://maxliebscher.github.io/WateryJS/WateryJS-Launch.mp4"><strong>Launch trailer with sound · 15 seconds</strong></a> ·
  <a href="promo/WateryJS-Launch.mp4">MP4 in this repo</a> ·
  <a href="#water-gallery">Water gallery</a> ·
  <a href="#run-the-lab">Run locally</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/rendering.md">API</a> ·
  <a href="LICENSE">MIT</a>
</p>

**[Dive beneath the lilies](https://maxliebscher.github.io/WateryJS/?scene=lake&view=snell&env=original)** and follow the light up from the gravel. The whole pink and lilac evening sky fits inside a rippling circle. Beyond its edge, the underside of the lake reflects the bed. The dark shapes drifting across the light are the leaves you can see from above.

**[Ride through the cove](https://maxliebscher.github.io/WateryJS/examples/lab.html)** at sunset. Drag to orbit the skiff, tap the water to send ripples through its wake, then press **D** to follow the propeller below the surface. The film opens in this WebGL 2 scene and cuts to the WebGPU studies. The music and camera moves were made for the trailer.

## Water gallery

Choose an image to open its study. In the main lab, drag to orbit, scroll to zoom and tap to disturb the surface. Turn on **Sound** to hear the current change as you dive.

### Reading a current

<p align="center">
  <a href="https://maxliebscher.github.io/WateryJS/?scene=rapids"><img src="docs/media/rapids.webp" width="49%" alt="A white tongue of fast water splits around a boulder in the rapids"></a>
  <a href="https://maxliebscher.github.io/WateryJS/?scene=creek&amp;view=eddy"><img src="docs/media/eddy.webp" width="49%" alt="A ring of foam curls around clear water in the lee of a stone"></a>
</p>

In the [rapids](https://maxliebscher.github.io/WateryJS/?scene=rapids), look at the narrow gaps between the rocks. Switch to the [eddy camera](https://maxliebscher.github.io/WateryJS/?scene=creek&view=eddy) and follow a fleck of foam as it breaks away from the stone. The current carries the spiral downstream until it disperses.

### Above and below the waterline

<p align="center">
  <a href="https://maxliebscher.github.io/WateryJS/?scene=falls&amp;study=plunge&amp;view=long"><img src="docs/media/falls.webp" width="49%" alt="Aerated water drops over a low rock shelf into a clear pool"></a>
  <a href="https://maxliebscher.github.io/WateryJS/?scene=lake&amp;view=snell&amp;env=original"><img src="docs/media/snell.webp" width="49%" alt="Snell’s window framed by reflected gravel, shoreline trees and lily pads seen from below"></a>
</p>

Watch the [waterfall](https://maxliebscher.github.io/WateryJS/?scene=falls&study=plunge&view=long) thin as it leaves the shelf. In the [lake](https://maxliebscher.github.io/WateryJS/?scene=lake&env=original), press **X** to hold the camera at the waterline. Move the depth slider slowly through the surface and watch how refraction changes the apparent depth of the stones. **D** dives or rises.

### A reef in the shallows

<p align="center">
  <a href="https://maxliebscher.github.io/WateryJS/?study=swash&amp;view=reef"><img src="docs/media/reef.webp" width="49%" alt="Low cushions in plum and coral form islands between bright sand channels in the shallows"></a>
  <a href="https://maxliebscher.github.io/WateryJS/?study=lagoon&amp;view=glide"><img src="docs/media/coral.webp" width="49%" alt="Sunbeams fall across the red and violet algae below the lagoon surface"></a>
</p>

In [Beach](https://maxliebscher.github.io/WateryJS/?study=swash&view=reef), watch the foam sweep over islands of cushion sponges. Use the next scene arrow to [dive through the waterline](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=glide) in the deeper lagoon or [start among the branching algae](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=coral) and swim with **WASD**. The previous scene arrow takes you back to the shallows. The two scenes fit the same WeedsJS colonies to different seabeds.

### Coral garden

[![Knobby sea star in a sunlit sand channel between sea fans and anemones](docs/media/coral-garden.webp)](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=garden)

[Swim through the coral garden](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=garden) with **WASD**. Follow the sandy gap past a pineapple sea cucumber and look for the star between the anemones. The fans and tentacles bend in the current. Switch between [Ultra](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=garden&q=2) and [High](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=garden&q=1) to see the extra branches, grooves and pores up close. [Inspect the individual forms in WeedsJS](https://maxliebscher.github.io/WeedsJS/plants.html?site=coralGarden).

### A wave folds, a plate gives way

<p align="center">
  <a href="https://maxliebscher.github.io/WateryJS/?scene=shore&amp;study=barrel&amp;view=ride"><img src="docs/media/breaker.webp" width="49%" alt="Inside the hollow of a turquoise wave as white foam rolls over the lip"></a>
  <a href="https://maxliebscher.github.io/WateryJS/?study=freeze&amp;view=step"><img src="docs/media/ice.webp" width="49%" alt="The rim of a frozen lake breaks into floating plates beneath a boot"></a>
</p>

**[Seasonal ice](docs/seasonal-ice.md)** in WebGPU or WebGL 2. Start the development server and open `examples/ice-studies.html`: tilt the lake, look into the low sun, step on a frozen puddle or inspect needle ice. The age slider takes each surface from first skin to old ice.

**[Explore the breaking wave](https://maxliebscher.github.io/WateryJS/examples/barrel.html)** in WebGL 2. Drag to orbit, switch between Outside and Tube, or slow the break to quarter speed. [Lite mode](https://maxliebscher.github.io/WateryJS/examples/barrel.html?quality=lite) reduces the load on integrated graphics. [Local setup](docs/barrel.md)

Ride under a [breaking wave](https://maxliebscher.github.io/WateryJS/?scene=shore&study=barrel&view=ride) and press **Play** to ride again. Compare the [impact from shore](https://maxliebscher.github.io/WateryJS/?scene=shore&study=impact&view=crash). Follow the foam into the [run-up around the stones](https://maxliebscher.github.io/WateryJS/?study=swash&view=macro). At the [ice edge](https://maxliebscher.github.io/WateryJS/?study=freeze&view=step), a footfall loads the rim before cracks connect and pieces break free.

### More studies

| Open a study | What to watch |
| --- | --- |
| [Skiff](https://maxliebscher.github.io/WateryJS/?study=skiff&view=stern) | Turn the boat and follow the old propeller track as it widens and fades. |
| [Working hull](https://maxliebscher.github.io/WateryJS/?study=offshore&view=bow) | Watch the moving waterline and spray at the bow in a swell. |
| [Open sea](https://maxliebscher.github.io/WateryJS/?study=swell&view=cross) | Cross a surface driven by several bands of waves. |
| [Seagrass](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=meadow) | Swim through six submerged WeedsJS forms. Light moves across a winding channel between turtle grass, fan algae and branching reds. |
| [Sandbar](https://maxliebscher.github.io/WateryJS/?study=lagoon&view=reef) | Moving bands of sunlight trace the sandbar beneath the waves. |
| [Mangroves](https://maxliebscher.github.io/WateryJS/?study=mangrove) | Small waves lose their height between prop roots. The tide swirls behind them and leaves broken foam. |
| [Frozen falls](https://maxliebscher.github.io/WateryJS/?scene=falls&study=frost) | Time stands still around a waterfall, then the fall freezes into columns and melts again. |
| [Icicles](https://maxliebscher.github.io/WateryJS/?study=icicles) | Icicles grow along a rock lip, join at the root, drip and melt away. |
| [Glacier](https://maxliebscher.github.io/WateryJS/?study=glacier) | A calving ice front: towers break off, hit the water and send a wave across the bay. |
| [Pack ice](https://maxliebscher.github.io/WateryJS/?study=pack) | Floes drift, freeze into one sheet and break up again with bright melt ponds. |
| [Optics](https://maxliebscher.github.io/WateryJS/?scene=lake&study=optics&view=transit&inspect=1) | Follow the ray path and inspect which surface supplies the colour at each pixel. |

### Reef life

[Take the dive](https://maxliebscher.github.io/WateryJS/examples/reef-life.html?view=dive) from the [crown-of-thorns colony](https://maxliebscher.github.io/WateryJS/examples/reef-life.html?view=thorns) through the [coral garden](https://maxliebscher.github.io/WateryJS/examples/reef-life.html?view=garden) and [mangrove roots](https://maxliebscher.github.io/WateryJS/examples/reef-life.html?view=roots) to the [seagrass meadow](https://maxliebscher.github.io/WateryJS/examples/reef-life.html?view=grass). Watch the school bank over the blades as a current crosses the bed.

Open the [lighter garden](https://maxliebscher.github.io/WateryJS/examples/reef-life.html?view=garden&quality=light) on a laptop. The [example](examples/reef-life.html) builds the reef, fish and water procedurally.

## Run the lab

Version 0.7 uses a new [wind spectrum](src/waves.md). Rebuild cached wave atlases when upgrading. The same seed now produces a different wave pattern.

From a checkout of WateryJS 0.8.4 with Node.js 24 and npm, run

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The main lab is at `/` and the cove is at `/examples/lab.html`. To try any gallery scene locally, copy the part of its link beginning with `?` after the local address. Try `/?scene=lake&view=snell&env=original` first.

Use **Quality** in the dock on any of the 21 scenes. Hardware WebGPU starts on **Ultra** with extra samples and longer detail ranges in the lagoon. WebGL 2 starts on **High**. **Eco** cuts resolution and caps animation at 30 FPS. The lab remembers manual changes. A link can override the selection with `?q=2` for Ultra, `?q=1` for High or `?q=0` for Eco.

The main lab selects WebGPU when available and falls back to WebGL 2. Use `?gpu` to require native WebGPU or `?gl` to exercise WebGL 2. In the cove, **Space** pauses, **H** hides the controls and **R** restarts the camera flight.

## Living water

Drag through the [glasshouse pond](https://maxliebscher.github.io/WateryJS/examples/living.html?view=pond) to part the duckweed. Watch the opening close from [water level](https://maxliebscher.github.io/WateryJS/examples/living.html?view=eye). The [mineral spring](https://maxliebscher.github.io/WateryJS/examples/living.html?view=spring) and [salt pools](https://maxliebscher.github.io/WateryJS/examples/living.html?view=salt) show how deposits and depth change the colour of shallow water.

Open `/examples/living.html` locally. The [living water guide](docs/living-pond.md) covers the other fixed cameras and the typed `wateryjs/living` entry for duckweed, advected surface films and foam that drains over a height field.

## Quick start

WateryJS uses metres, seconds and a Y-up scene. The host owns the renderer, clock, scene and camera. To try the package in another project, run `npm pack` at the root of this checkout. Install the resulting archive in your Three.js project with `npm install ./wateryjs-0.8.4.tgz three@0.185.1` after copying it there.

For a lake, place the terrain above and below the chosen level. The opaque scene supplies the shoreline and submerged geometry. Pass an initialised Three.js `WebGPURenderer` or `WebGLRenderer` to the same entry point.

```js
import { createWater } from 'wateryjs'

export async function makeLake(renderer, scene, camera) {
  const water = await createWater({
    renderer,
    level: 0,
    seed: 6138,
    wind: 0.25,
    crossing: 0.105,
    surfaceSpeed: 0.34,
    causticSpeed: 0.18
  })
  // Optional: compile in the background while a loading notice is shown.
  await water.prepare(scene, camera)

  return {
    render(elapsedSeconds) {
      water.render(scene, camera, elapsedSeconds)
    },
    dispose() {
      water.dispose()
    }
  }
}
```

Call `const lake = await makeLake(renderer, scene, camera)` once. In your existing frame loop, use `lake.render(elapsedSeconds)` for the scene pass. Call `lake.dispose()` when unloading the scene. The peer range is Three.js 0.185.1 through 0.187.x.

## Integration guides

| Task | Start here |
| --- | --- |
| Add an animated underwater habitat | [Reef life, worker loading and camera stops](docs/reef-life.md) |
| Draw into an existing render pipeline | [Frame ownership, colour and depth](docs/rendering.md#owning-a-frame) |
| Keep off-screen terrain visible through the surface | [Air probe, bed survey and waterline](docs/rendering.md#crossing-the-surface) |
| Carry foam around rocks | [Creek flow and transport](docs/rendering.md#foam-in-a-creek) · [Current survey](src/reach.md) |
| Raise a lake and let exposed banks dry | [Shore levels and retained water](docs/rendering.md#shore-level-and-slow-memory) |
| Drive the water with weather and interactions | [Currents, impacts and weather](docs/rendering.md#current-impacts-and-weather) |
| Trace sunlight to the lake bed | [Optics and caustics](docs/rendering.md#from-the-air-to-the-bed) · [Wave encoding](src/waves.md) |
| Add positional water sound | [Stereo sound](docs/sound.md) |
| Choose a simulation and budget | [Surface types](docs/rendering.md#choosing-a-surface) · [Limits](docs/rendering.md#limits-and-technical-references) |

`water.query(x, z)` returns the highest surface. For a swimmer beneath a breaking lip, use `water.columnAt(x, y, z)` to check the water interval at the swimmer’s height. There can be air below the highest surface.

For FeldenEngine, `createWaterModule` publishes `waterLevel` through the host signals. Pass that level to `water.set({ level })` for one body of water. A network manages the levels of its connected bodies separately. The lighter `createWaterSurface` API used in WebGL 2 projects remains available. It also draws [streams along a path and ponds inside an outline](docs/rendering.md#light-streams-and-ponds).

## Build and verify

| Command | Result |
| --- | --- |
| `npm test` | Check the generated WGSL and run the numerical and integration tests. |
| `npm run build:pages` | Build both labs, the launch film and attribution notices in `dist/`. |
| `npm run preview` | Serve the built site locally. |
| `node WATERY.mjs pack` | Check the archive and render a separate Three.js consumer on WebGPU and WebGL 2. |
| `npm run shader` | Regenerate WGSL after changing the shared shader source. |

The browser checks use Playwright Chromium. Install it with `npx playwright install chromium`. After building, run `npm run test:browser -- --preview` and `npm run test:webgpu -- --preview` to check each renderer.

## Credits

WateryJS is released under the [MIT license](LICENSE). The wind spectrum, shoaling, run-up, sediment and water optics are implemented in WateryJS. [Three.js](https://threejs.org/) is the runtime peer dependency.

The lab uses [GeoloJS](https://github.com/maxliebscher/GeoloJS/commit/b634f3b3ea13c9a62a46fed70a32103f01bc8370) stones and six bank and pond plants from [WeedsJS](https://github.com/maxliebscher/WeedsJS/commit/402008b3d6c0963514a0c50bf97635c78f50a1da). The meadow, reef and coral garden use additional submerged forms from [WeedsJS](https://github.com/maxliebscher/WeedsJS). Their [stone](demo/land/LICENSE) and [plant](demo/land/WeedsJS.txt) notices ship with the demo. Rebuild the banks with `node tools/plants.mjs /path/to/WeedsJS`. Append `--banks-close` for the [fine bank meshes](https://github.com/maxliebscher/WeedsJS/commit/ab0021cce232364daf6ddbbbdae975a2c0e6427c), `--lagoon` for seagrass, `--reef` for the shared algae or `--garden` for both coral garden packs. See the [submerged layouts](docs/rendering.md#submerged-vegetation) for the corresponding WeedsJS inputs. The demo and film stay outside the runtime package.
