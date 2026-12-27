# Breaking wave

## Interactive WebGL 2 loop

Run `npm run dev` and open `/examples/barrel.html`. Drag to orbit, switch between Outside and Tube, pause or select quarter speed. Use `?quality=lite` for half resolution on each axis, reduced shader detail and a quarter of the particles. The default renders up to 1080 pixels tall. Use `?view=tube&frame=0.25` for a still at a quarter second. The geometry repeats every second while the flow texture continues moving.

The bundled `examples/peel.bin` is the 4.44 MB high-resolution phased export. To replace it locally from the full film export use Python 3 and NumPy from the repository root. No Blender render or impact export is required.

```sh
python3 -B tools/barrel/web.py .barrel-cache/film15 examples/peel.bin
node --test test/web-peel.test.mjs
```

The exporter needs scene.json and WWF1 frames 40–69. It traces connected sections, aligns the curl, blends six overlapping phases and caps the ocean. WBL1 stores a 20-byte little-endian header (magic, three uint32 counts for phases, sections and surface columns, then float32 peel speed), followed by signed 16-bit X and height pairs at 4096 units/m for all interior columns. The last records each contain five floats for contact time in seconds, local X, height, crest coordinate and speed. Only connected trough contacts feed the instanced splash. Geometry uses 191 interior columns for coarse runs and 319 for production. The browser builds the two outer columns, underside and end caps once. Surface shading transports procedural foam in arc and crest coordinates. It approximates the flow without loading the raw markers.

The full renderer refines 24 near sections and measures vertical water paths across the folded profile. Lite mode samples alternate rows and columns. The contact spray uses deterministic overlapping launches, a low forward fan and soft intersections against the water depth buffer. The wave cache is shared between modes.

Run `node tools/barrel/verify.mjs` to check clipping and seam continuity in Chromium. Pass `--lite` for the reduced budget.

## Offline volume tools

See [Cycles film export](wave-film.md) for offline rendering from raw checkpoints and parallel browser packing.

Run from the repository root with Node 24. The numerical worker uses CPU typed arrays and needs no GPU. Three.js renders the result with WebGPURenderer or its WebGL 2 fallback. Keep the output in the ignored .barrel-cache directory.

## Headless WebGPU

Use Node 24, `npm ci` and a Chromium build with WebGPU enabled. Install the Playwright browser with `npx playwright install chromium` if needed. The runner uses CHROMIUM when set, then /usr/bin/chromium if present, otherwise the Playwright browser. On Linux the hardware path requests Vulkan. Verify the adapter line in the log. One process uses one high-performance adapter. Each command below runs independently.

Arguments after gpu.mjs are output directory, solver cells per metre, seed, inclusive last frame and crest width in metres. The second command reconstructs at twice the linear resolution. Use a separate directory for each run. Keep an existing CPU run in its own directory.

```sh
node tools/barrel/gpu.mjs .barrel-cache/g16 16 6138 80 6 && node tools/barrel/pack.mjs .barrel-cache/g16 .barrel-cache/g16.wbc 47 76
node tools/barrel/gpu.mjs .barrel-cache/g20 20 6138 80 4 && node tools/barrel/pack.mjs .barrel-cache/g20 .barrel-cache/g20.wbc 47 76
node tools/barrel/gpu.mjs .barrel-cache/g24 24 6138 80 3 && node tools/barrel/pack.mjs .barrel-cache/g24 .barrel-cache/g24.wbc 47 76
```

Start with g16. This preserves the local particle spacing while allowing more crest length. A shorter tank changes the boundary influence and available peel distance. At 24 cells/m the liquid cell is 4.17 cm wide and the volume texel is 2.08 cm. A five-centimetre sheet is still marginal at that resolution.

| Solver cells/m | Markers | Allocated compute buffers | Largest binding | Host RAM budget | Free disk budget | Estimated solve plus pack |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 16 | 20,893,064 | 0.98 GB | 502 MB | 8 GB | 40 GB | 15–60 + 10–30 min |
| 20 | 27,081,472 | 1.25 GB | 650 MB | 12 GB | 55 GB | 25–90 + 15–50 min |
| 24 | 34,992,792 | 1.61 GB | 840 MB | 16 GB | 75 GB | 40–140 + 30–90 min |

The buffer sizes come from the initialized marker and grid counts. Allow extra driver, staging and browser memory. The runner checks the actual adapter binding limit. The time ranges are planning estimates for a single RTX 3080 with local SSD and a recent desktop CPU. A laptop RTX 3080 ran 80 frames at 16 cells per metre with a 6 m crest in 29 minutes plus 9.5 minutes for the earlier serial packer. Estimates assume roughly 10–20 substeps per frame, 104–144 PCG iterations per substep and tens to hundreds of GB/s of effective stencil throughput. Contention during particle scatter and browser throttling can dominate. Packing uses bounded reconstruction workers and an ordered history pass. Memory grows with the full 2× volume per worker. The one-hour target remains unverified. For a local estimate, first set the final solve frame to 8, check elapsed time per frame and allow additional time for larger speeds during impact. Rerun with 80 to continue.

Each checkpoint stores the interleaved Float32 particle state as a numbered raw file plus an atomically replaced gpu.json with frame and peak speed. No pressure history is required. Resume with the same command, seed, resolution, width and device. Prefix scans, quantized scatter and ordered workgroup reductions remove scatter-order dependence. Shader arithmetic can still vary between adapters. A failed transfer leaves the prior checkpoint intact.

To compare with the CPU run at three cells/m on software, use these commands.

```sh
node tools/barrel/gpu.mjs .barrel-cache/g3 3 6138 80 16 --software
node tools/barrel/compare.mjs .barrel-cache/3 .barrel-cache/g3 24 48 60 76
node tools/barrel/check.mjs .barrel-cache/g3
```

The GPU retains a 32-bit lattice index per cell and reserves face and pressure slots based on marker count. Each substep compacts occupied cells and one halo and dispatches the grid passes indirectly. Wet interiors participate in the pressure solve. This is sparse wet-volume storage with an air halo. It does not discard deep fluid. Pressure uses Jacobi-preconditioned conjugate gradients initialized from hydrostatic head. Reported GPU divergence normalizes the squared residual by the nominal wet count (markers divided by eight). The CPU uses the exact occupied count. Energy and occupied volume in compare.mjs are recomputed from the saved particles in both cases.

## CPU bake and resume

Choose one command. Arguments to bake are directory, cells per metre, integer seed and inclusive final frame. Arguments to pack are directory, output, first and last displayed frame. All times use 24 frames per second.

```sh
node tools/barrel/bake.mjs .barrel-cache/3 3 6138 80 && node tools/barrel/pack.mjs .barrel-cache/3 .barrel-cache/3.wbc 47 76
node tools/barrel/bake.mjs .barrel-cache/5 5 6138 80 && node tools/barrel/pack.mjs .barrel-cache/5 .barrel-cache/5.wbc 30 78
node tools/barrel/bake.mjs .barrel-cache/10 10 6138 80 && node tools/barrel/pack.mjs .barrel-cache/10 .barrel-cache/10.wbc 30 78
```

Repeat the command to resume. The worker atomically replaces state every eight frames and at the requested end. It stores frame, peak speed for the next CFL subdivision, interleaved FLIP particles and the warm pressure field. Keep the numbered raw frames from 24 onward. Packing always replays the secondary population from frame 24. Use a fresh directory after changing the solver. Avoid concurrent writers in a directory.

Estimated working budgets for one job on a Xeon Platinum 8573C cloud host with a four-core CPU quota. The simulation runs serially in one worker. Allow extra time for concurrent jobs and slower disks.

| Cells/m | Cell width | RAM budget | Scratch disk | Wall time |
| --- | --- | --- | --- | --- |
| 3 | 33 cm | 0.5 GiB | 0.6 GiB | 0.5–1 min |
| 5 | 20 cm | 1 GiB | 3 GiB | 4–8 min |
| 10 | 10 cm | 6 GiB | 22 GiB | 2–5 h |

The last row extrapolates grid and marker counts, CFL substeps and relaxation passes. At 10 cells/m the initialization and first step took 79.6 s combined and reached 1.50 GB RSS. No full run at that size has been verified. These times exclude double-resolution packing. Existing version 2 CPU raw files can go directly through the new pack command without another solve.

## Inspect

Run `npm run dev` and open `/examples/barrel.html?view=tube&quality=film&cache=/.barrel-cache/5.wbc`. For g16 replace the cache path with `/.barrel-cache/g16.wbc`. Serve large files over HTTP with byte ranges. The player reads the frame index and decompresses one frame at a time. Servers returning the whole file require it to fit in a browser ArrayBuffer. The following options apply to explicit WBC playback. Its compact version is reproducible with `node tools/barrel/pack.mjs .barrel-cache/3 test/fixtures/barrel.wbc 47 76 --preview`. This filters the fine volume back down to solver resolution, quantizes channels and limits streaks. Views outside, tube, collapse and sheet begin at simulation frames 47, 52, 60 and 68. Add `&frame=0.125` to hold three frames after the camera start. Click the canvas to replay after the last frame. Slow playback keeps all frames. Set `quality=realtime` for fewer integration samples and a smaller streak budget. Both modes use the same volume and time base.

`node tools/barrel/slice.mjs 6` writes diagnostic PGM slices every fourth frame to /tmp. `node tools/barrel/check.mjs .barrel-cache/5` follows a parcel selected at frame 47 until it reaches 0.5 m above still water and compares its travel time with gravity alone. The solver prints RMS face divergence before and after projection in inverse seconds, mean kinetic plus potential energy in J/kg, occupied-cell volume in cubic metres and peak speed in m/s. Occupied volume is resolution-sensitive. Each marker retains its original mass.

## Method and limits

Initial elevation uses a solitary sech-squared pulse and a depth-integrated travelling-wave velocity. Vertical velocity follows continuity. The amplitude is a steep extrapolation of the weakly nonlinear solution. The full 42 × 12 × 16 m basin has a sloping reef of varying height. A staggered grid receives particle velocities, gravity acts on vertical faces, and the CPU uses successive over-relaxation to solve pressure on wet cells. Air has zero gauge pressure. Wall flux is zero. End sponges dissipate outgoing energy. Particle velocities blend 97.5% FLIP and 2.5% PIC.

The full basin remains resident. A 20 × 8 × 12 m reconstruction window moves forward and along the crest. The pilot density gradient flattens the fine particle kernels normal to the surface. The narrow transition band blends into the coarse bulk. Short crests continue the edge transect through the lateral guard region. The outside water blends toward a level sea. The surface is the renderer’s density isosurface. Horizontal displacement since frame 24 carries procedural detail. The secondary model estimates falling sheets from liquid over air, curvature from the mass Laplacian and impacts from velocity differences. Density changes select spray, floating foam or buoyant bubbles. A leaky adiabatic estimate tracks the air gap under the sheet in fixed crest coordinates. It drives secondary ejection and lateral venting. Pressure does not feed back into the primary liquid. The approximation cannot resolve capillary breakup below the cell spacing. The sheet camera observes the emerging splash. A separate intact sheet is not guaranteed.

## WBC1

All integers are little-endian. The 16-byte header contains ASCII WBC1 followed by three uint32 values for reconstructed voxels per metre, first frame and count. Each record contains uint32 compressed byte length, int16 forward origin and int16 lateral origin in grid cells, then an independent gzip member. The vertical origin is 3 m. Each member starts with 20r × 8r × 12r RGBA8 voxels, X fastest, then Y up, then Z along the crest. Channels encode liquid density times 200, forward displacement in metres times 10 plus 24, whitewater extinction times 255 and light transmission times 255. Values saturate to bytes. Remaining bytes are six-byte streaks with XYZ positions normalized to the window and XYZ velocity in m/s times 6 plus 128. No seed or simulation state is needed for playback.

## Capture film frames

```sh
node tools/barrel/capture.mjs .barrel-cache/g16.wbc .barrel-cache/stills 6 1280 4
```

This launches a temporary local server, renders six consecutive PNGs from each camera at 1280 × 720 and averages four subpixel samples per frame in linear light. Use a project-relative cache path. The last three arguments are frame count, width and sample count (1–64). Use a new output directory to keep earlier captures. Append `--software` for SwiftShader. In the interactive example add `&samples=4` for the same accumulation. This costs one volume render and one accumulation pass per sample plus presentation. It leaves the simulation time fixed during exposure. Spray streaks use a separate half-frame shutter.
