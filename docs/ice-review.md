# Cycles review log

Small Blender 5.2 CPU renders using the 512² bake, seed 6138 and fixed
camera tracks. Each row lists the three most visible issues at that step.
The last column describes the decision for the next comparison.

| Pass | Shot | First issue | Second issue | Third issue | Decision |
|---|---|---|---|---|---|
| 1 | down | Flat blue gaps | Deep stems have crisp edges | Near wood reads as stripes | Replace constant fill with suspended silt and forward scattering |
| 2 | down | Pale lower left | No floor in the gaps | Deep poles still sharp | Reduce fill, introduce the bed and soften transmission |
| 3 | down | Empty lower centre | Unrelated stem directions | Large jumps between depth levels | Keep the darker bed, group logs in six layers |
| 4 | down | Excess green | Blunt ends | Straight, uniform silhouettes | Rebalance extinction and vary cross sections and taper |
| 5 | trunks | Washed-out coat | Smooth outline | Too few side shoots | Add rounded moss cushions, threads and curling forked crowns |
| 6 | trunks | Dotted circles | Even groove width | No braking debris | Break the cuts by pressure, model directional slivers and piles |
| 7 | trunks | Opaque grey ribbons | Same brightness across fracture | Missing facet reflection | Replace diffuse panels with patchy, angle-dependent air interfaces |
| 8 | trunks | Weak glints | Mildly flat bark shadows | Even lighting on nearby stems | Keep the broken air seams and test a smaller sun and focused light |
| 9 | shore | Uniform brown treeline | Bare snow edge | Weak breakup in the mirror | Add slender and dead trees, shingle, rushes and slight surface relief |
| 10 | down | Deep wood still distinct | Repeated light yellow on distant stems | Long white cuts at the edges | Keep the tighter sun, shift distant wood toward cyan and interrupt weak scores |
| 11 | shore | Gaps behind narrow crowns | Some similar heights | Bright foreground stump | Compare a second row and retain the broken snow apron |
| 12 | down | Deep trunks too legible | Thin cuts lack glints | Weak distinction between adjacent layers | Keep the cooler tint, test softer transmission and glints |
| 13 | shore | Little change in the canopy gaps | Stump catches the eye | Fine scratches fade in the distance | Remove the extra rear row, keep the color variation |
| 14 | trunks | Brightest cuts still continuous | Faint fine coat | Occluded root junctions | Compare transmission in down and keep the new light breakup |
| 15 | down | Isolated bright rim on a broken end | Pale green near bole | Subtle shafts | Keep the tint and test light sampling cost before increasing samples |
| 16 | trunks | Bright chip clusters | Uniformly soft darkest wood | Limited highlights on algae | Keep the lighter sampling configuration, visually unchanged at this scale |
| 17 | trunks | Root junction outside frame | Fine strands nearly disappear | Abrupt large-to-small stem transition | Inspect the root end separately using the same downward pitch |
| 18 | root detail | Bare hub | Thin roots radiate from a point | Abrupt taper at the base | Compare the silt plate at identical pose |
| 19 | root detail | Plate is pale | Outer roots remain thin | Small fibres lost to denoising | Keep the filled junction and check surface texture at delivery resolution |

Both root detail frames used X −2, Y 1.7, Z −1.45 and the down lens,
yaw and pitch. The plate joins the roots into a visible mass. At the
normal trunks camera it was outside the frame. The 2048² cache was also
checked across glide frames 94–96 at 24 fps. Small previews cannot certify
the final resolution, GPU runtime or peak VRAM.

## Third pass

Blender 5.2 CPU at fixed poses and 512² light resolution. The root
detail uses the translated down camera described above. Observations
are from small denoised previews. No scene images are stored here.

| Pass | Shot | First issue | Second issue | Third issue | Decision |
|---|---|---|---|---|---|
| 1 | down | Gaps too uniformly lit | Thin white marks | Even upper logs | Reduce scatter and the source term in the upper water |
| 2 | trunks | Wax-like surface | Bright chips in a dotted row | Low contrast on the lit side | Test projected caustic folds |
| 3 | trunks | Large repetitive folds | Smooth patches | Sparse fine texture | Shrink and warp the cores, expose bark |
| 4 | trunks | Faint filaments | Little ochre in shade | Roots outside frame | Keep the mottling, inspect the base separately |
| 5 | root detail | Even radial spokes | Too many thin tips | Almost round plate | Split the plate into fewer thick tapering axes |
| 6 | root detail | Pale exposed base | Fine forks lost | Thin crossing score | Keep asymmetry, increase size contrast in scores |
| 7 | down | Wedge shapes read as teeth | Empty area between turns | Gas difficult to see | Break up the raised lip and add hairlines |
| 8 | down | Transparent edges too faint | Specks disappear | Weak braking piles | Keep the recessed bevel, test brighter rims |
| 9 | down | Stacks still faint | Isolated large chips | Uniform fracture seams | Add interrupted white rims, finite facets and spray fans |
| 10 | down | Uniform bright cut on right | Clumps merge at a crossing | Isolated long twig | Check the cut from closer range |
| 11 | trunks | Bubble group masks the bole | White wedge teeth | Unbroken bright lip | Move the stack, cap the largest pieces and scatter smaller fragments |
| 12 | trunks | A second gas stack still covers the trunk | Braking debris merges | Fine scratches fade | Shift the remaining large group outside this sight line |
| 13 | shore | Alternating tree colours | Paper boughs | No hill | Try clustered olive shoots and fewer dead stems |
| 14 | trunks | Pale coat | Left gouge too continuous | Fine dust missing | Keep the unobstructed view and add local fine debris |
| 15 | shore | Rear gaps | No visible hillside depth | Flat skyline | Keep finer shoots and add two receding rows on a ridge |
| 16 | shore | Grey sky | Right bank washed out | Flat distant silhouettes | Reject dense air and lower the ridge |
| 17 | shore | Sky still muted | Even foreground glints | Weak reflected gold | Thin the air again and test a bluer sky |
| 18 | down | Long bright strokes | Small discs look grey | Fine debris disappears in dark gaps | Keep the denser dust and check at larger scale |
| 19 | shore | Repeated crown shapes | Flat snow strip | Thin foreground reflection | Keep the bluer sky and lighter air, no sharp arc seen |
| 20 | trunks | Some smooth patches | Chips merge at the braking point | Branch tips disappear behind the cut | Keep the multi-scale cuts, check fine nap at full resolution |

Glide 69–71 at 24 fps with the 2048² cache showed continuous relative
motion of the gas, cut and stems. The short check cannot establish
shimmer over the entire shot.

The clay and refracted depth passes at shore 0 showed no matching edge
in the bed or bank. Disabling the medium gave the sharp, unattenuated
wood but did not reproduce the exact arc on CPU. The old 178 m volume
was narrower than the 180 m slab and its top coincided with the lower
dielectric face. The central rays are well inside the old footprint.
A missed volume crossing after ray offset is the leading hypothesis.
The revised bounds and event separation need an OptiX repeat.

At 288 × 162 and eight samples the CPU shore check took 4.57 s with
water and 2.22 s without. One volume bounce still took 4.14 s. In a
separate warm 320 × 180 comparison at 24 samples, bounded marching took
4.96 s versus 7.79 s with null scattering. Both retained two volume
bounces. No obvious loss appeared at this scale. This comparison
isolates the integrator before the final foliage changes and cannot
predict the full-resolution GPU time.

## Fourth pass

The previous hardware check showed a continuous water volume in shore 0
and took 24–65 seconds including startup at 128 samples. The following
checks used Blender 5.2 CPU and the 512² cache. Passes 1–3 repeat the
previous version. Judge the differences within each fixed view. Small
denoised frames suppress subpixel details.

| Pass | Shot | First issue | Second issue | Third issue | Decision |
|---|---|---|---|---|---|
| 1 | down | Busy straight lines | Coin outline | Uniform turn width | Reduce scuffs and interrupt their paths |
| 2 | trunks | White clumps join up | Knobbly stem | Few forks | Try an asymmetric chip wall and low baseline emission |
| 3 | shore | Scratches veil reflection | Level bank | Dark paired ovals | Review the new scuffs before moving the shoreline |
| 4 | down | Unbroken left arc | Round gas lens | Chalky upper stem | Keep the quieter surface, break the loaded lip |
| 5 | shore | Bright line across right | Flat tree bases | Short reflection | Keep sparse curved glints and test local roughness |
| 6 | trunks | Large braking pile | Smooth unlit side | Angular stubs | Modulate the cut over several centimetres |
| 7 | down | Bright straight-looking right edge | White spot in centre | Pale green at multiple depths | Keep rim removal, change shallow growth and deeper tint |
| 8 | trunks | Thin fibres lost | Merged chips at left | Nearly bare crown | Keep lifted bark and add recurved lateral shoots |
| 9 | down | Broad dark gap | Thin lower twigs missing | Isolated bubble | Extend branching coverage to multiple layers |
| 10 | trunks | Sparse branch tips | Heavy braking debris | Weak silhouette | Thin debris and try longer curled tips |
| 11 | down | One long straight spur | Few upper branches | Sparse mist of flour | Add fine hooked offshoots on shallow stems |
| 12 | trunks | Cut breaks abruptly | Bare right side | Muted sheen | Keep lighter debris and test less lower-face blur |
| 13 | shore | Crown shapes repeat | Snow mound at right | Low contrast on rushes | Keep the warmer sun and irregular bank |
| 14 | far | Narrow trunk corridor | Uniform distant blue | Details lost on shore | Keep framing as a diagnostic only |
| 15 | trunks | Smooth stem centre | Crowded crossing on left | Small threads fade out | Keep the forked tips and clearer shallow image |
| 16 | down | Some straight spurs | Small white bubble spot | Hard ends on wider cuts | Keep the extra twigs and inspect larger previews |
| 17 | shore | Smooth incline on right | Rushes disappear in snow | Distant crowns merge | Retain the varied rock sizes and warmer light |
| 18 | trunks | Left braking chips merge | Fairly even right-hand score | Soft stem centre | Test a narrower wall and thinner shards |
| 19 | trunks | Right score looks dotted | Less defined edge on left | Clump still merges | Reject thinner variant after comparing both 448 × 252 views at 24 samples |
| 20 | glide 69–71 | Soft distant stems | Small bright gas spots | Slight variation at the cut tip | Keep smoother glint response and inspect temporal residuals |

The full camera sweep uses 128 × 72 CPU previews at six samples per
pixel and 24 fps. Frames 69–71 also ran at 240 × 135 and 32 samples.
The higher sample count resolves more fragments and steadies the thin
branches. Screen and ice measurements use the procedure in
[the film workflow](film.md#motion-check).

| 143 frame pairs | Mean | P95 | Maximum | Pair |
|---|---:|---:|---:|---|
| Screen | 11.103 | 16.034 | 16.542 | 29–30 |
| Tracked ice | 6.733 | 9.609 | 9.994 | 38–39 |

Both worst pairs show the bright shallow trunk passing across darker
timber. The full sequence shows no sudden track replacement. Fine
fragments change brightness and shaded wood and distant crowns soften
unevenly at six samples. Of 4,343 glint hits in frames 1–143, 3,690
also occurred on the same chip in the preceding frame. This measures
identity persistence in the cache. Neither this count nor the small CPU
images rule out full-resolution shimmer or denoiser boiling.

## Fifth pass

Blender 5.2 CPU, fixed cameras for the test scene and a separate ten-second bay shot. The first ten passes use the six-second test path or shore camera. All subsequent rows use the public camera.

| Pass | Shot | First issue | Second issue | Third issue | Decision |
|---|---|---|---|---|---|
| 1 | test 48 | Cloud-shaped lens | Flared butt | Bright solid cap | Separate powder from submerged gas |
| 2 | test 92 | Stump reads at surface | White islands | Thin reflection | Lower the tallest submerged tips |
| 3 | test 48 | Empty right side | Smooth trunk end | Sparse dust | Add a drifting crust and split the butt along the grain |
| 4 | test 92 | Bright tip still visible | Uniform short score | Bright lower patch | Keep the extra clearance, soften the air pockets |
| 5 | test 48 | Subtle powder | Straight fracture | Bright short twig | Keep wind-stretched outline and add wider reflecting pockets |
| 6 | test 60 | Abrupt exposed end | Small isolated white spot | Thin blade edge | Retain the reduced collar and increase fine scuff response |
| 7 | test 36 | Thin tips disappear | Bare side of bole | Faint root detail | Keep uneven split grain and rooted bases |
| 8 | shore | Snow tips too large | Narrow crowns | Very regular dead stems | Reduce tip diameter and broaden crown profiles |
| 9 | test 92 | Tip still bright | Weak reflection away from bank | Lower spot too opaque | Keep submerged stump, reduce gas opacity |
| 10 | test 132 | Patchy snow on branches | Repeated snags | Sparse lower foliage | Reduce dead tree frequency and keep the grazing lobe |
| 11 | own 0 | Blobs merge | Flat left boulder | Twig tips dominate | Narrow the lenses and add mineral mottling |
| 12 | own 239 | Summit almost clipped | Washed sky | Even triangular peaks | Raise aim and skew the ridgelines |
| 13 | own 77 | Pillar-like blocks | Dense crossing | Weak foreground detail | Stack shorter pieces down into the bed |
| 14 | own 162 | Little sky | Heavy reflected haze | Ridge cut by top edge | Check the later rise and vary sky colour |
| 15 | own 0 | Lens stack still merged | Pale cap | Broad left rock | Spread pockets in depth and reduce opacity |
| 16 | own 239 | Nearly uniform sky | Vertical mountain faces | Even bank highlights | Refine the upper grid and introduce a warm horizon |
| 17 | own 77 | Corner rocks still large | Thin bubble trail | Pale twig at top | Keep open centre and test the transition earlier |
| 18 | own 162 | Faint foreground | Pale veil at right | Cropped skyline | Reduce hillside air density |
| 19 | own 0 | Two parallel rows of beads | Equal spacing | Similar taper | Stagger groups, vary counts and add smaller satellites |
| 20 | own 239 | Flat upper sky | Light rock faces | Central trees merge | Deepen upper gradient while keeping the warm horizon |
| 21 | own 54 | Large lower gas disc | Tangled centre | Distant twigs lost | Reduce the regularity of each stack |
| 22 | own 125 | Large stones at lower edge | Muted underwater stems | Soft treetop reflections | Keep the foreground framing during rise |
| 23 | own 190 | Tightly framed peaks | Strong vertical crown rhythm | Flat distant snow | Keep the extra headroom for the last two seconds |
| 24 | own 0 | Lower pockets overlap | Fine satellites fade | Soft submerged fibres | Keep the irregular spacing and smaller gas groups |
| 25 | own 77 | Rock edges soften | Short bright chip line | Thin twigs lost in the crossing | Keep the diagonal opening into deep water |
| 26 | own 145 | Weak surface marks | Short bank reflection | Dark rock at lower right | Keep the calmer middle distance |
| 27 | own 239 | Right skyline pale | Some uniform crowns | Hard mountain facets | Retain the cooler upper sky and warmer side light |
| 28 | test 48 | Bright split butt | Fine powder fades | Small root forks merge | Retain the thinner blown crust |
| 29 | test 92 | Bright stump cap | Crumbs merge at the turn | Faint far scratches | Retain 0.59 m tip depth for the tallest standing stems |
| 30 | test 132 | Distant snow dots | Closely spaced dark trees | Soft reflection | Keep smaller snow remnants |

Passes 24–27 used the final 2048² cache at 400 × 225 and 16 samples.
A separate consecutive check at 184 × 104 covered own 117–120. The
rock edges move smoothly through the bottom of the frame. The camera
test covers all 240 poses. Full-resolution OptiX playback is unverified.

## Sixth pass

Blender 5.2 CPU, same 21 mm lens, denoised at 320–432 pixels wide.
The first four checks repeat the previous bay. Later passes level the
camera at the end so the summit and its reflection fit in the frame.

| Pass | Frame | First issue | Second issue | Third issue | Decision |
|---|---|---|---|---|---|
| 1 | 239 | Four repeated peaks | Triangular snow | Pink shadow fill | Replace isolated peaks with a single divide |
| 2 | 145 | Faceted drifts | Spotted blocks | Weak reflection | Check the shoreline at a lower pitch |
| 3 | 0 | Clouds of gas | Hard granite edge | Circular branches | Test radial lenses and irregular forks |
| 4 | 77 | Soft boulder texture | Straight spurs | Milky upper reflection | Use world coordinates on the granite |
| 5 | 239 | Ridge still coarse | Trees hide the reflected peak | Little blue in sky | Keep new silhouette and refine the watershed |
| 6 | 200 | Hard white triangles | Horizontal tree belt | Crown colour too warm | Build a variable snow mask and cooler conifers |
| 7 | 145 | Repeated shoreline rocks | Angular snow bank | Faint sky | Smooth the near grid and separate diffuse skylight |
| 8 | 239 | Crest looks vertically fluted | Narrow sky band | Tall trees intercept the reflection | Lower regrowth under the main spur |
| 9 | 200 | Bare rock dominates | Thin snow stripe | Dull shore stones | Increase accumulation and add rock caps |
| 10 | 145 | Uniform rock texture | Uneven snow lip | Dark tree bases | Keep the cold fill and refine granite |
| 11 | 0 | Bright regular rings | Smooth curls | Elongated mineral marks | Reduce and vary edge frosting |
| 12 | 77 | Tiny bubble detail lost | High glare | Bare near stone | Check larger gas pockets in motion |
| 13 | 24 | Concentric rings | Pale uniform edge | Thin hooked tips | Keep irregular forks and soften bright rims |
| 14 | 239 | Snow cap bands | Pale sky | Bright vertical channels | Sink snow skirts and increase snow retention |
| 15 | 0 | Cracks too wide | Hard mineral dots | Strong gas rims | Reduce joint contrast and bump distance |
| 16 | 145 | Dark horizontal band on stone | Foreground stone nearly black | Weak snow tracks | Tuck caps into the rock and soften their margins |
| 17 | 200 | Pale sky over ridge | Grey reflected peak | Few ledge deposits | Test a deeper blue and more sheltered snow |
| 18 | 77 | Wide sky reflection | Thin bright score | Sparse near frost | Preserve transmission at the low end of the shot |
| 19 | 239 | Blue fades near corners | Too much fill on right | Vertical rock stripes | Compare light from further behind the ridge |
| 20 | 0 | Front granite too smooth | Thin glints merge | Gas edges still regular | Keep less reflective rims and finer mineral grain |
| 21 | 200 | Slightly flat light | Tall stems on left | Bright right bank | Retain lower growth beneath summit and compare side light |
| 22 | 145 | Short fine reflections | Tiny tracks barely visible | Dark boulder at edge | Keep the tucked snow caps |
| 23 | 77 | Reflection crosses stem | Few visible flecks | Dark near granite | Inspect transmission in the final lighting |
| 24 | 239 | Dark tree bases | Uniform snow strip | Peripheral peaks still jagged | Keep stronger shadow separation and cooler upper sky |
| 25 | 200 | Some deep shade on right | Repeated crown shapes | Summit near top | Keep the more directional light and reflected silhouette |
| 26 | 0 | Front lenses overlap | Fine grain softens | Thin twig tips disappear | Keep translucent centres and the darker seams |
| 27 | 77 | High reflection | Small chips merge | Bare crossing twig | Keep subsurface contrast through the turn |
| 28 | 145 | Strong mirrored tree line | Small tracks lost | Dark lower rock | Keep the rise and check the last two angles |
| 29 | 200 | Little sky above summit | Deep forest shadows | Thin ice scratches hard to see | Retain the framing through the rise |
| 30 | 239 | Some narrow rock ribs | Repeated tree profiles | Distant snow blends together | Keep the continuous crest and its visible reflection |

The last five checks used the actual frame selector, a fresh 2048²
cache and Blender 5.2 CPU at 320 × 180 with ten samples. The maximum
sampled process RSS was 3,078 MiB. This is not a GPU memory estimate.
The refined grid had finite elevation and snow values on all 1,185,912
vertices. Its highest point was 63.81 m above the ice.

## Seventh pass

Each row records a separate Cycles frame comparison. The first three
use the new stack spacing, 4–6 introduce the cliff changes, 7–10 add
block relief and vary the frost, and 11–13 test shore ice. The last
five use the revised powder, lens films and gully snow with a fresh
2048² bake at 320 × 180 and ten CPU samples.

| Check | Frame | First issue | Second issue | Third issue | Decision |
|---|---|---|---|---|---|
| 1 | 0 | Front lids too white | Lower two merge | Black fork on stone | Separate clear and cloudy films and carve the stone |
| 2 | 24 | Flat bright oval | Weak crescent | Regular small beads | Put the highlight on the sunward shoulder |
| 3 | 77 | White spot under reflection | Hard central slash | Smooth block at right | Vary transmission and refine granite |
| 4 | 239 | Snow hotspot on cliff | Even left snow lid | Blank ice at bank | Keep broader buttresses and reduce snow weight |
| 5 | 200 | Bright central gully | Round shoreline blocks | Clean mirror | Clip block shoulders and vary snow depth |
| 6 | 145 | Single prominent cut | Open centre | Smooth lower rock | Add sparse seams and frost along the banks |
| 7 | 0 | Foreground lids touch in projection | Bright upper disc | Deep shadow on left | Reduce middle film opacity and retain joint relief |
| 8 | 24 | Wide pale centre | Thin crescent | Smaller lids merge with water | Tie cloudiness to depth in the opening column |
| 9 | 239 | Bright snow below summit | Dark cap undersides | Little ice texture | Protect the skyline and vary only the face |
| 10 | 145 | Bare reflected sky | Muted wet band | Very faint cracks | Test blown powder off centre |
| 11 | 145 | Streaks too straight | Bright left patch | Dark margin | Scatter a thinner dusting across each drift |
| 12 | 200 | Repeated streak direction | Hard stripe on left | Strong snow patch reflected | Bend and thin the snow and ease the gully mask |
| 13 | 239 | Left streak cuts across trees | Right streak clips edge | Summit snow too bright | Keep sparse fractures and weaken both streaks |
| 14 | 0 | Small apparent gap | Soft stone grain | Brightest lens still pale | Keep clear middle layer and recessed stone |
| 15 | 77 | Reflection obscures timber tips | Small chips blend | High contrast score | Retain the crossing and avoid extra glare |
| 16 | 145 | Powder nearly disappears | Fine cracks fade | Wet line thin | Keep the quieter reflected sky |
| 17 | 200 | Dark forest floor | Little sky above crest | Fine frost unresolved | Preserve the framing and tree light |
| 18 | 239 | Bright central snow | Distant cap detail soft | Thin branches blend | Keep the less prominent snow and broken reflections |

Two 12-frame runs covered frames 161–172 at 224 × 126 and 12 samples.
The first showed a hard white bar crossing the left reflection. After
dispersing the powder, the final 2048² cache gave a mean absolute
display luma change of 6.93/255 (maximum pair mean 7.08). Reprojecting
the ice with the camera poses in `tools/film/motion.py` reduced these
to 4.17 and 4.36. No abrupt pop was visible. Reflected trees and
submerged logs move relative to the ice, so these numbers include
parallax. Individual needles and subpixel scores still need a native
resolution check.

The five shared granite meshes and the 196,608-triangle foreground
variant had finite positions and no zero-area faces. The refined
terrain and snow fields were finite across 1,185,912 vertices.

## Eighth pass

Blender 5.2 CPU, 2048² cache, native 1280 × 720 camera gate, 240 × 220
render borders. These are separate visual comparisons of the same
regions. The first six compare the previous film to thin transmission,
the next six check the patch and edge treatment, and the last six check
depth falloff. The first two sets use 16 samples and the third uses 20.
Crop origins are in pixels from the top left.

| Check | Frame and origin | First difference | Second difference | Third difference | Decision |
|---|---|---|---|---|---|
| 1 | 0 (194,317) | Stone shows through | Pale radial spokes | Edge bright all round | Keep transmission and break up frost |
| 2 | 20 (588,56) | Four distinct fronts | Similar white arcs | Smooth centre | Vary rim shapes |
| 3 | 40 (680,70) | Stem visible inside lens | Thick left rim | Lower glow strong | Narrow the return |
| 4 | 77 (575,102) | Fainter lower pocket | Round upper lid | Little surrounding frost | Seed satellites |
| 5 | 110 (30,353) | Repeated scallops | Flattened stack | Background visible | Weaken deep edges |
| 6 | 145 (354,421) | Less white fill | Crescent readable | Satellite barely visible | Keep real scale |
| 7 | 0 | Clearer centre | Darker right lip | Long fissures | Shorten visible bright portions |
| 8 | 20 | Lobed upper film | Deep crescent dominates | Dangling bright splits | Reduce crack width and brightness |
| 9 | 40 | Underlying stem clearer | Less symmetric outline | Lower lid still bright | Attenuate lower return |
| 10 | 77 | Upper rim thinner | Clear centre | Small pockets lost | Add rime to tiny pockets |
| 11 | 110 | Repeated bright bands | Weak dark lip | Pale lower group | Grade by physical depth |
| 12 | 145 | Thin pale crescent | Second edge very close | Dark centre | Avoid enlarging far bubbles |
| 13 | 0 | Better layer separation | Small grains visible | Lower lens darker | Keep the stepped opacity |
| 14 | 20 | Inner arcs dimmer | Some repetition remains | Fissures fainter | Preserve original column positions |
| 15 | 40 | Timber crosses both discs | Muted lower edge | Fine splits soft | Keep the clear path |
| 16 | 77 | Lower pocket almost clear | Upper edge still visible | Dust close to chip size | Keep projection scale |
| 17 | 110 | Quieter deep stack | Bright left edge | Close rings merge at right | Keep depth tint |
| 18 | 145 | Blue-green centre | Faint overlapping outline | Fine cracks unresolved | Preserve distance falloff |
| 19 | 0 (60,65) | Long separate needles | Dense core | Hard trailing points | Thin the shafts and overlap the branches |
| 20 | 0 (60,65) | Softer tail | Less coarse grain | Central tuft still dense | Retain finer barbs |
| 21 | 239 (173,480) | Fewer broad dots | Disconnected tips | Narrow streak | Compare longer forks |
| 22 | 239 (173,480) | Joined left edge | Airier tail | Right tip still granular | Keep the longer interlocking fans |

The frost comparisons used 20 and 32 samples. Frames 0–2 showed a gradual
shift of the column with no sudden changes. In the 2048² scene, all 2,059
lenses stayed inside the slab. The largest thickness divided by horizontal
width was 0.0674. The clear fraction at the top pole was 0.968.

The summit control in frame 239 at (650,6) matched the previous revision
pixel for pixel at eight samples. The frost patch in that frame intentionally
changes. This check covers the selected region only.
