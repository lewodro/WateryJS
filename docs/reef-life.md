# Reef life

Run `npm run dev` and open [the reef study](../examples/reef-life.html).
The four buttons place the eye over the crown-of-thorns colony, the coral garden,
the prop roots and the seagrass bed. **Dive** follows one continuous out-and-back
path. It reaches the meadow in about 33 seconds.

For a repeatable frame use `/examples/reef-life.html?view=roots&time=1.5`.
The other view names are `thorns`, `garden`, `grass` and `dive`. Omit
`time` to animate. Animated Garden enters at 2.7 seconds so the passing fish is in frame. The default uses WebGL 2 through Three's WebGPURenderer.
Add `gpu=1` to let Three select WebGPU with its WebGL fallback.
Use `quality=light` for fewer subdivisions, plants and fish, no MSAA and
75% linear resolution. A seed is repeatable within a quality level.

Animated views fade from blue water after the first detailed draw.
Reduced motion skips this fade. Animated High starts with a single
full-resolution terrain mesh around the chosen camera.
A worker grows this region in parallel with renderer setup. The most recent
opening is cached in IndexedDB when available. The next worker builds the
complete coast, including geometry outside the opening. The example blends
the distance in over 1.2 seconds. Uploading the new buffers can pause a frame.
The controls and forward travel wait for that transition. Light and fixed-time
views build their complete geometry directly.

## Use in a Three scene

```js
import {createReefLife} from 'wateryjs/reef-life'

const reef = createReefLife({seed: 423, light: false})
scene.add(reef.group)
camera.position.set(0, 1.05, 1.45)
camera.lookAt(0, .35, -.5)
renderer.setAnimationLoop(ms => {
  reef.update(ms * .001)
  renderer.render(scene, camera)
})

// When leaving the scene
function leave() {
  renderer.setAnimationLoop(null)
  scene.remove(reef.group)
  reef.dispose()
}
```

Use a perspective camera with a near plane around 0.025 and a far plane
of at least 60. The group includes the surrounding water and sky. Keep it
at the world origin. Y is up, the water level is 2.14 m and the path runs
along positive X from 0 to 15 m. Construction is synchronous and can take
several seconds. Build once during loading. The update takes absolute seconds,
writes a shared time uniform and updates existing instance matrices in six
schools, one passing banner fish and a group of juveniles. The juveniles
shelter behind table branches. Adults follow lanes with their own turn phase, tail beat and
radius. Each body rolls according to the angular speed of its heading.
The update reuses a single pose object and existing GPU buffers.

The `wateryjs/reef-life` entry exports the TypeScript types `ReefLifeOptions`,
`ReefLife` and `ReefDetail`. A detail payload shares its producer’s buffers.
Transfer it only when the producer has finished using them.

For a camera-first build, pass `focus` in metres along X to the worker's
`createReefLife` call. The fixed stops use 0, 5, 10 and 15. Use the same
quality and seed for both builds. Transfer `detail()` to the main thread
and call `createReefLife({initial: payload})`. This reconstructs the scene
without planting the terrain twice on the main thread. The payload includes
the leaf texture, juvenile shelters, swimmer seed, light field and clearance
profiles. See [the worker](../examples/reef-detail.js) for the transfer list.
The example caches one opening, keyed by generation revision and position.
Bump the key after changing planting, geometry, lane plans or payload format.

Call `refine(fullPayload, true)` between frames and animate `reveal(t)`
from zero to one. The outer band blends from open water into the reef.
The near colonies keep their full geometry. Their shading can change where
new geometry affects the sun map. Calling `refine(fullPayload)` without
the second argument makes the entire dive visible immediately.
The older `preview: true` option still builds coarse grids across the coast.

## How it works

The generator stitches rings into folded plates, branching skeletons,
hollow chimneys and soft tissue. Plate margins carry pale ridges, calices
and patches of worn skeleton. The shared swell drives ribbons and fans.
A second current travels diagonally through the meadow. Long ribbons carry epiphytes and worn tips. Short blades sprout in pairs
on the runners between mature shoots. Channels through the meadow expose
shell sand and gravel around the stars. Jointed green algae and branching
red algae grow along the edges. Paired marginal plates follow the sea star rays over the gravel.
Mangrove props share branching knees
and take separate paths down to the local bed. A coverage field around each
root leaves channels in its sponge crust. Daughter roots start along the
parent tangent. Raised vents follow the thicker sponge lobes, and
tilted scrolls alternate with lobed colonies and sand-filled gaps on the slope. Barnacles grow from the local
wood and sponge surfaces. Clusters of ribbed oyster shells follow the props
down to the bed. Meadow star arms follow nearby gravel heights.

A height survey estimates
occlusion along eight directions. At construction, the triangles also cast
into a 2048 × 1280 sun-space depth map. Nine depth comparisons per vertex
bake cool shadows into the colours. Moving fish sample four depths per texel
from a 512 × 320 copy of that map. Red light attenuates faster than blue
with distance from the camera. Near the mangroves, a directional fill
approximates light entering sideways from the channel. This lighting stays fixed as blades sway.
A generated texture packs grain, coral calices, sponge pores and caustics.
High quality also derives local shading normals from the surface gradient.
Two displaced caustic patterns weaken with depth and incident angle.
Light shafts integrate over the submerged part of the view ray.

The two wave slopes fade as the pixel footprint grows. The reflection samples
a mip level based on how many screen pixels project into each surface pixel.
Water-to-air Fresnel reflectance reaches one at the critical angle.
Outside the window a planar reflection camera looks down into the habitat
from the mirrored eye. Its target uses 64% linear resolution on High and
35% on Light. Two wave slopes perturb the reflection coordinates. The
material fades to water colour at the target edges. Refracted rays sample
a sun and sky gradient and a generated canopy above the water.

At construction a 10 cm grid records the highest triangle in each cell,
allowing for plant sway. During setup each swimmer after the first chooses
among 32 combinations of phase, height and radius. The score uses the
distance to the closest existing swimmer at the narrow end of the circuit.
The ranks then gather along a curve, with the leaders on the inside of a turn.
Schools shift sideways to avoid tall obstacles. Each adult samples the grid
at 128 points and starts climbing before it reaches cover. Climbs preserve
some height separation within the school, subject to surface clearance.
Adjacent turns between Thorns and Garden use separate depth ranges.
Other seeds can shift lanes when avoiding obstacles.
There is no runtime collision solver.

Terrain sections share vertex attributes and have separate index buffers
and bounding spheres. Foreground sections span one metre and the distant
banks use two-metre sections. The canopy is culled separately. The planar reflection adds a
second camera with its own frustum.

The table counts triangles in the main camera frustum at 16:9 with the
default seed at 1.5 seconds, including the water and each visible instance.
It excludes the reflection pass.

| View | High | Light |
| --- | ---: | ---: |
| Thorns | 3.20 M | 1.03 M |
| Garden | 5.82 M | 1.89 M |
| Roots | 7.10 M | 2.18 M |
| Grass | 3.25 M | 1.21 M |

### Software timing

Startup was measured at `7f6a9f3` in headless Chromium on SwiftShader with
local modules, WebGL 2 and a 640 × 360 viewport. The first animated Garden
frame used full foreground geometry. The harness paused after that frame
and suppressed the background build to isolate startup. Times from navigation
include module loading. The frame measurement includes a synchronous
one-pixel readback. Each row represents one run.

| Garden opening | Worker payload available | First frame |
| --- | ---: | ---: |
| Cold | 4.49 s | 18.54 s |
| IndexedDB hit | 1.02 s | 14.25 s |

The six-second first-frame target remains unverified on hardware.
The frame measurements below use the fully populated coast at the same revision.

In headless Chromium with ANGLE SwiftShader and a 640 × 360 viewport,
the Garden view took the following times in milliseconds per frame.
Each run used one warm-up frame at 1.5 s, then three frames spaced 1/60 s
apart in simulation time. Wall time includes camera and habitat updates,
rendering and a synchronous one-pixel WebGL readback. It excludes setup.

| Setting | Drawing buffer | Samples (ms) | Median (ms) |
| --- | --- | --- | ---: |
| High | 640 × 360 | 12984.0, 13334.2, 13772.0 | 13334.2 |
| Light | 480 × 270 | 2067.8, 1960.9, 1801.9 | 1960.9 |

The sample is small and specific to the software renderer. The target of 60 fps at 2560 × 1440 on an RTX 3080
still needs hardware timing. The software checks covered WebGL 2 and a WebGPU
offscreen render. Chromium lost the software device during WebGPU presentation.
Run `node --test test/reef-life.test.mjs` to check geometry, time reversal
and disposal. The transfer test also checks the upgraded fish poses against a direct build.
