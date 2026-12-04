"""
PrecisionForge - L2-B Blender 4.2 Geometry Nodes 编译器与 GLB 桥接
运行方式:
  blender --background --python blender_bridge.py -- <spec_json> <cad_manifest_json>
"""
import json
import math
import os
import sys
import bpy
import bmesh


def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    if len(args) < 2:
        raise SystemExit("Usage: blender -b -P blender_bridge.py -- <spec_json> <cad_manifest_json>")
    return os.path.abspath(args[0]), os.path.abspath(args[1])


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_titanium_pbr(name: str, base_color, metallic: float, roughness: float):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


def import_cad_mesh(filepath: str, name: str):
    ext = os.path.splitext(filepath)[1].lower()
    before = set(bpy.data.objects)
    if ext == ".obj":
        bpy.ops.wm.obj_import(filepath=filepath)
    elif ext == ".stl":
        bpy.ops.wm.stl_import(filepath=filepath)
    else:
        raise ValueError(f"Unsupported CAD mesh format: {ext}")
    created = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    if not created:
        raise RuntimeError(f"No mesh imported from {filepath}")
    obj = created[0]
    obj.name = name
    return obj


def build_cooling_fins_gn(cfg: dict):
    """通过 Python 动态编译 Blender 4.2 GeometryNodeTree 生成圆周精密散热鳍片阵列。"""
    tree_name = "PrecisionCoolingFinsGN"
    if tree_name in bpy.data.node_groups:
        bpy.data.node_groups.remove(bpy.data.node_groups[tree_name])

    nt = bpy.data.node_groups.new(tree_name, "GeometryNodeTree")
    nt.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")

    nodes = nt.nodes
    links = nt.links

    out_node = nodes.new("NodeGroupOutput")
    out_node.location = (680, 0)

    # 1. 圆环分布点
    circle = nodes.new("GeometryNodeCurvePrimitiveCircle")
    circle.location = (-360, 140)
    circle.inputs["Resolution"].default_value = int(cfg["count"])
    circle.inputs["Radius"].default_value = float(cfg["inner_radius"]) + float(cfg["fin_length"]) * 0.5

    curve_to_pts = nodes.new("GeometryNodeCurveToPoints")
    curve_to_pts.location = (-140, 140)
    curve_to_pts.mode = "EVALUATED"
    links.new(circle.outputs["Curve"], curve_to_pts.inputs["Curve"])

    # 2. 单片鳍片精密几何体 (Cube)
    fin_cube = nodes.new("GeometryNodeMeshCube")
    fin_cube.location = (-140, -140)
    fin_cube.inputs["Size"].default_value = (
        float(cfg["fin_thickness"]),
        float(cfg["fin_length"]),
        float(cfg["fin_height"]),
    )

    # 3. 沿圆环切线/法线对齐实例化并实体化
    inst = nodes.new("GeometryNodeInstanceOnPoints")
    inst.location = (120, 40)
    links.new(curve_to_pts.outputs["Points"], inst.inputs["Points"])
    links.new(curve_to_pts.outputs["Rotation"], inst.inputs["Rotation"])
    links.new(fin_cube.outputs["Mesh"], inst.inputs["Instance"])

    realize = nodes.new("GeometryNodeRealizeInstances")
    realize.location = (320, 40)
    links.new(inst.outputs["Instances"], realize.inputs["Geometry"])

    # 4. Z 轴定位偏移
    transform = nodes.new("GeometryNodeTransform")
    transform.location = (500, 40)
    z_center = float(cfg.get("z_offset", 0.0)) + float(cfg["fin_height"]) * 0.5
    transform.inputs["Translation"].default_value = (0.0, 0.0, z_center)
    links.new(realize.outputs["Geometry"], transform.inputs["Geometry"])
    links.new(transform.outputs["Geometry"], out_node.inputs["Geometry"])

    # 挂载到空 Mesh 容器并应用修饰器转为可编辑精确网格
    mesh = bpy.data.meshes.new("cooling_fins_mesh")
    obj = bpy.data.objects.new("cooling_fins", mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new(name="CoolingFinsGN", type="NODES")
    mod.node_group = nt
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def apply_precision_shading_and_uv(obj, mat):
    """应用平滑着色 + 按角度标记锐边(不撕裂拓扑) + 加权法线 + Smart UV Project。"""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    if len(obj.data.materials) == 0:
        obj.data.materials.append(mat)
    else:
        obj.data.materials[0] = mat

    bpy.ops.object.shade_smooth()

    # 按 35° 角度标记锐边，保持源网格 100% 闭合水密
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    angle_limit = math.radians(35.0)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0.0) <= angle_limit
        else:
            e.smooth = False
    bm.to_mesh(obj.data)
    bm.free()

    wn = obj.modifiers.new(name="WeightedNormal", type="WEIGHTED_NORMAL")
    wn.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier=wn.name)

    # Smart UV 展开
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")


def main():
    spec_path, cad_manifest_path = parse_args()
    with open(spec_path, "r", encoding="utf-8") as f:
        spec = json.load(f)
    with open(cad_manifest_path, "r", encoding="utf-8") as f:
        cad_manifest = json.load(f)

    clear_scene()

    mat_flange = make_titanium_pbr("DarkTitanium", (0.18, 0.20, 0.23), metallic=0.88, roughness=0.32)
    mat_nozzle = make_titanium_pbr("NozzleAlloy", (0.28, 0.25, 0.22), metallic=0.92, roughness=0.24)
    mat_fins = make_titanium_pbr("CopperRadiator", (0.72, 0.42, 0.24), metallic=0.90, roughness=0.28)

    mat_map = {
        "flange_ring": mat_flange,
        "nozzle_bell": mat_nozzle,
        "cooling_fins": mat_fins,
    }

    objs = []
    for name, info in cad_manifest.items():
        obj = import_cad_mesh(info["path"], name)
        apply_precision_shading_and_uv(obj, mat_map.get(name, mat_flange))
        objs.append(obj)

    for name, cfg in spec["parts"].items():
        if cfg.get("engine") == "blender_gn" and name == "cooling_fins":
            obj = build_cooling_fins_gn(cfg)
            apply_precision_shading_and_uv(obj, mat_map.get(name, mat_fins))
            objs.append(obj)

    out_glb = os.path.abspath(spec["output_glb"])
    os.makedirs(os.path.dirname(out_glb), exist_ok=True)

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_normals=True,
        export_tangents=True,
        export_materials="EXPORT",
    )
    print(json.dumps({"status": "exported", "glb": out_glb, "objects": [o.name for o in objs]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
