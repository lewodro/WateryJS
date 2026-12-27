"""Render one inclusive WWF1 range with Blender Cycles."""
import json
import math
import os
from pathlib import Path
import struct
import sys

import bpy
import numpy as np
from mathutils import Vector

directory, view, first, last, output, samples = sys.argv[sys.argv.index("--") + 1:]
directory, output = Path(directory), Path(output)
layout = json.loads(Path(os.environ["WATERY_SCENE"]).read_text()) if os.getenv("WATERY_SCENE") else {}
meta = json.loads((directory / "scene.json").read_text())
if meta["format"] != "WWF1" or view not in ("outside", "tube", "collapse", "sheet", "headland"):
    raise ValueError("Expected WWF1 and a barrel camera")
factor = int(os.getenv("WATERY_SLOW","1"))
if view=="tube" and int(first)<42:
    raise ValueError("Tube lens intersects the early lip. Start at frame 42 or later.")
if factor not in (1,2,4,8) or factor>1 and (view!="tube" or not meta.get("peel")):
    raise ValueError("Slow motion requires phased tube frames and factor 2, 4 or 8")
output.mkdir(exist_ok=True, parents=True)

mode = os.getenv("WATERY_PASS", "film")
if mode not in ("clay", "film"):
    raise ValueError("Expected clay or film")
width = int(os.getenv("WATERY_WIDTH", "1280"))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.render.resolution_x = width
scene.render.resolution_y = round(width*9/16)
scene.render.resolution_percentage = 100
crop = os.getenv("WATERY_CROP")
if crop:
    # Pixel coordinates from the top left. Leave the lens and full film
    # dimensions untouched so comparisons retain the final pixel scale.
    x, y, w, h = map(int, crop.split(","))
    rows = scene.render.resolution_y
    if not (0 <= x < x+w <= width and 0 <= y < y+h <= rows):
        raise ValueError("WATERY_CROP needs x,y,width,height inside the film")
    scene.render.use_border = scene.render.use_crop_to_border = True
    scene.render.border_min_x, scene.render.border_max_x = x/width, (x+w)/width
    scene.render.border_min_y, scene.render.border_max_y = 1-(y+h)/rows, 1-y/rows
scene.render.fps = 24
scene.render.image_settings.file_format = "PNG"
scene.render.use_persistent_data = False
scene.render.use_motion_blur = True
shutter = .5 if view == "tube" else float(os.getenv("WATERY_SHUTTER", ".1"))
if not 0 < shutter <= 1:
    raise ValueError("WATERY_SHUTTER must be in (0, 1]")
scene.render.motion_blur_shutter = shutter/factor
bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
scene.cycles.samples = int(samples)
scene.cycles.seed = int(os.getenv("WATERY_RENDER_SEED",meta["seed"])) & 0x7fffffff
scene.cycles.use_light_tree = False
scene.cycles.max_bounces = 9
if view != "tube":
    scene.cycles.diffuse_bounces = 6
scene.cycles.transparent_max_bounces = 32
particle_body = view != "tube"
scene.cycles.volume_step_rate = .45 if particle_body else 1
scene.cycles.transmission_bounces = 7
scene.cycles.volume_bounces = 5 if particle_body else 10
scene.cycles.sample_clamp_indirect = 3
scene.cycles.sample_clamp_direct = 4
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
scene.cycles.use_denoising = os.getenv("WATERY_DENOISE", "1") != "0"
scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
if scene.cycles.use_denoising:
    import _cycles
    if not getattr(_cycles, "with_openimagedenoise", True):
        if scene.cycles.device == "GPU":
            scene.cycles.denoiser = "OPTIX"
        else:
            scene.cycles.use_denoising = False
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = .72


def obj(name, data):
    ob = bpy.data.objects.new(name, data)
    scene.collection.objects.link(ob)
    return ob


def aim(ob, at):
    ob.rotation_euler = (Vector(at)-ob.location).to_track_quat("-Z", "Y").to_euler()


def node(tree, kind, **settings):
    n = tree.nodes.new("ShaderNode"+kind)
    for k, v in settings.items():
        setattr(n, k, v)
    return n


def plug(tree, source, target):
    if isinstance(source, bpy.types.NodeSocket):
        tree.links.new(source, target)
    else:
        target.default_value = source


def calc(tree, op, a, b):
    n = node(tree, "Math", operation=op)
    plug(tree, a, n.inputs[0])
    plug(tree, b, n.inputs[1])
    return n.outputs[0]


def ramp(tree, source, a, b, low, high):
    # Blender clamps stop positions to [0,1]. Remap physical units first.
    if a < 0 or b > 1:
        source = calc(tree, "MULTIPLY", calc(tree, "SUBTRACT", source, a), 1/(b-a))
        a, b = 0, 1
    n = node(tree, "ValToRGB")
    plug(tree, source, n.inputs[0])
    for stop, pos, color in zip(n.color_ramp.elements, (a, b), (low, high)):
        stop.position = pos
        stop.color = (*color, 1)
    return n.outputs[0]


def noise(tree, coord, scale, stretch, detail=4):
    warp = node(tree, "VectorMath", operation="MULTIPLY")
    plug(tree, coord, warp.inputs[0])
    warp.inputs[1].default_value = stretch
    n = node(tree, "TexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = .59
    plug(tree, warp.outputs[0], n.inputs["Vector"])
    return n.outputs["Fac"]


def material(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    return mat, tree, node(tree, "OutputMaterial")


def diffuse(tree, color):
    bsdf = node(tree, "BsdfDiffuse")
    plug(tree, color, bsdf.inputs["Color"])
    return bsdf.outputs[0]


def geometry(name, xyz, triangles, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(xyz))
    mesh.vertices.foreach_set("co", np.ascontiguousarray(xyz, dtype=np.float32).ravel())
    if triangles is not None:
        mesh.loops.add(3*len(triangles))
        mesh.loops.foreach_set("vertex_index", np.ascontiguousarray(triangles, dtype=np.int32).ravel())
        mesh.polygons.add(len(triangles))
        mesh.polygons.foreach_set("loop_start", np.arange(0, len(triangles)*3, 3, dtype=np.int32))
        mesh.polygons.foreach_set("use_smooth", np.ones(len(triangles), dtype=bool))
        mesh.update(calc_edges=True)
    mesh.materials.append(mat)
    return obj(name, mesh)


def attribute(mesh, name, data):
    attr = mesh.attributes.new(name, "FLOAT", "POINT")
    attr.data.foreach_set("value", np.ascontiguousarray(data, dtype=np.float32))


def blur(ob, xyz, velocity):
    ob.shape_key_add(name="Open")
    close = ob.shape_key_add(name="Close")
    close.data.foreach_set("co", np.ascontiguousarray(xyz+velocity/24, dtype=np.float32).ravel())
    for f, value in ((0, 0), (2, 1)):
        close.value = value
        close.keyframe_insert(data_path="value", frame=f)
    if particle_body and ob.name != "Wave":
        # Cycles evaluates the shutter endpoints between frames. Select
        # linear keys explicitly, including Blender 5 layered actions.
        action = ob.data.shape_keys.animation_data.action
        if hasattr(action, "layers"):
            curves = (curve for layer in action.layers for strip in layer.strips
                      for bag in strip.channelbags for curve in bag.fcurves)
        else:
            curves = action.fcurves
        for curve in curves:
            for key in curve.keyframe_points:
                key.interpolation = "LINEAR"
    ob.data.shape_keys.key_blocks[0].data.foreach_set("co", np.ascontiguousarray(xyz-velocity/24, dtype=np.float32).ravel())


def lighting():
    scene.world = bpy.data.worlds.new("Trade winds")
    scene.world.use_nodes = True
    tree = scene.world.node_tree
    bg = tree.nodes.get("Background")
    direction = node(tree, "TexCoord").outputs["Generated"]
    vertical = node(tree, "SeparateXYZ")
    plug(tree, direction, vertical.inputs[0])
    sky = ramp(tree, vertical.outputs[2], 0, .38, (.66, .86, 1), (.025, .32, .88))
    cloud = noise(tree, direction, 4.5, (1.25, 1.6, 2.6), 5)
    wisps = noise(tree, direction, 19, (1, 1.4, 1.8), 3)
    cloud = calc(tree, "ADD", cloud, calc(tree, "MULTIPLY", wisps, .23))
    mix = node(tree, "MixRGB")
    plug(tree, ramp(tree, cloud, .67, .81, (0, 0, 0), (.72, .72, .72)), mix.inputs[0])
    plug(tree, sky, mix.inputs[1])
    mix.inputs[2].default_value = (1, .99, .98, 1)
    plug(tree, mix.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = .85
    sun = obj("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.location = (-10, 4.7, 4.25)
    aim(sun, (0, 0, 0))
    sun.data.energy = 5.85
    sun.data.angle = .145
    # Keep direct sunlight on foam, mist and cliffs. Water reflects the
    # broader sky rather than imaging the sun through multiple interfaces.
    sun.visible_glossy = False
    sun.visible_transmission = False
    sun.data.specular_factor = 0


def scenery():
    mat, tree, out = material("Slate and scrub")
    geo = node(tree, "NewGeometry")
    normal = node(tree, "SeparateXYZ")
    plug(tree, geo.outputs["Normal"], normal.inputs[0])
    grain = noise(tree, geo.outputs["Position"], .85, (1.7, 1.7, .54))
    slope = calc(tree, "ADD", normal.outputs[2], calc(tree, "MULTIPLY", grain, .45))
    cover = ramp(tree, slope, .7, 1.15, (.12,.101,.084), (.21,.39,.066))
    haze = node(tree, "MixRGB")
    plug(tree, ramp(tree, node(tree, "CameraData").outputs["View Distance"], 24, 152,
                    (.015,)*3, (.26,)*3), haze.inputs[0])
    strata = noise(tree, geo.outputs["Position"], .52, (1.3, .72, 7.3), 5)
    rock = node(tree, "MixRGB", blend_type="MULTIPLY")
    rock.inputs[0].default_value = .7
    plug(tree, cover, rock.inputs[1])
    plug(tree, ramp(tree, strata, .29, .72, (.31,.34,.33), (1.6,1.65,1.37)), rock.inputs[2])
    plug(tree, rock.outputs[0], haze.inputs[1])
    haze.inputs[2].default_value = (.31,.54,.73,1)
    air = node(tree, "Emission")
    air.inputs[0].default_value = (.16,.31,.43,1)
    plug(tree, ramp(tree, node(tree, "CameraData").outputs["View Distance"], 12, 144,
                    (.008,)*3, (.28,)*3), air.inputs["Strength"])
    distant = node(tree, "AddShader")
    plug(tree, diffuse(tree, haze.outputs[0]), distant.inputs[0])
    plug(tree, air.outputs[0], distant.inputs[1])
    plug(tree, distant.outputs[0], out.inputs["Surface"])
    if "coast" not in layout:
        # A steep seaward scarp, successive rock benches and a low cape.
        rows, cols = 96, 512
        v, u = np.mgrid[0:1:complex(rows), 0:1:complex(cols)]
        x = -106+u*132
        y = 55+v*27+6*np.sin(10*u)+2*np.sin(28*u)+.62*np.cos(86*u)
        # Intersecting headland facets and a gentler upper grass slope.
        ledge = np.minimum(1, v*10)
        shelf = .67*ledge+.33*np.minimum(1, v*3.2)
        facets = np.interp(u, np.linspace(0,1,38), np.random.default_rng(42).uniform(-2,2,38))
        y += facets*(1-v)+1.2*np.tanh(14*(v-.115))
        x += .63*facets*ledge
        ridge = (10+2.2*np.sin(19*u)+1.4*np.sin(53*u))*np.clip(5.3*(1-u), 0, 1)**.6
        rough = sum(.53**i*np.sin(x*.65*2**i+np.sin(y*.6))*np.cos(y*2**i) for i in range(5))
        z = -.48+shelf*(ridge*(1-.38*v)+.45*rough+facets+.5*np.tanh(3*np.sin(v*24)))
        grid = np.arange(rows*cols).reshape(rows, cols)[:-1, :-1].ravel()
        faces = np.concatenate((np.stack((grid, grid+1, grid+cols),1), np.stack((grid+1, grid+cols+1, grid+cols),1)))
        if view == "tube":
            x += 41
        geometry("Western cape", np.stack((x,y,z),2).reshape(-1,3), faces, mat)
        geometry("Offshore cliffs", np.stack((-y-18, x+55, .68*z),2).reshape(-1,3), faces, mat)
    for key in ("coast", "background"):
        for mesh in layout.get(key, []):
            xyz = np.asarray(mesh["vertices"], dtype=np.float32)
            faces = np.asarray(mesh["triangles"])
            if (xyz.ndim != 2 or xyz.shape[1] != 3 or not np.isfinite(xyz).all() or
                    faces.ndim != 2 or faces.shape[1] != 3 or faces.dtype.kind not in "iu" or
                    faces.min() < 0 or faces.max() >= len(xyz)):
                raise ValueError("Invalid indexed scene mesh")
            geometry(mesh.get("name", key), xyz, faces, mat)


def hollow(tree, out, height, stream, bend, edge, streak, film, bump, glass):
    # Approximate the path-integrated return of the water column. Reserve
    # ballistic transmission for thin film, so rays along the foot cannot
    # sample the tank floor or a sharp second horizon.
    z = height.outputs[2]
    roof = ramp(tree, z, 3.15, 3.94, (0,)*3, (1,)*3)
    path = node(tree, "CameraData").outputs["View Distance"]
    sky = ramp(tree, path, 4, 28, (0,)*3, (1,)*3)
    caustic = noise(tree, stream, 6, (1.48, 4.1, 1.05), 3)
    focus = ramp(tree, caustic, .52, .69, (0,)*3, (1,)*3)
    ripple = noise(tree, stream, 19, (1.3, 2.4, .71), 2)
    strand = calc(tree, "MULTIPLY", focus, ripple)
    plug(tree, calc(tree, "ADD", caustic, strand), bump.inputs["Height"])
    bump.inputs["Distance"].default_value = .002
    # Thin, climbing foam along parcel contours, fading below the roof.
    lace = calc(tree, "MULTIPLY", edge, ramp(tree, bend, .52,.68,(0,)*3,(.55,)*3))
    lace = calc(tree, "MULTIPLY", lace, ramp(tree,z,2.32,3.12,(1,)*3,(0,)*3))
    tint = node(tree,"MixRGB")
    plug(tree, calc(tree,"MAXIMUM",roof,film), tint.inputs[0])
    plug(tree, ramp(tree,z,1.96,3.22,(.002,.048,.069),(.004,.158,.17)), tint.inputs[1])
    plug(tree, ramp(tree,bend,.28,.74,(.012,.23,.23),(.31,.77,.71)), tint.inputs[2])
    net = node(tree,"MixRGB")
    plug(tree,lace,net.inputs[0])
    plug(tree,tint.outputs[0],net.inputs[1])
    net.inputs[2].default_value = (.48,.81,.94,1)
    light = node(tree,"Emission")
    plug(tree,net.outputs[0],light.inputs[0])
    plug(tree,calc(tree,"ADD",.69,calc(tree,"MULTIPLY",strand,.91)),light.inputs[1])
    wet = node(tree,"MixShader")
    thin = calc(tree,"MULTIPLY",film,.46)
    plug(tree,calc(tree,"MAXIMUM",sky,calc(tree,"ADD",thin,.021)),wet.inputs[0])
    plug(tree,light.outputs[0],wet.inputs[1])
    plug(tree,glass.outputs[0],wet.inputs[2])
    # Pick up sunlight without adding another refracted horizon.
    gloss = node(tree, "BsdfAnisotropic")
    gloss.inputs["Color"].default_value = (.029,.046,.048,1)
    gloss.inputs["Roughness"].default_value = .18
    plug(tree, bump.outputs[0], gloss.inputs["Normal"])
    surface = node(tree, "AddShader")
    plug(tree, wet.outputs[0], surface.inputs[0])
    plug(tree, gloss.outputs[0], surface.inputs[1])
    plug(tree, surface.outputs[0], out.inputs["Surface"])


def ocean():
    mat, tree, out = material("Pelagic water")
    position = node(tree, "NewGeometry").outputs["Position"]
    drift = node(tree, "Attribute", attribute_name="drift").outputs["Fac"]
    chart = node(tree, "CombineXYZ")
    plug(tree, drift, chart.inputs[0])
    # The integer window shifts independently along both tank axes.
    plug(tree, node(tree, "Attribute", attribute_name="lateral").outputs["Fac"], chart.inputs[1])
    flow = node(tree, "VectorMath", operation="SUBTRACT")
    plug(tree, position, flow.inputs[0])
    plug(tree, chart.outputs[0], flow.inputs[1])
    # Crest coordinate stays transverse to the flow on the face and roof.
    # Warp by the advected parcel labels before narrowing the filaments.
    current = flow.outputs[0]
    if view == "tube" and meta.get("peel"):
        current = node(tree,"Attribute",attribute_name="parcel").outputs["Vector"]
    bend = noise(tree, current, 3.4 if view == "tube" else 1.8, (1.2, 1.6, .62), 3)
    offset = node(tree, "CombineXYZ")
    plug(tree, calc(tree, "MULTIPLY", bend, .18), offset.inputs[1])
    warp = node(tree, "VectorMath", operation="ADD")
    plug(tree, current, warp.inputs[0])
    plug(tree, offset.outputs[0], warp.inputs[1])
    stream = warp.outputs[0]
    ribs = noise(tree, stream, 12, (.19, 7.5, .09), 3)
    hair = noise(tree, stream, 14, (.04, 8.2, .032), 2)
    ribs = calc(tree, "ADD", ribs, calc(tree, "MULTIPLY", hair, .48))
    # Wind chop follows the moving window, independent of the stretched
    # parcel coordinates used by the face.
    chop = noise(tree, stream, 5, (2.4, 1.35, 1.2), 4)
    normal = node(tree, "SeparateXYZ")
    surface_normal = node(tree, "NewGeometry").outputs["Normal"]
    plug(tree, surface_normal, normal.inputs[0])
    height = node(tree, "SeparateXYZ")
    plug(tree, position, height.inputs[0])
    ceiling = ramp(tree, normal.outputs[2], -.74, .22, (1,)*3, (0,)*3)
    floor = ramp(tree, height.outputs[2], 2.26, 3.17, (1,)*3, (0,)*3)
    bump = node(tree, "Bump")
    # Grazing rays can turn a subcell trough dimple into a black pit.
    # Limit the tilt only in the upward-facing waterline band.
    level = ramp(tree, height.outputs[2], 2.25, 2.62, (.39,)*3, (0,)*3)
    facing = ramp(tree, normal.outputs[2], .32, .78, (0,)*3, (1,)*3)
    base_normal = node(tree, "MixRGB")
    plug(tree, calc(tree, "MULTIPLY", level, facing), base_normal.inputs[0])
    plug(tree, surface_normal, base_normal.inputs[1])
    base_normal.inputs[2].default_value = (0,0,1,1)
    plug(tree, base_normal.outputs[0], bump.inputs["Normal"])
    bump.inputs["Strength"].default_value = .32
    bump.inputs["Distance"].default_value = .004
    swell = noise(tree, current, 1.65, (2.6, .84, .71), 3)
    capillary = noise(tree, stream, 18, (2.7, 1.25, .6), 2)
    small = calc(tree, "ADD", chop, calc(tree, "MULTIPLY", capillary, .56))
    wind = calc(tree, "MULTIPLY", calc(tree, "ADD", small, swell), floor)
    wall = ramp(tree, normal.outputs[2], .32, .94, (1,)*3, (0,)*3)
    ribs = calc(tree, "MULTIPLY", ribs, calc(tree, "MULTIPLY", wall, .43))
    if view == "headland":
        shoulder = ramp(tree, height.outputs[1], -.35, 1.15, (1,)*3, (.05,)*3)
        ribs = calc(tree, "MULTIPLY", ribs, shoulder)
        crest = ramp(tree,height.outputs[2],3.71,4.16,(1,)*3,(.18,)*3)
        ribs = calc(tree,"MULTIPLY",ribs,crest)
    plug(tree, calc(tree, "ADD", ribs, wind), bump.inputs["Height"])
    glass = node(tree, "BsdfGlass")
    glass.inputs["IOR"].default_value = 1.333
    # Broaden the specular lobe once individual ripples fall below a pixel.
    path = node(tree, "CameraData").outputs["View Distance"]
    base = .053 if view == "tube" else .078
    plug(tree, ramp(tree, path, 12, 72, (base,)*3, (.21,)*3), glass.inputs["Roughness"])
    plug(tree, bump.outputs[0], glass.inputs["Normal"])
    foam = node(tree, "Attribute", attribute_name="foam").outputs["Fac"]
    # A variable-width band around a warped scalar contour gives round
    # openings. Both the contour and the break-up move with parcel labels.
    lace = noise(tree, stream, 5.2 if view == "tube" else 3.1, (1.3, 2.45, .34), 4)
    fine = noise(tree, stream, 9, (1.2, 3.7, .85), 3)
    ridge = node(tree, "Math", operation="ABSOLUTE")
    plug(tree, calc(tree, "SUBTRACT", lace, .51), ridge.inputs[0])
    width = calc(tree, "MULTIPLY", fine, .071)
    edge = ramp(tree, calc(tree, "SUBTRACT", ridge.outputs[0], width), -.031, .002, (1,)*3, (0,)*3)
    tear = ramp(tree, bend, .36, .57, (0,)*3, (1,)*3)
    wake = ramp(tree, foam, .022, .22, (0,)*3, (1,)*3)
    streak = calc(tree, "MULTIPLY", edge, calc(tree, "MULTIPLY", floor, tear))
    patches = ramp(tree, bend, .60, .71, (0,)*3, (.19,)*3)
    streak = calc(tree, "MULTIPLY", streak, calc(tree, "MAXIMUM", patches, wake))
    # Stretch residual foam into filaments on the rising side of the
    # trough. Velocity selects the upwash, independent of the camera.
    lift = node(tree, "Attribute", attribute_name="lift").outputs["Fac"]
    drawn = ramp(tree, lift, .13, 1.15, (0,)*3, (.88,)*3)
    foot = ramp(tree, height.outputs[2], 2.45, 3.26, (1,)*3, (0,)*3)
    net = calc(tree, "MULTIPLY", edge, calc(tree, "MULTIPLY", drawn, foot))
    streak = calc(tree, "MAXIMUM", streak, calc(tree, "MULTIPLY", net, tear))
    wash = node(tree, "Attribute", attribute_name="wash").outputs["Fac"]
    reticulation = ramp(tree, lace, .39, .59, (.04,)*3, (1,)*3)
    spreading = calc(tree, "MULTIPLY", wash, calc(tree, "MAXIMUM", reticulation, edge))
    if particle_body:
        # Keep water visible inside the cells and give the raised rims
        # their own normals, independent of the deep water reflection.
        cells = noise(tree, stream, 6, (.73, 2.82, .64), 4)
        rims = ramp(tree, cells, .51, .62, (0,)*3, (.78,)*3)
        spreading = calc(tree, "MULTIPLY", wash, calc(tree, "MAXIMUM", rims, edge))
        relief = node(tree, "Bump")
        relief.inputs["Strength"].default_value = .42
        relief.inputs["Distance"].default_value = .009
        plug(tree, spreading, relief.inputs["Height"])
        plug(tree, bump.outputs[0], relief.inputs["Normal"])
        plug(tree, relief.outputs[0], glass.inputs["Normal"])
    streak = calc(tree, "MAXIMUM", spreading, streak)
    froth = calc(tree, "MULTIPLY", foam, calc(tree, "ADD", .32, lace))
    core = ramp(tree, froth, .275, .71, (0,)*3, (1,)*3)
    film = node(tree, "Attribute", attribute_name="stretch").outputs["Fac"]
    if view == "headland":
        film = calc(tree, "MULTIPLY", film, shoulder)
    if view == "tube":
        hollow(tree, out, height, stream, bend, edge, streak, film, bump, glass)
        return mat
    strands = noise(tree, stream, 12, (.11, 3.9, .06), 3)
    fringe = calc(tree, "MULTIPLY", film, ramp(tree, strands, .42, .65, (0,)*3, (1,)*3))
    core = calc(tree, "MULTIPLY", core, calc(tree, "SUBTRACT", 1, film))
    core = calc(tree, "MAXIMUM", core, calc(tree, "MULTIPLY", fringe, .32))
    air = node(tree, "Attribute", attribute_name="air").outputs["Fac"]
    frothy = ramp(tree, air, .18, .98, (0,)*3, (1,)*3)
    white = calc(tree, "MAXIMUM", frothy, calc(tree, "MAXIMUM", core, streak))
    if view == "headland":
        opening_mask = node(tree,"Attribute",attribute_name="shoulder_blend").outputs["Fac"]
        closing = node(tree,"Attribute",attribute_name="closing").outputs["Fac"]
        impact = node(tree,"Attribute",attribute_name="impact_front").outputs["Fac"]
        boundary = calc(tree,"MAXIMUM",opening_mask,closing)
        fibres = ramp(tree, fine,.43,.64,(.05,)*3,(1,)*3)
        broken_sheet = calc(tree,"MULTIPLY",boundary,calc(tree,"SUBTRACT",1,fibres))
        white = calc(tree,"MULTIPLY",white,calc(tree,"SUBTRACT",1,broken_sheet))
        white = calc(tree,"MULTIPLY",white,calc(tree,"SUBTRACT",1,calc(tree,"MULTIPLY",closing,.76)))
        white = calc(tree,"MAXIMUM",white,calc(tree,"MULTIPLY",node(tree,"Attribute",attribute_name="veins").outputs["Fac"],net))
        white = calc(tree,"MAXIMUM",white,calc(tree,"MULTIPLY",impact,fibres))
    # Wide-angle return of backlight in the aerated overhang. Suppress
    # ballistic sky transmission along the inside of the falling lip.
    underside = calc(tree, "MAXIMUM", ceiling, ramp(tree, normal.outputs[0], -.83, -.18, (1,)*3, (0,)*3))
    roof = calc(tree, "MULTIPLY", underside, ramp(tree, height.outputs[2], 2.29, 3.18, (0,)*3, (1,)*3))
    roof = calc(tree, "MULTIPLY", roof, calc(tree, "SUBTRACT", 1, calc(tree, "MULTIPLY", film, .96)))
    # A single diffuse closure serves both the turbid roof and foam.
    # Combine the cutout and shadow paths before constructing the BSDF.
    pigment = node(tree, "MixRGB")
    plug(tree, white, pigment.inputs[0])
    plug(tree, ramp(tree, height.outputs[2], 2.45, 4.27,
                    (.002,.032,.043), (.025,.47,.41)), pigment.inputs[1])
    pigment.inputs[2].default_value = (.91,.95,.98,1)
    mix = node(tree, "MixShader")
    tint = calc(tree, "MULTIPLY", roof, .58)
    if view == "headland":
        # The coarse shoulder normals cross the underside threshold.
        # Blend toward a height-based scattered return at that seam.
        diffuse_band = calc(tree,"MULTIPLY",opening_mask,calc(tree,"ADD",.53,node(tree,"Attribute",attribute_name="soft_face").outputs["Fac"]))
        tint = calc(tree,"MAXIMUM",diffuse_band,calc(tree,"MULTIPLY",tint,calc(tree,"SUBTRACT",1,boundary)))
    plug(tree, calc(tree, "MAXIMUM", white, tint), mix.inputs[0])
    plug(tree, glass.outputs[0], mix.inputs[1])
    plug(tree, diffuse(tree, pigment.outputs[0]), mix.inputs[2])
    fade = node(tree, "MixShader")
    holes = ramp(tree, fringe, .59, .93, (0,)*3, (1,)*3)
    if view == "headland":
        holes = calc(tree,"MULTIPLY",holes,crest)
    dissolved = ramp(tree, air, .32, 1.03, (0,)*3, (1,)*3)
    transparent = calc(tree, "MAXIMUM", holes, dissolved)
    if view == "headland":
        # Cut back the smooth return on the extrapolated end. A separate
        # attribute limits perforation to the leading, suspended sheet.
        tip = node(tree, "Attribute", attribute_name="tip").outputs["Fac"]
        tears = ramp(tree, strands, .49, .65, (0,)*3, (1,)*3)
        transparent = calc(tree, "MAXIMUM", transparent, calc(tree, "MULTIPLY", tip, tears))
        transparent = calc(tree,"MULTIPLY",transparent,calc(tree,"SUBTRACT",1,boundary))
        hanging = node(tree,"Attribute",attribute_name="hanging").outputs["Fac"]
        gaps = ramp(tree,strands,.51,.69,(0,)*3,(.91,)*3)
        transparent = calc(tree,"MAXIMUM",transparent,calc(tree,"MULTIPLY",hanging,gaps))
        foam_tint = node(tree,"MixRGB")
        plug(tree,boundary,foam_tint.inputs[0])
        foam_tint.inputs[1].default_value = (.91,.95,.98,1)
        foam_tint.inputs[2].default_value = (.78,1,.94,1)
        plug(tree,foam_tint.outputs[0],pigment.inputs[2])
    shadow = node(tree, "LightPath").outputs["Is Shadow Ray"]
    # Keep a continuous interface underneath the foam. A cutout here
    # exposes the absorbing back wall through a nearly horizontal ray.
    cutout = ramp(tree, height.outputs[2], 2.16, 2.55, (0,)*3, (1,)*3)
    plug(tree, calc(tree, "MAXIMUM", shadow, calc(tree, "MULTIPLY", transparent, cutout)), fade.inputs[0])
    # Approximate single-scattered skylight without sampling another
    # volume closure along every refracted path. Keep the pocket dark.
    glow = node(tree, "Emission")
    return_color = node(tree, "MixRGB")
    # Reflected sky between trough ripples, excluded from the steep wall.
    upward = ramp(tree, normal.outputs[2], .34, .87, (0,)*3, (1,)*3)
    # Scattered return persists in the steep sides of the little pits.
    shallow = ramp(tree, height.outputs[2], 2.38, 2.72, (.91,)*3, (0,)*3)
    sky_fill = calc(tree, "MAXIMUM", shallow, calc(tree, "MULTIPLY", upward, floor))
    plug(tree, sky_fill, return_color.inputs[0])
    plug(tree, ramp(tree, height.outputs[2], 2.85, 4.12,
                    (.0003,.0015,.003), (.004,.14,.132)), return_color.inputs[1])
    plug(tree, ramp(tree, small, .28, .74, (.003,.018,.028), (.022,.091,.109)), return_color.inputs[2])
    reflected = node(tree, "MixRGB")
    plug(tree, calc(tree, "MULTIPLY", upward, calc(tree, "MULTIPLY", spreading if particle_body else wash, .19)), reflected.inputs[0])
    plug(tree, return_color.outputs[0], reflected.inputs[1])
    reflected.inputs[2].default_value = (.49,.65,.76,1)
    plug(tree, reflected.outputs[0], glow.inputs[0])
    lines = ramp(tree, ribs, .70, .83, (0,)*3, (1,)*3)
    grain = calc(tree, "ADD", .84, calc(tree, "MULTIPLY", lines, .56))
    # Return a small amount of transmitted light at the feathered edge.
    glow_gain = calc(tree, "ADD", grain, calc(tree, "MULTIPLY", fringe, .74))
    plug(tree, calc(tree, "MULTIPLY", glow_gain, calc(tree, "SUBTRACT", 1, white)), glow.inputs["Strength"])
    lit = node(tree, "AddShader")
    plug(tree, mix.outputs[0], lit.inputs[0])
    plug(tree, glow.outputs[0], lit.inputs[1])
    plug(tree, lit.outputs[0], fade.inputs[1])
    plug(tree, node(tree, "BsdfTransparent").outputs[0], fade.inputs[2])
    plug(tree, fade.outputs[0], out.inputs["Surface"])
    absorption = node(tree, "VolumeAbsorption")
    absorption.inputs["Color"].default_value = (.022,.81,.82,1)
    absorption.inputs["Density"].default_value = .74
    plug(tree, absorption.outputs[0], out.inputs["Volume"])
    return mat


def foam_material():
    mat, tree, out = material("Aerated spray")
    # Broad diffuse and forward scattering from the bubble suspension.
    through = node(tree, "BsdfTranslucent")
    through.inputs[0].default_value = (.99,1,1,1)
    scatter = node(tree, "MixShader")
    scatter.inputs[0].default_value = .39
    plug(tree, diffuse(tree, (.98,1,1,1)), scatter.inputs[1])
    plug(tree, through.outputs[0], scatter.inputs[2])
    fill = node(tree, "Emission")
    fill.inputs[0].default_value = (.62,.91,1,1)
    fill.inputs[1].default_value = .012
    body = node(tree, "AddShader")
    plug(tree, scatter.outputs[0],body.inputs[0])
    plug(tree, fill.outputs[0],body.inputs[1])
    plug(tree, body.outputs[0],out.inputs["Surface"])
    return mat


def droplets(dense=False, only_points=False, fine=False, override=None):
    mat, tree, out = material("Aerated drops")
    droplet = node(tree, "BsdfPrincipled")
    droplet.inputs["Base Color"].default_value = (.86,.95,1,1)
    droplet.inputs["IOR"].default_value = 1.333
    droplet.inputs["Roughness"].default_value = .15
    # Bright refracted sky at normal incidence, cooler reflective rim.
    fresnel = node(tree, "Fresnel")
    fresnel.inputs["IOR"].default_value = 1.333
    plug(tree, ramp(tree, fresnel.outputs[0], .04, .58, (1,.99,.96), (.11,.23,.29)),
         droplet.inputs["Emission Color"])
    droplet.inputs["Emission Strength"].default_value = .018 if particle_body else 1.1
    plug(tree, droplet.outputs[0], out.inputs["Surface"])
    group = bpy.data.node_groups.new("Suspension", "GeometryNodeTree")
    for slot in ("INPUT", "OUTPUT"):
        group.interface.new_socket(name="Geometry", in_out=slot, socket_type="NodeSocketGeometry")
    source = group.nodes.new("NodeGroupInput")
    target = group.nodes.new("NodeGroupOutput")
    points = group.nodes.new("GeometryNodeMeshToPoints")
    size = group.nodes.new("GeometryNodeInputNamedAttribute")
    size.data_type = "FLOAT"
    size.inputs["Name"].default_value = "radius_m"
    assign = group.nodes.new("GeometryNodeSetMaterial")
    assign.inputs["Material"].default_value = override or mat
    group.links.new(source.outputs[0], points.inputs["Mesh"])
    group.links.new(size.outputs["Attribute"], points.inputs["Radius"])
    group.links.new(points.outputs[0], assign.inputs[0])
    if only_points:
        group.links.new(assign.outputs[0], target.inputs[0])
        return mat, group
    # Scatter a second, wider population through a sparse density grid.
    # Limit optical depth per particle so the fringe remains transparent.
    haze, nodes, output_node = material("Airborne mist")
    if particle_body or view == "tube":
        haze.cycles.volume_interpolation = "CUBIC"
    volume = node(nodes, "VolumeScatter")
    density = node(nodes, "Attribute", attribute_name="density").outputs["Fac"]
    if dense:
        # Extinction in inverse metres. The shoulder saturates at optical
        # depth three in ten centimetres, with a steep transition to air.
        core = ramp(nodes, density, .72, 1.12, (0,)*3, (1,)*3)
        extinction = calc(nodes, "MULTIPLY", core, 51)
    else:
        extinction = density
    plug(nodes, extinction, volume.inputs["Density"])
    volume.inputs["Anisotropy"].default_value = .18
    volume.inputs["Color"].default_value = (1,1,1,1) if particle_body else (.99,.99,.99,1)
    plug(nodes, volume.outputs[0], output_node.inputs["Volume"])
    raster = group.nodes.new("GeometryNodePointsToVolume")
    if hasattr(raster, "resolution_mode"):
        raster.resolution_mode = "VOXEL_SIZE"
    else:
        raster.inputs["Resolution Mode"].default_value = "Size"
    raster.inputs["Voxel Size"].default_value = .042
    extent = group.nodes.new("GeometryNodeInputNamedAttribute")
    extent.data_type = "FLOAT"
    extent.inputs["Name"].default_value = "mist_radius"
    group.links.new(extent.outputs["Attribute"], raster.inputs["Radius"])
    raster.inputs["Density"].default_value = .044 if view == "tube" else .135
    coat = group.nodes.new("GeometryNodeSetMaterial")
    coat.inputs["Material"].default_value = haze
    join = group.nodes.new("GeometryNodeJoinGeometry")
    group.links.new(points.outputs[0], raster.inputs["Points"])
    group.links.new(raster.outputs[0], coat.inputs[0])
    group.links.new(coat.outputs[0], join.inputs[0])
    if fine:
        raster.inputs["Voxel Size"].default_value = .055
        raster.inputs["Density"].default_value = .009 if particle_body else .03833
    elif dense:
        raster.inputs["Voxel Size"].default_value = .025
        raster.inputs["Density"].default_value = 1.0
    else:
        group.links.new(assign.outputs[0], join.inputs[0])
    group.links.new(join.outputs[0], target.inputs[0])
    return mat, group


def shoulder_spray(vertices, shift, seed, lateral):
    x,y,z = vertices[:,:3].T
    tip = np.clip((y+1.45)*.84,0,1)*np.clip((x-2.37-shift)*1.6,0,1)
    tip *= np.clip((z-2.52)*2,0,1)*np.clip((4.38-z)*2,0,1)
    if view == "tube":
        # Near curtain, bounded by the front of the air corridor.
        cx,cy,_ = camera.location
        tip = np.clip((x-cx-.32)*3,0,1)*np.clip((z-2.65)*2,0,1)
        tip *= np.clip((y-cy)*3,0,1)*np.clip(cy+4-y,0,1)
    # Follow the forward rim of the suspended sheet in transverse strips.
    # Hash the tank strip, never the transient order of mesh vertices.
    strip = np.floor((y-lateral)*24).astype(np.int32)
    region = (tip>.1)&(vertices[:,5]<.1)
    ids = np.flatnonzero(region)
    if not len(ids):
        return tip,np.empty((0,8),dtype='f')
    order = np.lexsort((-x[ids],strip[ids]))
    rim = ids[order]
    rim = rim[np.r_[True,np.diff(strip[rim])!=0]]
    if view == "tube":
        return tip,jets(vertices,rim,strip,tip,seed,index)
    ids = np.repeat(rim,24)
    phase = strip[ids]*1.772+seed
    age = (np.arange(len(ids))%24+.5)/24
    points = np.zeros((len(ids),8),dtype='f')
    points[:,4:7] = vertices[ids,3:6]
    points[:,6] = np.minimum(points[:,6],-.65)
    t = age*(.068+.029*np.sin(phase))
    points[:,:3] = vertices[ids,:3]+t[:,None]*points[:,4:7]
    points[:,2] -= 4.905*t*t
    points[:,6] -= 9.81*t
    points[:,3] = tip[ids]*(.004+.002*np.cos(phase+age*18))*(1-age**2)
    return tip,points[points[:,2]>2.14]


def curtain(vertices):
    # Estimate front sheet depth from the two leading crossings in each
    # transverse strip. Ignore the distant wall of the hollow.
    result = np.zeros(len(vertices), dtype=np.float32)
    selected = (vertices[:,0]>1)&(vertices[:,2]>2.1)&(vertices[:,5]<-.2)
    x,z,y,_,_,vy = vertices[selected,:6].T
    if not len(x):
        return result
    key = np.floor((z-z.min())*12).astype(np.int32)*256 + np.floor(y*12).astype(np.int32)
    front = np.full(key.max()+1, -np.inf, dtype=np.float32)
    np.maximum.at(front, key, x)
    depth = front[key]-x
    back = np.zeros_like(front)
    np.maximum.at(back, key, np.where(depth<.75, depth, 0))
    result[selected] = (np.clip((.65-back[key])*2,0,1)*np.clip((-vy-.2)/2,0,1)
                        *np.clip((.7-depth)*4,0,1))
    return result


def broken(x, y, z, contact):
    # The moving line of contact separates the spent end from the pocket.
    # Broaden the footprint near impact, taper the airborne fringe above it.
    spent = np.clip((-y-contact+.74)/1.95, 0, 1)
    spent = spent*spent*(3-2*spent)
    landing = np.clip(1-np.abs(x-3.85)/1.7, 0, 1)*np.clip((3.13-z)/.72, 0, 1)
    return np.maximum(spent, landing*np.clip(-y-contact+1.25, 0, 1))


def wash(vertices, mass, cells, scale):
    # Project entrainment near sea level onto the local surface. Spread
    # the footprint towards the beach, then sample upstream of each
    # vertex by its own horizontal flow over the last six frames.
    nx, nz = 20*scale, 12*scale
    height = (cells//nx % (10*scale)+.5)/scale
    footprint = np.zeros(nx*nz, dtype=np.float32)
    np.add.at(footprint, cells%nx+nx*(cells//(nx*10*scale)),
              mass*np.clip((3.1-height)*1.8, 0, 1))
    field = np.clip(footprint.reshape(nz,nx)/36, 0, 1)
    for step in (1, 2, 4, 8, 12):
        field[:,step:] += .74*field[:,:-step]
        field[:, :-step] += .2*field[:,step:]
        field[step:] += .32*field[:-step]
        field[:-step] += .32*field[step:]
    # Blur the spreading front across the last bin boundaries.
    for axis in (0,1):
        rows = np.moveaxis(field, axis, 0)
        rows[1:-1] = .25*(rows[:-2]+2*rows[1:-1]+rows[2:])
    field = 1-np.exp(-field*.41)
    x = (vertices[:,0]+10-.25*vertices[:,3])*scale-.5
    y = (-vertices[:,1]+.25*vertices[:,4])*scale-.5
    active = (x>=0)&(x<nx-1)&(y>=0)&(y<nz-1)&(vertices[:,2]<2.9)
    u,v = x[active],y[active]
    i,j = u.astype(np.int32),v.astype(np.int32)
    u,v = u-i,v-j
    result = np.zeros(len(x), dtype=np.float32)
    result[active] = ((1-v)*((1-u)*field[j,i]+u*field[j,i+1])+
                      v*((1-u)*field[j+1,i]+u*field[j+1,i+1]))
    return result*np.clip((2.9-vertices[:,2])*2,0,1)


def load_impact(index):
    path = Path(os.getenv("WATERY_IMPACT", directory))/f"{index:05}.wwa"
    if not path.exists():
        if "WATERY_IMPACT" in os.environ:
            raise FileNotFoundError(path)
        return None
    with path.open("rb") as stream:
        magic, number, bins, drops, ns, nf, nb, r, limit, seed, ox, oz = struct.unpack("<4s9I2i", stream.read(48))
        if (magic not in (b"WWA1", b"WWA2", b"WWA3", b"WWA4") or number != index or r != meta["r"] or seed != meta["seed"] & 0xffffffff
                or r<=0):
            raise ValueError("Whitewater and liquid frames differ")
        identified = stream.read(4) == b"ID32"
        stream.seek(64)
        shell = magic == b"WWA4"
        swept = shell or magic == b"WWA3"
        stride = 4 if swept else 3 if magic == b"WWA2" else 2
        packed = np.fromfile(stream, "<f4", stride*bins).reshape(bins, stride)
        if swept:
            words = 8 if shell else 7
            data = np.fromfile(stream, "<u2", words*drops).reshape(drops, words)
            spray = np.zeros((drops,8), dtype=np.float32)
            spray[:,0] = data[:,0]/3000-10
            spray[:,1] = -data[:,2].astype(np.float32)/3000
            spray[:,2] = data[:,1]/3000
            spray[:,3] = data[:,3]*1e-6
            spray[:,4:7] = (data[:,[4,6,5]].astype(np.float32)-32768)/512
            spray[:,5] *= -1
            if shell:
                spray[:,7] = data[:,7]/32767-1
            del data
            ids = np.fromfile(stream,"<u4",drops) if identified else None
            if identified and len(ids)!=drops:
                raise ValueError("Incomplete particle labels")
        else:
            spray = np.fromfile(stream, "<f4", 8*drops).reshape(drops, 8)
    return packed,spray,ids if swept else None,ox/r,oz/r,shell,swept,stride,seed,limit


def whitewater(index, vertices, origin, lateral, stretch, contact):
    n = int(index)
    data = load_impact(n)
    if data is None:
        return None
    packed,spray,ids,x0,y0,shell,swept,stride,seed,limit = data
    if n==index:
        if (x0,y0)!=(origin,lateral):
            raise ValueError("Whitewater and liquid origins differ")
    else:
        following = load_impact(n+1)
        if following is None or ids is None or following[2] is None or not shell or not following[5] or following[9]!=limit:
            raise ValueError("Fractional spray needs matching labelled WWA4 exports")
        _,other,labels,x1,y1 = following[:5]
        offset = np.array([x0-origin,lateral-y0,0])
        packed = advect_bins(packed,spray,index-n,offset)
        spray[:,:3] += offset
        other[:,:3] += [x1-origin,lateral-y1,0]
        spray,ids = match(spray,ids,other,labels,index-n)
        del following,other,data
    scale = 20 if swept else 16
    nx, ny, nz = 20*scale, 10*scale, 12*scale
    cells = packed[:,0].view("<i4") if swept else packed[:,0].astype(np.int32)
    mass = packed[:,2] if stride>=3 else np.maximum(0, packed[:,1]-12)*.28
    airborne = packed[:,1] - mass if stride == 2 else packed[:,1]
    if swept and not particle_body:
        # Erode the fringe with the transported scalar, preserving the core.
        mass *= np.clip(.74+packed[:,3]*6.4+mass*.019, .01, 1)
    # Convert the sparse optical mass to a continuous air mask at the
    # actual liquid vertices. Smooth locally without smearing across voids.
    field = np.zeros(nx*ny*nz, dtype=np.float32)
    # Falling, stretched sheets are weak emitters until they strike the
    # trough. Reduce suspension and surface whitening together, keeping
    # compact impact knots intact. Reuse the mask scratch grid.
    film = vertices[(stretch>.15)&(vertices[:,2]>2.75)]
    if len(film):
        x = np.floor((film[:,0]+10)*scale).astype(np.int32)
        y = np.floor(film[:,2]*scale).astype(np.int32)
        z = np.floor(-film[:,1]*scale).astype(np.int32)
        valid = (x>0)&(x<nx-1)&(y>0)&(y<ny-1)&(z>0)&(z<nz-1)
        idx = x[valid]+nx*(y[valid]+ny*z[valid])
        field[idx] = 1
        for axis in range(3):
            rows = np.moveaxis(field.reshape(nz,ny,nx), axis, 0)
            rows[1:-1] = np.maximum(rows[1:-1], .75*np.maximum(rows[:-2], rows[2:]))
        thin = field[cells]*np.clip(1-mass/30, 0, 1)
        mass *= 1-.95*thin
        airborne *= 1-.88*thin
        field.fill(0)
    x = (cells%nx+.5)/scale-10
    y = -(cells//(nx*ny)+.5)/scale
    z = (cells//nx%ny+.5)/scale
    source = broken(x, y, z, contact)
    mass *= source*np.clip((5.65-z)/1.7, 0, 1)
    airborne *= .58*source*np.clip((6.2-z)/2, 0, 1)
    # Retain downward-moving fringe spray across the thin overhang.
    falling = np.clip((-spray[:,6]-1.25)*.66, 0, 1)
    falling *= np.clip((spray[:,2]-2.85)*2, 0, 1)
    spray[:,3] *= np.maximum(broken(*spray[:,:3].T, contact), falling*.6)
    sheet = wash(vertices, mass, cells, scale)
    if view == "headland" and index < 44:
        # Reduce high fog in the already spent end of the opening shot.
        spent = np.clip(-y-contact,0,1)*np.clip(z-2.2,0,1)
        airborne *= 1-.64*spent*min(1,(44-index)/6)
    if particle_body:
        # Keep the wash attached to low water in the spent strip.
        foot = broken(*vertices[:,:3].T, contact)*np.clip((2.68-vertices[:,2])*2,0,1)
        sheet = np.minimum(1, sheet*(1+foot*2.7))
    field[cells] = np.log1p(mass)
    for axis in range(3):
        rows = np.moveaxis(field.reshape(nz,ny,nx), axis, 0)
        rows[1:-1] = .25*(rows[:-2]+2*rows[1:-1]+rows[2:])
    mask = np.zeros(len(vertices), dtype=np.float32)
    for start in range(0,len(vertices),200000):
        pos = vertices[start:start+200000]
        x = (pos[:,0]+10)*scale-.5
        y = pos[:,2]*scale-.5
        z = -pos[:,1]*scale-.5
        valid = (x>=0)&(x<nx-1)&(y>=0)&(y<ny-1)&(z>=0)&(z<nz-1)
        x,y,z = x[valid],y[valid],z[valid]
        base = x.astype(np.int32)+nx*(y.astype(np.int32)+ny*z.astype(np.int32))
        u,v,w = x%1,y%1,z%1
        value = np.zeros(len(base), dtype=np.float32)
        for q in range(8):
            idx = base+(q&1)+nx*((q>>1)&1)+(nx*ny)*(q>>2)
            value += field[idx]*(u if q&1 else 1-u)*(v if q&2 else 1-v)*(w if q&4 else 1-w)
        mask[start:start+len(pos)][valid] = value
    # Resolve the shell at actual parcel positions. Suppress points in
    # the opaque interior and avoid extending the medium across the lip.
    if shell:
        i = np.clip(((spray[:,0]+10)*scale).astype(np.int32), 0, nx-1)
        j = np.clip((spray[:,2]*scale).astype(np.int32), 0, ny-1)
        k = np.clip((-spray[:,1]*scale).astype(np.int32), 0, nz-1)
        local = field[i+nx*(j+ny*k)]
        if not particle_body:
            fringe = np.clip(local*2, 0, 1)*np.clip(2.6-local, 0, 1)
            fringe *= np.clip(.62+spray[:,7]*2.8, 0, 1)
            fringe *= np.clip(spray[:,3]*2600, 0, 1)
            skin = (fringe>.26)&(spray[:,2]>1.8)
    xyz = np.empty((len(cells),3), dtype=np.float32)
    xyz[:,0] = (cells%nx+.5)/scale-10
    xyz[:,1] = -(cells//(nx*ny)+.5)/scale
    xyz[:,2] = (cells//nx%ny+.5)/scale
    distance = np.linalg.norm(xyz-np.asarray(camera.location), axis=1)
    clearance = np.clip((distance-.42)/.88, 0, 1)
    if view == "tube":
        clearance *= .48+.52*np.clip((distance-1.6)/2.8, 0, 1)
        # Break up the coherent rows where the descending plume is
        # viewed tangentially. Use a stable offset per occupied bin.
        right = np.clip((xyz[:,0]-camera.location.x)*1.6,0,1)
        for axis in range(3):
            key = cells.astype(np.uint32)*np.uint32(2654435761)+np.uint32(axis*9137)
            key = (key^(key>>16))*np.uint32(2246822519)
            xyz[:,axis] += right*((key>>8)/16777216-.5)*.032
    layers = []
    body = None
    if particle_body and shell:
        from foam_drops import populate
        body = populate(spray,local,camera.location,seed,int(os.getenv("WATERY_DROPS","8000000")),
                        ids,(origin+3-.355*index,-lateral,0),limit)
        # The mist carries only low frequency depth behind the drops.
        airborne *= .32*np.clip((xyz[:,2]-2.12)*2,0,1)
        airborne += .036*mass
    if shell and (not particle_body or ids is None):
        spray[:,3] *= np.clip((2.55 if particle_body else 1.95)-local, 0, 1)
    for amount, scale, cap, group in ((mass, .036, .081, density_nodes),
                                       (airborne, .033, .086, vapor_nodes)):
        if particle_body and group == density_nodes:
            continue
        size = np.minimum(cap, scale*np.cbrt(amount))*clearance
        if group == vapor_nodes:
            size *= np.clip(.25+amount*.09, .25, 1)
        size *= np.clip((xyz[:,2]-1.56)*3.2, 0, 1)
        keep = size>.017
        centres, radii = xyz[keep], size[keep]
        if shell and group == density_nodes:
            centres = np.concatenate((centres, spray[skin,:3]))
            radii = np.concatenate((radii, .016+.019*fringe[skin]))
        layers.append((centres, radii, group))
    return mask, layers, spray, sheet, body


def read_frame(index):
    with (directory/f"{index:05}.wwf").open("rb") as stream:
        magic, number, nv, nt, npnt, res, origin, lateral = struct.unpack("<4s7i", stream.read(32))
        eye = struct.unpack("<4f", stream.read(16))
        stream.seek(64)
        if magic != b"WWF1" or number != index or res != meta["r"]:
            raise ValueError("Incompatible wave frame")
        vertices = np.fromfile(stream, "<f4", 8*nv).reshape(nv,8)
        triangles = np.fromfile(stream, "<i4", 3*nt).reshape(nt,3)
        spray = np.fromfile(stream, "<f4", 8*npnt).reshape(npnt,8)
    return vertices, triangles, spray, eye, origin/res, lateral/res


def sheet_target(vertices, shift, side):
    # Find the windward, falling layer. Prefer exposed, low-foam
    # triangles near the top of the bore. Use a weighted centroid
    # to avoid cutting between individual fragments as they detach.
    v = vertices[::7]
    band = v[(v[:, 2] > 2.85) & (v[:, 2] < 4.32) & (v[:, 0] > 2.25+shift)
             & (v[:, 0] < 4.1+shift) & (v[:, 5] < -.25)]
    anchor = np.array((3.1+shift, -4.45-side, 3.59))
    if not len(band):
        return anchor
    distance = (band[:, :3]-anchor) / (.63, 1.24, .5)
    weights = np.exp(-np.sum(distance**2, axis=1)) * (1-band[:, 6])**3
    return anchor + np.sum((band[:, :3]-anchor)*weights[:, None], axis=0)/(12+weights.sum())


def landing(vertices):
    # Detect contact from the lower envelope of the falling front in
    # quarter-metre crest strips. Reject isolated falling fragments.
    x, z, y, _, _, vy = vertices[:,:6].T
    falling = (vy < -1.65)&(y>2.2)&(x>2.9)&(x<5.3)&(z<0)&(z>-12)
    low = np.full(48, 4.5)
    np.minimum.at(low, (-4*z[falling]).astype(int), y[falling])
    contact = np.clip((3.08-low)/.45, 0, 1)
    # Integrate from the spent end so a single crossing cannot move
    # the whole front by several metres.
    occupied = np.convolve(np.pad(contact, 2, mode="edge"), [.12,.2,.36,.2,.12], mode="valid")
    return 12-.25*float(np.clip((occupied-.13)/.72, 0, 1).sum())


def place(index, eye, origin, lateral, vertices, triangles):
    shift = .355*index-3-origin
    side = 0 if lateral < 0 else min(4,max(0,2+(52-index)*.12))-lateral
    if view == "headland" and meta.get("track"):
        camera.location, target, _ = track_pose(meta["track"],index,origin,lateral)
        aim(camera,target)
    elif view == "headland":
        t = min(1, max(0, (index-47)/29))
        arc = t*t*(3-2*t)
        camera.location = (6.49+shift-.94*arc, -8.68-side+4.35*arc, 2.67-.32*arc)
        aim(camera, (2.54+shift, -5.39-side+2.6*arc, 3.39+.12*math.sin(math.pi*t)))
    elif view == "tube":
        if meta.get("track"):
            line = track_pose(meta["track"],index,origin,lateral)[2]
            y = float(np.clip(-line-.84,-11.6,-1.2))
            x = corridor(vertices, triangles, 1.78+shift, y, 2.88)
            camera.location = (x,y,2.88)
            aim(camera, camera.location + Vector((1.16,6,.26)))
            return
        camera.location = eye[:3]
        closing = min(1, max(0, (index-58)/10))
        aim(camera, (3.68+shift-.9*closing,-1-side,3.22-.42*closing))
    elif view == "sheet":
        target = sheet_target(vertices, shift, side)
        camera.location = target + (1.81, -1.6, -.68)
        aim(camera, target + (0, 0, .14))
    elif view == "collapse":
        camera.location = (6.05+shift,-5.27-side,2.61)
        aim(camera, (2.9+shift,-6.35-side,3.41))
    else:
        camera.location = (6.18+shift,-5.68-side,2.55)
        aim(camera, (2.65+shift,-7.06-side,3.38))


sys.path.insert(0, str(Path(__file__).resolve().parent))
from transport import material as parcel_chart, jets, opening
from retime import surface, ticks, match, advect_bins
from landing import contacts, crown, footprint, smooth, shot_weights
from hollow import corridor, fair_fringe
if meta.get("track"):
    from foam_drops import track_pose

camera = obj("Rider", bpy.data.cameras.new("Rider"))
scene.camera = camera
camera.data.sensor_fit = "VERTICAL"
camera.data.angle = math.radians(76 if view == "tube" else 48)
camera.data.clip_start = .025
camera.data.clip_end = 2000
if mode == "clay":
    scene.world = bpy.data.worlds.new("Profile background")
    scene.world.color = (.18,.34,.49)
    scene.cycles.max_bounces = 0
    scene.render.use_motion_blur = False
    water, tree, out = material("Profile")
    normal = node(tree, "NewGeometry").outputs["Normal"]
    dot = node(tree, "VectorMath", operation="DOT_PRODUCT")
    plug(tree, normal, dot.inputs[0])
    dot.inputs[1].default_value = (.31, -.38, .86)
    shade = node(tree, "Emission")
    plug(tree, ramp(tree, dot.outputs["Value"], -.45, 1, (.018,)*3, (.54,)*3), shade.inputs[0])
    plug(tree, shade.outputs[0], out.inputs["Surface"])
else:
    lighting()
    scenery()
    foam = foam_material() if particle_body else None
    if particle_body:
        _, foam_nodes = droplets(only_points=True,override=foam)
    water = ocean()
    mist, points = droplets()
    cloud_mat, density_nodes = droplets(dense=True)
    _, vapor_nodes = droplets(fine=True)
    drop_mat, drop_nodes = droplets(only_points=True)

events = {}
if view == "headland" and shot_weights(int(last))[1]>0:
    events = contacts(directory,max(meta["first"],64),int(last))

root = Path(os.getenv("WATERY_PEEL", directory.parent/"peel15"))
for number,time in ticks(int(first),int(last),factor):
    index = int(time) if time.is_integer() else time
    frame = read_frame(index) if time.is_integer() else surface(root,time,meta)
    vertices, triangles, spray, eye, origin, lateral = frame
    del frame
    fair_fringe(vertices, triangles, view, meta["r"])
    place(index, eye, origin, lateral, vertices, triangles)
    if view=="tube" and meta.get("track") and mode=="film":
        # Follow the translating lens during exposure in the current window.
        centre = camera.location.copy()
        step = Vector((.355,-1/meta["track"]["slope"],0))
        for key in (0,1,2):
            camera.location = centre+step*(key-1)
            camera.keyframe_insert(data_path="location",frame=key)
        camera.location = centre
    # Smooth overlap at the boundaries of the preserved middle shot.
    early,late = shot_weights(index) if view == "headland" else (0,0)
    if early:
        stretch = curtain(vertices)
        gate = opening(vertices, triangles, early, stretch)
    liquid = geometry("Wave", vertices[:,:3], triangles, water)
    objects = [liquid]
    contact = landing(vertices)
    if meta.get("track"):
        contact = track_pose(meta["track"],index,origin,lateral)[2]
    print("Landing", contact)
    if mode == "clay":
        impact = None
        spray = spray[:0]
    else:
        if view == "tube" and meta.get("peel"):
            labels = parcel_chart(vertices[:,:3],root,index,meta,origin,lateral)
            attr = liquid.data.attributes.new("parcel","FLOAT_VECTOR","POINT")
            attr.data.foreach_set("vector",labels.ravel())
        if not early:
            stretch = curtain(vertices)
        attribute(liquid.data, "stretch", stretch)
        attribute(liquid.data, "foam", vertices[:,6])
        attribute(liquid.data, "lift", vertices[:,5])
        attribute(liquid.data, "drift", vertices[:,7]-origin)
        attribute(liquid.data, "lateral", np.full(len(vertices),lateral,dtype="f"))
        blur(liquid, vertices[:,:3], vertices[:,3:6]*(1 if view=="tube" else .018/shutter))
        impact = whitewater(index, vertices, origin, lateral, stretch, contact)
    if impact is not None:
        air, layers, spray, sheet, body = impact
        if view in ("headland","tube"):
            tip, fringe = shoulder_spray(vertices,.355*index-3-origin,meta["seed"],lateral)
            attribute(liquid.data, "tip", tip)
            spray = np.concatenate((spray, fringe))
        if early:
            # Taper the boundary of the optical grid instead of exposing
            # zero-valued guard cells through a fully transparent cutout.
            edge = np.clip((vertices[:,1]+12)*1.3,0,1)
            # A logarithmic mass can exceed one. Multiplying it by a
            # fade alone still saturates the white and transparency ramps.
            air += gate*(.42*edge*np.tanh(air)-air)
            sheet *= 1-gate*(1-.55*edge)
            soften = smooth((index-33)/1.5)*smooth((38-index)/1.5)
            attribute(liquid.data,"soft_face",.19*soften*smooth((vertices[:,2]-2.65)*3))
            attribute(liquid.data,"shoulder_blend",gate)
        if late:
            front = late*footprint(vertices,events,index,origin,lateral)
            x,y,z = vertices[:,:3].T
            curtain_mask = late*smooth((3.45-z)*2)*smooth((z-2.03)*4)*smooth((x-1.6)*2)
            curtain_mask *= smooth((5.5-x)*2)*smooth(4-abs(y+contact))
            air *= 1-curtain_mask
            # Keep the upwash below the descending sheet.
            retain = smooth((index-70)/1.5)*smooth((75-index)/1.5)
            attribute(liquid.data,"veins",retain*curtain_mask)
            curtain_mask *= 1-retain*(1-smooth((z-2.36)*3))
            sheet = np.maximum(sheet*(1-.89*curtain_mask),front)
            attribute(liquid.data,"impact_front",front)
            attribute(liquid.data,"closing",curtain_mask)
            hanging = curtain_mask*smooth((index-76)/1.5)*smooth((-vertices[:,5]-.45)/1.4)
            hanging *= smooth((z-2.27)*3)*(1-front)*smooth(y+contact+1)
            attribute(liquid.data,"hanging",hanging)
            drops, labels = crown(events,index,origin,lateral,meta["seed"])
            if len(drops):
                drops[:,3] *= late
                shower = geometry("Landing",drops[:,:3],None,foam)
                attribute(shower.data,"radius_m",drops[:,3])
                blur(shower,drops[:,:3],drops[:,4:7]*2.6)
                shower.modifiers.new("Jets","NODES").node_group = foam_nodes
                objects.append(shower)
                veil = drops[(labels%11==0)&(drops[:,2]>2.52)]
                layers.append((veil[:,:3],np.minimum(.059,veil[:,3]*6),vapor_nodes))
        impact = True
        attribute(liquid.data, "wash", sheet)
        attribute(liquid.data, "air", air)
        for xyz, radius, group in layers:
            if not len(xyz):
                continue
            fog = geometry("Impact", xyz, None, cloud_mat)
            attribute(fog.data, "mist_radius", radius)
            fog.modifiers.new("Optical mass", "NODES").node_group = group
            objects.append(fog)
    if len(spray):
        spray = spray[np.isfinite(spray).all(axis=1) & (spray[:,3] > 0)]
        fade = np.clip(spray[:,3]/.00032, 0, 1)
        spray[:,3] = np.clip(.00115+spray[:,3]*.54, .0015, .0075)*fade
        distance = np.linalg.norm(spray[:,:3]-np.array(camera.location), axis=1)
        near = .55 if view == "tube" else .42
        # Limit the solid angle of drops grazing the lens.
        spray[:,3] = np.minimum(spray[:,3], distance*(.0017 if view == "tube" else .00078))
        spray[:,3] *= np.clip((distance-near)*.92, 0, 1)
        spray = spray[distance > near]
    if len(spray):
        print("Visible drops", len(spray))
        cloud = geometry("Spray", spray[:,:3], None, drop_mat if impact is not None else mist)
        attribute(cloud.data, "radius_m", spray[:,3])
        # Kernel volume scales with projected drop area. Large surface
        # foam particles contribute less airborne mist than ejecta.
        radius = np.minimum(.112, .091*(spray[:,3]/.0016)**(2/3))
        attribute(cloud.data, "mist_radius", radius*np.where(spray[:,7] == 1, .41, 1))
        blur(cloud, spray[:,:3], spray[:,4:7])
        cloud.modifiers.new("Suspension", "NODES").node_group = drop_nodes if impact is not None else points
        objects.append(cloud)
    if impact is not None and body is not None and len(body):
        print("Body drops",len(body),flush=True)
        foam_cloud = geometry("Foam drops", body[:,:3], None, foam)
        attribute(foam_cloud.data, "radius_m", body[:,3])
        blur(foam_cloud, body[:,:3], body[:,4:7])
        foam_cloud.modifiers.new("Sphere points", "NODES").node_group = foam_nodes
        objects.append(foam_cloud)
        del body
    scene.frame_set(1)
    scene.render.filepath = str((output/f"{number:05}.png").resolve())
    bpy.ops.render.render(write_still=True)
    for ob in objects:
        mesh = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.meshes.remove(mesh)
    for action in list(bpy.data.actions):
        if not action.users:
            bpy.data.actions.remove(action)
    print("Rendered", index, flush=True)
