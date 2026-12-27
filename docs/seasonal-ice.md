# Seasonal ice

Open [Seasonal ice](../examples/ice-studies.html) with the development server running. Select Lake or Grazing for a close view of the same slab, Puddle for a point load, or Vessel for backlit ice. Drag sideways across either lake view to see parallax. Release to reset the camera. In Vessel, select Inspect needles to see the branching front up close. Drag the age slider to change the thickness and surface weathering together. Click the puddle to apply a load. Moving the slider resets the break.

Use `?view=grazing&age=75&gl&light` for a repeatable laptop view. View names are lowercase and age runs from 0 to 100. Append `&angle=low` for a low sight line across a field or `&angle=close` for a fixed close crop. Use the link next to the slider to switch quality, or omit `light` for high quality. The page uses Three.js WebGPURenderer, with WebGL 2 fallback. The `gl` flag forces WebGL 2.

During startup the page displays the selected study at its default age. These WebP images come from the same procedural scene. Custom ages and camera angles apply when the live canvas takes over. To refresh the images, start the development server and run `node tools/ice-frames.mjs` with the server URL as its optional argument. The library never samples these files.

## A horizontal patch

```js
import * as T from 'three/webgpu'
import {createSeasonalIce} from 'wateryjs/ice/seasonal'

const ice = await createSeasonalIce({kind: 'lake', seed: 6138, quality: 'high'})
const extent = 1.12 * ice.size
const geometry = new T.PlaneGeometry(extent, extent, ice.segments, ice.segments)
const mesh = new T.Mesh(geometry, ice.material)
mesh.rotation.x = -Math.PI / 2
scene.add(mesh)
if (ice.margin) mesh.add(new T.Mesh(ice.margin, ice.material))
if (ice.plates) {
  const shards = new T.Mesh(ice.plates, ice.material)
  shards.frustumCulled = false
  mesh.add(shards)
}
scene.backgroundNode = ice.backgroundNode

ice.controls.thickness.value = .12
ice.controls.age.value = .55
ice.controls.bubbles.value = .8
ice.controls.cracks.value = .45
ice.controls.snow.value = .2

// On teardown
scene.backgroundNode = null
mesh.removeFromParent()
geometry.dispose()
ice.dispose()
```

The reference plane is at world y = 0, centred on the origin. View the patch from above with a perspective camera. The four page routes are `?view=lake`, `?view=grazing`, `?view=puddle` and `?view=vessel`. The two lake cameras share the `lake` material. The returned size is the field width in metres. The lake tiles away from the centre. Other beds clamp at their boundaries.

Thickness is positive and in metres. Age, bubble density, crack visibility and snow cover are independent uniforms in [0, 1]. The study page links them for its seasonal progression. Gas layers apply to the lake and vessel. The vessel has no snow. For a puddle, call `ice.step(x, z)` once per impact with coordinates in metres, then `ice.update(secondsSinceImpact)` while rendering. The return value of step is the time to release or Infinity if the surface holds. The response is illustrative and cannot predict safe ice thickness. The latest impact replaces the previous one. Call `ice.reset()` to restore the surface.

## Optical model and cost

A refracted ray at index 1.31 samples parallel gas layers, with density fields in the lake and spectral absorption along the path. Cloud fronts contain clear channels. Each bubble layer casts a short offset shadow into the surrounding scatter. Lake bubbles span depths from 2.5 to 97.5 percent of the thickness. The refracted segment intersects vertical crack walls whose lower edges vary along each fracture. Gas layers between the surface and a crack attenuate the light from that wall. Abrasion changes the top normal, and wind deposits seed raised frost flowers with projected shadows that grow with snow cover. Use the same camera and move it sideways while keeping the target fixed to see the relative motion.

In the vessel, the local gradient of each gas layer offsets the transmitted sample of the brushed base. Varying gas supply groups neighbouring rows into fans. Branches taper towards their tips. The generator integrates narrow branches across texel footprints. Both quality tiers concentrate the vessel gas atlas on the central 74 percent of the sheet width. A thickness-dependent meniscus bends the window reflection. A broken frost line follows the inside of the wetted rim. The glazed wall reflects the window and worktop according to view direction. The light preset can lose the finest arms.

Outdoor reflection uses a low sun and an approximate sky. The lake and puddle share cloud coordinates and a cylindrical skyline with three forest bands. The camera and reflected rays intersect the bands at radii of 32, 84 and 210 metres for translation parallax. A low mist band softens the transition between the grouped crowns and their reflections. Keep the camera inside the innermost band. The vessel shares a diffuse window source across the background, rim and film. The bed is a generated colour field. The generated banks and terrace steps displace a subdivided grid. At impact, the centre crushes first. The optional `ice.plates` geometry holds ten closed pieces cut from the same bisectors that guide the shader cracks, plus 38 small chips. The bevelled edges follow the displaced fracture field. A wet line separates exposed facets from submerged ice. The shader resolves the opening separately from the coarser displacement grid. Parent it to the surface as shown above. Disable frustum culling on this moving mesh because an impact can relocate the pieces anywhere on the patch. Outer pieces rotate from their support edges. Central pieces separate under load. Their sideways travel is limited by the central seam and projections of neighbouring plates at overlapping heights. This constraint does not transfer momentum or prevent all intersections. A damped response uses sheet thickness and support span to vary the rebound. Two pulses perturb the water in the opening. The example redraws for 2.1 seconds after impact. Seeking with `ice.update` reproduces the pose from the elapsed time. There is no rigid body contact solver.

Use the returned segment count for relief. For the vessel, use a RingGeometry with inner radius 0, outer radius 0.56 times the field width, ice.segments angular divisions and half as many radial divisions. Use the clear ice module when arbitrary scene meshes must be visible below the slab.

The optional `ice.margin` geometry contains raised frost flowers and wind-packed snow with projected shadows on the lake or bank needles, grass and gravel around a puddle. Parent it to the surface without changing its local transform. Both meshes share the material. The patch UVs must stay in [0, 1] because the margin uses higher U coordinates for facet lighting. The optional `ice.backgroundNode` supplies the same sky the surface reflects. Clear the scene background node before disposal. The outer rings of the vessel extend beyond the initial geometry to form the support surface. Disable frustum culling on that mesh for off-centre views. The field owns the plate and margin geometries and generated textures.

Optional host-owned `bed` and `cover` textures replace the generated pair. Map world XZ divided by the field width plus 0.5 to UV. Use an sRGB bed and linear cover with red for ice, green for rim and blue for trapped air. The built-in puddle margins and the puddle impact mesh depend on the generated height field and are omitted with custom textures. The lake generates hoar from the grain field and windrows from the patch seed. Puddle debris uses OffscreenCanvas where available.

High quality samples five 2048-square RG8 gas planes, light uses three at 1024. The other bed fields use 1536 or 768 square textures. Skyline masks are 4096 × 128 or 2048 × 64. Generation happens at setup. Reuse the material, change uniform values in place and dispose it when finished. The example redraws on demand. Hardware frame time still needs measurement at 2560 × 1440.
