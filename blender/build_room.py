"""Builds frontend/public/models/room.glb, and room-lamp-off.webp (its atlas baked with the lamp off), from blender/room.json.

Run: blender -b -P blender/build_room.py -- [--no-bake] [--preview] [--samples N] [--cpu]
"""
import hashlib
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True  # no __pycache__ next to shapes.py
sys.path.insert(0, HERE)
import shapes  # noqa: E402

ROOT = os.path.dirname(HERE)
SPEC = os.path.join(HERE, "room.json")
OUT_GLB = os.path.join(ROOT, "frontend", "public", "models", "room.glb")
OUT_DIR = os.path.join(HERE, "out")
ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

GLOW_PREFIX = "glow_"
# roughness, metallic per room.ts material (matches the old MATERIAL table)
SURFACE = {
    "paint": (0.92, 0.0),
    "wood": (0.72, 0.0),
    "fabric": (1.0, 0.0),
    "plastic": (0.42, 0.0),
    "metal": (0.32, 0.85),
    "glass": (0.05, 0.3),
    "ceramic": (0.22, 0.0),
}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(hex_):
    h = hex_.lstrip("#")
    return tuple(srgb_to_linear(int(h[i : i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


def material(b):
    hex_ = b["color"].lstrip("#").lower()
    name = f"{GLOW_PREFIX}{hex_}" if b.get("glow") else f"{b.get('mat', 'paint')}_{hex_}"
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = rgb(b["color"])
    if b.get("glow"):
        p.inputs["Emission Color"].default_value = rgb(b["color"])
        p.inputs["Emission Strength"].default_value = 1.0
    else:
        rough, metal = SURFACE[b.get("mat", "paint")]
        p.inputs["Roughness"].default_value = rough
        p.inputs["Metallic"].default_value = metal
    return m


def same_box(a, b):
    return a["position"] == b["position"] and a["size"] == b["size"]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def build(spec):
    anchors = spec["anchors"]
    named = {"monitor_screen": anchors["monitorScreen"], "phone_screen": anchors["phoneScreen"]}
    pivots = {"contact": anchors["phoneBody"]["position"], "badge": anchors["badge"]["position"], "pc_door": anchors["pcHinge"],
              "book_left": anchors["bookHinge"], "book_right": anchors["bookHinge"]}
    for group, boxes in spec["groups"].items():
        root = bpy.data.objects.new(group, None)
        bpy.context.scene.collection.objects.link(root)
        if group in pivots:
            root.location = shapes.to_bl(pivots[group])
        for i, b in enumerate(boxes):
            name = next((n for n, a in named.items() if same_box(a, b)), f"{group}_{i}")
            obj = shapes.build(name, b)
            obj.data.materials.append(material(b))
            obj.parent = root
            obj.location = obj.location - root.location
    decor = bpy.data.objects["decor"]
    # frontend/lib/room-glb.test.ts compares this with the committed room.json, so a stale GLB fails the tests.
    with open(SPEC, "rb") as f:
        decor["room_json_sha256"] = hashlib.sha256(f.read()).hexdigest()
    stack = bpy.data.objects["stack"]
    for obj, color, mat in shapes.pc_cables():
        obj.data.materials.append(material({"color": color, "mat": mat}))
        obj.parent = stack
    for make in shapes.PERSONAL_PROPS:
        for obj, color, mat in make():
            obj.data.materials.append(material({"color": color, "mat": mat}))
            obj.parent = decor


def pc_lights():
    """Lights the inside of the PC. Both face into the casing, so what reaches the room is only bounce."""
    strip = light("pc_strip", "AREA", [3.32, 1.9, 0.775], "#d9ccff", 4, size=0.5)
    look_at(strip, [3.27, 1.3, 0.775])
    fill = light("pc_fill", "AREA", [3.45, 1.6, 0.775], "#fff0dc", 1.6, size=0.6)
    look_at(fill, [3.09, 1.5, 0.775])


BAKE_SIZE = 4096
BAKE_MARGIN = 16
SCREENS = {"monitor_screen", "phone_screen"}


def is_glow(obj):
    return any(m and m.name.startswith(GLOW_PREFIX) for m in obj.data.materials)


def join(objs, name, tag=False):
    """Merges meshes into one new world-space object (bpy.ops.object.join silently no-ops headless).
    With tag, faces get an int attribute `grp` = index of their source object."""
    if not objs:
        return None
    bm = bmesh.new()
    mats = []
    for idx, o in enumerate(objs):
        me = o.data.copy()
        me.transform(o.matrix_world)
        slot = [mats.index(m) if m in mats else (mats.append(m) or len(mats) - 1) for m in me.materials]
        for poly in me.polygons:
            poly.material_index = slot[poly.material_index] if slot else 0
        if tag:
            me.attributes.new("grp", "INT", "FACE").data.foreach_set("value", [idx] * len(me.polygons))
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    for o in objs:
        bpy.data.objects.remove(o)
    out = bpy.data.meshes.new(name)
    bm.to_mesh(out)
    bm.free()
    for m in mats:
        out.materials.append(m)
    obj = bpy.data.objects.new(name, out)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def attach(obj, root):
    """Parents a world-space object to an empty without moving it (the empty has translation only)."""
    obj.parent = root
    obj.location = -root.location


def merge_groups():
    """One baked mesh and one glow mesh per group (screens stay separate): few draw calls, per-object hover still works."""
    baked = []
    for root in [o for o in bpy.data.objects if o.type == "EMPTY"]:
        kids = [c for c in root.children if c.type == "MESH" and c.name not in SCREENS]
        glows, solids = [c for c in kids if is_glow(c)], [c for c in kids if not is_glow(c)]
        glow = join(glows, f"{root.name}_glow")
        if glow:
            glow.visible_shadow = False  # window glass lets the moon in; LEDs cast nothing
            attach(glow, root)
        solid = join(solids, f"{root.name}_baked")
        if solid:
            attach(solid, root)
            baked.append(solid)
    return baked


def use_gpu():
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            devices = [d for d in prefs.devices if d.type == kind]
            if devices:
                for d in devices:
                    d.use = True
                bpy.context.scene.cycles.device = "GPU"
                print(f"cycles: {kind}")
                return
        except TypeError:
            continue
    print("cycles: CPU")


def combine(solids):
    """Joins every baked mesh into one world-space object with faces tagged by group, so one unwrap/bake covers the room."""
    names = [o.name for o in solids]
    room = join(list(solids), "bake_all", tag=True)
    while room.data.uv_layers:
        room.data.uv_layers.remove(room.data.uv_layers[0])
    room.data.uv_layers.new(name="bake")
    return room, names


def unwrap(obj):
    view = bpy.context.view_layer
    for o in bpy.context.scene.objects:
        o.select_set(o == obj)
    view.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    # Smart project packs at one texel density by itself. Headless, a separate pack_islands shrinks the
    # layout to ~7% of the atlas, and a large island_margin (applied per island, thousands of them) does too.
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.001, margin_method="FRACTION", scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def split(obj, names):
    """Separates the baked room back into one `<group>_baked` mesh per group, parented to its empty."""
    view = bpy.context.view_layer
    for idx, name in enumerate(names):
        if idx == len(names) - 1:
            part = obj
        else:
            before = set(bpy.data.objects)
            for o in bpy.context.scene.objects:
                o.select_set(o == obj)
            view.objects.active = obj
            bpy.ops.object.mode_set(mode="EDIT")
            bm = bmesh.from_edit_mesh(obj.data)
            layer = bm.faces.layers.int["grp"]
            for e in bm.edges:
                e.select = False
            for v in bm.verts:
                v.select = False
            for f in bm.faces:
                f.select = f[layer] == idx
            bm.select_flush_mode()
            bmesh.update_edit_mesh(obj.data)
            bpy.ops.mesh.separate(type="SELECTED")
            bpy.ops.object.mode_set(mode="OBJECT")
            part = next(o for o in bpy.data.objects if o not in before)
        part.name = part.data.name = name
        part.data.attributes.remove(part.data.attributes["grp"])
        attach(part, bpy.data.objects[name.removesuffix("_baked")])


def denoise(image, size=BAKE_SIZE, name="bake.png"):
    """Runs the baked atlas through the compositor Denoise node in an empty scene."""
    main = bpy.context.window.scene if bpy.context.window else bpy.context.scene
    tmp = bpy.data.scenes.new("denoise")
    tmp.render.resolution_x = tmp.render.resolution_y = size
    tmp.render.resolution_percentage = 100
    tmp.render.engine = "BLENDER_EEVEE_NEXT"
    tmp.view_settings.view_transform = "Standard"
    tmp.use_nodes = True
    nt = tmp.node_tree
    nt.nodes.clear()
    src = nt.nodes.new("CompositorNodeImage")
    src.image = image
    dn = nt.nodes.new("CompositorNodeDenoise")
    out = nt.nodes.new("CompositorNodeComposite")
    nt.links.new(src.outputs["Image"], dn.inputs["Image"])
    nt.links.new(dn.outputs["Image"], out.inputs["Image"])
    path = os.path.join(OUT_DIR, name)
    tmp.render.filepath = path
    tmp.render.image_settings.file_format = "PNG"
    with bpy.context.temp_override(scene=tmp):
        bpy.ops.render.render(write_still=True, scene=tmp.name)
    bpy.data.scenes.remove(tmp)
    clean = bpy.data.images.load(path)
    clean.name = "room_bake"
    return clean


# As LAMP_SHADE and ROOM_LAMP_OFF in frontend/lib/room.ts.
LAMP_SHADE = "ffcf7a"
OUT_LAMP_OFF = os.path.join(os.path.dirname(OUT_GLB), "room-lamp-off.webp")


LAMP_ENERGY = 200


def set_lamp(on):
    """Switches the desk lamp: the bulb, and the glow of its shade (which the GLB keeps as its unlit colour)."""
    bpy.data.objects["lamp_bulb"].data.energy = LAMP_ENERGY if on else 0
    shade = bpy.data.materials[GLOW_PREFIX + LAMP_SHADE]
    shade.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.0 if on else 0


def save_webp(image, path):
    image.size[0]  # a loaded image reads its file lazily: from the new path, once that is set
    image.filepath_raw = path
    image.file_format = "WEBP"
    image.save(quality=85)
    print(f"wrote {path} ({os.path.getsize(path)} bytes)")


def bake_pass(objs, name, size, samples, **bake_args):
    """Bakes `objs` into one new image through their active image node, and returns it denoised."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    if "--cpu" not in ARGS:
        use_gpu()
    scene.cycles.samples = samples
    image = bpy.data.images.new(f"{name}_raw", size, size)
    for m in {m for o in objs for m in o.data.materials}:
        node = m.node_tree.nodes.active
        if not (node and node.bl_idname == "ShaderNodeTexImage"):
            node = m.node_tree.nodes.new("ShaderNodeTexImage")
            m.node_tree.nodes.active = node
        node.image = image
    view = bpy.context.view_layer
    for o in scene.objects:
        o.select_set(o in objs)
    view.objects.active = objs[0]
    bpy.ops.object.bake(type="COMBINED", **bake_args)
    os.makedirs(OUT_DIR, exist_ok=True)
    image.filepath_raw = os.path.join(OUT_DIR, f"{name}_raw.png")
    image.file_format = "PNG"
    image.save()
    px = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(px)
    rgb_px = px.reshape(-1, 4)[:, :3]
    print(f"{name} raw: max={rgb_px.max():.3f} mean={rgb_px.mean():.4f} lit={(rgb_px.max(axis=1) > 0.001).mean():.3f}")
    return denoise(image, size, f"{name}.png")


def bake(objs):
    samples = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 128
    # Baked per object: clearing would wipe the previous ones.
    args = {"margin": BAKE_MARGIN, "margin_type": "EXTEND", "use_clear": False}
    clean = bake_pass(objs, "bake", BAKE_SIZE, samples, **args)
    set_lamp(False)
    save_webp(bake_pass(objs, "bake_lamp_off", BAKE_SIZE, samples, **args), OUT_LAMP_OFF)
    set_lamp(True)
    mat = bpy.data.materials.new("room_bake")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = clean
    p = nodes["Principled BSDF"]
    mat.node_tree.links.new(tex.outputs["Color"], p.inputs["Base Color"])
    # Unlit look for the preview (lights are removed after the bake); three.js swaps in MeshBasicMaterial anyway.
    mat.node_tree.links.new(tex.outputs["Color"], p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value = 1.0
    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(mat)
    for l in [o for o in bpy.data.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(l)
    bpy.context.scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0


def export():
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_draco_mesh_compression_enable=True,
        export_image_format="WEBP",
        export_image_quality=85,
        export_cameras=False,
        export_lights=False,
        export_extras=True,
    )
    print(f"wrote {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")


def light(name, kind, at, color, energy, **props):
    data = bpy.data.lights.new(name, kind)
    data.color = rgb(color)[:3]
    data.energy = energy
    for k, v in props.items():
        setattr(data, k, v)
    obj = bpy.data.objects.new(name, data)
    obj.location = shapes.to_bl(at)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def look_at(obj, target):
    direction = shapes.to_bl(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def lights():
    """Warm lamp is the key; cool moonlight from the window; very dark purple world."""
    lamp = light("lamp_bulb", "POINT", [1.07, 1.6, 0.57], "#ffb86b", LAMP_ENERGY, shadow_soft_size=0.06)
    moon = light("moon", "SUN", [2.2, 6, -4], "#8fa3d9", 1.5, angle=0.2)
    look_at(moon, [3, 0, 3])
    fill = light("monitor_fill", "AREA", [2.2, 1.7, 1.0], "#6f8fd6", 8, size=1.0)
    look_at(fill, [2.2, 1.0, 3])
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = rgb("#2a2238")
    bg.inputs["Strength"].default_value = 1.8
    bpy.context.scene.world = world
    return lamp, moon, fill


def color_management():
    vs = bpy.context.scene.view_settings
    vs.view_transform = "Standard"
    vs.look = "None"


def preview():
    """Renders the OVERVIEW camera (room.ts) to blender/out/preview.png."""
    scene = bpy.context.scene
    cam = bpy.data.objects.new("preview_cam", bpy.data.cameras.new("preview_cam"))
    scene.collection.objects.link(cam)
    cam.location = shapes.to_bl([13, 9.5, 13])
    look_at(cam, [3, 1.2, 3])
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle_y = 0.6108652  # 35 deg, three.js fov is vertical
    scene.camera = cam
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
    os.makedirs(OUT_DIR, exist_ok=True)
    scene.render.filepath = os.path.join(OUT_DIR, "preview.png")
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)


# As PC_CENTER, PC_YAW and PC_GROUND (x0, z0, x1, z1) in frontend/lib/room.ts.
PC_CENTER = (3.26, 1.53, 0.775)
PC_YAW = -math.pi / 12
PC_GROUND = (2.6, 0.22, 3.58, 1.38)
PC_GROUND_SIZE = 1024


def bake_pc_ground(spec):
    """Bakes the desk around the PC as it looks with the PC turned (open), to frontend/public/models/pc-ground.webp
    (and pc-ground-lamp-off.webp):
    room.glb has the PC's shadow only where it stands closed. Run with `-- --pc-ground` after changing the PC or the desk."""
    pivot = Matrix.Translation(shapes.to_bl(PC_CENTER))
    spin = pivot @ Matrix.Rotation(PC_YAW, 4, "Z") @ pivot.inverted()
    for name in ["stack", "pc_strip", "pc_fill", *(g for g in spec["groups"] if g.startswith("pc_"))]:
        obj = bpy.data.objects[name]
        obj.matrix_world = spin @ obj.matrix_world
    x0, z0, x1, z1 = PC_GROUND
    me = bpy.data.meshes.new("pc_ground")
    me.from_pydata([shapes.to_bl((x, 1.1205, z)) for x, z in ((x0, z1), (x1, z1), (x1, z0), (x0, z0))], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name="bake").data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    ground = bpy.data.objects.new("pc_ground", me)
    bpy.context.scene.collection.objects.link(ground)
    m = material({"color": "#a9744f", "mat": "wood"}).copy()
    me.materials.append(m)
    out = os.path.dirname(OUT_GLB)
    save_webp(bake_pass([ground], "pc-ground", PC_GROUND_SIZE, 256, margin=0), os.path.join(out, "pc-ground.webp"))
    set_lamp(False)
    save_webp(bake_pass([ground], "pc-ground-lamp-off", PC_GROUND_SIZE, 256, margin=0), os.path.join(out, "pc-ground-lamp-off.webp"))


def main():
    with open(SPEC, encoding="utf-8") as f:
        spec = json.load(f)
    clear_scene()
    color_management()
    build(spec)
    lights()
    pc_lights()
    baked = merge_groups()
    # These get picked up or swung aside: baked in, their shadow and bounce would stay behind.
    lifted = [o for name in ("contact", "badge", "book_left", "book_right", "pc_door") for o in bpy.data.objects[name].children]
    for o in lifted:
        o.hide_render = True
    if "--pc-ground" in ARGS:
        bpy.context.view_layer.update()
        bake_pc_ground(spec)
        return
    if "--no-bake" not in ARGS:
        room, names = combine(baked)
        unwrap(room)
        bake([room])
        split(room, names)
    for o in lifted:
        o.hide_render = False
    if "--preview" in ARGS:
        preview()
    export()


main()
