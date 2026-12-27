# Clear ice in Cycles

Run from the checkout with Node 24 and Blender 5.x with Cycles. The browser
and Cycles read the same two files. No export step or external assets.

## Bake locally

Choose one command and a fresh output directory. The default scene
is the public bay, with 240 camera poses at 24 fps. Its five granite
forms come from the GeoloJS generator already in demo/land. The 128²
sample in examples/ice contains only this scene.

```sh
node tools/film/bake.mjs --res 128 --seed 6138 --out test-results/ice128
node tools/film/bake.mjs --res 512 --seed 6138 --out test-results/ice512
node tools/film/bake.mjs --res 2048 --seed 6138 --out test-results/ice2048
```

| Light grid | Time estimate | Peak process RSS | Light data |
| --- | ---: | ---: | ---: |
| 128² | 1.34 s | 137 MiB | 48 KiB |
| 512² | 1.01 s | 139 MiB | 768 KiB |
| 2048² | 1.47 s | 183 MiB | 12 MiB |

Measured with three Node workers on a shared AMD EPYC 9V74, four CPU
quota, Node 24.22.3, during other CPU work. Allow 512 MiB for a bake.
Each cache adds about 1.61 MB of JSON plus intermediate checkpoints.
The checked-in example contains only the two final 128² files.
Add `--resume` to reuse completed light planes and individual highlight
frames. Use a fresh directory after changing scene code. Checkpoints use
atomic rename and assume one writer per directory.

This is an optical simulation over a stationary slab. The workers project
a uniform bundle through the seeded slope field on an 8 m periodic patch.
Each incident sample distributes one unit of flux to four receiving cells.
Resolution controls receiving cell size. All sizes share the same 256²
slope source, geometry and timing. Three planes approximate changes in
focus with depth. A separate pass tests fixed reflected chip directions
against the moving eye. There is no moving free surface or fluid solver.

## Render

```sh
WATERY_FRAMES=0,77,145,200,239 blender -b --factory-startup --python-exit-code 1 --python tools/film/render.py -- test-results/ice2048 own 0 239 test-results/bay 128
WATERY_RESUME=1 blender -b --factory-startup --python-exit-code 1 --python tools/film/render.py -- test-results/ice2048 own 0 239 test-results/bay 128
```

These shell commands render five stills in one process and then fill the gaps in the
same shot. The six arguments are cache, view, first and last frame
inclusive, image directory and sample cap. Use a fresh directory if
settings change. Set WATERY_RESUME=1 to skip existing five-digit PNG files.
WATERY_FRAMES selects a comma-separated subset of the inclusive range.
Frames are published by renaming a completed .part.png file. Resume
checks the PNG signature and end marker and rerenders truncated files.
For a CPU framing check set `WATERY_WIDTH=240 WATERY_DENOISE=0` and use
8 samples. Default output is 1280 × 720. The script prints selected
OptiX devices and falls back to CPU. Test one full frame before a sequence.
The three-minute RTX 3080 target needs hardware verification. CPU checks
used Blender 4.3.2 without denoising and Blender 5.2.0 (bpy) with
denoising and the 2048² cache. A low-resolution image is useful for
framing. Denoising can remove small inclusions at low sample counts.

Each render reports wall time and sampled process memory in MiB. GPU
usage comes from nvidia-smi when it exposes per-process memory. Polling
can miss short peaks. These numbers exclude initial scene construction.
For comparisons use separate output directories. Set WATERY_MARCH=0 to
disable the bounded volume march on versions with the null scattering
option. WATERY_NOISE controls the adaptive threshold (default 0.021).
The sample argument caps the adaptive sampler.

For shore diagnostics use WATERY_PASS=clay for neutral surfaces or
WATERY_PASS=depth for submerged hit depth after refraction (0 to 12 m,
increasing brightness, water volume disabled). The shared lake.json
bounds are half widths in metres. The invisible medium starts 3 mm
above the lower interface to keep the events distinct after ray offsets.
The bed extends 18 m beyond the slab on each side and the medium extends
another 4 m. The ray test bounds ideal smooth primary transmission.
It does not bound stochastic glossy paths or secondary reflections.

The top face uses air to ice IOR 1.31. On exit the lower face uses the
relative ice to water ratio 1.31/1.333. The slab is invisible to shadow
rays. Trunks still occlude direct light. The volume combines selective
absorption, forward scattering with two volume bounces and a fitted
source for distant water. A world-space density field modulates both the
scattering and the distant source. Transmission roughness adds a small
angular spread on the lower face. The caustic map and a warped
highlight pattern modulate the bark. The upper water has less suspended
silt. Gouges use recessed bevels and raised debris over a continuous
glass surface. They do not subtract a solid from the slab.
Nine mesh variants share geometry across 842 bay stems. Forked branches,
root fans and hanging strands are batched separately. The film renderer
adds fine geometry from the seed. The browser uses the cached centre lines.
See the [visual checks](ice-review.md) for the comparison log.

## Ridge and shoreline

The cached height grid controls the divide and tree placement on both
backends. The film pass in `tools/film/relief.py` resamples the grid to
1,629 × 728 vertices with 16 cm horizontal spacing in the central area.
Runoff moves down the lake-facing slope, splitting between three
neighbours by elevation. Flow concentrations incise gullies. Slope,
altitude and drainage also drive displaced snow and a finer shading
mask. This approximates accumulated erosion and deposition in a static
scene. It does not simulate weather over time.

The camera eases to rest at both ends. In the browser the public
shot holds on the reflected summit. Click to replay it. In Cycles the
scene seed stays fixed during the shot. Each large gas pocket uses
96 segments around its edge. The two nearly parallel interfaces
are approximated by straight transmission and a local scattering
term on the curved surface. Vertex alpha stores transmission and RGB
stores the blue-green return. This avoids tracing an extra glass
bounce for every layer, at the cost of omitting internal reflections.
A seeded frost pattern, a sunward crescent and attenuation along the
opposite edge leave a clear centre. Small secondary pockets and
radial splits sit at the parent depth. Surface hoarfrost uses tapered
branches with four pairs of side arms. The browser approximates this with a
translucent sphere compressed into a lens.

The five shared granite shapes gain chipped edges and recessed joints
in Cycles. The opening block uses three subdivision steps. A narrow
wet band follows ice level. Broken snow caps carry hanging icicles.
Broad buttresses and diagonal bedding blend into the existing divide
below the skyline. Shallow snow collects in two incised channels.
The film pass also adds scree, fine tracks, frost flowers and lichen. Keep the two Python files together when moving
the renderer to a render node. Use a fresh cache and frame folder after
updating the scene.

## Regression scene

The separate test cache contains down, trunks, shore and far at frame
0 and glide at frames 0–143. Use a separate directory for each view.

```sh
node tools/film/bake.mjs --scene test --res 512 --out test-results/ice-test
blender -b --factory-startup --python-exit-code 1 --python tools/film/render.py -- test-results/ice-test glide 48 48 test-results/check 128
```

## Motion check

After rendering all 240 bay frames, run the following command using
the same cache and image directory. It only needs Blender and NumPy.

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/film/motion.py -- test-results/ice2048 test-results/bay
```

The two series measure mean absolute differences of adjacent PNG luma
values on a 0–255 scale. Screen differences include camera motion. Ice
differences reproject each visible surface pixel to the previous camera
and bilinearly sample the overlapping region. The mapping assumes the
36 mm camera sensor and horizontal slab used here. Both report the mean,
95th percentile and largest pair difference across 239 pairs (143 for the test glide). Inspect
the worst pairs visually. Reflection changes, changing glints, subpixel
sampling and underwater parallax contribute to the residual alongside
denoiser instability. There is no universal threshold for flicker.

The Cycles sampling seed stays fixed. Branches, fine growth and curved
tips have separate random streams per stem index. A cubic ramp drives
the baked highlight of each fixed fragment over the camera path.
Motion blur uses a shutter of 0.24 frame. Use a fresh cache when changing
the chip population or highlight response.

## WIC2

Use `scene.json` (UTF-8) and `light.bin` (unsigned bytes). The JSON header
contains format WIC2, seed and n. Positions use metres, Y up. Blender maps
(x,y,z) to (x,−z,y). Color components are linear RGB.

* `wood` rows contain two XYZ endpoints and base radius. `trees` rows
  contain X, bank elevation, Z and height.
* `marks` contains thickness, directed XZ endpoint pairs in cuts and
  faults, chips as X,Z,radius,angle and air as X,Y,Z,radius,vertical radius.
  Cuts append width in metres to each endpoint pair. Chip angles are
  radians from +X toward +Z. Legacy cuts and chips without these fields
  still load with default widths and orientations.
* `crust` holds X, Z and drift size in metres. The film scatters grains
  with a separate stable seed for each drift.
* The bay adds `land.xs` and `land.zs` in metres with X varying fastest
  in `land.cm`, signed elevations in centimetres. The indexed granite
  prototypes in `rocks` contain flat XYZ positions and triangle indices.
  Each `blocks` row holds prototype index, X, Z, Y, width, height, depth
  and rotation around Y in radians.
* `fog` and `loss` contain the asymptotic color and extinction per metre.
* `views[name][frame]` stores X,Y,Z,yaw,pitch in metres and radians.
  Positive yaw turns from −Z toward +X. `sparkles[name][frame]` stores
  alternating zero-based chip index and highlight strength from 0 to 255.
* `light.bin` has three contiguous n × n planes at depths 1, 3 and 7 m.
  X changes fastest, then Z. Decode each byte as (byte/72)² relative
  irradiance. The unquantized mean must equal one within 0.000001.
