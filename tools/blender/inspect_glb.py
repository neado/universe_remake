"""
Blender 资产体检脚本：导入指定的 .glb 文件，统计真实包围盒尺寸、中心点、
网格数、顶点数、面数、材质与内嵌纹理分辨率，以及骨骼/动画列表。
用法：
  blender --background --python tools/blender/inspect_glb.py -- <glb_path> [out_json]
"""
import json
import math
import os
import sys
import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv
    if "--" in argv:
        args = argv[argv.index("--") + 1:]
    else:
        args = []
    if not args:
        raise SystemExit("Usage: blender -b -P inspect_glb.py -- <glb_path> [out_json]")
    glb_path = os.path.abspath(args[0])
    out_json = os.path.abspath(args[1]) if len(args) > 1 else None
    return glb_path, out_json


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def inspect_glb(glb_path):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=glb_path)

    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    armatures = [o for o in bpy.data.objects if o.type == 'ARMATURE']

    min_v = Vector((math.inf, math.inf, math.inf))
    max_v = Vector((-math.inf, -math.inf, -math.inf))
    total_verts = 0
    total_faces = 0
    total_tris = 0
    mesh_infos = []

    bpy.context.view_layer.update()
    for obj in meshes:
        mesh = obj.data
        v_count = len(mesh.vertices)
        f_count = len(mesh.polygons)
        t_count = sum(max(1, len(p.vertices) - 2) for p in mesh.polygons)
        total_verts += v_count
        total_faces += f_count
        total_tris += t_count

        mat = obj.matrix_world
        for corner in obj.bound_box:
            wc = mat @ Vector(corner)
            min_v.x = min(min_v.x, wc.x)
            min_v.y = min(min_v.y, wc.y)
            min_v.z = min(min_v.z, wc.z)
            max_v.x = max(max_v.x, wc.x)
            max_v.y = max(max_v.y, wc.y)
            max_v.z = max(max_v.z, wc.z)

        mesh_infos.append({
            "name": obj.name,
            "vertices": v_count,
            "faces": f_count,
            "tris": t_count,
            "uvLayers": [uv.name for uv in mesh.uv_layers],
            "materials": [m.name if m else None for m in mesh.materials],
            "modifiers": [m.type for m in obj.modifiers],
        })

    if not meshes:
        min_v = Vector((0, 0, 0))
        max_v = Vector((0, 0, 0))

    size = max_v - min_v
    center = (min_v + max_v) * 0.5

    images = []
    for img in bpy.data.images:
        if img.name == "Render Result":
            continue
        images.append({
            "name": img.name,
            "size": [img.size[0], img.size[1]],
            "channels": img.channels,
            "packed": img.packed_file is not None,
        })

    materials = []
    for mat in bpy.data.materials:
        materials.append({
            "name": mat.name,
            "useNodes": mat.use_nodes,
        })

    bones = []
    for arm in armatures:
        bones.extend([b.name for b in arm.data.bones])

    actions = [a.name for a in bpy.data.actions]

    return {
        "file": glb_path,
        "bytes": os.path.getsize(glb_path),
        "meshCount": len(meshes),
        "armatureCount": len(armatures),
        "boneCount": len(bones),
        "bones": bones,
        "actions": actions,
        "totalVertices": total_verts,
        "totalFaces": total_faces,
        "totalTris": total_tris,
        "boundsMin": [round(min_v.x, 4), round(min_v.y, 4), round(min_v.z, 4)],
        "boundsMax": [round(max_v.x, 4), round(max_v.y, 4), round(max_v.z, 4)],
        "size": [round(size.x, 4), round(size.y, 4), round(size.z, 4)],
        "center": [round(center.x, 4), round(center.y, 4), round(center.z, 4)],
        "meshes": mesh_infos,
        "materials": materials,
        "images": images,
        "objects": [{"name": o.name, "type": o.type, "parent": o.parent.name if o.parent else None} for o in bpy.data.objects],
    }


def main():
    glb_path, out_json = parse_args()
    report = inspect_glb(glb_path)
    text = json.dumps(report, indent=2, ensure_ascii=False)
    print(text)
    if out_json:
        os.makedirs(os.path.dirname(out_json), exist_ok=True)
        with open(out_json, "w", encoding="utf-8") as f:
            f.write(text + "\n")


if __name__ == "__main__":
    main()
