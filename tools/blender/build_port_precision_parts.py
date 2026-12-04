"""
Blender 4.2 程序化硬表面精密建模 + Cycles Trim Sheet UV 映射：
生成零破面、真镂空、带 4 通道 PBR 法线/AO/粗糙度/金属度/自发光贴图的：
  1) assets/combat/port-dock-arm.glb   （主轴沿 Blender Y）
  2) assets/combat/port-bearing-hub.glb（主轴沿 Blender X）
"""
import bpy
import bmesh
import math
import os
import sys
import json
import hashlib
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from kitbash_scifi import (
    clear_scene,
    add_box_bm,
    add_strut_bm,
    export_glb,
)
from trimsheet_material import make_trimsheet_material, merge_strip_bms

FORGE_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "precision_forge"))
if FORGE_DIR not in sys.path:
    sys.path.insert(0, FORGE_DIR)
from cad_kernel import adaptive_segments  # noqa: E402


def basis_euler(x_dir, y_dir, z_dir):
    m = Matrix((
        (x_dir.x, y_dir.x, z_dir.x),
        (x_dir.y, y_dir.y, z_dir.y),
        (x_dir.z, y_dir.z, z_dir.z),
    ))
    return m.to_euler("XYZ")


def add_truss_segment(bm, p0, p1, w, d, bays=8, thick=0.010):
    a, b = Vector(p0), Vector(p1)
    dv = b - a
    if dv.length < 1e-4:
        return
    dn = dv.normalized()
    ref = Vector((0, 0, 1)) if abs(dn.z) < 0.9 else Vector((1, 0, 0))
    u = dn.cross(ref).normalized() * (w * 0.5)
    v = u.cross(dn).normalized() * (d * 0.5)
    for su in (-1, 1):
        for sv in (-1, 1):
            off = u * su + v * sv
            add_strut_bm(bm, a + off, b + off, thickness=thick)
    for i in range(bays):
        q0 = a.lerp(b, i / bays)
        q1 = a.lerp(b, (i + 1) / bays)
        add_strut_bm(bm, q0 + u + v, q0 - u + v, thickness=thick * 0.72)
        add_strut_bm(bm, q0 - u - v, q0 + u - v, thickness=thick * 0.72)
        add_strut_bm(bm, q0 + u + v, q0 + u - v, thickness=thick * 0.72)
        add_strut_bm(bm, q0 - u + v, q0 - u - v, thickness=thick * 0.72)
        add_strut_bm(bm, q0 + u + v, q1 - u + v, thickness=thick * 0.58)
        add_strut_bm(bm, q0 - u - v, q1 + u - v, thickness=thick * 0.58)
        add_strut_bm(bm, q0 + u - v, q1 + u + v, thickness=thick * 0.58)
        add_strut_bm(bm, q0 - u + v, q1 - u - v, thickness=thick * 0.58)


def add_swept_ring(bm, center, ax, u, v, r_in, r_out, half_h, segs=None, chamfer=0.004):
    """CAD chordal-adaptive beveled watertight ring profile."""
    if segs is None:
        segs = adaptive_segments(r_out, chordal_error=0.00025, angular_tol_deg=3.2, min_seg=48, max_seg=128)
    c = Vector(center)
    ch = min(chamfer, abs(r_out - r_in) * 0.22, half_h * 0.35)
    prof = [
        (r_in + ch, -half_h),
        (r_out - ch, -half_h),
        (r_out, -half_h + ch),
        (r_out, half_h - ch),
        (r_out - ch, half_h),
        (r_in + ch, half_h),
        (r_in, half_h - ch),
        (r_in, -half_h + ch),
    ]
    n_p = len(prof)
    rings = []
    for si in range(segs):
        ang = (si / segs) * math.tau
        rad = (u * math.cos(ang) + v * math.sin(ang)).normalized()
        rings.append([bm.verts.new(c + rad * rr + ax * zz) for rr, zz in prof])
    for si in range(segs):
        sn = (si + 1) % segs
        for pi in range(n_p):
            pn = (pi + 1) % n_p
            bm.faces.new((rings[si][pi], rings[sn][pi], rings[sn][pn], rings[si][pn]))


def build_dock_arm(out_path):
    clear_scene()
    trim_mat = make_trimsheet_material("SciFi_TrimSheet_Mat", emit_strength=1.65)
    # Strip mapping: 0=Armor, 1=Louvers, 2=Windows, 3=Flange, 4=Caution, 5=Pipes
    bms = {i: bmesh.new() for i in (0, 1, 2, 3, 4, 5)}

    # 1) Root Anchor Housing (Armor + Louvers + Windows + Caution Rails)
    add_box_bm(bms[0], (0, -0.34, 0), (0.22, 0.22, 0.22))
    add_box_bm(bms[3], (0, -0.35, 0), (0.24, 0.14, 0.24))
    add_box_bm(bms[1], (0, -0.22, 0), (0.18, 0.06, 0.18))
    for sx in (-1, 1):
        for sz in (-1, 1):
            add_box_bm(bms[0], (sx * 0.115, -0.34, sz * 0.115), (0.045, 0.20, 0.045))
            add_box_bm(bms[3], (sx * 0.12, -0.25, sz * 0.12), (0.025, 0.035, 0.025))
            add_box_bm(bms[2], (sx * 0.125, -0.35, sz * 0.07), (0.012, 0.06, 0.018))
        add_box_bm(bms[2], (sx * 0.122, -0.34, 0.0), (0.015, 0.10, 0.08))
        add_strut_bm(bms[4], (sx * 0.132, -0.44, 0.135), (sx * 0.132, -0.24, 0.135), thickness=0.005)
        for py in (-0.43, -0.34, -0.25):
            add_strut_bm(bms[4], (sx * 0.132, py, 0.11), (sx * 0.132, py, 0.135), thickness=0.004)

    # 2) Open-frame 4-chord Spatial Truss Boom + Internal Conduits
    add_truss_segment(bms[0], (0, -0.20, 0), (0, 0.35, 0), w=0.115, d=0.115, bays=8, thick=0.010)
    for sx in (-1, 1):
        add_strut_bm(bms[5], (sx * 0.024, -0.22, -0.020), (sx * 0.024, 0.36, -0.020), thickness=0.011)
        add_strut_bm(bms[5], (sx * 0.024, -0.22, 0.020), (sx * 0.024, 0.36, 0.020), thickness=0.009)
    for bi in range(5):
        by = -0.14 + bi * 0.11
        add_box_bm(bms[3], (0, by, 0), (0.075, 0.014, 0.065))

    # 3) Precision Circular Docking Collar Ring
    ax = Vector((0, 1, 0))
    u = Vector((1, 0, 0))
    v = Vector((0, 0, 1))
    add_box_bm(bms[0], (0, 0.36, 0), (0.16, 0.055, 0.16))
    add_swept_ring(bms[3], (0, 0.425, 0), ax, u, v, 0.088, 0.132, 0.048, segs=32)
    add_swept_ring(bms[0], (0, 0.455, 0), ax, u, v, 0.078, 0.115, 0.022, segs=32)
    add_swept_ring(bms[2], (0, 0.476, 0), ax, u, v, 0.068, 0.082, 0.010, segs=32)

    for i in range(12):
        a = (i / 12.0) * math.tau
        rad = u * math.cos(a) + v * math.sin(a)
        tan = -u * math.sin(a) + v * math.cos(a)
        eul = basis_euler(rad, tan, ax)
        add_box_bm(bms[0], Vector((0, 0.435, 0)) + rad * 0.134, (0.024, 0.022, 0.064), rot_euler=eul)
        if i % 3 == 0:
            add_box_bm(bms[3], Vector((0, 0.455, 0)) + rad * 0.142, (0.016, 0.018, 0.026), rot_euler=eul)

    root = bpy.data.objects.new("PortDockArmRoot", None)
    bpy.context.collection.objects.link(root)
    strip_map = {
        0: (bms[0], 3.2),
        1: (bms[1], 4.5),
        2: (bms[2], 3.8),
        3: (bms[3], 3.6),
        4: (bms[4], 4.0),
        5: (bms[5], 3.4),
    }
    obj = merge_strip_bms(strip_map, "DockArm_TrimMesh", trim_mat, parent=root, edge_split_deg=32)
    export_glb(out_path, draco=True, weld_dist=0.0005, image_format="WEBP")
    return [obj]


def build_bearing_hub(out_path):
    clear_scene()
    trim_mat = make_trimsheet_material("SciFi_TrimSheet_Mat", emit_strength=1.65)
    bms = {i: bmesh.new() for i in (0, 1, 2, 3, 4)}

    ax = Vector((1, 0, 0))
    u = Vector((0, 1, 0))
    v = Vector((0, 0, 1))

    # Stepped concentric bearing drum layers
    add_swept_ring(bms[1], (0.0, 0, 0), ax, u, v, 0.24, 0.36, 0.44, segs=48)
    add_swept_ring(bms[3], (-0.28, 0, 0), ax, u, v, 0.26, 0.40, 0.12, segs=48)
    add_swept_ring(bms[0], (0.0, 0, 0), ax, u, v, 0.34, 0.44, 0.16, segs=48)
    add_swept_ring(bms[3], (0.26, 0, 0), ax, u, v, 0.25, 0.46, 0.14, segs=48)
    add_swept_ring(bms[0], (0.41, 0, 0), ax, u, v, 0.24, 0.41, 0.05, segs=48)

    segs = 24
    for i in range(segs):
        a = (i / segs) * math.tau
        rad = u * math.cos(a) + v * math.sin(a)
        tan = -u * math.sin(a) + v * math.cos(a)
        eul = basis_euler(rad, tan, ax)
        add_box_bm(bms[0], Vector((0.26, 0, 0)) + rad * 0.465, (0.032, 0.095, 0.24), rot_euler=eul)
        add_box_bm(bms[3], Vector((-0.02, 0, 0)) + rad * 0.445, (0.030, 0.092, 0.26), rot_euler=eul)
        if i % 2 == 0:
            add_box_bm(bms[1], Vector((-0.26, 0, 0)) + rad * 0.405, (0.026, 0.032, 0.22), rot_euler=eul)
            add_box_bm(bms[0], Vector((0.0, 0, 0)) + rad * 0.415, (0.045, 0.036, 0.86), rot_euler=eul)
        if i % 5 != 0:
            for xoff in (-0.10, 0.08, 0.26):
                r_win = 0.465 if xoff > 0.2 else 0.445
                add_box_bm(bms[2], Vector((xoff, 0, 0)) + rad * (r_win + 0.002), (0.014, 0.068, 0.055), rot_euler=eul)

    for rx, rr in ((-0.18, 0.435), (0.38, 0.445)):
        add_swept_ring(bms[4], (rx, 0, 0), ax, u, v, rr, rr + 0.008, 0.005, segs=36)

    root = bpy.data.objects.new("PortBearingHubRoot", None)
    bpy.context.collection.objects.link(root)
    strip_map = {
        0: (bms[0], 2.2),
        1: (bms[1], 3.0),
        2: (bms[2], 3.2),
        3: (bms[3], 2.6),
        4: (bms[4], 3.4),
    }
    obj = merge_strip_bms(strip_map, "BearingHub_TrimMesh", trim_mat, parent=root, edge_split_deg=32)
    export_glb(out_path, draco=True, weld_dist=0.0005, image_format="WEBP")
    return [obj]


if __name__ == "__main__":
    out_dir = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "assets", "combat"))
    dock_path = os.path.join(out_dir, "port-dock-arm.glb")
    hub_path = os.path.join(out_dir, "port-bearing-hub.glb")
    dock_objs = build_dock_arm(dock_path)
    hub_objs = build_bearing_hub(hub_path)
    summary = {
        "portDockArm": {
            "path": dock_path,
            "bytes": os.path.getsize(dock_path),
            "sha256": hashlib.sha256(open(dock_path, "rb").read()).hexdigest(),
            "polygons": sum(len(o.data.polygons) for o in dock_objs),
        },
        "portBearingHub": {
            "path": hub_path,
            "bytes": os.path.getsize(hub_path),
            "sha256": hashlib.sha256(open(hub_path, "rb").read()).hexdigest(),
            "polygons": sum(len(o.data.polygons) for o in hub_objs),
        },
    }
    print(json.dumps(summary, indent=2))
