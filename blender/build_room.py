"""Builds frontend/public/models/room.glb from blender/room.json.

Run: blender -b -P blender/build_room.py -- [--no-bake] [--preview]
"""
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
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
    for group, boxes in spec["groups"].items():
        root = bpy.data.objects.new(group, None)
        bpy.context.scene.collection.objects.link(root)
        if group == "contact":
            root.location = shapes.to_bl(anchors["phoneBody"]["position"])
        for i, b in enumerate(boxes):
            name = next((n for n, a in named.items() if same_box(a, b)), f"{group}_{i}")
            obj = shapes.build(name, b)
            obj.data.materials.append(material(b))
            obj.parent = root
            obj.location = obj.location - root.location
    decor = bpy.data.objects["decor"]
    for make in shapes.PERSONAL_PROPS:
        for obj, color, mat in make():
            obj.data.materials.append(material({"color": color, "mat": mat}))
            obj.parent = decor


def export():
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_draco_mesh_compression_enable=True,
        export_image_format="WEBP",
        export_cameras=False,
        export_lights=False,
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
    lamp = light("lamp", "POINT", [1.07, 1.6, 0.57], "#ffb86b", 150, shadow_soft_size=0.06)
    moon = light("moon", "SUN", [2.2, 6, -4], "#8fa3d9", 1.5, angle=0.2)
    look_at(moon, [3, 0, 3])
    fill = light("monitor_fill", "AREA", [2.2, 1.7, 1.0], "#6f8fd6", 8, size=1.0)
    look_at(fill, [2.2, 1.0, 3])
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = rgb("#2a2238")
    bg.inputs["Strength"].default_value = 1.0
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


def main():
    with open(SPEC, encoding="utf-8") as f:
        spec = json.load(f)
    clear_scene()
    color_management()
    build(spec)
    lights()
    if "--preview" in ARGS:
        preview()
    export()


main()
