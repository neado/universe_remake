"""
Blender Python (bpy) 精密第一人称资产生成器 -> assets/combat/fps-viewmodel.glb
坐标约定：
  Blender (+X 右, +Y 前, +Z 上) 经 glTF export_yup=True 导出后，
  映射到 Three.js (+X 右, +Y 上, -Z 前)。
模型组成：
  - M4-EX 脉冲卡宾枪（精密上下机匣、导轨齿槽、镂空护木、制退器、可动拉机柄、可卸弹匣、开放式全息瞄具）
  - EVA 第一人称战术双臂（波纹袖口、硬质护腕甲、腕屏、分片战术手套与五指独立关节）
  - ReloadArmsSkeleton 骨骼系统 + 4 条 NLA 动画（idle / aim / fire / reload_m4a1_tactical）
  - 精确空物体节点：WeaponRoot / OpticCenter / Muzzle / FpsCameraOrigin

用法：
  blender --background --python tools/blender/build_fps_viewmodel.py -- [out_glb]
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from pbr_textures import (
    create_brushed_armor_image,
    create_fabric_bump_image,
    create_roughness_noise_image,
    make_pbr_material,
)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth_with_bevel(obj, bevel_width=0.0028, segments=2):
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if bevel_width > 0:
        bev = obj.modifiers.new(name="Bevel", type="BEVEL")
        bev.width = bevel_width
        bev.segments = segments
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(32.0)
        bev.harden_normals = False
    bpy.context.view_layer.objects.active = obj
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def add_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.0025, segments=2, collection=None):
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
    (collection or bpy.context.scene.collection).objects.link(obj)
    set_smooth_with_bevel(obj, bevel_width=bevel, segments=segments)
    return obj


def add_cylinder(name, radius, depth, loc, mat, rot=(0, 0, 0), segs=24, bevel=0.0015, collection=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    obj.data.materials.append(mat)
    (collection or bpy.context.scene.collection).objects.link(obj)
    set_smooth_with_bevel(obj, bevel_width=bevel, segments=2)
    return obj


def add_tapered_limb(name, r1, r2, length, loc, mat, rot=(0, 0, 0), segs=22, collection=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=length,
    )
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    obj.data.materials.append(mat)
    (collection or bpy.context.scene.collection).objects.link(obj)
    set_smooth_with_bevel(obj, bevel_width=0.0015, segments=2)
    return obj


def add_torus(name, major_r, minor_r, loc, mat, rot=(0, 0, 0), major_segs=32, minor_segs=10, collection=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    for i in range(major_segs):
        theta = (i / major_segs) * math.tau
        cx = math.cos(theta) * major_r
        cy = math.sin(theta) * major_r
        for j in range(minor_segs):
            phi = (j / minor_segs) * math.tau
            r = major_r + math.cos(phi) * minor_r
            vx = math.cos(theta) * r
            vy = math.sin(theta) * r
            vz = math.sin(phi) * minor_r
            bm.verts.new((vx, vy, vz))
    bm.verts.ensure_lookup_table()
    for i in range(major_segs):
        ni = (i + 1) % major_segs
        for j in range(minor_segs):
            nj = (j + 1) % minor_segs
            v00 = bm.verts[i * minor_segs + j]
            v10 = bm.verts[ni * minor_segs + j]
            v11 = bm.verts[ni * minor_segs + nj]
            v01 = bm.verts[i * minor_segs + nj]
            bm.faces.new((v00, v10, v11, v01))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, "XYZ")
    obj.data.materials.append(mat)
    (collection or bpy.context.scene.collection).objects.link(obj)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def align_z_to(vec):
    """返回将局部 +Z 轴精确对准目标向量 vec 的 XYZ 欧拉角。"""
    v = Vector(vec)
    if v.length_squared < 1e-10:
        return (0.0, 0.0, 0.0)
    return tuple(v.normalized().to_track_quat("Z", "Y").to_euler("XYZ"))


def add_u_arch_frame(name, width, height, depth, thickness, loc, mat, collection=None):
    """开放式全息瞄具外防护 U 形倒角框，中心视线区完全中空。"""
    hw = width * 0.5
    parts = []
    # 左侧立柱
    parts.append(add_box(f"{name}_L", (thickness, depth, height), (loc[0] - hw + thickness * 0.5, loc[1], loc[2] + height * 0.5), mat, bevel=0.0018, collection=collection))
    # 右侧立柱
    parts.append(add_box(f"{name}_R", (thickness, depth, height), (loc[0] + hw - thickness * 0.5, loc[1], loc[2] + height * 0.5), mat, bevel=0.0018, collection=collection))
    # 顶部护桥
    parts.append(add_box(f"{name}_T", (width, depth * 0.92, thickness * 1.15), (loc[0], loc[1], loc[2] + height - thickness * 0.5), mat, bevel=0.0022, collection=collection))
    return parts


def assign_full_weight(obj, armature_obj, group_name):
    vg = obj.vertex_groups.get(group_name) or obj.vertex_groups.new(name=group_name)
    all_verts = [v.index for v in obj.data.vertices]
    if all_verts:
        vg.add(all_verts, 1.0, "REPLACE")
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = armature_obj
    obj.parent = armature_obj


def assign_arm_gradient_weight(obj, armature_obj, wrist_bone, elbow_bone, wrist_y_threshold):
    """手腕到前臂后端根据 Y 坐标平滑过渡权重，手腕和手指随手骨，袖口远端稳固。"""
    vg_w = obj.vertex_groups.new(name=wrist_bone)
    vg_e = obj.vertex_groups.new(name=elbow_bone)
    mw = obj.matrix_world
    for v in obj.data.vertices:
        wy = (mw @ v.co).y
        # wy 越靠近枪身（越大）越随腕骨；越向后（越小）越向肘骨过渡
        t = max(0.0, min(1.0, (wy - (wrist_y_threshold - 0.24)) / 0.24))
        t = t * t * (3.0 - 2.0 * t)
        if t > 0.001:
            vg_w.add([v.index], t, "REPLACE")
        if 1.0 - t > 0.001:
            vg_e.add([v.index], 1.0 - t, "REPLACE")
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = armature_obj
    obj.parent = armature_obj


def build_finger(name_prefix, base_pos, seg_lengths, radii, angles_rad, mat, collection):
    """生成 2 或 3 节真实弯曲手指。angles_rad 绕局部轴向内屈曲。"""
    parts = []
    cur = Vector(base_pos)
    pitch = angles_rad[0]
    yaw = angles_rad[1] if len(angles_rad) > 1 else 0.0
    roll = angles_rad[2] if len(angles_rad) > 2 else 0.0

    for idx, (slen, rad) in enumerate(zip(seg_lengths, radii)):
        step_dir = Euler((pitch - idx * 0.48, roll, yaw), "XYZ").to_matrix() @ Vector((0, 1, 0))
        mid = cur + step_dir * (slen * 0.5)
        # cylinder 默认沿 Z 轴，旋转 +90deg 绕 X 对齐 +Y 再叠加弯曲
        rot_mat = Euler((pitch - idx * 0.48, roll, yaw), "XYZ").to_matrix() @ Euler((math.pi * 0.5, 0, 0), "XYZ").to_matrix()
        seg = add_tapered_limb(
            f"{name_prefix}_seg{idx}",
            rad,
            rad * 0.90,
            slen,
            mid,
            mat,
            rot=rot_mat.to_euler("XYZ"),
            segs=14,
            collection=collection,
        )
        parts.append(seg)
        # 指节关节球珠
        joint = add_tapered_limb(
            f"{name_prefix}_jnt{idx}",
            rad * 0.96,
            rad * 0.96,
            rad * 1.1,
            cur,
            mat,
            rot=rot_mat.to_euler("XYZ"),
            segs=12,
            collection=collection,
        )
        parts.append(joint)
        cur = cur + step_dir * slen
    return parts


def build_fps_viewmodel(out_glb):
    clear_scene()
    scene = bpy.context.scene
    scene.render.fps = 24

    # 1. PBR 材质与轻量贴图（256px 打包）
    tan_img = create_brushed_armor_image("Tex_Tan_Armor", size=256, base_rgb=(0.74, 0.63, 0.48), seam_dark=0.68, seed=11)
    graphite_img = create_brushed_armor_image("Tex_Graphite", size=256, base_rgb=(0.18, 0.20, 0.24), seam_dark=0.62, seed=29)
    rough_img = create_roughness_noise_image("Tex_Rough_Wear", size=256, min_r=0.32, max_r=0.62, seed=47)
    fabric_img = create_fabric_bump_image("Tex_Fabric_Bump", size=256)

    mat_graphite = make_pbr_material("Mat_Graphite_Alloy", (0.17, 0.19, 0.23, 1.0), metallic=0.68, roughness=0.40, base_image=graphite_img, roughness_image=rough_img, bump_image=graphite_img, bump_strength=0.06)
    mat_dark = make_pbr_material("Mat_Dark_Polymer", (0.10, 0.11, 0.13, 1.0), metallic=0.18, roughness=0.58, roughness_image=rough_img, bump_image=fabric_img, bump_strength=0.05)
    mat_tan = make_pbr_material("Mat_Desert_Tan", (0.75, 0.64, 0.49, 1.0), metallic=0.22, roughness=0.46, base_image=tan_img, roughness_image=rough_img, bump_image=tan_img, bump_strength=0.08)
    mat_steel = make_pbr_material("Mat_Brushed_Steel", (0.64, 0.68, 0.72, 1.0), metallic=0.88, roughness=0.26, roughness_image=rough_img)
    mat_orange = make_pbr_material("Mat_Safety_Orange", (0.90, 0.42, 0.12, 1.0), metallic=0.16, roughness=0.40, roughness_image=rough_img)
    mat_sleeve = make_pbr_material("Mat_EVA_Sleeve", (0.16, 0.17, 0.20, 1.0), metallic=0.06, roughness=0.82, bump_image=fabric_img, bump_strength=0.16)
    mat_glove = make_pbr_material("Mat_Tactical_Glove", (0.20, 0.21, 0.24, 1.0), metallic=0.10, roughness=0.68, bump_image=fabric_img, bump_strength=0.10)
    mat_cyan = make_pbr_material("Mat_Cyan_Pulse", (0.35, 0.95, 1.0, 1.0), metallic=0.1, roughness=0.2, emission_color=(0.24, 0.90, 1.0, 1.0), emission_strength=2.6)
    mat_reticle = make_pbr_material("Mat_Optic_Reticle", (0.45, 0.98, 1.0, 1.0), metallic=0.0, roughness=0.1, emission_color=(0.35, 0.96, 1.0, 1.0), emission_strength=3.6, alpha=0.92)
    mat_lens = make_pbr_material("Mat_Optic_Lens", (0.32, 0.85, 0.98, 1.0), metallic=0.15, roughness=0.05, alpha=0.14)

    # 2. 创建骨骼系统 ReloadArmsSkeleton
    arm_data = bpy.data.armatures.new("ReloadArmsSkeletonData")
    arm_obj = bpy.data.objects.new("ReloadArmsSkeleton", arm_data)
    scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones
    b_weapon = eb.new("WeaponRoot")
    b_weapon.head = Vector((0.0, 0.0, 0.0))
    b_weapon.tail = Vector((0.0, 0.18, 0.0))

    b_mag = eb.new("MagBone")
    b_mag.head = Vector((0.0, 0.055, -0.045))
    b_mag.tail = Vector((0.0, 0.055, -0.175))
    b_mag.parent = b_weapon

    b_bolt = eb.new("BoltBone")
    b_bolt.head = Vector((0.032, -0.02, 0.028))
    b_bolt.tail = Vector((0.032, -0.08, 0.028))
    b_bolt.parent = b_weapon

    # 右臂骨链：肩肘侧 -> 右手腕
    b_r_arm = eb.new("R_arm_01")
    b_r_arm.head = Vector((0.15, -0.44, -0.24))
    b_r_arm.tail = Vector((0.032, -0.145, -0.075))
    b_r_arm.parent = b_weapon

    b_r_hand = eb.new("R_arm_024")
    b_r_hand.head = Vector((0.032, -0.145, -0.075))
    b_r_hand.tail = Vector((0.010, -0.055, -0.055))
    b_r_hand.parent = b_r_arm
    b_r_hand.use_connect = True

    # 左臂骨链：肩肘侧 -> 左手腕（托举前护木）
    b_l_arm = eb.new("L_arm_01")
    b_l_arm.head = Vector((-0.24, -0.34, -0.24))
    b_l_arm.tail = Vector((-0.038, 0.135, -0.068))
    b_l_arm.parent = b_weapon

    b_l_hand = eb.new("L_arm_02")
    b_l_hand.head = Vector((-0.038, 0.135, -0.068))
    b_l_hand.tail = Vector((-0.012, 0.215, -0.032))
    b_l_hand.parent = b_l_arm
    b_l_hand.use_connect = True

    bpy.ops.object.mode_set(mode="OBJECT")

    # 3. M4-EX 脉冲卡宾枪精密零件（全部绑定至 WeaponRoot / MagBone / BoltBone）
    weapon_parts = []
    mag_parts = []
    bolt_parts = []

    # 下机匣主体与弹匣井扩口
    weapon_parts.append(add_box("LowerReceiver", (0.048, 0.250, 0.060), (0.0, -0.015, -0.008), mat_graphite, bevel=0.004))
    weapon_parts.append(add_box("MagWell", (0.054, 0.092, 0.056), (0.0, 0.055, -0.046), mat_graphite, bevel=0.004))
    weapon_parts.append(add_box("TriggerGuard", (0.016, 0.058, 0.008), (0.0, -0.030, -0.058), mat_graphite, bevel=0.002))
    weapon_parts.append(add_box("TriggerBlade", (0.008, 0.012, 0.026), (0.0, -0.025, -0.042), mat_steel, rot=(0.28, 0, 0), bevel=0.0015))
    weapon_parts.append(add_cylinder("SelectorSwitch_R", 0.010, 0.058, (0.0, -0.072, -0.010), mat_orange, rot=(0, math.pi * 0.5, 0), segs=14))

    # 上机匣沙漠棕装甲罩 + 抛壳窗/散热槽
    weapon_parts.append(add_box("UpperReceiver_Tan", (0.054, 0.240, 0.044), (0.0, -0.010, 0.034), mat_tan, bevel=0.005))
    weapon_parts.append(add_box("EjectionPort_Cut", (0.008, 0.068, 0.022), (0.025, 0.015, 0.032), mat_dark, bevel=0.0015))
    weapon_parts.append(add_box("Orange_ID_Band", (0.057, 0.046, 0.018), (0.0, 0.068, 0.036), mat_orange, bevel=0.002))

    # 可动拉机柄（绑定 BoltBone）
    bolt_parts.append(add_box("BoltCarrier", (0.012, 0.066, 0.018), (0.023, 0.012, 0.032), mat_steel, bevel=0.002))
    bolt_parts.append(add_box("ChargingHandle_Knob", (0.024, 0.016, 0.012), (0.036, -0.025, 0.032), mat_orange, bevel=0.0025))

    # 枪托与缓冲管（向 -Y 延伸）
    weapon_parts.append(add_cylinder("BufferTube", 0.018, 0.145, (0.0, -0.195, 0.014), mat_graphite, rot=(math.pi * 0.5, 0, 0), segs=20))
    weapon_parts.append(add_box("StockBody_Tan", (0.042, 0.135, 0.072), (0.0, -0.225, -0.002), mat_tan, rot=(-0.06, 0, 0), bevel=0.005))
    weapon_parts.append(add_box("StockButtpad", (0.046, 0.020, 0.092), (0.0, -0.292, -0.012), mat_dark, bevel=0.004))

    # 镂空战术护木 + 顶部/侧面导轨齿槽 + 发光青色脉冲能量条
    weapon_parts.append(add_box("Handguard_Core", (0.046, 0.220, 0.052), (0.0, 0.210, 0.022), mat_graphite, bevel=0.005))
    weapon_parts.append(add_box("Handguard_Shroud_Tan", (0.052, 0.195, 0.030), (0.0, 0.205, 0.038), mat_tan, bevel=0.004))
    for i in range(14):
        ry = -0.095 + i * 0.026
        weapon_parts.append(add_box(f"TopRail_{i:02d}", (0.022, 0.014, 0.009), (0.0, ry, 0.060), mat_dark, bevel=0.001))
    # 两侧青色脉冲能源导轨条
    for side in (-1.0, 1.0):
        weapon_parts.append(add_box(f"PulseRail_{'L' if side < 0 else 'R'}", (0.006, 0.175, 0.010), (side * 0.026, 0.205, 0.022), mat_cyan, bevel=0.001))
        for slot in range(4):
            sy = 0.14 + slot * 0.042
            weapon_parts.append(add_box(f"VentSlot_{'L' if side < 0 else 'R'}_{slot}", (0.005, 0.024, 0.012), (side * 0.025, sy, 0.006), mat_dark, bevel=0.001))

    # 加厚枪管 + 导气箍 + 三室制退器
    weapon_parts.append(add_cylinder("InnerBarrel", 0.012, 0.185, (0.0, 0.375, 0.022), mat_steel, rot=(math.pi * 0.5, 0, 0), segs=24))
    weapon_parts.append(add_cylinder("GasBlock", 0.017, 0.032, (0.0, 0.335, 0.022), mat_graphite, rot=(math.pi * 0.5, 0, 0), segs=20))
    weapon_parts.append(add_box("MuzzleBrake", (0.030, 0.064, 0.032), (0.0, 0.480, 0.022), mat_graphite, bevel=0.003))
    for b_idx in range(2):
        weapon_parts.append(add_box(f"MuzzlePort_{b_idx}", (0.033, 0.010, 0.016), (0.0, 0.468 + b_idx * 0.020, 0.022), mat_dark, bevel=0.001))
    weapon_parts.append(add_cylinder("MuzzleGlowRing", 0.013, 0.006, (0.0, 0.512, 0.022), mat_cyan, rot=(math.pi * 0.5, 0, 0), segs=20))

    # 主握把 + 前倾斜握把
    weapon_parts.append(add_box("PistolGrip", (0.034, 0.046, 0.105), (0.0, -0.088, -0.078), mat_dark, rot=(-0.26, 0, 0), bevel=0.005))
    weapon_parts.append(add_box("PistolGrip_Pad", (0.036, 0.036, 0.018), (0.0, -0.102, -0.125), mat_tan, rot=(-0.26, 0, 0), bevel=0.003))
    weapon_parts.append(add_box("Foregrip_Mount", (0.034, 0.056, 0.016), (0.0, 0.210, -0.010), mat_graphite, bevel=0.002))
    weapon_parts.append(add_box("Foregrip_Body", (0.030, 0.038, 0.072), (0.0, 0.215, -0.048), mat_tan, rot=(0.14, 0, 0), bevel=0.004))

    # 可拆卸双色脉冲弹匣（绑定 MagBone）
    mag_parts.append(add_box("Mag_Body", (0.032, 0.058, 0.118), (0.0, 0.058, -0.105), mat_graphite, rot=(0.14, 0, 0), bevel=0.004))
    mag_parts.append(add_box("Mag_Floorplate", (0.036, 0.064, 0.022), (0.0, 0.068, -0.165), mat_orange, rot=(0.14, 0, 0), bevel=0.003))
    mag_parts.append(add_box("Mag_ChargeWindow", (0.034, 0.014, 0.065), (0.0, 0.056, -0.105), mat_cyan, rot=(0.14, 0, 0), bevel=0.001))

    # 开放式全息反射瞄具（严格居中 X=0，中心窗高 z ≈ 0.098）
    optic_z = 0.072
    weapon_parts.append(add_box("Optic_Base", (0.038, 0.088, 0.014), (0.0, 0.015, optic_z), mat_graphite, bevel=0.002))
    weapon_parts.extend(add_u_arch_frame("Optic_Hood", width=0.054, height=0.048, depth=0.054, thickness=0.0065, loc=(0.0, 0.015, optic_z + 0.006), mat=mat_tan))
    weapon_parts.append(add_box("Optic_Glass", (0.040, 0.003, 0.034), (0.0, 0.026, optic_z + 0.026), mat_lens, bevel=0.0005))
    # 开放准星圈与中心微点（z = 0.098）
    reticle_z = optic_z + 0.026
    weapon_parts.append(add_torus("Optic_ReticleRing", 0.0085, 0.0009, (0.0, 0.024, reticle_z), mat_reticle, rot=(math.pi * 0.5, 0, 0), major_segs=28, minor_segs=6))
    weapon_parts.append(add_cylinder("Optic_ReticleDot", 0.0016, 0.002, (0.0, 0.024, reticle_z), mat_reticle, rot=(math.pi * 0.5, 0, 0), segs=12, bevel=0.0))

    # 4. 战术双臂 + 护腕甲 + 五指分开精密手套（使用向量共轴对准，确保袖管、腕环、护腕完全贴合无错位）
    # --- 右臂（握持主握把）---
    r_parts = []
    r_elbow = Vector((0.155, -0.430, -0.235))
    r_wrist = Vector((0.032, -0.140, -0.074))
    r_axis = r_wrist - r_elbow
    r_len = r_axis.length
    r_dir = r_axis.normalized()
    r_rot = align_z_to(r_axis)
    r_parts.append(add_tapered_limb("R_Forearm_Sleeve", 0.052, 0.036, r_len, (r_elbow + r_wrist) * 0.5, mat_sleeve, rot=r_rot))
    for i in range(3):
        p = r_wrist - r_dir * (0.016 + i * 0.018)
        r_parts.append(add_torus(f"R_WristSeal_{i}", 0.037, 0.0036, p, mat_dark, rot=r_rot, major_segs=24, minor_segs=8))
    r_vam_pos = r_wrist - r_dir * 0.115 + Vector((0.016, 0.0, 0.014))
    r_parts.append(add_box("R_Vambrace_Tan", (0.044, 0.048, 0.125), r_vam_pos, mat_tan, rot=r_rot, bevel=0.005))
    r_parts.append(add_box("R_Vambrace_Orange", (0.022, 0.016, 0.042), r_vam_pos + Vector((0.010, 0.0, 0.018)), mat_orange, rot=r_rot, bevel=0.002))
    # 右手套掌部与背甲
    r_parts.append(add_box("R_Palm", (0.044, 0.068, 0.060), (0.014, -0.088, -0.068), mat_glove, rot=(-0.22, 0.08, 0.0), bevel=0.006))
    r_parts.append(add_box("R_KnuckleArmor", (0.038, 0.044, 0.024), (0.026, -0.086, -0.056), mat_tan, rot=(-0.22, 0.25, 0.0), bevel=0.004))
    # 右手五指（食指伸向扳机，中指/无名指/小指环抱主握把，拇指扣在左侧）
    r_parts.extend(build_finger("R_Index", (0.022, -0.058, -0.046), (0.034, 0.026, 0.018), (0.0085, 0.0075, 0.0065), (0.05, 0.35, -0.15), mat_glove, scene.collection))
    r_parts.extend(build_finger("R_Middle", (0.022, -0.072, -0.068), (0.034, 0.028, 0.020), (0.0085, 0.0075, 0.0065), (-0.15, 0.85, -0.20), mat_glove, scene.collection))
    r_parts.extend(build_finger("R_Ring", (0.021, -0.078, -0.088), (0.032, 0.025, 0.018), (0.0080, 0.0070, 0.0060), (-0.20, 0.88, -0.20), mat_glove, scene.collection))
    r_parts.extend(build_finger("R_Pinky", (0.020, -0.084, -0.106), (0.026, 0.021, 0.016), (0.0072, 0.0065, 0.0055), (-0.24, 0.90, -0.20), mat_glove, scene.collection))
    r_parts.extend(build_finger("R_Thumb", (-0.012, -0.078, -0.048), (0.028, 0.024), (0.0105, 0.0090), (0.30, -0.55, 0.15), mat_glove, scene.collection))

    # --- 左臂（托举前握把与护木）---
    l_parts = []
    l_elbow = Vector((-0.235, -0.220, -0.245))
    l_wrist = Vector((-0.038, 0.140, -0.064))
    l_axis = l_wrist - l_elbow
    l_len = l_axis.length
    l_dir = l_axis.normalized()
    l_rot = align_z_to(l_axis)
    l_parts.append(add_tapered_limb("L_Forearm_Sleeve", 0.052, 0.036, l_len, (l_elbow + l_wrist) * 0.5, mat_sleeve, rot=l_rot))
    for i in range(3):
        p = l_wrist - l_dir * (0.016 + i * 0.018)
        l_parts.append(add_torus(f"L_WristSeal_{i}", 0.037, 0.0036, p, mat_dark, rot=l_rot, major_segs=24, minor_segs=8))
    l_vam_pos = l_wrist - l_dir * 0.115 + Vector((-0.015, 0.0, 0.014))
    l_parts.append(add_box("L_Vambrace_Tan", (0.044, 0.048, 0.125), l_vam_pos, mat_tan, rot=l_rot, bevel=0.005))
    l_parts.append(add_box("L_WristDisplay", (0.020, 0.010, 0.038), l_vam_pos + Vector((-0.012, 0.0, 0.018)), mat_cyan, rot=l_rot, bevel=0.0015))
    # 左手套掌部与背甲
    l_parts.append(add_box("L_Palm", (0.046, 0.070, 0.054), (-0.018, 0.212, -0.046), mat_glove, rot=(0.15, -0.18, 0.12), bevel=0.006))
    l_parts.append(add_box("L_KnuckleArmor", (0.038, 0.046, 0.022), (-0.032, 0.214, -0.042), mat_tan, rot=(0.15, -0.35, 0.12), bevel=0.004))
    # 左手五指包裹前握把与护木左侧
    l_parts.extend(build_finger("L_Index", (-0.024, 0.236, -0.032), (0.034, 0.026, 0.018), (0.0085, 0.0075, 0.0065), (0.10, -0.85, 0.20), mat_glove, scene.collection))
    l_parts.extend(build_finger("L_Middle", (-0.024, 0.218, -0.044), (0.034, 0.028, 0.020), (0.0085, 0.0075, 0.0065), (0.05, -0.92, 0.20), mat_glove, scene.collection))
    l_parts.extend(build_finger("L_Ring", (-0.023, 0.200, -0.056), (0.032, 0.025, 0.018), (0.0080, 0.0070, 0.0060), (0.02, -0.92, 0.20), mat_glove, scene.collection))
    l_parts.extend(build_finger("L_Pinky", (-0.022, 0.182, -0.066), (0.026, 0.021, 0.016), (0.0072, 0.0065, 0.0055), (-0.02, -0.92, 0.20), mat_glove, scene.collection))
    l_parts.extend(build_finger("L_Thumb", (-0.026, 0.228, -0.010), (0.030, 0.024), (0.0105, 0.0090), (0.28, -0.25, -0.20), mat_glove, scene.collection))

    # 5. 统一蒙皮绑定
    for obj in weapon_parts:
        assign_full_weight(obj, arm_obj, "WeaponRoot")
    for obj in mag_parts:
        assign_full_weight(obj, arm_obj, "MagBone")
    for obj in bolt_parts:
        assign_full_weight(obj, arm_obj, "BoltBone")
    for obj in r_parts:
        assign_arm_gradient_weight(obj, arm_obj, "R_arm_024", "R_arm_01", wrist_y_threshold=-0.12)
    for obj in l_parts:
        assign_arm_gradient_weight(obj, arm_obj, "L_arm_02", "L_arm_01", wrist_y_threshold=0.14)

    # 6. 精确语义空物体节点（随 WeaponRoot 骨运动）
    def add_socket(name, loc):
        empty = bpy.data.objects.new(name, None)
        empty.empty_display_type = "PLAIN_AXES"
        empty.empty_display_size = 0.04
        empty.location = Vector(loc)
        scene.collection.objects.link(empty)
        empty.parent = arm_obj
        empty.parent_type = "BONE"
        empty.parent_bone = "WeaponRoot"
        # Blender 骨子对象默认在尾端，需修正偏移到骨头起点空间
        empty.matrix_parent_inverse = Matrix.Translation((0.0, -0.18, 0.0))
        return empty

    add_socket("OpticCenter", (0.0, 0.024, reticle_z))
    add_socket("Muzzle", (0.0, 0.518, 0.022))
    add_socket("muzzle-flash", (0.0, 0.518, 0.022))

    # 7. 编写 4 条真实骨骼 NLA 动画 Clip
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    def reset_pose():
        for b in pb:
            b.location = Vector((0, 0, 0))
            b.rotation_euler = Euler((0, 0, 0), "XYZ")
            b.scale = Vector((1, 1, 1))

    def key_all(frame):
        for b in pb:
            b.keyframe_insert(data_path="location", frame=frame)
            b.keyframe_insert(data_path="rotation_euler", frame=frame)

    def push_action(name, frame_end):
        act = bpy.data.actions.new(name=name)
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        return act

    def finalize_nla(act):
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = act.name
        strip = track.strips.new(act.name, int(act.frame_range[0]), act)
        strip.action_frame_start = act.frame_range[0]
        strip.action_frame_end = act.frame_range[1]
        arm_obj.animation_data.action = None

    # Clip 1: idle (60 frames loop)
    act_idle = push_action("idle", 60)
    for f, dz, rx in [(1, 0.0, 0.0), (16, 0.0035, 0.008), (31, 0.0, 0.0), (46, -0.0035, -0.008), (60, 0.0, 0.0)]:
        reset_pose()
        pb["WeaponRoot"].location = Vector((0.0, 0.0, dz))
        pb["WeaponRoot"].rotation_euler = Euler((rx, 0.0, 0.0), "XYZ")
        key_all(f)
    finalize_nla(act_idle)

    # Clip 2: aim (30 frames loop, 微息稳定)
    act_aim = push_action("aim", 30)
    for f, dz in [(1, 0.0), (15, 0.0012), (30, 0.0)]:
        reset_pose()
        pb["WeaponRoot"].location = Vector((0.0, 0.0, dz))
        key_all(f)
    finalize_nla(act_aim)

    # Clip 3: fire (12 frames, 枪身后座 + 拉机柄高速往复)
    act_fire = push_action("fire", 12)
    reset_pose()
    key_all(1)
    pb["WeaponRoot"].location = Vector((0.0, -0.028, 0.005))
    pb["WeaponRoot"].rotation_euler = Euler((0.048, 0.0, -0.015), "XYZ")
    pb["BoltBone"].location = Vector((0.0, -0.055, 0.0))
    key_all(3)
    pb["WeaponRoot"].location = Vector((0.0, -0.012, 0.002))
    pb["WeaponRoot"].rotation_euler = Euler((0.018, 0.0, 0.0), "XYZ")
    pb["BoltBone"].location = Vector((0.0, -0.010, 0.0))
    key_all(7)
    reset_pose()
    key_all(12)
    finalize_nla(act_fire)

    # Clip 4: reload_m4a1_tactical (54 frames, 战术换弹全流程)
    act_reload = push_action("reload_m4a1_tactical", 54)
    reset_pose()
    key_all(1)

    # 8 帧：枪身向右上倾斜展示弹匣井，左手开始下移去抓弹匣
    reset_pose()
    pb["WeaponRoot"].location = Vector((-0.02, -0.01, 0.015))
    pb["WeaponRoot"].rotation_euler = Euler((0.18, -0.34, 0.14), "XYZ")
    pb["L_arm_02"].location = Vector((0.025, -0.14, -0.045))
    pb["L_arm_02"].rotation_euler = Euler((-0.25, 0.30, 0.25), "XYZ")
    key_all(8)

    # 18 帧：左手抓住旧弹匣并向下斜拔出
    reset_pose()
    pb["WeaponRoot"].location = Vector((-0.02, -0.01, 0.015))
    pb["WeaponRoot"].rotation_euler = Euler((0.20, -0.38, 0.16), "XYZ")
    pb["MagBone"].location = Vector((0.0, -0.04, -0.17))
    pb["MagBone"].rotation_euler = Euler((-0.22, 0.0, 0.0), "XYZ")
    pb["L_arm_02"].location = Vector((0.035, -0.18, -0.175))
    pb["L_arm_02"].rotation_euler = Euler((-0.32, 0.35, 0.28), "XYZ")
    key_all(18)

    # 27 帧：旧弹匣离开视野下缘取新弹匣
    reset_pose()
    pb["WeaponRoot"].location = Vector((-0.025, -0.015, 0.010))
    pb["WeaponRoot"].rotation_euler = Euler((0.22, -0.36, 0.15), "XYZ")
    pb["MagBone"].location = Vector((0.0, -0.06, -0.30))
    pb["MagBone"].rotation_euler = Euler((-0.35, 0.0, 0.0), "XYZ")
    pb["L_arm_02"].location = Vector((0.02, -0.21, -0.27))
    pb["L_arm_02"].rotation_euler = Euler((-0.40, 0.25, 0.22), "XYZ")
    key_all(27)

    # 36 帧：新弹匣干脆推入弹匣井卡紧
    reset_pose()
    pb["WeaponRoot"].location = Vector((-0.015, -0.005, 0.022))
    pb["WeaponRoot"].rotation_euler = Euler((0.16, -0.28, 0.10), "XYZ")
    pb["MagBone"].location = Vector((0.0, 0.0, 0.0))
    pb["MagBone"].rotation_euler = Euler((0.0, 0.0, 0.0), "XYZ")
    pb["L_arm_02"].location = Vector((0.025, -0.145, -0.055))
    pb["L_arm_02"].rotation_euler = Euler((-0.20, 0.24, 0.20), "XYZ")
    key_all(36)

    # 44 帧：左手绕过枪身右侧/或右腕配合拉动拉机柄上膛（BoltBone 后拉）
    reset_pose()
    pb["WeaponRoot"].location = Vector((0.0, -0.025, 0.015))
    pb["WeaponRoot"].rotation_euler = Euler((0.12, 0.22, -0.08), "XYZ")
    pb["BoltBone"].location = Vector((0.0, -0.060, 0.0))
    pb["L_arm_02"].location = Vector((0.055, -0.19, 0.065))
    pb["L_arm_02"].rotation_euler = Euler((0.15, 0.25, -0.22), "XYZ")
    key_all(44)

    # 54 帧：全组平滑回正待机握持
    reset_pose()
    key_all(54)
    finalize_nla(act_reload)

    bpy.ops.object.mode_set(mode="OBJECT")

    # 8. 导出轻量高精度 GLB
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
        export_animations=True,
        export_nla_strips=True,
        export_nla_strips_merged_animation_name="",
        export_skins=True,
    )
    size_bytes = os.path.getsize(out_glb)
    print(f"FPS_VIEWMODEL_BUILT: {out_glb} ({size_bytes} bytes)")


def main():
    argv = sys.argv
    if "--" in argv and len(argv) > argv.index("--") + 1:
        out_glb = argv[argv.index("--") + 1]
    else:
        out_glb = os.path.abspath(os.path.join(SCRIPT_DIR, "../../assets/combat/fps-viewmodel.glb"))
    build_fps_viewmodel(out_glb)


if __name__ == "__main__":
    main()
