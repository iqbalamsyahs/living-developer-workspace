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


def main():
    with open(SPEC, encoding="utf-8") as f:
        spec = json.load(f)
    clear_scene()
    build(spec)
    export()


main()
