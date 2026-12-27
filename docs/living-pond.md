# Living water

Run `npm run dev` and open [the study](../examples/living.html). Drag across the pond to part the fronds. Each view is a fixed camera, framed for 16:9.

| View | What to watch |
| --- | --- |
| [Pond](../examples/living.html?view=pond) and [eye level](../examples/living.html?view=eye) | Touch the carpet. The short wave travels ahead of the slowly closing opening. |
| [Film](../examples/living.html?view=film) and [pollen](../examples/living.html?view=pollen) | Follow a particular fold through the eddies. Rafts coalesce at the perimeter. |
| [Salt](../examples/living.html?view=salt) | Salt shows a rippled evaporite pan with raised divides and concentrated brine. |
| [Deep](../examples/living.html?view=deep) and [spring](../examples/living.html?view=spring) | Fog attenuates the shafts. In the spring, gas rises from four submerged vents and disappears at the surface. |

The default renderer uses WebGL 2. Append `&webgpu` to request Three.js WebGPURenderer, which can fall back to WebGL 2. Check `document.querySelector("canvas").dataset.backend` in the browser console to confirm the active backend. Append `&quality=low` for smaller textures, coarser displacement and drainage grids, fewer bubbles and no MSAA.

The pond accepts touches at `canvas[data-stage="interactive"]`. The first carpet uses the final deformation grid while the example builds the frond texture in batches. The same mesh keeps the opening when the full texture replaces the initial one. For full-detail captures, wait for `canvas[data-stage="ready"]`, including the canopy, projected reflection and animated water striders.

## Attaching a layer

The three factories and `shoreSampler` are available from the package root and the typed `wateryjs/living` entry. The factories create an independent, centred square in the XZ plane. Supply a size in metres and place the mesh in the coordinate system of the host water. The browser builds the seeded maps once using Canvas 2D. Create layers outside the frame loop.

```js
import { createDuckweed, createSurfaceFilm, createClingingFoam } from 'wateryjs/living'

const cover = createDuckweed({ size: 6, seed: 17, quality: 'high' })
cover.mesh.position.y = waterLevel + 0.003
scene.add(cover.mesh)
cover.touch(0.3, -0.5)
cover.dent(1, 0, 0.12, 0.008)

const film = createSurfaceFilm({ size: 4, warm: true })
film.mesh.position.set(6, waterLevel + 0.003, 0)
scene.add(film.mesh)

const foam = createClingingFoam({ size: 3, height: (x, z) => 0.05 * Math.sin(x + z) })
foam.mesh.position.set(-5, waterLevel, 0)
scene.add(foam.mesh)
foam.wash(0.065)

function advance(seconds) {
  cover.update(seconds)
  film.update(seconds)
  foam.update(seconds)
}

function release(layer) {
  layer.mesh.removeFromParent()
  layer.dispose()
}
```

Pass elapsed seconds once per simulation tick. Prefer a fixed step near 1/60 s for repeatable runoff. The update paths reuse typed arrays and mesh buffers. The host owns rendering, picking and water shading. Convert world hits to local coordinates before calling `touch(x, z)`. The newest twelve touches deform the carpet for about eight seconds. `dent(x, z, radius, depth)` adds a permanent depression. The carpet combines a baked layer of blades with raised fronds. Each raised blade follows the three vertices of its supporting triangle. Optional `coverage(x, z)` sets the local threshold for frond coverage (0 to 1), and `sunlight(x, z)` scales incident light. Both sample local metres during construction. The example captures the reflected bank on camera changes and distorts its projection using wave slopes.

Film UVs follow inverse rotations with radius-dependent angular speed. The time integrals are bounded, so the pigment can unwind without resampling an already filtered frame. Bubble caps share one indexed mesh. Collisions combine projected area. Rafts follow the forward map of the same eddies, applying the inverse rotations in reverse order.

Foam samples the local height function once. For a centred square Three.js plane rotated into XZ and displaced in Y, pass `shoreSampler(geometry.attributes.position, segments, size)` as the height function. It uses the two triangles of each cell and clamps coordinates at the boundary. The first row must run along negative Z. Use matching terrain tessellation for sharp relief (set `segments` to match the ground, default 320 on high and 160 on low). `wash(level)` fills up to a local elevation in metres. Call `washAt(x, z, level)` before an update to feed a breaking wave into the nearest runoff cell. Coordinates are local metres centred on the patch. Samples outside the patch are ignored. Use `surge(level, seconds)` to start a crest at the negative Z edge. Its arrival follows connected cells below the crest, scaled to reach the last accessible cell at the given time. Gas travels with the outgoing water flux and decays separately in trapped pools. Four-neighbour flux drains the open boundaries. The foam follows the water level with a capped lift, and cellular walls remain as the film thins. Evaporation reveals pale deposits near the wetting limit. The spring and submerged lights are example scenery. Hardware throughput at 1440p remains unmeasured.
