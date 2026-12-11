"""Mesh builders for the room. Input boxes are in three.js space (y up); Blender is z up.

Axis contract: three (x, y, z) -> Blender (x, -z, y); three size (w, h, d) -> Blender dims (w, d, h).
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector


def to_bl(p):
    return Vector((p[0], -p[2], p[1]))


def dims_bl(s):
    return Vector((s[0], s[2], s[1]))


def _finish(name, bm, center, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = center
    bpy.context.scene.collection.objects.link(obj)
    for poly in me.polygons:
        poly.use_smooth = smooth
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


# ---------- organic parts (Box.part) ----------

def _rounded_rect(name, b, axes):
    """Rounded rectangle on two Blender axes, extruded along the third."""
    u, v, w = axes
    d = dims_bl(b["size"])
    r = min(b["radius"], d[u] / 2, d[v] / 2)
    bm = bmesh.new()
    outline = []
    for k, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for i in range(9):
            a = math.pi / 2 * (k + i / 8)
            co = Vector()
            co[u], co[v] = sx * (d[u] / 2 - r) + r * math.cos(a), sy * (d[v] / 2 - r) + r * math.sin(a)
            co[w] = -d[w] / 2
            outline.append(bm.verts.new(co))
    bmesh.ops.remove_doubles(bm, verts=outline, dist=1e-6)
    base = bm.faces.new(bm.verts)
    top = bmesh.ops.extrude_face_region(bm, geom=[base])["geom"]
    up = Vector()
    up[w] = d[w]
    bmesh.ops.translate(bm, vec=up, verts=[g for g in top if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return _finish(name, bm, to_bl(b["position"]))


def slab(name, b):
    """Flat plate with rounded corners seen from above (a phone)."""
    return _rounded_rect(name, b, (0, 1, 2))


def plate(name, b):
    """Upright plate facing +x with rounded corners (an ID card)."""
    return _rounded_rect(name, b, (1, 2, 0))


def fan(name, b):
    """Nine swept blades facing +x."""
    d = dims_bl(b["size"])
    r, t = d.y / 2, d.x / 2
    bm = bmesh.new()
    for k in range(9):
        a = 2 * math.pi * k / 9
        # (angle, radius) around one blade: narrow at the hub, wide and swept forward at the rim.
        edge = [(0, 0.25), (0.3, 0.6), (0.45, 1), (0.95, 1), (0.75, 0.6), (0.5, 0.25)]
        rings = [[bm.verts.new((x, r * rr * math.cos(a + da), r * rr * math.sin(a + da))) for da, rr in edge] for x in (-t, t)]
        bm.faces.new(rings[0])
        bm.faces.new(rings[1])
        for i in range(len(edge)):
            j = (i + 1) % len(edge)
            bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return _finish(name, bm, to_bl(b["position"]))


def _cube(cuts):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=cuts, use_grid_fill=True)
    return bm


def rounded(name, b, radius, segments=4):
    d = dims_bl(b["size"])
    bm = _cube(0)
    _scale(bm, d)
    _bevel(bm, d, width=radius, segments=segments)
    return _finish(name, bm, to_bl(b["position"]), smooth=True)


def pillow(name, b):
    """Puffs in the middle, pinches at the rim, along the box's thinnest axis."""
    d = dims_bl(b["size"])
    thin = min(range(3), key=lambda k: d[k])
    others = [k for k in range(3) if k != thin]
    bm = _cube(8)
    for v in bm.verts:
        edge = max(abs(2 * v.co[k]) for k in others)
        v.co[thin] *= 1 - 0.65 * edge ** 3
    _scale(bm, d)
    return _finish(name, bm, to_bl(b["position"]), smooth=True)


def blanket(name, b):
    d = dims_bl(b["size"])
    if d.y < 0.3:  # the fold along the head end reads as a rolled lip
        return rounded(name, b, radius=0.035, segments=5)
    bm = _cube(12)
    for v in bm.verts:
        if v.co.z > 0:
            v.co.z += 0.18 * math.sin(v.co.x * 9.0 + v.co.y * 4.0) * 0.5 + 0.12 * math.sin(v.co.y * 13.0)
    _scale(bm, d)
    # the long sides droop over the mattress edge
    for v in bm.verts:
        over = max(0.0, abs(v.co.x) - (d.x / 2 - 0.07)) / 0.07
        v.co.z -= 0.16 * over * over
    return _finish(name, bm, to_bl(b["position"]), smooth=True)


def _grid(bm, nu, nv, f):
    """Quad grid; f(u, v) -> Vector with u, v in [0, 1]."""
    rows = [[bm.verts.new(f(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
    faces = []
    for j in range(nv):
        for i in range(nu):
            faces.append(bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i])))
    return faces


def curtain(name, b):
    d = dims_bl(b["size"])
    bm = bmesh.new()
    folds, depth = 3, d.y * 0.35
    faces = _grid(bm, 48, 6, lambda u, v: Vector(((u - 0.5) * d.x, depth * math.sin(u * folds * 2 * math.pi), (v - 0.5) * d.z)))
    bmesh.ops.solidify(bm, geom=faces, thickness=0.012)
    return _finish(name, bm, to_bl(b["position"]), smooth=True)


def shade(name, b):
    d = dims_bl(b["size"])
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=32, radius1=0.5, radius2=0.36, depth=1)
    _scale(bm, d)
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.006)
    return _finish(name, bm, to_bl(b["position"]), smooth=True)


def leaf(name, b):
    """Leaves radiating up and out from the bottom centre of the sphere's bounds, like a potted plant."""
    d = dims_bl(b["size"])
    rnd = random.Random(int(sum(b["position"]) * 1000))
    bm = bmesh.new()
    count = 16 if min(d) > 0.3 else 7
    for i in range(count):
        a = 2 * math.pi * i / count + rnd.uniform(-0.25, 0.25)
        tilt = rnd.uniform(0.25, 1.05)
        length = rnd.uniform(0.7, 1.0)
        m = (
            Matrix.Translation((0, 0, -0.45))
            @ Matrix.Rotation(a, 4, "Z")
            @ Matrix.Rotation(tilt, 4, "Y")
            @ Matrix.Translation((0, 0, 0.42 * length))
            @ Matrix.Diagonal((0.22, 0.05, 0.84 * length, 1))
        )
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.5, matrix=m)
    _scale(bm, d)
    return _finish(name, bm, to_bl(b["position"]), smooth=True)


def rug(name, b):
    d = dims_bl(b["size"])
    bm = _cube(0)
    _scale(bm, d)
    vertical = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-6]
    bmesh.ops.bevel(bm, geom=vertical, offset=0.1, segments=6, affect="EDGES", clamp_overlap=True)
    return _finish(name, bm, to_bl(b["position"]))


PARTS = {
    "mattress": lambda n, b: rounded(n, b, radius=0.05, segments=5),
    "pillow": pillow,
    "blanket": blanket,
    "cushion": pillow,
    "curtain": curtain,
    "shade": shade,
    "leaf": leaf,
    "rug": rug,
    "slab": slab,
    "plate": plate,
    "fan": fan,
}


def build(name, b):
    if b.get("part") in PARTS:
        return PARTS[b["part"]](name, b)
    shape = b.get("shape", "box")
    return {"box": box, "cylinder": cylinder, "sphere": sphere}[shape](name, b)


# ---------- personal props (decor only; edit freely) ----------

def _mesh_from(name, parts, at, smooth=False, rot_x=0.0):
    """parts: [(creator, matrix)] in local metres (Blender axes); placed at three.js point `at`."""
    bm = bmesh.new()
    for make, m in parts:
        make(bm, m)
    if rot_x:
        bmesh.ops.rotate(bm, verts=list(bm.verts), cent=(0, 0, 0), matrix=Matrix.Rotation(rot_x, 3, "X"))
    return _finish(name, bm, to_bl(at), smooth=smooth)


def _cyl(r, depth, segments=24):
    return lambda bm, m: bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r, radius2=r, depth=depth, matrix=m)


def _blk(x, y, z):
    return lambda bm, m: bmesh.ops.create_cube(bm, size=1, matrix=m @ Matrix.Diagonal((x, y, z, 1)))


def _ball(r):
    return lambda bm, m: bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=m)


T = Matrix.Translation
RX90 = Matrix.Rotation(math.pi / 2, 4, "X")
RY90 = Matrix.Rotation(math.pi / 2, 4, "Y")


def guitar():
    """Acoustic guitar leaning on the back wall between desk and bookshelf."""
    body = _mesh_from(
        "prop_guitar_body",
        [(_cyl(0.2, 0.09, 32), T((0, 0, 0.2)) @ RX90), (_cyl(0.15, 0.09, 32), T((0, 0, 0.45)) @ RX90)],
        [4.12, 0, 0.3], smooth=True, rot_x=-0.22,
    )
    hole = _mesh_from("prop_guitar_hole", [(_cyl(0.055, 0.004, 24), T((0, 0.047, 0.33)) @ RX90)], [4.12, 0, 0.3], rot_x=-0.22)
    neck = _mesh_from(
        "prop_guitar_neck",
        [(_blk(0.055, 0.025, 0.5), T((0, 0.02, 0.82))), (_blk(0.08, 0.03, 0.16), T((0, 0.02, 1.13)))],
        [4.12, 0, 0.3], rot_x=-0.22,
    )
    return [(body, "#a8613f", "wood"), (hole, "#1d1d22", "paint"), (neck, "#3a2418", "wood")]


def figurine():
    """Small character figure on the wall shelf, between the books and the succulent."""
    body = _mesh_from("prop_figure_body", [(_cyl(0.03, 0.07, 16), T((0, 0, 0.035)))], [0.17, 2.36, 2.675], smooth=True)
    head = _mesh_from("prop_figure_head", [(_ball(0.035), T((0, 0, 0.1)))], [0.17, 2.36, 2.675], smooth=True)
    return [(body, "#b48cff", "plastic"), (head, "#e0a458", "plastic")]


def band_poster():
    """Gig poster on the back wall, right of the window."""
    at = [4.05, 2.45, 0.012]
    frame = _mesh_from("prop_poster_frame", [(_blk(0.62, 0.02, 0.86), T((0, 0, 0)))], at)
    paper = _mesh_from("prop_poster_print", [(_blk(0.56, 0.004, 0.8), T((0, -0.011, 0)))], at)
    disc = _mesh_from("prop_poster_disc", [(_cyl(0.15, 0.004, 32), T((0, -0.014, 0.1)) @ RX90)], at)
    bar = _mesh_from("prop_poster_title", [(_blk(0.4, 0.004, 0.07), T((0, -0.014, -0.25)))], at)
    return [(frame, "#1c1a22", "wood"), (paper, "#2c2540", "paint"), (disc, "#b5544d", "paint"), (bar, "#e0a458", "paint")]


def headphones():
    """Over-ear headphones standing on the desk, right of the monitor stand."""
    at = [2.73, 1.12, 0.42]
    cups = [(_cyl(0.045, 0.035, 20), T((sx * 0.105, 0, 0.05)) @ RY90) for sx in (-1, 1)]
    arc = []
    for i in range(9):
        a = math.pi * i / 8
        arc.append((_blk(0.03, 0.03, 0.045), T((-0.105 * math.cos(a), 0, 0.05 + 0.1 * math.sin(a))) @ Matrix.Rotation(-a + math.pi / 2, 4, "Y")))
    cups_obj = _mesh_from("prop_headphone_cups", cups, at, smooth=True)
    band = _mesh_from("prop_headphone_band", arc, at)
    return [(cups_obj, "#1d1d22", "plastic"), (band, "#2b2b31", "metal")]


def cable(name, points, radius=0.007):
    """Round cable through three.js points."""
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = radius
    data.bevel_resolution = 2
    spline = data.splines.new("NURBS")
    spline.points.add(len(points) - 1)
    for p, q in zip(spline.points, points):
        p.co = (*to_bl(q), 1)
    spline.use_endpoint_u = True
    spline.order_u = 3
    tmp = bpy.data.objects.new(name + "_curve", data)
    bpy.context.scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    for poly in me.polygons:
        poly.use_smooth = True
    return obj


def cables():
    """Monitor and PC cables dropping behind the desk to the floor."""
    mon = cable("prop_cable_monitor", [[2.2, 1.5, 0.27], [2.2, 1.2, 0.22], [2.25, 1.13, 0.22], [2.3, 0.6, 0.23], [2.5, 0.01, 0.12]])
    pc = cable("prop_cable_pc", [[3.26, 1.4, 0.36], [3.27, 1.2, 0.26], [3.15, 0.5, 0.25], [2.9, 0.01, 0.12]])
    return [(mon, "#141418", "plastic"), (pc, "#141418", "plastic")]


def pc_cables():
    """Inside the PC: cooling tubes to the roof, power cables out of the supply's cover."""
    tubes = [cable(f"pc_tube_{i}", [[3.17, 1.79, 0.67 - o], [3.28, 1.85, 0.66 - o], [3.28, 1.9, 0.56 - o], [3.16, 1.91, 0.52 - o]], radius=0.012) for i, o in enumerate((0, 0.045))]
    board = [cable(f"pc_atx_{i}", [[3.32, 1.33, 1.1 - o], [3.3, 1.46, 1.11 - o], [3.2, 1.6, 1.085 - o / 2], [3.13, 1.61, 1.065]], radius=0.006) for i, o in enumerate((0, 0.018, 0.036))]
    gpu = [cable(f"pc_pcie_{i}", [[3.4, 1.33, 1.02 - o], [3.43, 1.42, 1.03 - o], [3.4, 1.47, 1.0 - o], [3.32, 1.47, 0.97 - o]], radius=0.006) for i, o in enumerate((0, 0.016))]
    return [(t, "#1c1c22", "plastic") for t in tubes] + [(c, "#2b2b31", "fabric") for c in board] + [(c, "#c9784a", "fabric") for c in gpu]


PERSONAL_PROPS = [guitar, figurine, band_poster, headphones, cables]
