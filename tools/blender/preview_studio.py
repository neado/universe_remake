"""
Blender 4.2+ 秒级无头多机位棚拍预览 CLI (preview_studio.py)
借鉴 Blender MCP 敏捷反馈工作流，跳过完整 HTML 打包与浏览器渲染，
在 2~4 秒内用 Blender EEVEE Next / Workbench 直接输出 GLB 模型的多角度光照与线框预览图及几何统计 JSON。

用法示例:
D:\Tools\blender\blender.exe -b -P tools/blender/preview_studio.py -- \
  --glb assets/combat/atlas-station.glb \
  --out D:\SolarAtlasLogs\...\preview-station.png \
  --view iso --wireframe
"""
import json
import math
import os
import sys
import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    opts = {
        "glb": "assets/combat/atlas-station.glb",
        "out": "preview.png",
        "view": "iso",        # iso | front | side | top
        "clay": False,
        "wireframe": False,
        "res": (960, 600),
    }
    i = 0
    while i < len(args):
        a = args[i]
        if a == "--glb" and i + 1 < len(args):
            opts["glb"] = args[i + 1]
            i += 2
        elif a == "--out" and i + 1 < len(args):
            opts["out"] = args[i + 1]
            i += 2
        elif a == "--view" and i + 1 < len(args):
            opts["view"] = args[i + 1]
            i += 2
        elif a == "--clay":
            opts["clay"] = True
            i += 1
        elif a == "--wireframe":
            opts["wireframe"] = True
            i += 1
        elif a == "--res" and i + 1 < len(args):
            w, h = args[i + 1].split("x")
            opts["res"] = (int(w), int(h))
            i += 2
        else:
            i += 1
    return opts


def setup_studio(opts):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # 加载 GLB（Blender 4.2 支持直接导入 Draco 压缩 GLB）
    glb_path = os.path.abspath(opts["glb"])
    bpy.ops.import_scene.gltf(filepath=glb_path)

    # 统计顶点/多边形数，并在开启 --clay 时统一中性灰模材质
    verts_total, polys_total, mesh_count = 0, 0, 0
    clay_mat = None
    if opts["clay"]:
        clay_mat = bpy.data.materials.new("PreviewClay")
        clay_mat.use_nodes = True
        bsdf = clay_mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (0.58, 0.60, 0.63, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.08
        bsdf.inputs["Roughness"].default_value = 0.56

    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for obj in scene.collection.all_objects:
        if obj.type != "MESH":
            continue
        mesh_count += 1
        verts_total += len(obj.data.vertices)
        polys_total += len(obj.data.polygons)
        if clay_mat:
            obj.data.materials.clear()
            obj.data.materials.append(clay_mat)
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            min_v.x = min(min_v.x, wc.x)
            min_v.y = min(min_v.y, wc.y)
            min_v.z = min(min_v.z, wc.z)
            max_v.x = max(max_v.x, wc.x)
            max_v.y = max(max_v.y, wc.y)
            max_v.z = max(max_v.z, wc.z)

    center = (min_v + max_v) * 0.5 if mesh_count > 0 else Vector((0, 0, 0))
    span = max((max_v - min_v).length, 1.0) if mesh_count > 0 else 10.0

    # 深空电影暗棚世界背景
    world = bpy.data.worlds.new("SpaceStudio")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.008, 0.014, 0.028, 1.0)
        bg.inputs["Strength"].default_value = 0.6

    # 电影双色调三点照明：暖金主光 + 冷蓝右背补光 + 顶部轮廓柔光
    def add_area(name, loc, energy, color, size):
        ldata = bpy.data.lights.new(name=name, type="AREA")
        ldata.energy = energy * (span * 0.14) ** 2
        ldata.color = color
        ldata.size = size * span * 0.28
        lobj = bpy.data.objects.new(name, ldata)
        scene.collection.objects.link(lobj)
        lobj.location = center + Vector(loc) * span
        direction = (center - lobj.location).normalized()
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        return lobj

    add_area("KeyWarm", (-0.95, -0.85, 0.72), 420.0, (1.0, 0.89, 0.72), 1.4)
    add_area("FillCool", (0.95, -0.55, -0.25), 180.0, (0.42, 0.70, 1.0), 2.0)
    add_area("RimTop", (0.15, 0.95, 0.85), 260.0, (0.88, 0.94, 1.0), 1.2)

    # 对焦机位预设
    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 45.0
    cam_data.clip_end = max(1000.0, span * 10.0)
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    dir_map = {
        "iso": Vector((-0.78, -0.88, 0.52)),
        "front": Vector((0.0, -1.25, 0.14)),
        "side": Vector((1.22, -0.18, 0.22)),
        "top": Vector((0.05, -0.18, 1.32)),
    }
    view_v = dir_map.get(opts["view"], dir_map["iso"]).normalized()
    cam_obj.location = center + view_v * (span * 1.18)
    cam_obj.rotation_euler = (center - cam_obj.location).normalized().to_track_quat("-Z", "Y").to_euler()

    # 配置极速高质量无头引擎 (Workbench 线框模式 / EEVEE_NEXT 着色模式)
    if opts["wireframe"]:
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.display.shading.light = "STUDIO"
        scene.display.shading.color_type = "MATERIAL"
        scene.display.shading.show_object_outline = True
        scene.display.shading.wireframe_color_type = "THEME"
        # 用线框叠加视图（Workbench 直接在渲染设置里开启快速阴影与边线轮廓）
        scene.display.shading.show_cavity = True
    else:
        try:
            scene.render.engine = "BLENDER_EEVEE_NEXT"
        except TypeError:
            scene.render.engine = "BLENDER_EEVEE"
        scene.eevee.taa_render_samples = 16
        scene.view_settings.view_transform = "AgX"

    scene.render.resolution_x, scene.render.resolution_y = opts["res"]
    scene.render.image_settings.file_format = "PNG"
    out_abs = os.path.abspath(opts["out"])
    os.makedirs(os.path.dirname(out_abs), exist_ok=True)
    scene.render.filepath = out_abs
    bpy.ops.render.render(write_still=True)

    report = {
        "status": "PASS",
        "glb": glb_path,
        "glbBytes": os.path.getsize(glb_path),
        "outImage": out_abs,
        "view": opts["view"],
        "clay": opts["clay"],
        "wireframe": opts["wireframe"],
        "meshes": mesh_count,
        "vertices": verts_total,
        "polygons": polys_total,
    }
    print("PREVIEW_STUDIO_REPORT:" + json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    setup_studio(parse_args())
