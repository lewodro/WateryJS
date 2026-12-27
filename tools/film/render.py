"""Render WIC2 from Blender's command line. All distances are metres."""
import json
import math
import os
from pathlib import Path
import sys
import shutil
import subprocess
import threading
import time

import bpy
import numpy as np
from mathutils import Vector

directory, view, first, last, output, samples = sys.argv[sys.argv.index("--") + 1:]
directory, output = Path(directory), Path(output)
meta = json.loads((directory / "scene.json").read_text())
if meta["format"] != "WIC2" or not 0 <= int(first) <= int(last) < len(meta["views"][view]):
    raise ValueError("Invalid cache or frame range")
frames = range(int(first),int(last)+1)
if "WATERY_FRAMES" in os.environ:
    selected = sorted(set(map(int,os.environ["WATERY_FRAMES"].split(","))))
    if any(i not in frames for i in selected):
        raise ValueError("Selected frame outside requested range")
    frames = selected
output.mkdir(exist_ok=True, parents=True)
rng = np.random.default_rng(meta["seed"] & 0xffffffff)
bounds = json.loads(Path(__file__).with_name("lake.json").read_text())
own = view == "own"
preview = int(os.getenv("WATERY_WIDTH", "1280"))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.render.resolution_x = preview
scene.render.resolution_y = round(preview * 9 / 16)
scene.render.resolution_percentage = 100
scene.render.fps = 24
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
scene.render.use_persistent_data = True
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = .24
scene.render.image_settings.file_format = "PNG"
scene.cycles.samples = int(samples)
scene.cycles.seed = meta["seed"] & 0x7fffffff
scene.cycles.use_animated_seed = False
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.cycles.transmission_bounces = 6
scene.cycles.transparent_max_bounces = 12
scene.cycles.sample_clamp_indirect = 5
scene.cycles.use_denoising = os.getenv("WATERY_DENOISE", "1") != "0"
scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
scene.cycles.device = "CPU"
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
        if device.use:
            scene.cycles.device = "GPU"
            print("OptiX", device.name)
except (TypeError, RuntimeError):
    print("OptiX unavailable, using CPU")
# Some Linux builds return a blank render and retain the error in
# persistent data if the requested denoiser was compiled out.
if scene.cycles.use_denoising:
    import _cycles
    if not getattr(_cycles, "with_openimagedenoise", True):
        if scene.cycles.device == "GPU":
            scene.cycles.denoiser = "OPTIX"
        else:
            print("OpenImageDenoise unavailable, rendering without denoising")
            scene.cycles.use_denoising = False
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = .56
scene.world = bpy.data.worlds.new("Sky")
scene.world.use_nodes = True
background = scene.world.node_tree.nodes.get("Background")
background.inputs[0].default_value = (.009, .154, .82, 1)
background.inputs[1].default_value = .85

def obj(name, data):
    ob = bpy.data.objects.new(name, data)
    scene.collection.objects.link(ob)
    return ob

def aim(ob, at):
    ob.rotation_euler = (Vector(at) - ob.location).to_track_quat("-Z", "Y").to_euler()

camera = obj("Camera", bpy.data.cameras.new("Camera"))
scene.camera = camera
camera.data.lens = bounds["lens"]
camera.data.clip_start = .008
sun = obj("Low sun", bpy.data.lights.new("Low sun", "SUN"))
sun.location = (-3.5, -1.6, 1.65)
aim(sun, (0, 0, 0))
sun.data.energy = 9.5
sun.data.color = (1, .79, .53)
sun.data.angle = .014
if own:
    sun.location = (-6,.36,1.24)
    aim(sun,(0,0,0))
    sun.data.energy = 14.8
    sun.data.color = (1,.68,.4)
    sky = scene.world.node_tree
    direction = sky.nodes.new("ShaderNodeTexCoord")
    altitude = sky.nodes.new("ShaderNodeSeparateXYZ")
    sky.links.new(direction.outputs["Normal"],altitude.inputs[0])
    gradient = sky.nodes.new("ShaderNodeMapRange")
    gradient.inputs[1].default_value = -.176
    gradient.inputs[2].default_value = -.344
    sky.links.new(altitude.outputs[2],gradient.inputs[0])
    horizon = sky.nodes.new("ShaderNodeMixRGB")
    horizon.inputs[1].default_value = (.8,.44,.175,1)
    horizon.inputs[2].default_value = (.002,.059,.43,1)
    ease = sky.nodes.new("ShaderNodeMath")
    ease.operation = "POWER"
    ease.inputs[1].default_value = .46
    sky.links.new(gradient.outputs[0],ease.inputs[0])
    sky.links.new(ease.outputs[0],horizon.inputs[0])
    # Confine the warm horizon to visible and reflected sky. Diffuse
    # skylight lights the shaded snow from the blue upper hemisphere.
    rays = sky.nodes.new("ShaderNodeLightPath")
    visible = sky.nodes.new("ShaderNodeMath")
    visible.operation = "MAXIMUM"
    sky.links.new(rays.outputs["Is Camera Ray"],visible.inputs[0])
    sky.links.new(rays.outputs["Is Glossy Ray"],visible.inputs[1])
    skylight = sky.nodes.new("ShaderNodeMixRGB")
    skylight.inputs[1].default_value = (.135,.31,.73,1)
    sky.links.new(visible.outputs[0],skylight.inputs[0])
    sky.links.new(horizon.outputs[0],skylight.inputs[2])
    sky.links.new(skylight.outputs[0],background.inputs[0])

# Limit the halo to overexposed ice chips. Blender 5 uses a compositor
# node group and exposes glare controls as sockets.
if bpy.app.version >= (5, 0, 0):
    scene.render.compositor_device = "CPU"
    comp = bpy.data.node_groups.new("Lens", "CompositorNodeTree")
    scene.compositing_node_group = comp
    comp.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    result = comp.nodes.new("NodeGroupOutput")
    layer = comp.nodes.new("CompositorNodeRLayers")
    halo = comp.nodes.new("CompositorNodeGlare")
    if "Type" in halo.inputs:
        halo.inputs["Type"].default_value = "Fog Glow"
    else:
        halo.glare_type = "FOG_GLOW"
    halo.inputs["Size"].default_value = .18
    halo.inputs["Strength"].default_value = .55
    halo.inputs["Threshold"].default_value = 1.65
    comp.links.new(layer.outputs["Image"], halo.inputs[0])
    comp.links.new(halo.outputs["Image"], result.inputs[0])

def shader(name, kind, color, rough):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    bsdf = tree.nodes.new("ShaderNodeBsdf" + kind)
    bsdf.inputs["Base Color" if kind == "Principled" else "Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    tree.links.new(bsdf.outputs[0], out.inputs[0])
    return mat, bsdf, out

def grain(material, bsdf, scale, depth, stretch=(1, 1, 1)):
    tree = material.node_tree
    nodes, link = tree.nodes, tree.links.new
    coord = nodes.new("ShaderNodeTexCoord")
    mul = nodes.new("ShaderNodeVectorMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = stretch
    link(coord.outputs["Object"], mul.inputs[0])
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 4
    link(mul.outputs[0], noise.inputs[0])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = depth
    link(noise.outputs["Fac"], bump.inputs["Height"])
    if bsdf.inputs["Normal"].is_linked:
        link(bsdf.inputs["Normal"].links[0].from_socket, bump.inputs["Normal"])
    link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return noise
def geometry(name, xyz, triangles, material, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(xyz))
    mesh.vertices.foreach_set("co", np.ascontiguousarray(xyz, dtype=np.float32).ravel())
    mesh.loops.add(3 * len(triangles))
    mesh.loops.foreach_set("vertex_index", np.ascontiguousarray(triangles, dtype=np.int32).ravel())
    mesh.polygons.add(len(triangles))
    mesh.polygons.foreach_set("loop_start", np.arange(0, len(triangles)*3, 3, dtype=np.int32))
    mesh.polygons.foreach_set("use_smooth", np.full(len(triangles), smooth, dtype=bool))
    mesh.update(calc_edges=True)
    mesh.materials.append(material)
    return obj(name, mesh)


for i, (x, y, z, yaw, pitch) in enumerate(meta["views"][view]):
    camera.location = (x, -z, y)
    camera.rotation_euler = (math.pi/2 + pitch, 0, -yaw)
    for prop in ("location", "rotation_euler"):
        camera.keyframe_insert(data_path=prop, frame=i)


def box(name, at, size, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    ob = bpy.context.object
    ob.name = name
    ob.scale = size
    ob.data.materials.append(material)
    return ob

def node(mat, kind):
    return mat.node_tree.nodes.new("ShaderNode" + kind)

def connect(mat, source, target):
    mat.node_tree.links.new(source, target)

def veil(mat, out, surface, opacity):
    mix = node(mat, "MixShader")
    connect(mat, node(mat, "BsdfTransparent").outputs[0], mix.inputs[1])
    connect(mat, surface.outputs[0], mix.inputs[2])
    if isinstance(opacity, float):
        mix.inputs[0].default_value = opacity
    else:
        connect(mat, opacity, mix.inputs[0])
    connect(mat, mix.outputs[0], out.inputs[0])

h = meta["marks"]["thickness"]
ice, glass, ice_out = shader("Black ice", "Glass", (1, 1, 1), .004)
glass.inputs["IOR"].default_value = bounds["iceIOR"]
# Use world metres rather than normalized box coordinates.
waves = node(ice, "TexNoise")
waves.inputs["Scale"].default_value = .78
waves.inputs["Detail"].default_value = 2
connect(ice, node(ice, "NewGeometry").outputs["Position"], waves.inputs[0])
ripple = node(ice, "Bump")
ripple.inputs["Distance"].default_value = .0046
connect(ice, waves.outputs["Fac"], ripple.inputs["Height"])
connect(ice, ripple.outputs[0], glass.inputs["Normal"])
# Keep dielectric and volume events on distinct planes. Coplanar faces
# can lose the second hit when Cycles offsets the transmitted ray.
extent = bounds["sheet"]
base, lower, _ = shader("Submerged face", "Glass", (1, 1, 1), .178)
lower.inputs["IOR"].default_value = bounds["iceIOR"]/bounds["waterIOR"]
slab = box("Sheet", (0, 0, -h/2), (2*extent, 2*extent, h), ice)
slab.data.materials.append(base)
for poly in slab.data.polygons:
    if poly.normal.z < 0:
        poly.material_index = 1
slab.visible_shadow = False

mist = bpy.data.materials.new("Water")
mist.use_nodes = True
tree = mist.node_tree
tree.nodes.clear()
out = node(mist, "OutputMaterial")
add = node(mist, "AddShader")
absorb = node(mist, "VolumeAbsorption")
absorb.inputs["Color"].default_value = (*[1-c for c in meta["loss"]], 1)
absorb.inputs["Density"].default_value = .88
scatter = node(mist, "VolumeScatter")
scatter.inputs["Color"].default_value = (.24, .97, .92, 1)
# Large suspended silt banks vary slowly along the light path.
def field(mat, position, scale, detail=2):
    noise = node(mat, "TexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = detail
    connect(mat, position, noise.inputs["Vector"])
    return noise.outputs["Fac"]

def remap(mat, source, start, end, low, high):
    m = node(mat, "MapRange")
    for i, value in enumerate((start, end, low, high), 1):
        m.inputs[i].default_value = value
    connect(mat, source, m.inputs[0])
    return m.outputs[0]

def product(mat, a, b):
    mul = node(mat, "Math")
    mul.operation = "MULTIPLY"
    connect(mat, a, mul.inputs[0])
    connect(mat, b, mul.inputs[1])
    return mul.outputs[0]

# Only locally refrozen regions diffuse the sky. A separate glossy lobe
# avoids spreading the transmission path through the entire forest.
film = field(ice, node(ice, "NewGeometry").outputs["Position"], 2.8, 4)
glaze = node(ice, "BsdfGlossy")
glaze.inputs["Roughness"].default_value = .23
connect(ice, ripple.outputs[0], glaze.inputs["Normal"])
layers = node(ice, "MixShader")
connect(ice, remap(ice, film, .55, .81, 0, .075), layers.inputs[0])
connect(ice, glass.outputs[0], layers.inputs[1])
connect(ice, glaze.outputs[0], layers.inputs[2])


# Wind polish changes the reflection more than the transmitted image.
facing = node(ice, "LayerWeight")
gloss = node(ice, "BsdfGlossy")
gloss.inputs["Roughness"].default_value = .024 if own else .046
# Long, shallow wind undulations affect the reflected lobe only.
undulation = node(ice,"Bump")
undulation.inputs["Distance"].default_value = .009 if own else 0
connect(ice,field(ice,node(ice,"NewGeometry").outputs["Position"],.42,2),undulation.inputs["Height"])
connect(ice,ripple.outputs[0],undulation.inputs["Normal"])
connect(ice,undulation.outputs[0],gloss.inputs["Normal"])
mirror = node(ice, "MixShader")
connect(ice, remap(ice,facing.outputs["Facing"],(.39 if own else .65),1,0,.82 if own else .19), mirror.inputs[0])
connect(ice,layers.outputs[0],mirror.inputs[1])
connect(ice,gloss.outputs[0],mirror.inputs[2])
connect(ice,mirror.outputs[0],ice_out.inputs[0])

point = node(mist, "NewGeometry").outputs["Position"]
stretch = node(mist, "VectorMath")
stretch.operation = "MULTIPLY"
stretch.inputs[1].default_value = (1, 1, .19)
connect(mist, point, stretch.inputs[0])
bank = field(mist, stretch.outputs[0], .38)
density = remap(mist, bank, .31, .68, .022, .135)
vertical = node(mist, "SeparateXYZ")
connect(mist, point, vertical.inputs[0])
deep = remap(mist, vertical.outputs[2], -.25, -3.4, .18, 1)
connect(mist, product(mist, density, deep), scatter.inputs["Density"])
scatter.inputs["Anisotropy"].default_value = .82
for i, part in enumerate((absorb, scatter)):
    connect(mist, part.outputs[0], add.inputs[i])
glow = node(mist, "Emission")
glow.inputs[0].default_value = (.0005, .023, .025, 1)
source = remap(mist, bank, .3, .7, .14, 1.57)
connect(mist, product(mist, source, deep), glow.inputs["Strength"])
sum_shader = node(mist, "AddShader")
connect(mist, add.outputs[0], sum_shader.inputs[0])
connect(mist, glow.outputs[0], sum_shader.inputs[1])
connect(mist, sum_shader.outputs[0], out.inputs["Volume"])
width = 2*bounds["water"]
depth = bounds["depth"]
top = -h + bounds["overlap"]
lake = box("Lake", (0, 0, top-depth/2), (width, width, depth), mist)
assert -h < lake.location.z+lake.scale.z/2 < 0
# Cycles 5.2 defaults to null scattering. Ray marching is substantially
# faster on this smoothly varying medium and honours the step budget.
if hasattr(scene.cycles, "volume_biased"):
    scene.cycles.volume_biased = os.getenv("WATERY_MARCH", "1") != "0"
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = float(os.getenv("WATERY_NOISE", ".021"))
scene.cycles.adaptive_min_samples = min(24, int(samples))
scene.cycles.volume_bounces = 2
scene.cycles.volume_step_rate = 1.5
scene.cycles.volume_max_steps = 96

wood, bark, _ = shader("Silt", "Principled", (.49, .57, .15), .92)
# Use metre coordinates so stretched instances do not stretch the coat.
surface_point = node(wood, "NewGeometry").outputs["Position"]
patch = field(wood, surface_point, 3.8, 3)
fibre = field(wood, surface_point, 108, 2)
fuzz = node(wood, "Bump")
fuzz.inputs["Distance"].default_value = .002
connect(wood, fibre, fuzz.inputs["Height"])
connect(wood, fuzz.outputs[0], bark.inputs["Normal"])
bark.inputs["Sheen Weight"].default_value = .085
dye = node(wood, "ValToRGB")
dye.color_ramp.elements[0].position = .36
dye.color_ramp.elements[0].color = (.044, .079, .008, 1)
dye.color_ramp.elements[1].position = .72
dye.color_ramp.elements[1].color = (.98, .73, .055, 1)
# Worn patches expose the bark under the finer silt.
scales = node(wood, "TexVoronoi")
scales.feature = "DISTANCE_TO_EDGE"
scales.inputs["Scale"].default_value = 37
connect(wood, surface_point, scales.inputs[0])
fissure = remap(wood, scales.outputs["Distance"], .004, .09, .12, 1)
moss = field(wood, surface_point, 19, 3)
mix_coat = node(wood, "MixRGB")
mix_coat.inputs[0].default_value = .46
connect(wood, patch, mix_coat.inputs[1])
connect(wood, moss, mix_coat.inputs[2])
connect(wood, mix_coat.outputs[0], dye.inputs[0])
n = meta["n"]
light = np.fromfile(directory/"light.bin", dtype=np.uint8).reshape(3, n, n)
image = bpy.data.images.new("Flux", n, n, float_buffer=True)
image.colorspace_settings.name = "Non-Color"
pixels = np.ones((n, n, 4), dtype=np.float32)
pixels[:, :, :3] = (light.transpose(1, 2, 0)/72)**2
image.pixels.foreach_set(pixels.ravel())
uv = node(wood, "VectorMath")
uv.operation = "MULTIPLY"
uv.inputs[1].default_value = (.125, -.125, 1)
connect(wood, node(wood, "NewGeometry").outputs["Position"], uv.inputs[0])
tex = node(wood, "TexImage")
tex.image = image
connect(wood, uv.outputs[0], tex.inputs[0])
channels = node(wood, "SeparateXYZ")
connect(wood, tex.outputs[0], channels.inputs[0])
def blend(a, b, weight, method="MIX"):
    m = node(wood, "MixRGB")
    m.blend_type = method
    if isinstance(weight, float):
        m.inputs[0].default_value = weight
    else:
        connect(wood, weight, m.inputs[0])
    connect(wood, a, m.inputs[1])
    connect(wood, b, m.inputs[2])
    return m.outputs[0]

pos = node(wood, "SeparateXYZ")
connect(wood, uv.outputs[0], pos.inputs[0])
flux = channels.outputs[0]
for k, (near, far) in enumerate(((1, 3), (3, 7))):
    f = node(wood, "MapRange")
    f.inputs[1].default_value = -near
    f.inputs[2].default_value = -far
    connect(wood, pos.outputs[2], f.inputs[0])
    flux = blend(flux, channels.outputs[k+1], f.outputs[0])
# A shallow caustic has a narrow high-energy core and a darker skirt.
caustic = remap(wood, flux, .68, 1.48, .43, 2.1)
shallow = remap(wood, pos.outputs[2], -.65, -3.7, 1, 0)
# Project the narrow fold cores down the refracted solar direction.
solar = node(wood, "VectorMath")
solar.operation = "SCALE"
solar.inputs[0].default_value = (.86, .39, 0)
connect(wood, pos.outputs[2], solar.inputs["Scale"])
projected = node(wood, "VectorMath")
projected.operation = "SUBTRACT"
connect(wood, surface_point, projected.inputs[0])
connect(wood, solar.outputs[0], projected.inputs[1])
warp = node(wood, "TexNoise")
warp.inputs["Scale"].default_value = 1.65
warp.inputs["Detail"].default_value = 2
connect(wood, projected.outputs[0], warp.inputs[0])
folds = node(wood, "TexVoronoi")
folds.voronoi_dimensions = "2D"
folds.feature = "DISTANCE_TO_EDGE"
folds.inputs["Scale"].default_value = 5.2
connect(wood, blend(projected.outputs[0], warp.outputs["Color"], .38, "ADD"), folds.inputs[0])
core = remap(wood, folds.outputs["Distance"], .005, .081, 2.48, .79)
focus = blend(caustic, core, .82, "MULTIPLY")
bare = remap(wood, patch, .49, .31, .035, .92)
bark_color = blend(dye.outputs[0], fissure, bare, "MULTIPLY")
tint = blend(bark_color, blend(flux, focus, shallow), .93, "MULTIPLY")
# Deeper silt receives blue-green skylight and loses the warm direct term.
ambient = node(wood, "RGB")
ambient.outputs[0].default_value = (.022, .64, .41, 1)
cool = remap(wood, pos.outputs[2], -.83, -2.95, 0, .94)
tint = blend(tint, ambient.outputs[0], cool)
connect(wood, tint, bark.inputs[0])
connect(wood, tint, bark.inputs["Emission Color"])
connect(wood, remap(wood, pos.outputs[2], -1, -6, .18, .042), bark.inputs["Emission Strength"])

def rod(name, rows, sides, material, taper=.68):
    rows = np.array(rows)
    p, q = rows[:, :3], rows[:, 3:6]
    axis = q-p
    right = np.cross(axis, [1, .34, .22])
    up = np.cross(axis, right)
    angles = np.arange(sides)*2*math.pi/sides
    ring = sum((v/np.linalg.norm(v, axis=1)[:, None])[:, None, :]*a[None, :, None]
               for v, a in ((right, np.cos(angles)), (up, np.sin(angles))))
    ring *= rows[:, None, 6:7]
    xyz = np.concatenate((p[:, None]+ring, q[:, None]+taper*ring), axis=1)
    a = np.arange(len(p))[:, None]*2*sides+np.arange(sides)
    b = a+1-(a%sides == sides-1)*sides
    faces = np.stack((a, b, a+sides, b, b+sides, a+sides), axis=2)
    return geometry(name, xyz.reshape(-1, 3), faces.reshape(-1, 3), material)

def bottom(x, y):
    return -10.3 + .94*np.sin(.39*x+.08*y) + .57*np.cos(.27*y-.4*x) + .13*np.sin(x*2+y)

sand, mud, _ = shader("Lake sediment", "Principled", (.085, .116, .056), .94)
grain(sand, mud, 5, .024)
bed_rng = np.random.default_rng(meta["seed"] & 0xffffffff)
# Stretch only the apron. The central 76 metres retain 20 cm spacing.
grid = np.linspace(-40, 40, 401)
grid += np.sign(grid)*np.maximum(0, np.abs(grid)-38)*(bounds["bed"]-40)/2
bx, by = np.meshgrid(grid, grid)
bz = bottom(bx, by) + np.clip(bed_rng.normal(0, .018, bx.shape), -.08, .08)
idx = np.arange(bx.size).reshape(bx.shape)[:-1, :-1].ravel()
triangles = np.stack((idx, idx+1, idx+401, idx+401, idx+1, idx+402), axis=1)
geometry("Bed", np.stack((bx, by, bz), axis=2).reshape(-1, 3), triangles.reshape(-1, 3), sand)
debris = []
for x, y, a, length in bed_rng.uniform((-16,-10,0,.08), (16,26,6.28,1.3), (4300,4)):
    u, v = x + length*math.cos(a), y + length*math.sin(a)
    debris.append((x,y,bottom(x,y),u,v,bottom(u,v)+.028,bed_rng.uniform(.008,.04)))
rod("Driftwood", debris, 4, sand)

def world(p):
    return Vector((p[0], -p[2], p[1]))

# Share rough, tapered boles with thousands of individual algal tufts.
def snag(kind):
    verts, faces = [], []
    m, count = 32, 192
    # Interpolate radial swells across adjacent rings and the angular seam.
    knots = rng.normal(0, .074, (54, 13))
    knots[:, -1] = knots[:, 0]
    broken = kind%3 == 2
    for j in range(count):
        t = j/(count-1)
        for k in range(m):
            a = (k+rng.uniform(-.27,.27))*math.tau/m
            u, v = k*12/m, t*52
            col, row = int(u), int(v)
            f, g = u-col, v-row
            lo, hi = knots[row:row+2, col:col+2] @ (1-f, f)
            radius = (1-(.36 if broken else .82)*t)*(1+lo*(1-g)+hi*g+rng.normal(0,.019))
            radius *= 1+.047*math.exp(-t*48)
            bend = math.sin(math.pi*t)
            x = radius*math.cos(a)+bend*.42*math.cos(kind)
            y = radius*math.sin(a)+bend*.56*math.sin(kind)
            # Fractured ends recede into the stem, including at the ice.
            cutback = (.044 if broken else .005)*rng.random()**3*max(0, 1-18*(1-t))
            # Split the butt along the grain, tapering displacement to
            # zero over the first rings. Every third butt is a saw cut.
            split = .001 if kind%3 == 0 else .024
            recess = split*(.52+.32*math.sin(9*k+kind)+.16*math.cos(3*k))
            jitter = rng.uniform(-.0014, .0014) if 0 < j < count-1 else 0
            verts.append((x, y, t + jitter - cutback + recess*max(0,1-t*27)))
            if j:
                i = j*m+k
                b = j*m+(k+1)%m
                faces.extend(((i-m, b-m, i), (b-m, b, i)))
    for start,end in ((0,.009),((count-1)*m,.978)):
        centre = len(verts)
        verts.append((0,0,end if kind%3 else (1 if start else 0)))
        for k in range(m):
            i, j = start+k, start+(k+1)%m
            faces.append((centre,i,j) if start else (centre,j,i))
    # Thin lifted strips start on the actual bark and curl out at one end.
    peel = np.random.default_rng((meta["seed"] & 0xffffffff) ^ (kind+401))
    for index in peel.integers(0, m*(count-6), 480):
        angle = math.tau*(index%m)/m
        width = peel.uniform(.023,.14)
        lift = peel.uniform(.025,.19)
        for j in range(5):
            x,y,z = verts[index+j*m]
            t = j/4
            i = len(verts)
            for side in (-1,1):
                u = width*side*(1-.65*t)
                v = lift*t*t-.014
                verts.append((x+v*math.cos(angle)-u*math.sin(angle),
                              y+v*math.sin(angle)+u*math.cos(angle),z))
            if j:
                faces.extend(((i-2,i-1,i),(i,i-1,i+1)))
    return geometry("Snag", verts, faces, wood)

variants = [snag(k) for k in range(9)]
twigs = []
fibres = []
nap = []

plates, plate_faces = [], []
def root_plate(a, rotation, radius, phase):
    # Crust of compacted silt around the junction of the roots.
    start = len(plates)
    for side in (-1, 1):
        for j in range(18):
            angle = j*math.tau/18
            spread = 1.47+.66*math.sin(3*angle+phase)+.4*math.cos(7*angle)+.43*math.sin(angle)
            point = Vector((spread*math.cos(angle), spread*math.sin(angle),
                            .51*side+.39*math.sin(angle*3)))
            plates.append(tuple(a+rotation @ point*radius))
    plates.extend((tuple(a-rotation @ Vector((0,0,radius))),
                   tuple(a+rotation @ Vector((0,0,radius)))))
    for j in range(18):
        x, y = start+j, start+(j+1)%18
        plate_faces.extend(((x,y,y+18),(x,y+18,x+18),
                            (start+36,y,x),(start+37,x+18,y+18)))

def stream(index, channel):
    return np.random.default_rng([meta["seed"] & 0xffffffff, index, channel])


def tendril(origin, tangent, length, radius, turn):
    # Successive forks follow the parent with a short kink or a broken tip.
    p = origin
    axis = tangent.cross(Vector((.41,.7,-.38))).normalized()
    for j in range(10):
        drift = Vector(tips.normal(0,.085,3))
        tangent = (tangent+axis*turn*tips.uniform(.018,.138)+drift).normalized()
        q = p+tangent*length*tips.uniform(.063,.124)
        q.z -= length*j*.003
        if q.z > -h-.025:
            break
        width = radius*(1-.094*j)
        fibres.append((*p,*q,width))
        if j in (2,5) and tips.random()<.54:
            lateral = (tangent+Vector(tips.normal(0,.92,3))).normalized()
            point = q
            for k in range(3):
                tip = point+lateral*length*.073
                if tip.z > -h-.02:
                    break
                fibres.append((*point,*tip,width*(.61-.19*k)))
                lateral = (lateral+Vector(tips.normal(0,.21,3))).normalized()
                point = tip
        p = q
        if j>3 and tips.random()<.11:
            break

def branch(origin, direction, radius, length, curl, fork=False):
    a = origin
    for j in range(6):
        direction = (direction + curl*.24).normalized()
        b = a + direction*length/6
        if b.z > -h-.05:
            break
        twigs.append((*a, *b, radius))
        if fork and j in (3,5) and tips.random() < .72:
            tangent = (direction+Vector(tips.normal(0,.65,3))).normalized()
            tendril(b, tangent, tips.uniform(.23,.72), max(.0028,radius*1.35), tips.uniform(-4,4))
            if b.z > -3.4:
                tendril(b, Vector((.1,.07,-1)), tips.uniform(.04,.23), .0018, .68)
        if fork and j in (2,4):
            branch(b, (direction+Vector(detail.normal(0,.54,3))).normalized(),
                   radius*.49, length*.4, -curl)
        a = b
        radius *= .71

for i, row in enumerate(meta["wood"]):
    a, b, r = world(row), world(row[3:]), row[-1]
    if r < .028:
        twigs.append((*a, *b, r))
        continue
    detail, nap_rng, tips = stream(i,1), stream(i,2), stream(i,3)
    kind = (i//9)%len(variants)
    ob = obj("Bole", variants[kind].data)
    ob.location = a
    ob.rotation_euler = (b-a).to_track_quat("Z", "Y").to_euler()
    ob.scale = (r, r, (b-a).length)
    if min(abs(a.x),abs(b.x)) > 11 or min(a.y,b.y) > 22:
        continue
    axis = b-a
    rotation = ob.rotation_euler.to_matrix()
    if i%7 == 0 or i in (0,57):
        root_plate(a, rotation, r, i)
        # Thick buttresses split along a few preferred directions.
        # Shorten some axes abruptly, leaving a broken thick end.
        roots = np.random.default_rng((meta["seed"]+i) & 0xffffffff)
        for j in range(roots.integers(4,8)):
            angle = roots.uniform(-1.6,2.1)+kind
            lateral = rotation @ Vector((math.cos(angle), math.sin(angle), -.62))
            p = a
            radius = r*roots.uniform(.38,.74)
            for k in range(roots.integers(3,8)):
                lateral = (lateral+Vector(roots.normal(0,.31,3))).normalized()
                q = p + lateral*roots.uniform(.72,1.66)*r
                if q.z > -h-radius:
                    break
                twigs.append((*p,*q,radius))
                if k >= 1 and roots.random() < .61:
                    fork = lateral+Vector(roots.normal(0,.7,3))
                    branch(q, fork.normalized(), radius*.57, r*roots.uniform(1,3.8),
                           -axis.normalized())
                p, radius = q, radius*roots.uniform(.69,.89)
    if i%3 == 0 or max(a.z,b.z) > -3.4:
        for j in range(32 if i < 65 else 18):
            angle = j*2.4
            lateral = rotation @ Vector((math.cos(angle), math.sin(angle), .3))
            # Follow the bent centreline of the actual instance.
            t = detail.uniform(.06,.98)
            bend = math.sin(math.pi*t)
            offset = rotation @ Vector((.42*math.cos(kind), .56*math.sin(kind), 0))
            branch(a+axis*t+offset*bend*r, lateral, r*.127,
                   detail.uniform(.24,1.34), Vector(detail.normal(0,.65,3)), True)
    if max(a.z,b.z) > -2.6 and min(abs(a.x),abs(b.x)) < 5:
        # Sample the actual displaced silhouette. Lengths are in world
        # metres, independent of the stretch of a shared stem mesh.
        for k in nap_rng.integers(0, 192*32, 11200 if i < 65 else 710):
            p = ob.data.vertices[k].co
            p = a + rotation @ Vector((p.x*r,p.y*r,p.z*axis.length))
            if math.sin(p.x*18+p.y*8)+math.cos(p.z*31+p.x*5) < -.22:
                continue
            angle = math.tau*(k%32)/32
            normal = rotation @ Vector((math.cos(angle),math.sin(angle),0))
            for _ in range(3):
                lean = Vector(nap_rng.normal(0,.39,3))
                q = p + (normal+lean).normalized()*nap_rng.uniform(.003,.016)
                nap.append((*p,*q,nap_rng.uniform(.00028,.00081)))
    if max(a.z,b.z) > -3.2:
        for k in detail.integers(0, 192*32, 90):
            start = ob.data.vertices[k].co
            p = a + rotation @ Vector((start.x*r,start.y*r,start.z*axis.length))
            length = detail.uniform(.012,.115)
            for j in range(4):
                q = p+Vector((.004*math.sin(j+k), .003, -length*.25))
                fibres.append((*p,*q,.0016*(1-j*.21)))
                p = q
for v in variants:
    bpy.data.objects.remove(v, do_unlink=True)
rod("Roots", twigs, 5, wood)
if plates:
    geometry("Root plates", plates, plate_faces, wood)
if nap:
    rod("Algal nap", nap, 3, wood, .12)
if fibres:
    rod("Filaments", fibres, 3, wood)

white, white_bs, _ = shader("Rime", "Principled", (.96, .99, 1), .31)
white_bs.inputs["Emission Color"].default_value = (1, .86, .62, 1)
spark = node(white, "Attribute")
spark.attribute_name = "glint"
connect(white, spark.outputs["Fac"], white_bs.inputs["Emission Strength"])
detail = stream(0,4)
data = meta["marks"]["chips"]
# A low fractured wedge with a biased tip, oriented along the spray.
xyz = np.array([[-1,-.28,0],[.45,-.46,0],[1,.18,0],[-.49,.47,0],[.08,.04,.62]])
faces = np.array([[0,2,1],[0,3,2],[0,1,4],[1,2,4],[2,3,4],[3,0,4]])
cloud = np.array([row if len(row)==4 else [*row, i*2.4] for i,row in enumerate(data)])
size, angle = cloud[:,2:3], cloud[:,3:4]
# Form a friable lip around large fragments. All pieces rest on
# the sheet, with heights tapering away from the contact point.
large = np.flatnonzero(size[:,0] > .0032)
shard_rng = np.random.default_rng(meta["seed"] & 0xffffffff)
splinters = []
for j in large:
    x,z,r,a = cloud[j]
    for _ in range(6):
        d = shard_rng.uniform(.45,2.4)*r
        t = a+shard_rng.normal(0,.64)
        splinters.append((x+d*math.cos(t), -z-d*math.sin(t), .00008,
                          x+(d+r*.22)*math.cos(t),-z-(d+r*.22)*math.sin(t),
                          r*shard_rng.uniform(.14,.46),r*shard_rng.uniform(.08,.31)))
if splinters:
    rod("Angular spray", splinters, 3, white, .21)
size = np.minimum(size,.008)
# Irregular dust coverage, constant in world space across the shot.
frost_light = (.22+shard_rng.random(size.shape)**4*2.7).astype(np.float32)
along = xyz[None,:,0]*size*detail.uniform(.85,1.75,size.shape)
across = xyz[None,:,1]*size*detail.uniform(1,1.7,size.shape)
points = np.stack((cloud[:,0:1]+along*np.cos(angle)-across*np.sin(angle),
                   -cloud[:,1:2]-along*np.sin(angle)-across*np.cos(angle),
                   size*xyz[None,:,2]+.00004), axis=2)
ids = faces[None]+np.arange(len(data))[:, None, None]*len(xyz)
ob = geometry("Rime", points.reshape(-1, 3), ids.reshape(-1, 3), white, False)
highlights = ob.data.attributes.new("glint", "FLOAT", "POINT")
emission = np.empty((len(data), len(xyz)), dtype=np.float32)


def gas_lenses(rows):
    # Parallel ice/gas faces have almost no net angular deflection.
    # Integrate the thin film as transmitted radiance plus a frosted
    # return. Both are evaluated on a hit, without a random glass path.
    bubble = bpy.data.materials.new("Air")
    bubble.use_nodes = True
    bubble.node_tree.nodes.clear()
    bubble.cycles.emission_sampling = "NONE"
    out = node(bubble,"OutputMaterial")
    air = node(bubble,"BsdfTransparent")
    skin = node(bubble,"Attribute")
    skin.attribute_name = "film"
    frost = node(bubble,"Emission")
    blend = node(bubble,"AddShader")
    connect(bubble,skin.outputs["Alpha"],air.inputs[0])
    connect(bubble,skin.outputs["Color"],frost.inputs[0])
    connect(bubble,air.outputs[0],blend.inputs[0])
    connect(bubble,frost.outputs[0],blend.inputs[1])
    connect(bubble,blend.outputs[0],out.inputs[0])
    splits = []
    # Small satellite pockets follow the parent depth. A separate stream
    # keeps the old outline phases stable when changing their density.
    satellites = []
    mist_rng = stream(0,618)
    for x,y,z,r,b in rows:
        if r < .018:
            continue
        a = mist_rng.uniform(0,math.tau)
        for _ in range(mist_rng.integers(6,16)):
            angle = a+mist_rng.normal(0,.61)
            d = r*mist_rng.uniform(1,1.52)
            size = min(.0018,r*.045)*mist_rng.uniform(.18,1)
            satellites.append((x+d*math.cos(angle),y,z+d*math.sin(angle),size,size*.06))
    for large,sides in ((False,16),(True,96)):
        cloud = np.array([a for a in rows+satellites if (a[3]>=.005)==large])
        if not len(cloud):
            continue
        rng = stream(sides,617)
        angle = np.arange(sides)*math.tau/sides
        phase = rng.uniform(0,math.tau,(len(cloud),1))
        ring = .935+.033*np.sin(3*angle+phase)+.022*np.cos(5*angle-phase)
        ring += .01*np.cos(11*angle+phase)
        # Coalescence leaves a second rounded lobe on some rims.
        if large:
            lobe = np.maximum(0,np.cos(angle+phase))**10
            ring += .32*lobe*(rng.random(phase.shape)<.61)
        cloud[:,4] = np.minimum(cloud[:,4],.063*cloud[:,3])
        latitude = np.linspace(-math.pi/2,math.pi/2,25 if large else 9)[1:-1]
        radii = np.cos(latitude)
        stride = len(latitude)*sides+2
        pts = np.zeros((len(cloud),stride,3))
        band = pts[:,1:-1].reshape(len(cloud),-1,sides,3)
        band[:,:,:,0] = radii[None,:,None]*(ring*np.cos(angle))[:,None,:]
        band[:,:,:,1] = radii[None,:,None]*(ring*np.sin(angle))[:,None,:]
        band[:,:,:,2] = np.sin(latitude)[None,:,None]
        pts[:,0,2],pts[:,-1,2] = -1,1
        plane = band[:,:,:,:2].copy()
        pts *= cloud[:,None,[3,3,4]]
        pts += cloud[:,None,[0,2,1]]*[1,-1,1]
        faces = []
        for j in range(sides):
            i,k = j+1,(j+1)%sides+1
            faces.append((0,k,i))
            for _ in range(len(latitude)-1):
                faces.extend(((i,k,i+sides),(i+sides,k,k+sides)))
                i,k = i+sides,k+sides
            faces.append((i,k,stride-1))
        ids = np.array(faces)[None]+np.arange(len(cloud))[:,None,None]*stride
        ob = geometry("Lenses",pts.reshape(-1,3),ids.reshape(-1,3),bubble)
        ob.visible_shadow = False
        # RGB holds the returned light, alpha the clear fraction.
        light = sun.location.normalized()
        facing = light.x*np.cos(angle)+light.y*np.sin(angle)
        depth = -cloud[:,1,None,None]/h
        tint = np.stack((.94-.56*depth,1-.16*depth,1.08-.09*depth),axis=-1)
        radius = radii[None,:,None]
        top = np.clip(np.sin(latitude)[None,:,None]*5+.28,0,1)
        rim = np.exp(-((radius-.971)/.026)**2)
        # Work in Cartesian coordinates to avoid radial spokes at the pole.
        u,v = plane[:,:,:,0],plane[:,:,:,1]
        seed = phase[:,None]
        patch = .48+.22*np.sin(7*u+4*v+seed)+.18*np.cos(14*v-5*u)
        patch += .13*np.sin(22*u+17*v+seed)+.12*rng.normal(size=patch.shape)
        patch = np.clip(patch,0,1)
        milk = (.032+(.038+.39*patch**2)*radius**3)*top
        bright = rim*np.maximum(0,facing)**2*top*(.25+1.24*patch)*(1-.68*depth)
        dark = rim*np.maximum(0,-facing)**2*top
        milk *= (1-.81*dark)*(1-.32*depth*radius)
        # Tiny satellite pockets have a higher fraction of frozen-in rime.
        if not large:
            milk += .14*top*radius
        film = np.zeros((len(cloud),stride,4),dtype=np.float32)
        band = film[:,1:-1].reshape(len(cloud),-1,sides,4)
        band[:,:,:,:3] = (milk*.78+bright*1.65)[:,:,:,None]*tint
        band[:,:,:,3] = np.clip(1-milk-.42*bright-.86*dark,0,1)
        film[:,0,3] = 1
        film[:,-1,:3] = .032*.78*tint[:,0,0]
        film[:,-1,3] = .968
        attr = ob.data.color_attributes.new("film","FLOAT_COLOR","POINT")
        attr.data.foreach_set("color",film.ravel())
        if large:
            for i,(x,y,z,r,b) in enumerate(cloud):
                if r < .018:
                    continue
                for _ in range(rng.integers(1,4)):
                    j = rng.integers(sides)
                    a = angle[j]
                    u,v = pts[i,1+len(latitude)//2*sides+j,:2]
                    for k in range(5):
                        a += rng.normal(0,.35)
                        d = r*rng.uniform(.04,.19)
                        q,w = u+d*math.cos(a),v+d*math.sin(a)
                        splits.append((u,v,y,q,w,y,min(.00023,r*.0045)*(1-k*.17)))
                        u,v = q,w
    if splits:
        mist, crystal, out = shader("Rime","Diffuse",(.54,.84,1),.6)
        veil(mist,out,crystal,.27)
        rod("Radial fissures",splits,3,mist,.72).visible_shadow = False


gas_lenses(meta["marks"]["air"])

# Porous snow skins follow a wind streak. The gaps at the trailing
# edge cast broken shadows independently of the gas below.
if meta.get("crust"):
    powder, dust, out = shader("Wind crust", "Principled", (.93,.97,1), .8)
    patches = field(powder, node(powder, "NewGeometry").outputs["Position"], 106)
    veil(powder,out,dust,remap(powder,patches,.32,.61,.07,.87))
    flakes = []

    def feather(x, y, length, angle, width):
        # Taper the rachis and grow paired barbs at sixty degrees.
        u,v = length*math.cos(angle),length*math.sin(angle)
        z = width*.55
        flakes.append((x,y,z,x+u,y+v,z+length*.08,width))
        for j in range(1,5):
            t = j*.18
            a,b,c = x+t*u,y+t*v,z+length*.08*t
            for sign in (-1,1):
                f = .22*(1-t)
                flakes.append((a,b,c,a+f*(u-sign*1.73*v),b+f*(v+sign*1.73*u),
                               c+length*f*.24,width*.71))

    for i,(x,z,size) in enumerate(meta["crust"]):
        wind = stream(i,18)
        for _ in range(1720):
            a,b = wind.normal(0,.52,2)
            rho = math.hypot(a,b)
            if rho > 1.65 or abs(b+.15*math.sin(6*a)) > .84:
                continue
            u,v = x+size*(a+.42*b), -z+size*b*.54
            r = size*wind.uniform(.056,.204)*max(.22,1-rho*.61)
            feather(u,v,r,.24+.48*math.sin(5*b)+wind.normal(0,.23),r*.022)
    if own:
        # Wind picks up powder from the sheltered side of each hummock.
        wind = stream(0,252)
        for x,y,length in ((-4,10,1.9),(5,14,2.8),(-7,17,3.8),(1.6,21,3.2),(-2.6,27,4.1),(8,31,2.7)):
            for _ in range(620):
                t = wind.random()**1.18
                u,v = x+t*length,y+.19*t*length+.12*math.sin(9*t+x)+wind.normal(0,.08+.26*t)
                # Longer, finer interlocking fans bridge the open patches.
                r = wind.uniform(.042,.132)*(1-.61*t)
                a = .19+.31*math.sin(300*v)
                feather(u,v,r,a,r*.006)
                feather(u,v,r*.74,a+.48*math.cos(300*u),r*.005)
        # Branching frost flowers grow in patches near the cold margin.
        flowers = []
        for i in range(34):
            x = wind.uniform(-21,21)
            y = 39-17*np.exp(-((x+19)**2)/105)-11*np.exp(-((x-26)**2)/143)
            y += 1.4*math.sin(x*.48)-wind.uniform(1.7,6)
            for _ in range(12):
                u,v = wind.normal((x,y),(.48,.23))
                size = wind.uniform(.026,.116)
                phase = wind.uniform(0,math.tau)
                for j in range(6):
                    a = phase+math.tau*j/6
                    dx,dy = math.cos(a)*size,math.sin(a)*size
                    flowers.append((u,v,.001,u+dx,v+dy,size*.34,.006))
                    for sign in (-1,1):
                        flowers.append((u+dx*.53,v+dy*.53,size*.18,
                                        u+dx*.79+sign*dy*.26,v+dy*.79-sign*dx*.26,size*.38,.004))
        rod("Frost flowers",flowers,3,powder,.1)
    if flakes:
        rod("Snow dust", flakes, 3, powder, .09)

cut, bs, out = shader("Score", "Principled", (.92, 1, 1), .26)
cut_noise = field(cut, node(cut, "NewGeometry").outputs["Position"], 112)
bs.inputs["Emission Color"].default_value = (1, .86, .62, 1)
connect(cut, remap(cut, cut_noise, .53, .74, 0, 7), bs.inputs["Emission Strength"])
chatter = field(cut, node(cut, "NewGeometry").outputs["Position"], 7.3)
veil(cut, out, bs, product(cut, remap(cut, cut_noise, .42, .69, .004, .84),
                           remap(cut, chatter, .36, .55, .01, 1)))
# Two chipped walls below the surface and a raised lip on the loaded side.
# Discontinuous width and bevel keep the score broken under magnification.
bevel = np.random.default_rng(meta["seed"] & 0xffffffff)
verts, faces = [], []
for x,z,u,v,*w in meta["marks"]["cuts"]:
    width = w[0] if w else .002
    length = math.hypot(u-x,v-z)
    nx, ny = (z-v)/length, (x-u)/length
    i = len(verts)
    for t in np.linspace(0,1,7):
        cx, cy = x+(u-x)*t, -z+(z-v)*t
        half = width*(.33+.13*math.cos(27*cx-17*cy))
        burst = bevel.uniform(.38,1.9)
        for side, elevation in ((-1,.03),(-.28,-.45),(burst,.39*burst),(burst*1.35,.02)):
            verts.append((cx+nx*side*half, cy+ny*side*half,
                          half*elevation*bevel.uniform(.75,1.2)))
    for j in range(6):
        for k in range(3):
            p = i+4*j+k
            faces.extend(((p,p+4,p+1),(p+1,p+4,p+5)))
geometry("Scores", verts, faces, cut, False)
# Fine skate chatter catches the sky along only part of each arc.
scratch, polish, out = shader("Scuff", "Glossy", (.86,.95,1), .16)
scuff = node(scratch, "NewGeometry")
rough = field(scratch, scuff.outputs["Position"], 23)
veil(scratch, out, polish, remap(scratch, rough, .29, .72, .07, .88))
scratches = []
scuffs = np.random.default_rng((meta["seed"] & 0xffffffff) ^ 381)
for k in range(1360):
    x, y = scuffs.uniform((-6,-3), (6,14))
    a = scuffs.uniform(0, math.tau)
    length = scuffs.uniform(.06, .83)
    turn = scuffs.uniform(-.92,.92)*length/9
    radius = scuffs.uniform(.00014,.00064)
    for j in range(9):
        a += turn
        u,v = x+length*math.cos(a)/9, y+length*math.sin(a)/9
        if scuffs.random() > .19:
            width = radius*math.sin(math.pi*(j+.5)/9)
            scratches.append((x,y,.00006,u,v,.00006,width))
        x,y = u,v
rod("Hairlines", scratches, 3, scratch, .84).visible_shadow = False
# Partly sealed fractures carry thin facets of air. Only open pockets
# approach total internal reflection at a grazing angle.
fault, facet, out = shader("Cleavage", "Glossy", (.83, .96, 1), .045)
geom = node(fault, "NewGeometry")
islands = field(fault, geom.outputs["Position"], 19, 3)
pockets = field(fault, geom.outputs["Position"], 1.36)
open_area = product(fault,remap(fault,islands,.36,.71,.04,.8),
                    remap(fault,pockets,.38,.65,.1,1))
face = remap(fault, geom.outputs["Backfacing"], 0, 1, .14, 1)
fresnel = node(fault, "Fresnel")
fresnel.inputs["IOR"].default_value = 1/1.31
strength = remap(fault, fresnel.outputs[0], 0, 1, .24, 1)
# Large trapped-air windows catch a soft, directional reflection.
milky = node(fault,"BsdfDiffuse")
milky.inputs[0].default_value = (.62,.85,.96,1)
fracture = node(fault,"MixShader")
connect(fault,remap(fault,pockets,.56,.68,0,.39),fracture.inputs[0])
connect(fault,facet.outputs[0],fracture.inputs[1])
connect(fault,milky.outputs[0],fracture.inputs[2])
veil(fault, out, fracture, product(fault, product(fault, face, open_area), strength))
verts, faces, seams = [], [], []
def lip(x, z):
    return .006+.018*(1+math.sin(11*x+20*z))+.006*math.cos(58*x-21*z)

for x,z,u,v in meta["marks"]["faults"]:
    i = len(verts)
    a, b = lip(x,z), lip(u,v)
    # A finite, tapered air lens per segment. Adjacent walls meet at
    # their end sections. Feather the lower lip inside the glass.
    length = math.hypot(u-x,v-z)
    nx, ny = (v-z)/length, (u-x)/length
    for px, pz, drop in ((x,z,a),(u,v,b)):
        radius = .00022+.00088*(.5+.5*math.sin(48*px+18*pz))
        for side, depth, taper in ((-1,-drop,1),(1,-drop,1),(1,.006-h,.22),(-1,.006-h,.22)):
            shift = side*radius*taper + (.006 if taper < 1 else 0)
            verts.append((px+nx*shift,-pz+ny*shift,depth))
    for j in range(4):
        k, l = i+j, i+(j+1)%4
        faces.extend(((k,l,k+4),(k+4,l,l+4)))
    if scuffs.random() < .27:
        seams.append((x,-z,-a,u,-v,-b,scuffs.uniform(.0002,.00085)))
geometry("Faults", verts, faces, fault, False).visible_shadow = False
rod("Trapped air", seams, 3, cut, .5).visible_shadow = False

if own:
    # The bay terrain is sampled in the bake, including planting elevations.
    land = meta["land"]
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from relief import refine, fracture
    sys.path.pop(0)
    xs,ys,heights,cover = refine(land,meta["seed"])
    grid = np.arange(xs.size).reshape(xs.shape)[:-1,:-1].ravel()
    w = xs.shape[1]
    faces = np.stack((grid,grid+1,grid+w,grid+w,grid+1,grid+w+1),axis=1)
    snow, snow_bs, _ = shader("High snow","Principled",(.86,.91,1),.87)
    geom = node(snow,"NewGeometry")
    deposit = node(snow,"Attribute")
    deposit.attribute_name = "retention"
    drift = field(snow,geom.outputs["Position"],2.7,4)
    limit = node(snow,"Math")
    limit.operation = "ADD"
    connect(snow,deposit.outputs["Fac"],limit.inputs[0])
    connect(snow,remap(snow,drift,.28,.74,-.13,.13),limit.inputs[1])
    mix = node(snow,"MixRGB")
    strata = node(snow,"VectorMath")
    strata.operation = "MULTIPLY"
    strata.inputs[1].default_value = (.58,.54,3.8)
    connect(snow,geom.outputs["Position"],strata.inputs[0])
    lamina = field(snow,strata.outputs[0],.85,5)
    rock_tone = node(snow,"MixRGB")
    rock_tone.inputs[1].default_value = (.023,.025,.033,1)
    rock_tone.inputs[2].default_value = (.19,.16,.135,1)
    connect(snow,remap(snow,lamina,.32,.71,0,1),rock_tone.inputs[0])
    connect(snow,rock_tone.outputs[0],mix.inputs[1])
    mix.inputs[2].default_value = (.87,.94,1,1)
    connect(snow,remap(snow,limit.outputs[0],-.032,.058,0,1),mix.inputs[0])
    connect(snow,mix.outputs[0],snow_bs.inputs[0])
    grain(snow,snow_bs,19,.012)
    cirque = geometry("Cirque",np.stack((xs,ys,heights),axis=2).reshape(-1,3),
                      faces.reshape(-1,3),snow)
    attr = cirque.data.attributes.new("retention","FLOAT","POINT")
    attr.data.foreach_set("value",np.ascontiguousarray(cover,dtype=np.float32).ravel())
    # Broken scree accumulates at the foot of the steep runs.
    gravel = stream(0,231)
    sites = np.argwhere((ys>96)&(heights>13)&(heights<31)&(cover<.065))
    if len(sites):
        rows,cols = sites[gravel.choice(len(sites),min(27500,len(sites)),replace=False)].T
        origin = np.stack((xs[rows,cols],ys[rows,cols],heights[rows,cols]),axis=1)
        radius = .042+.26*gravel.random((len(rows),1,1))**3
        shards = np.array([[-1,-.46,-.22],[.72,-.67,-.4],[.35,1,-.25],[.13,.1,.79]])
        debris = origin[:,None]+shards*radius*gravel.uniform(.72,1.4,(len(rows),4,3))
        tris = np.array([[0,2,1],[0,1,3],[1,2,3],[2,0,3]])+4*np.arange(len(rows))[:,None,None]
        rubble, _, _ = shader("Scree","Principled",(.155,.14,.133),.95)
        geometry("Scree",debris.reshape(-1,3),tris.reshape(-1,3),rubble,False)
    del xs,ys,heights,cover,grid,faces
    stone, rock, _ = shader("Granite","Principled",(.14,.126,.112),.86)
    # Metre-space cracks and mineral grains stay isotropic on scaled blocks.
    position = node(stone,"NewGeometry").outputs["Position"]
    minerals = field(stone,position,144,3)
    height = node(stone,"SeparateXYZ")
    connect(stone,position,height.inputs[0])
    line = node(stone,"Math")
    line.operation = "ADD"
    connect(stone,height.outputs[2],line.inputs[0])
    connect(stone,remap(stone,field(stone,position,14),.3,.7,-.018,.018),line.inputs[1])
    wet = node(stone,"Math")
    wet.operation = "ABSOLUTE"
    connect(stone,line.outputs[0],wet.inputs[0])
    connect(stone,remap(stone,wet.outputs[0],.024,.095,.21,.81),rock.inputs["Roughness"])
    relief = node(stone,"Bump")
    relief.inputs["Distance"].default_value = .0026
    connect(stone,minerals,relief.inputs["Height"])
    connect(stone,relief.outputs[0],rock.inputs["Normal"])
    granite = node(stone,"MixRGB")
    granite.inputs[1].default_value = (.071,.074,.082,1)
    granite.inputs[2].default_value = (.245,.22,.19,1)
    connect(stone,minerals,granite.inputs[0])
    lichen = node(stone,"MixRGB")
    connect(stone,remap(stone,field(stone,position,8,5),.62,.72,0,.65),lichen.inputs[0])
    connect(stone,granite.outputs[0],lichen.inputs[1])
    lichen.inputs[2].default_value = (.24,.28,.085,1)
    tone = node(stone,"VectorMath")
    tone.operation = "SCALE"
    connect(stone,lichen.outputs[0],tone.inputs[0])
    connect(stone,remap(stone,wet.outputs[0],.043,.089,.29,1),tone.inputs["Scale"])
    connect(stone,tone.outputs[0],rock.inputs[0])
    crust, packed, _ = shader("Packed snow","Principled",(.86,.95,1),.83)
    grain(crust,packed,64,.009)
    blocks,caps,fringes = [],[],[]
    for idx,shape in enumerate(meta["rocks"]):
        xyz = np.array(shape["positions"]).reshape(-1,3)[:,[0,2,1]]*[1,-1,1]
        tri = np.array(shape["indices"]).reshape(-1,3)
        xyz,tri = fracture(xyz,tri,stream(idx,46),1)
        blocks.append(geometry("Block",xyz,tri,stone))
        if idx==0:
            # Refine the closest submerged rock independently of the shore LOD.
            near = np.array(shape["positions"]).reshape(-1,3)[:,[0,2,1]]*[1,-1,1]
            near,ids = fracture(near,np.array(shape["indices"]).reshape(-1,3),stream(idx,46),3)
            hero = geometry("Submerged granite",near,ids,stone)
        cap = xyz.copy()
        cx,cy,cz = xyz.T
        exposure = .16+.065*np.sin(8*cx+3*idx)+.043*np.cos(15*cy-7*cx)
        melt = cz-exposure+.019*np.sin(37*cx+29*cy)
        cap[:,:2] *= .97
        cap[:,2] += np.clip(melt*.56,-.11,.072)+.012*np.cos(13*cx-17*cy)
        caps.append(geometry("Snow cap",cap,tri[melt[tri].max(axis=1)>-.04],crust))
        fringes.append(cap[(melt>.018)&(melt<.065)])
    drops = []
    for index,(k,x,z,y,w,hgt,d,yaw) in enumerate(meta["blocks"]):
        source = hero if index==0 else blocks[k]
        ob = obj("Talus",source.data)
        ob.location = (x,-z,y)
        ob.scale = (w,d,hgt)
        ob.rotation_euler.z = yaw
        if y>=0:
            cover = obj("Drift",caps[k].data)
            cover.location,cover.scale,cover.rotation_euler = ob.location,ob.scale,ob.rotation_euler
            if w>1 and len(fringes[k]):
                frost_rng = stream(index,71)
                for u,v,t in frost_rng.choice(fringes[k],int(6*w)):
                    ox = x+w*u*math.cos(yaw)-d*v*math.sin(yaw)
                    oy = -z+w*u*math.sin(yaw)+d*v*math.cos(yaw)
                    oz = y+t*hgt
                    drops.append((ox,oy,oz,ox,oy,max(.001,oz-frost_rng.uniform(.052,.274)),
                                  frost_rng.uniform(.008,.028)))
    if drops:
        clear, pendant, _ = shader("Icicles","Glass",(.91,.97,1),.093)
        pendant.inputs["IOR"].default_value = 1.31
        rod("Drips",drops,6,clear,.09)
    bpy.data.objects.remove(hero,do_unlink=True)
    for ob in caps:
        bpy.data.objects.remove(ob,do_unlink=True)
    for ob in blocks:
        bpy.data.objects.remove(ob,do_unlink=True)
else:
    # Wind-packed apron, rising inland. Keep tree bases inside the snow.
    xs, ys = np.meshgrid(np.linspace(-90, 90, 721), np.linspace(-1, 1, 90))
    def shoreline(x):
        return 29+1.84*np.sin(x*.19)+.65*np.sin(x*.77)+.17*np.sin(2.42*x)


    def bank(x,y):
        slope = .21+.105*np.sin(x*.18+y*.12)+.048*np.cos(.36*x)
        return np.maximum(y-shoreline(x),0)*slope


    edge = shoreline(xs)
    shore = edge + np.where(ys < 0, ys*1.1, ys*32)
    relief = (.24 + .13*np.sin(xs*.48+ys*9) + .08*np.cos(xs*2.7+ys*21)
              + .04*rng.normal(size=xs.shape))
    height = relief + np.minimum(ys, 0)*.59 + bank(xs,shore)
    grid = np.arange(xs.size).reshape(xs.shape)[:-1, :-1].ravel()
    w = xs.shape[1]
    tri = np.stack((grid, grid+1, grid+w, grid+w, grid+1, grid+w+1), axis=1)
    snow, snow_bs, _ = shader("Snow", "Principled", (.93, .97, 1), .88)
    snow_bs.inputs["Emission Color"].default_value = (.31,.54,1,1)
    snow_bs.inputs["Emission Strength"].default_value = .18
    geometry("Snow", np.stack((xs, shore, height), axis=2).reshape(-1,3), tri.reshape(-1,3), snow)
    # Sample the actual snow grid so rushes root in the irregular apron.
    shore_rng = np.random.default_rng(meta["seed"] & 0xffffffff)
    stone, rock, _ = shader("Stone", "Principled", (.106,.077,.068), .83)
    grass, _, _ = shader("Rush", "Principled", (.4,.19,.04), .88)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2)
    pebble = bpy.context.object
    pebble.data.materials.append(stone)
    for vertex in pebble.data.vertices:
        vertex.co *= shore_rng.uniform(.72,1.28)
        vertex.co.z = min(.55,vertex.co.z)
    brush = []
    logs = []

    rushes = []
    for k in range(430):
        i = shore_rng.integers(20,700)
        j = np.argmax(height[:,i] > .025)+shore_rng.integers(0,8)
        x,y,z = xs[j,i], shore[j,i], height[j,i]
        if k%3 == 0:
            ob = obj("Shingle", pebble.data)
            ob.location = (x,y,z-.035)
            size = .06+.38*shore_rng.random()**3
            ob.scale = (size*shore_rng.uniform(1,2.4),size,size*.68)
            ob.rotation_euler.z = x
            ob.rotation_euler.y = .043*math.sin(3*x)
        else:
            for _ in range(20):
                dx,dy = shore_rng.normal(0,.085,2)
                rushes.append((x+dx,y+dy,z-.09,x+2*dx,y+2*dy,z+shore_rng.uniform(.1,.49),.009))
    # Group woody debris and dormant bushes in the lee of snow ridges.
    for k in range(121):
        i = shore_rng.integers(30,690)
        j = 44+shore_rng.integers(0,5)
        x,y,z = xs[j,i], shore[j,i], height[j,i]
        if k%4 == 0:
            l = shore_rng.uniform(.52,2.8)
            logs.append((x,y,z-.09,x+l,y+shore_rng.uniform(-.42,.42),z+.12,.105))
            continue
        size = shore_rng.uniform(.28,1.18)
        for _ in range(19):
            p = Vector((x,y,z-.11))
            tilt = Vector((*shore_rng.normal(0,.54,2),shore_rng.uniform(.55,1.2)))
            for j in range(4):
                q = p+tilt*size*.25
                brush.append((*p,*q,.019*(1-.23*j)))
                tilt += Vector(shore_rng.normal(0,.22,3))
                p = q
    rod("Willow", brush, 4, stone, .62)
    rod("Driftwood", logs, 8, stone, .55)
    bpy.data.objects.remove(pebble, do_unlink=True)
    rod("Winter rushes", rushes, 3, grass, .08)

# Clustered, descending boughs carry finer upturned sprays. Templates
# are shared across the bank, with a separate stream for the treeline.
spruce_rng = np.random.default_rng(meta["seed"] & 0xffffffff)
def spruce(kind):
    dead = kind == 12
    tint = spruce_rng.uniform(.54,1.28)
    color = (.4,.4,.39) if dead else ((.023,.055,.041) if kind%3==0 else (.034*tint,.077*tint,.026*tint))
    fir, needles, _ = shader("Needles", "Principled", color, .86)
    mottling = field(fir, node(fir, "NewGeometry").outputs["Position"], 16, 2)
    variation = node(fir, "ValToRGB")
    variation.color_ramp.elements[0].color = (*[v*.35 for v in color],1)
    variation.color_ramp.elements[1].color = (*[v*1.72 for v in color],1)
    connect(fir, mottling, variation.inputs[0])
    connect(fir, variation.outputs[0], needles.inputs[0])
    rows = [(0,0,0,0,0,1,.009)]
    skirt = spruce_rng.uniform(.05,.46)
    profile = .44+kind%4*.17
    snow_tips = []
    for j in range(32 if dead else 196):
        a = j*2.4+spruce_rng.normal(0,.27)
        z = spruce_rng.uniform(skirt,.992)
        length = spruce_rng.uniform(.037,.116)*(1-z)**profile
        if dead:
            length *= spruce_rng.uniform(.17,.77)
        x,y = math.cos(a)*length, math.sin(a)*length
        fall = length*spruce_rng.uniform(.19,.85)
        rows.append((0,0,z,x,y,z-fall,.0036))
        if dead:
            continue
        for t in (.23,.41,.59,.79,.96):
            p = (t*x,t*y,z-fall*t)
            spread = (.041-.023*t)*(1-z)**.4
            angle = a+spruce_rng.uniform(-1.65,1.65)
            dx,dy = math.cos(angle)*spread,math.sin(angle)*spread
            dz = -spruce_rng.uniform(.38,1.85)*spread
            rows.append((*p,p[0]+dx,p[1]+dy,p[2]+dz,.0047))
            if kind%3 != 1 and (j*31+kind)%23 < 3 and t > .4:
                snow_tips.append((p[0],p[1],p[2]+.002,p[0]+dx,p[1]+dy,p[2]+dz+.002,.0036))
            for m in (.24,.47,.74,1):
                u,v,w = p[0]+dx*m,p[1]+dy*m,p[2]+dz*m
                ex,ey = spruce_rng.normal(0,.007,2)
                rows.append((u,v,w,u+ex,v+ey,w+spruce_rng.uniform(-.016,.009),.0032))
    tree = rod("Spruce", rows+snow_tips, 3, fir, .12)
    if snow_tips:
        tree.data.materials.append(snow)
        for face in tree.data.polygons[len(rows)*6:]:
            face.material_index = 1
    return tree

sources = [spruce(i) for i in range(13)]
def plant(x, y, z, height, kind):
    ob = obj("Pine", sources[kind].data)
    ob.location = (x,y,z)
    girth = height * (.91+.24*math.sin(13*x))
    ob.scale = (girth, girth, height)
    ob.rotation_euler.z = x
    ob.rotation_euler.y = .043*math.sin(3*x)

if own:
    for i,(x,y,z,height) in enumerate(meta["trees"]):
        plant(x,-z,y-.31,height,12 if i%17 == 0 else i%12)
else:
    for i,(x,y,z,height) in enumerate(meta["trees"]):
        kind = 12 if i%19 == 0 else i%12
        plant(x,-z,bank(x,-z)-.37,height*(.9+.2*math.cos(1.7*x)),kind)
    # Extend the snowy bank into a rolling wooded ridge. Place rear trees
    # from the same height function as the mesh and bury their bases.
    def ridge(x, y):
        rise = np.maximum(0, y-56)
        slope = .24+.095*np.sin(.07*x+.056*y)+.06*np.cos(.14*x-.028*y)
        return 2.24+rise*slope+.7*np.sin(.11*x+.1*y)

    rx, ry = np.meshgrid(np.linspace(-122,122,245), np.linspace(55,128,74))
    rz = ridge(rx,ry)
    idx = np.arange(rx.size).reshape(rx.shape)[:-1,:-1].ravel()
    hill_faces = np.stack((idx,idx+1,idx+245,idx+245,idx+1,idx+246), axis=1)
    geometry("Ridge", np.stack((rx,ry,rz),axis=2).reshape(-1,3), hill_faces.reshape(-1,3), snow)
    for start, count in ((56,460),(73,630)):
        for i in range(count):
            x,y = spruce_rng.uniform((-98,start),(98,start+25))
            height = spruce_rng.uniform(5,14)
            plant(x,y,ridge(x,y)-.38,height,i%12)

haze = bpy.data.materials.new("Winter air")
haze.use_nodes = True
haze.node_tree.nodes.clear()
haze_out = node(haze, "OutputMaterial")
aerosol = node(haze, "VolumeScatter")
aerosol.inputs["Color"].default_value = (.33,.56,1,1)
aerosol.inputs["Density"].default_value = .00092 if own else .0017
aerosol.inputs["Anisotropy"].default_value = .32
connect(haze, aerosol.outputs[0], haze_out.inputs["Volume"])
if own:
    box("Hillside air", (0,131,55.5), (450,180,110), haze)
else:
    box("Hillside air", (0,87,25.5), (250,92,50), haze)
for source in sources:
    bpy.data.objects.remove(source, do_unlink=True)

# The fitted fill and glints are visible on the hit surface. Sampling
# millions of instanced faces as direct lamps wastes the light tree.
for material in (wood, white, cut):
    material.cycles.emission_sampling = "NONE"


def diagnostic(mode):
    # Keep both glass interfaces. A standard camera Z pass stops at the ice.
    if mode not in ("clay", "depth"):
        raise ValueError("Expected clay or depth")
    plain, _, target = shader("Diagnostic", "Principled", (.48, .48, .48), .82)
    for material in list(bpy.data.materials):
        if material.name.startswith(("Silt", "Lake sediment", "Stone", "Needles", "Snow")):
            material.user_remap(plain)
    if mode == "depth":
        lake.hide_render = True
        z = node(plain, "SeparateXYZ")
        connect(plain, node(plain, "NewGeometry").outputs["Position"], z.inputs[0])
        value = node(plain, "Emission")
        connect(plain, remap(plain, z.outputs[2], 0, -12, .01, 1), value.inputs[0])
        connect(plain, value.outputs[0], target.inputs[0])


if os.getenv("WATERY_PASS"):
    diagnostic(os.environ["WATERY_PASS"])


def complete_png(path):
    # Reject interrupted outputs from earlier runs before skipping a frame.
    if not path.is_file() or path.stat().st_size < 20:
        return False
    with path.open("rb") as stream:
        if stream.read(8) != b"\x89PNG\r\n\x1a\n":
            return False
        stream.seek(-12, 2)
        return stream.read() == bytes.fromhex("0000000049454e44ae426082")


def memory_monitor(stop, peaks):
    # This thread only reads OS counters. Never call Blender off the main thread.
    smi = shutil.which("nvidia-smi")
    proc = Path("/proc/self/status")
    while not stop.is_set():
        if proc.exists():
            for line in proc.read_text().splitlines():
                if line.startswith("VmRSS:"):
                    peaks["RSS"] = max(peaks.get("RSS", 0), int(line.split()[1])/1024)
        if smi:
            try:
                data = subprocess.check_output(
                    [smi, "--query-compute-apps=pid,gpu_uuid,used_memory",
                     "--format=csv,noheader,nounits"], text=True, timeout=2,
                    stderr=subprocess.DEVNULL)
                for row in data.splitlines():
                    pid, device, memory = (v.strip() for v in row.split(","))
                    if pid == str(os.getpid()) and memory.isdigit():
                        peaks[device] = max(peaks.get(device, 0), int(memory))
            except (OSError, ValueError, subprocess.SubprocessError):
                smi = None
        stop.wait(.5 if smi else .1)


def render_frame(index):
    peaks = {}
    stop = threading.Event()
    sampler = threading.Thread(target=memory_monitor, args=(stop, peaks))
    sampler.start()
    start = time.perf_counter()
    try:
        return bpy.ops.render.render(write_still=True)
    finally:
        elapsed = time.perf_counter()-start
        stop.set()
        sampler.join()
        if "RSS" not in peaks and os.name == "posix":
            import resource
            unit = 1048576 if sys.platform == "darwin" else 1024
            peaks["process high water"] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/unit
        report = ", ".join(f"{key} {value:.0f} MiB" for key,value in peaks.items())
        if not any(k.startswith("GPU-") for k in peaks):
            report += " VRAM unavailable"
        print(f"Frame {index:05} {elapsed:.2f} s, sampled peak {report}", flush=True)


for index in frames:
    path = output.resolve()/f"{index:05}.png"
    if os.getenv("WATERY_RESUME") == "1" and complete_png(path):
        continue
    emission[:] = frost_light
    hits = meta["sparkles"][view][index]
    for chip, intensity in zip(hits[::2], hits[1::2]):
        emission[chip] += intensity*.56
    highlights.data.foreach_set("value", emission.ravel())
    scene.frame_set(index)
    pending = path.with_suffix(".part.png")
    scene.render.filepath = str(pending)
    result = render_frame(index)
    if "FINISHED" not in result or not complete_png(pending):
        raise RuntimeError(f"Incomplete frame {index}")
    pending.replace(path)
