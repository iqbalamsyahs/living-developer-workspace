"""Mesh builders for the room. Input boxes are in three.js space (y up); Blender is z up.

Axis contract: three (x, y, z) -> Blender (x, -z, y); three size (w, h, d) -> Blender dims (w, d, h).
"""
import bmesh
import bpy
from mathutils import Vector


def to_bl(p):
    return Vector((p[0], -p[2], p[1]))


def dims_bl(s):
    return Vector((s[0], s[2], s[1]))


def _finish(name, bm, center):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = center
    bpy.context.scene.collection.objects.link(obj)
    for poly in me.polygons:
        poly.use_smooth = False
    return obj


def _scale(bm, d):
    for v in bm.verts:
        v.co = Vector((v.co.x * d.x, v.co.y * d.y, v.co.z * d.z))


def _bevel(bm, d, width=0.012, segments=2):
    w = min(width, 0.25 * min(d))
    if w > 1e-5:
        bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=w, segments=segments, affect="EDGES", clamp_overlap=True)


def box(name, b):
    d = dims_bl(b["size"])
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    _scale(bm, d)
    _bevel(bm, d)
    return _finish(name, bm, to_bl(b["position"]))


def cylinder(name, b):
    d = dims_bl(b["size"])
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=0.5, radius2=0.5, depth=1)
    _scale(bm, d)
    _bevel(bm, d, width=0.006, segments=1)
    return _finish(name, bm, to_bl(b["position"]))


def sphere(name, b):
    d = dims_bl(b["size"])
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.5)
    _scale(bm, d)
    return _finish(name, bm, to_bl(b["position"]))


def build(name, b):
    shape = b.get("shape", "box")
    return {"box": box, "cylinder": cylinder, "sphere": sphere}[shape](name, b)
