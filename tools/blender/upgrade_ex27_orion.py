"""
Blender Python (bpy) EX-27 ORION 精密子结构升级脚本 -> assets/combat/ex27-orion.glb
保留原始 EX-27 高精主机身与 EX27TopHull / EX27SideHull PBR 材质贴图，
按机身真实几何分布精密加装：
  1. Wing_Radiator_Louver_L / Wing_Radiator_Louver_R（带立体凹槽与 8 片斜置百叶散热片，独立材质 Wing_Radiator_Louver）
  2. Sensor_Dish_Gimbal（机背中心云台支架 + 带加强肋抛物面雷达盘 + 三脚馈源器，枢轴在旋转中心）
  3. Left_Engine_Nacelle / Right_Engine_Nacelle（尾部收敛-扩散矢量引擎喷口叶片与青色离子导环）

用法：
  blender --background --python tools/blender/upgrade_ex27_orion.py -- [out_glb] [source_glb]
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from pbr_textures import create_roughness_noise_image, make_pbr_material


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth_bevel(obj, bevel_width=0.0025, segments=2):
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if bevel_width > 0:
        bev = obj.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel_width
        bev.segments = segments
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(32.0)
    bpy.context.view_layer.objects.active = obj
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def add_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.0025, parent=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth_bevel(obj, bevel_width=bevel)
    if parent:
        obj.parent = parent
    return obj


def add_cylinder(name, r1, r2, depth, loc, mat, rot=(0, 0, 0), segs=24, bevel=0.0015, parent=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    set_smooth_bevel(obj, bevel_width=bevel)
    if parent:
        obj.parent = parent
    return obj


def add_parabolic_dish(name, radius, depth, thickness, mat, segs=32, rings=5, parent=None):
    """生成带壳体厚度的真实抛物面雷达盘。局部坐标系：盘面朝向 +Y/+Z 前倾。"""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    front_verts = []
    back_verts = []
    for r_idx in range(rings + 1):
        t = r_idx / rings
        rr = max(0.004, t * radius)
        z_f = (t * t) * depth
        z_b = z_f - thickness
        ring_f = []
        ring_b = []
        for s in range(segs):
            a = (s / segs) * math.tau
            x = math.cos(a) * rr
            y = math.sin(a) * rr
            ring_f.append(bm.verts.new((x, y, z_f)))
            ring_b.append(bm.verts.new((x, y, z_b)))
        front_verts.append(ring_f)
        back_verts.append(ring_b)

    for r_idx in range(rings):
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((front_verts[r_idx][s], front_verts[r_idx][ns], front_verts[r_idx + 1][ns], front_verts[r_idx + 1][s]))
            bm.faces.new((back_verts[r_idx][s], back_verts[r_idx + 1][s], back_verts[r_idx + 1][ns], back_verts[r_idx][ns]))

    # 外缘封边
    for s in range(segs):
        ns = (s + 1) % segs
        bm.faces.new((front_verts[rings][s], front_verts[rings][ns], back_verts[rings][ns], back_verts[rings][s]))
    # 内底封底
    bm.faces.new(list(reversed(front_verts[0])))
    bm.faces.new(back_verts[0])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if parent:
        obj.parent = parent
    return obj


def sample_surface_z(world_pts, x_target, y_target, rx=0.10, ry=0.10):
    sub = [p for p in world_pts if abs(p.x - x_target) <= rx and abs(p.y - y_target) <= ry]
    if not sub:
        return None
    z_top = max(p.z for p in sub)
    z_bot = min(p.z for p in sub)
    return z_top, z_bot


def upgrade_ex27(out_glb, src_glb):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=src_glb)
    bpy.context.view_layer.update()

    hull_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not hull_meshes:
        raise RuntimeError(f"No mesh found in {src_glb}")
    hull = hull_meshes[0]
    # 将原始 Ex27FlightOrientation 变换直接烘焙进 hull 网格顶点，使其严格对齐 Blender 世界系 (+X右, +Y前, +Z上)
    world_mat = hull.matrix_world.copy()
    hull.parent = None
    hull.matrix_world = world_mat
    bpy.context.view_layer.objects.active = hull
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    root_empty = bpy.data.objects.new("Ex27OrionRoot", None)
    bpy.context.scene.collection.objects.link(root_empty)
    hull.parent = root_empty

    pts = [v.co.copy() for v in hull.data.vertices]

    # 自动判定机头方向（窄端为机头）
    front_pts = [p for p in pts if p.y > 0.50]
    back_pts = [p for p in pts if p.y < -0.50]
    span_pos = (max(p.x for p in front_pts) - min(p.x for p in front_pts)) if front_pts else 0.0
    span_neg = (max(p.x for p in back_pts) - min(p.x for p in back_pts)) if back_pts else 0.0
    nose_sign = 1.0 if span_pos < span_neg else -1.0
    cx = sum(p.x for p in pts) / len(pts)
    print(f"EX27_GEOMETRY: span(+Y)={span_pos:.3f}, span(-Y)={span_neg:.3f}, nose_sign={nose_sign:+.0f}, cx={cx:.4f}")

    # 共享精密机械材质
    rough_img = create_roughness_noise_image("Tex_EX27_Rough", size=256, min_r=0.28, max_r=0.58, seed=77)
    mat_radiator = make_pbr_material(
        "Wing_Radiator_Louver",
        base_color=(0.16, 0.19, 0.24, 1.0),
        metallic=0.62,
        roughness=0.38,
        roughness_image=rough_img,
        emission_color=(1.0, 0.35, 0.09, 1.0),
        emission_strength=0.12,
    )
    mat_gimbal = make_pbr_material("EX27_Gimbal_Metal", (0.20, 0.23, 0.27, 1.0), metallic=0.72, roughness=0.34, roughness_image=rough_img)
    mat_dish = make_pbr_material("EX27_Dish_Ivory", (0.86, 0.82, 0.74, 1.0), metallic=0.22, roughness=0.40, roughness_image=rough_img)
    mat_orange = make_pbr_material("EX27_Safety_Orange", (0.90, 0.42, 0.12, 1.0), metallic=0.18, roughness=0.38)
    mat_nozzle = make_pbr_material("EX27_Engine_Alloy", (0.14, 0.16, 0.19, 1.0), metallic=0.82, roughness=0.32, roughness_image=rough_img)
    mat_ion = make_pbr_material("EX27_Ion_Core", (0.28, 0.92, 1.0, 1.0), metallic=0.10, roughness=0.18, emission_color=(0.28, 0.92, 1.0, 1.0), emission_strength=2.8)

    # 1. 左右翼面嵌入式扁平百叶散热槽：Wing_Radiator_Louver_L / Wing_Radiator_Louver_R
    # 翼展方向沿 X，后翼根位于 -nose_sign * 0.62，高度压薄并微沉贴合翼面
    rad_y = -nose_sign * 0.60
    for side_label, side_sign in [("L", -1.0), ("R", 1.0)]:
        rad_x = cx + side_sign * 0.46
        sample = sample_surface_z(pts, rad_x, rad_y, rx=0.14, ry=0.14)
        z_surface = sample[0] if sample else 0.12

        rad_group = bpy.data.objects.new(f"Wing_Radiator_Louver_{side_label}", None)
        rad_group.location = Vector((rad_x, rad_y, z_surface - 0.003))
        rad_group.rotation_euler = Euler((0.03 * nose_sign, side_sign * -0.09, side_sign * -0.32 * nose_sign), "XYZ")
        bpy.context.scene.collection.objects.link(rad_group)
        rad_group.parent = root_empty

        # 嵌入式低矮外框
        add_box(f"RadFrame_{side_label}_Top", (0.31, 0.016, 0.008), (0, 0.130, 0), mat_gimbal, bevel=0.0012, parent=rad_group)
        add_box(f"RadFrame_{side_label}_Bot", (0.31, 0.016, 0.008), (0, -0.130, 0), mat_gimbal, bevel=0.0012, parent=rad_group)
        add_box(f"RadFrame_{side_label}_In", (0.016, 0.275, 0.008), (-side_sign * 0.147, 0, 0), mat_gimbal, bevel=0.0012, parent=rad_group)
        add_box(f"RadFrame_{side_label}_Out", (0.016, 0.275, 0.008), (side_sign * 0.147, 0, 0), mat_gimbal, bevel=0.0012, parent=rad_group)
        add_box(f"RadAccent_{side_label}", (0.012, 0.20, 0.010), (-side_sign * 0.147, 0, 0.002), mat_orange, bevel=0.001, parent=rad_group)

        # 8 片立体低矮散热百叶（绑定 Wing_Radiator_Louver 材质）
        for i in range(8):
            ly = -0.102 + i * (0.204 / 7.0)
            add_box(
                f"Wing_Radiator_Louver_{side_label}_Fin{i}",
                (0.272, 0.012, 0.006),
                (0.0, ly, 0.001),
                mat_radiator,
                rot=(0.35 * nose_sign, 0.0, 0.0),
                bevel=0.0008,
                parent=rad_group,
            )

    # 2. 机背可动抛物面雷达盘：Sensor_Dish_Gimbal（中心严格位于 Y 旋转枢轴，比例精干）
    dish_y = -nose_sign * 0.24
    spine_sample = sample_surface_z(pts, cx, dish_y, rx=0.12, ry=0.12)
    z_spine = spine_sample[0] if spine_sample else 0.26

    dish_gimbal = bpy.data.objects.new("Sensor_Dish_Gimbal", None)
    dish_gimbal.location = Vector((cx, dish_y, z_spine - 0.018))
    bpy.context.scene.collection.objects.link(dish_gimbal)
    dish_gimbal.parent = root_empty

    add_cylinder("Gimbal_Pedestal", 0.058, 0.052, 0.030, (0, 0, 0.014), mat_gimbal, segs=24, parent=dish_gimbal)
    add_cylinder("Gimbal_Ring_Accent", 0.055, 0.055, 0.007, (0, 0, 0.028), mat_orange, segs=24, bevel=0.001, parent=dish_gimbal)
    for s in (-1.0, 1.0):
        add_box(f"Gimbal_YokeArm_{'L' if s < 0 else 'R'}", (0.013, 0.022, 0.068), (s * 0.042, 0, 0.060), mat_gimbal, bevel=0.0015, parent=dish_gimbal)

    dish_tilt = bpy.data.objects.new("Gimbal_Tilt_Head", None)
    dish_tilt.location = Vector((0, 0, 0.090))
    dish_tilt.rotation_euler = Euler((-0.92 * nose_sign, 0.0, 0.0), "XYZ")
    bpy.context.scene.collection.objects.link(dish_tilt)
    dish_tilt.parent = dish_gimbal

    add_parabolic_dish("Parabolic_Reflector", radius=0.115, depth=0.036, thickness=0.007, mat=mat_dish, segs=32, rings=5, parent=dish_tilt)
    add_cylinder("Feed_Horn", 0.011, 0.007, 0.054, (0, 0, 0.030), mat_gimbal, segs=16, parent=dish_tilt)
    add_cylinder("Feed_Emitter", 0.008, 0.008, 0.010, (0, 0, 0.058), mat_ion, segs=14, bevel=0.001, parent=dish_tilt)
    for k in range(3):
        ang = (k / 3.0) * math.tau
        sx = math.cos(ang) * 0.054
        sy = math.sin(ang) * 0.054
        add_box(f"Feed_Strut_{k}", (0.005, 0.005, 0.068), (sx * 0.62, sy * 0.62, 0.035), mat_gimbal, rot=(-sy * 5.2, sx * 5.2, ang), bevel=0.0006, parent=dish_tilt)

    # 3. 尾部双离子矢量引擎喷口：Left_Engine_Nacelle / Right_Engine_Nacelle
    tail_y = -nose_sign * 0.95
    for eng_name, side_sign in [("Left_Engine_Nacelle", -1.0), ("Right_Engine_Nacelle", 1.0)]:
        eng_x = cx + side_sign * 0.195
        eng_sample = sample_surface_z(pts, eng_x, tail_y + nose_sign * 0.05, rx=0.10, ry=0.10)
        z_eng = ((eng_sample[0] + eng_sample[1]) * 0.5) if eng_sample else 0.025

        eng_root = bpy.data.objects.new(eng_name, None)
        eng_root.location = Vector((eng_x, tail_y, z_eng))
        bpy.context.scene.collection.objects.link(eng_root)
        eng_root.parent = root_empty

        # 外环形护罩与收敛矢量喷口叶片
        rot_x = math.pi * 0.5 if nose_sign > 0 else -math.pi * 0.5
        add_cylinder(f"{eng_name}_Cowling", 0.098, 0.088, 0.095, (0, 0, 0), mat_nozzle, rot=(rot_x, 0, 0), segs=24, bevel=0.002, parent=eng_root)
        add_cylinder(f"{eng_name}_CoreGlow", 0.062, 0.062, 0.018, (0, -nose_sign * 0.042, 0), mat_ion, rot=(rot_x, 0, 0), segs=20, bevel=0.001, parent=eng_root)
        for p_idx in range(12):
            ang = (p_idx / 12.0) * math.tau
            px = math.cos(ang) * 0.082
            pz = math.sin(ang) * 0.082
            add_box(
                f"{eng_name}_Petal_{p_idx:02d}",
                (0.026, 0.068, 0.009),
                (px, -nose_sign * 0.062, pz),
                mat_nozzle,
                rot=(0.0, ang, 0.0),
                bevel=0.001,
                parent=eng_root,
            )

    # 导出至目标 GLB
    os.makedirs(os.path.dirname(os.path.abspath(out_glb)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(out_glb),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
    )
    print(f"EX27_UPGRADED: {out_glb} ({os.path.getsize(out_glb)} bytes)")


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    out_glb = args[0] if len(args) >= 1 else os.path.abspath(os.path.join(SCRIPT_DIR, "../../assets/combat/ex27-orion.glb"))
    default_backup = r"D:\SolarAtlasLogs\univee-remake2-20261126\blender-pipeline\backup\ex27-orion.glb"
    src_glb = args[1] if len(args) >= 2 else (default_backup if os.path.exists(default_backup) else out_glb)
    upgrade_ex27(out_glb, src_glb)


if __name__ == "__main__":
    main()
