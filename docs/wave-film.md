# Rendering a breaking wave in Cycles

Run from the repository root with Node 24 and Blender on PATH. The GPU solve also needs Chromium with hardware WebGPU. Cycles uses OptiX when available and otherwise falls back to CPU. Check the console for the device name. The default output is 1280 × 720 at 24 fps.

## One command

For a fresh 16 m solve at 14 cells/m, seed 6138, run

```sh
node tools/film/render.mjs tube 48 53 96 build
```

The arguments are view, first frame, last frame (inclusive), Cycles samples and stage. The command stops at the first failure. All five views share one set of caches under `.barrel-cache`. Use a separate working directory for a different bed or solve.

| Stage | Starts with | Produces |
| --- | --- | --- |
| build | GPU solve through frame 80 in g14 | Raw checkpoints and all steps below |
| export | Existing g14 frames 24–80 | peel15, film15 and impact16-stable for frames 32–79, then PNGs |
| render (default) | Existing film15 and impact16-stable, plus peel15 for tube | png20/VIEW/NNNNN.png |

The current revisions need only rendering. For phased tube shots keep peel15/config.json and the raw files for the shot plus 50.raw. Set WATERY_PEEL to override the default sibling path. If these were discarded, regenerate only the phased markers from the matching g14 solve with `node tools/film/peel.mjs .barrel-cache/g14 .barrel-cache/peel15`. The two exterior shots use only the film and impact caches. To update the affected ranges run

```sh
node tools/film/render.mjs headland 32 41 96
node tools/film/render.mjs headland 70 79 96
```

The inner wall uses the marker positions at frame 50 as a three-dimensional chart. The renderer streams corresponding rows from the current frame and anchor, filters displacement and interpolates it to the surface. This avoids changing the chart origin when rendering a subset. Expect increasing stretch far from the anchor. Rim jets use the strip in tank coordinates and a staggered clock. The opening shot filters connected surface neighbours and fades optical coverage at the boundary. Headland reuses the full film15 mesh sequence. Even a single closing frame reads history starting at frame 64. Keep these WWF files in place. The renderer does not rewrite either export.

The closing shot searches 25 cm lanes in tank coordinates. In each lane a downward-moving surface sample must connect along short mesh edges to low water. An air gap fails this check even when both sheets enter the same height band. Each lane retains its first bridge, launch point and velocity. Drop IDs are the lane and birth slot. The crown develops over about eight frames and falls back under gravity. The opening and closing corrections blend to zero at frames 42 and 69 respectively. The bridge criterion is a surface proxy. A low-resolution mesh can join early or miss a narrow connection. The secondary spray is a rendering approximation.

To render the entire exterior track and an outside still run

```sh
node tools/film/render.mjs headland 32 79 96
node tools/film/render.mjs outside 50 50 96
```

The other views are collapse and sheet. The tube follows the fitted landing line on phased data. Unphased exports use the stored eye. Short mesh edges are smoothed locally before shading. The tube approximates underwater scattering with a depth gradient and a moving caustic field. Only a small fraction of rays sample glass near the foot. This is a lighting approximation.

Set WATERY_WIDTH for smaller previews, WATERY_PASS=clay for unshaded geometry or WATERY_CROP=x,y,width,height for a top-left pixel crop. Use separate output folders with the direct Blender command below to keep variants of the same frame. WATERY_SHUTTER defaults to 0.1 outside. The tube exposes half an output frame. Start at 42 or later to avoid lens intersections.

### Fractional tube playback

```sh
node tools/film/render.mjs tube 56 58 96 --slow=4
ffmpeg -framerate 24 -start_number 224 -i .barrel-cache/png20/tube-x4/%05d.png -frames:v 8 -c:v libx264 -pix_fmt yuv420p tube-x4.mp4
```

The inclusive range produces nine files numbered 224 through 232. Factors 2, 4 and 8 sample cache time at output number divided by factor. Integers use the existing surface. Between them Node rebuilds a temporary mesh from corresponding rows of adjacent peel15 files. Keep those files and frame 50 for material labels. Fractional shoulders use a single reconstruction pilot. Labelled WWA4 spray follows birth IDs with tapered unmatched tracks. Unlabelled mist uses approximate local velocity transport. Allow extra temporary disk and reconstruction time per intermediate frame.

## Stable spray on an existing phased track

Pass 6 keeps the WWA4 binary layout, with ID32 at byte 48 and AGE1 at byte 52. The birth frame is the integer quotient of the label and the population cap. A smoothstep gates optical weight over four frames at birth, the last sixth of a second and the continuous window margin. A fixed hash threshold selects explicit parents over the whole run. Children use the parent label and sibling rank. A fixed ratio to the configured parent capacity sets the sibling count, with deterministic fractional rounding per label. WATERY_DROPS is a nominal budget. The visible count varies and an unchanged parent keeps its sample offsets through compaction. When a parent submerges it stops emitting visible spray. Old unlabelled exports do not provide identity guarantees.

To measure flicker, render the same consecutive crop with WATERY_RENDER_SEED=135 and 271 in separate folders. This changes only the Cycles path sampling seed. Convert each crop to an 8-bit binary grayscale PGM with the same numbered filename in each folder, for example with `convert 00052.png -strip -depth 8 -colorspace Gray 00052.pgm`. Run `python3 tools/film/flicker.py first-folder second-folder`. Use matching sample counts and disable denoising with WATERY_DENOISE=0. The checker estimates symmetric motion from adjacent frames alone by matching 32 px tiles over ±16 px in 4 px steps. It subtracts the average of the aligned neighbours from the centre frame in 8 px blocks. The cross moment of two independent residuals estimates signal variance, while the half variance of their difference estimates noise. Occlusion, guide errors and non-linear motion can still contribute.

## Two-second headland track

Use a complete 16 m v2 solve (24.raw through 80.raw). Keep the original raw data and use new directories for each derived cache. The GPU command below is only for a missing solve. It resumes the same configuration.

```sh
node tools/barrel/gpu.mjs .barrel-cache/g14 14 6138 80 16
```

For an existing solve start here. Do not mix the original and phased exports.

```sh
node tools/film/peel.mjs .barrel-cache/g14 .barrel-cache/peel15
node tools/film/contact.mjs .barrel-cache/g14 .barrel-cache/peel15
node tools/film/wave-export.mjs .barrel-cache/peel15 .barrel-cache/film15 32 79
node tools/film/impact.mjs .barrel-cache/peel15 .barrel-cache/impact16-stable 32 79 8000000
export WATERY_IMPACT=.barrel-cache/impact16-stable
python3 tools/film/track_check.py .barrel-cache/film15 "$WATERY_IMPACT" 32 79
blender -b --factory-startup --python-exit-code 1 --python tools/film/wave.py -- .barrel-cache/film15 headland 32 79 .barrel-cache/png20/headland 96
```

The phase export reuses material order and fixed transverse labels from frame 24. A delay of 2.12 frames per metre changes the progression of contact while the source clock runs at unit speed away from the cache ends. Cubic Hermite interpolation uses bracketing velocities. A translating frame compensates for forward propagation, and the velocity includes its derivative. Soft limits compress time near frames 24 and 80. This is a cinematic reconstruction. It does not solve pressure again or enforce the original bed after the shift. Do not resume a solver from these frames. The exporter atomically replaces each frame and skips complete files on restart.

Contact is a proxy for touchdown. Measure the first two consecutive frames with downward speed above 1.65 m/s in the leading band 2.2–2.78 m above the local height datum. Fit frame against distance along the tank in half-metre bins, omitting 1.5 m at each wall and missing arrivals. Speed is minus 24 divided by the fitted slope. Inspect the reported arrivals for gaps. The fitted track drives the headland camera and the spent-water gate, avoiding a backwards jump when the first impact stops falling. The fitted speed is an average. The track checker reports the nearest stored spray parent to the lens before rendering, median disappearance fraction and velocity prediction residual. Departures include re-entry, expiry and export thinning.

Phased impact exports append a uint32 birth label for each stored spray parent after the WWA4 records, flagged by ID32 at byte 48. Pass 5 and 6 checkpoints append the live uint32 labels in compaction order. Label and sibling rank seed the render samples. Births, expiry and changes of phase can still change coverage.

At 14 cells/m allow about 52 GB for the original solve and another 52 GB for the phased frames. Allow about 22 GB for 48 WWF1 frames (estimate), up to 20 GB for labelled sidecars and checkpoints, plus images and scratch space. Budget 100 GB free in addition to the existing solve. Run exports sequentially. The track checker needs Python with NumPy.

## Headland and input geometry

WATERY_SCENE optionally points to a JSON file. Omit coast for the procedural cliffs and low scrub, or pass an empty array for open water. Each mesh contains metre coordinates in the local WWF1 frame and zero-based, consistently wound triangles. The meshes share the slope and haze material. They are scenery only. XYZ denotes propagation, negative crest and up. Still water is at Z = 2. Example scene.json input (store separately from the export manifest) follows.

```json
{
  "bed": [[1,1,2.1,3.8,4.2],[1,1,2.7,3.9,4.3]],
  "coast": [{"vertices":[[-28,44,0],[12,44,0],[4,45,7],[-13,46,9]],"triangles":[[0,1,2],[0,2,3]]}],
  "background": [{"vertices":[[9,63,0],[27,64,0],[21,64,6]],"triangles":[[0,1,2]]}]
}
```

The optional bed is solver input only. Its uniformly spaced rows span the crest and its columns span the 42 m tank from offshore to inshore. One row gives a constant cross-section along the crest. Heights are metres above the solver floor (still water at 5 m), between 0.5 and 4.9. Both solvers bilinearly sample this rectangular array at cell centres and round to cell heights. Changing it changes the trajectory and requires a **new directory and solve**.

## Browser packing

The browser still reads WBC1. Independent workers reconstruct and gzip frames while the main thread advances the ordered particle history. Reduce WATERY_WORKERS if RAM or disk bandwidth is constrained. The preview switch remains available for small checks.

```sh
WATERY_WORKERS=3 node tools/barrel/pack.mjs .barrel-cache/g14 .barrel-cache/g14.wbc 47 76
WATERY_WORKERS=3 node tools/barrel/pack.mjs .barrel-cache/g16 .barrel-cache/g16.wbc 47 76
```

## WWF1

The exporter streams 196,608 records at a time twice per output frame. Only one scalar rest label per marker persists alongside the fields and secondary state. A doubled anisotropic density grid supplies a consistent tetrahedral surface. A second derivative test narrows the kernel at opposing interfaces. Stretched boundary cells carry the shoulders into procedural swell, then close below the sea. The continuation is an approximation outside the simulated crest. Small detached components with spans below two cells become point samples. Missing subgrid filaments cannot be recovered.

scene.json carries the source configuration, fps and range. Each five-digit .wwf file is little endian with a 64-byte header. Bytes 0–3 are WWF1. Seven signed 32-bit integers follow in order for frame, vertex count, triangle count, point count, solver resolution, longitudinal origin and lateral origin in solver cells. At byte 32 four floats store tube eye XYZ and estimated clearance in metres. The final 16 bytes are reserved.

- Vertices store eight float32 values for XYZ in metres, XYZ velocity in metres per second, foam and longitudinal displacement. Coordinates are propagation, negative crest and up.
- Each triangle stores three zero-based uint32 indices with outward winding.
- Points store eight float32 values for XYZ, radius, XYZ velocity and category (0 spray or detached drop, 1 foam).

Centered shape keys use the local velocity. The impact mass bins feed a sparse mist grid. The material combines refraction, volume absorption and an approximate ambient return. The main limitations are coarse spray sampling, noisy indirect paths, possible camera corrections near closure and the extrapolated shoulders. The renderer does not solve coupled air dynamics.

## Verification

Run the repository suite and the NumPy checks from the root.

```sh
npm test
python3 -B tools/film/foam_check.py
python3 -B tools/film/hollow_check.py
python3 -B tools/film/transport_check.py
```

The hollow checks cover a ray passing through a shared triangle edge, clearance inside the air gap, local dent attenuation and preservation of tube parcel data. Inspect tube frames 48–53 in sequence after changing the camera.

For consecutive wall motion, use WATERY_WIDTH=288 and WATERY_CROP=8,24,94,100 for frames 48–53 at 24 samples. Convert both sets to binary 8-bit grayscale PGM files numbered 00048.pgm through 00053.pgm. Run `python3 -B tools/film/wall_motion.py before after`. The top-left 90 × 96 pixels exclude the opening. The checker smooths luma with a 1.5 px Gaussian and estimates forward flow independently for each 16 px tile within ±10 px. It reports RMS after matching and overall luma standard deviation. Spray, occlusion and sampling noise remain in this measure.
