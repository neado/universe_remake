"""
PrecisionForge - L4 超高精度几何与防穿模质检门禁
检查项：
  1. 拓扑流形性 (non_manifold_edges, non_manifold_verts, loose_verts)
  2. 退化面检查 (area < 1e-10)
  3. BVH 树跨部件防穿模检测 (interpenetration pairs)
  4. 包围盒、面数、UV 覆盖率统计
用法：
  blender --background --python precision_inspector.py -- <glb_path> [out_json] [tolerances_json]
"""
import json
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    if not args:
        raise SystemExit("Usage: blender -b -P precision_inspector.py -- <glb_path> [out_json] [tolerances_json]")
    glb_path = os.path.abspath(args[0])
    out_json = os.path.abspath(args[1]) if len(args) > 1 else None
    tol_json = os.path.abspath(args[2]) if len(args) > 2 else None
    return glb_path, out_json, tol_json


def inspect_mesh_topology(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    render_verts = len(bm.verts)
    faces_count = len(bm.faces)
    tris = sum(max(1, len(f.verts) - 2) for f in bm.faces)
    has_uv = len(bm.loops.layers.uv) > 0
    degenerate_faces = sum(1 for f in bm.faces if f.calc_area() < 1e-10)

    # glTF 导出会因 UV 岛和硬边拆分渲染顶点，焊合重合顶点后再检验真实几何水密性与流形性
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()

    boundary_edges = sum(1 for e in bm.edges if e.is_boundary)
    non_manifold_edges = sum(1 for e in bm.edges if not e.is_manifold and not e.is_boundary)
    non_manifold_verts = sum(1 for v in bm.verts if not v.is_manifold)
    loose_verts = sum(1 for v in bm.verts if len(v.link_edges) == 0)

    info = {
        "name": obj.name,
        "render_verts": render_verts,
        "welded_verts": len(bm.verts),
        "faces": faces_count,
        "tris": tris,
        "boundary_edges": boundary_edges,
        "non_manifold_edges": non_manifold_edges,
        "non_manifold_verts": non_manifold_verts,
        "loose_verts": loose_verts,
        "degenerate_faces": degenerate_faces,
        "watertight": (boundary_edges == 0 and non_manifold_edges == 0),
        "has_uv": has_uv,
    }
    bm.free()
    return info


def check_interpenetration(mesh_objs):
    """利用 BVHTree 检测不同子部件间的三角面相交（穿模）。"""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bvhs = []
    for obj in mesh_objs:
        # 跳过空网格
        if len(obj.data.polygons) == 0:
            continue
        bvh = BVHTree.FromObject(obj, depsgraph)
        bvhs.append((obj.name, bvh))

    collisions = []
    for i in range(len(bvhs)):
        name_a, bvh_a = bvhs[i]
        for j in range(i + 1, len(bvhs)):
            name_b, bvh_b = bvhs[j]
            pairs = bvh_a.overlap(bvh_b)
            if pairs:
                collisions.append({
                    "part_a": name_a,
                    "part_b": name_b,
                    "overlapping_tri_pairs": len(pairs),
                })
    return collisions


def run_inspection(glb_path: str, tolerances: dict):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    bpy.context.view_layer.update()

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    parts = [inspect_mesh_topology(o) for o in meshes]
    collisions = check_interpenetration(meshes)

    total_tris = sum(p["tris"] for p in parts)
    total_non_manifold = sum(p["non_manifold_edges"] + p["non_manifold_verts"] for p in parts)
    total_boundary = sum(p["boundary_edges"] for p in parts)
    total_degen = sum(p["degenerate_faces"] for p in parts)
    all_have_uv = all(p["has_uv"] for p in parts) if parts else False
    all_watertight = all(p["watertight"] for p in parts) if parts else False

    min_v = Vector((math.inf, math.inf, math.inf))
    max_v = Vector((-math.inf, -math.inf, -math.inf))
    for o in meshes:
        for corner in o.bound_box:
            wc = o.matrix_world @ Vector(corner)
            min_v.x = min(min_v.x, wc.x)
            min_v.y = min(min_v.y, wc.y)
            min_v.z = min(min_v.z, wc.z)
            max_v.x = max(max_v.x, wc.x)
            max_v.y = max(max_v.y, wc.y)
            max_v.z = max(max_v.z, wc.z)

    size = [round(max_v.x - min_v.x, 5), round(max_v.y - min_v.y, 5), round(max_v.z - min_v.z, 5)] if meshes else [0, 0, 0]

    max_nm_tol = tolerances.get("max_non_manifold", 0)
    max_dg_tol = tolerances.get("max_degenerate_faces", 0)
    allow_interpen = tolerances.get("allow_interpenetration", False)

    passed = (
        len(meshes) > 0
        and total_non_manifold <= max_nm_tol
        and total_boundary == 0
        and total_degen <= max_dg_tol
        and all_have_uv
        and (allow_interpen or len(collisions) == 0)
    )

    return {
        "glb": glb_path,
        "file_size_bytes": os.path.getsize(glb_path),
        "verdict": "PASS" if passed else "FAIL",
        "summary": {
            "mesh_count": len(meshes),
            "total_tris": total_tris,
            "bbox_size": size,
            "total_non_manifold": total_non_manifold,
            "total_boundary_edges": total_boundary,
            "total_degenerate_faces": total_degen,
            "all_watertight": all_watertight,
            "all_have_uv": all_have_uv,
            "collision_pairs_count": len(collisions),
        },
        "collisions": collisions,
        "parts": parts,
    }


def main():
    glb_path, out_json, tol_json = parse_args()
    tolerances = {}
    if tol_json and os.path.exists(tol_json):
        with open(tol_json, "r", encoding="utf-8") as f:
            data = json.load(f)
            tolerances = data.get("tolerances", data)

    report = run_inspection(glb_path, tolerances)
    if out_json:
        os.makedirs(os.path.dirname(out_json), exist_ok=True)
        with open(out_json, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2, ensure_ascii=False)
    print(json.dumps(report, indent=2, ensure_ascii=False))
    if report["verdict"] != "PASS":
        sys.exit(2)


if __name__ == "__main__":
    main()
