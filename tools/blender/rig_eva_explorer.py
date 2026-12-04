"""
Blender Python (bpy) 第三人称 EVA 探索服绑骨与动画脚本 -> assets/combat/eva-explorer.glb
保留原高精扫描网格的 UV 与 PBR 贴图，将底脚归零 Z=0、水平居中，
根据真实网格切片自动测量肩/肘/腕/髋/膝/踝空间位置，
使用解剖学区域隔离 + 平滑胶囊距离权重算法绑定标准人形骨架并生成 6 条动作 Clip：
  Idle, Walk, Run, Aim, Reload, Dash

用法：
  blender --background --python tools/blender/rig_eva_explorer.py -- [out_glb] [source_glb]
"""
import math
import os
import sys
import bpy
from mathutils import Euler, Vector


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def point_to_segment_dist(p, a, b):
    ab = b - a
    len_sq = ab.length_squared
    if len_sq < 1e-8:
        return (p - a).length, 0.0
    t = max(0.0, min(1.0, (p - a).dot(ab) / len_sq))
    proj = a + ab * t
    return (p - proj).length, t


def centroid_for(pts, z0, z1, x_filter=None, fallback=None):
    sub = [p for p in pts if z0 <= p.z <= z1 and (x_filter is None or x_filter(p.x))]
    if not sub:
        return Vector(fallback)
    return Vector((
        sum(p.x for p in sub) / len(sub),
        sum(p.y for p in sub) / len(sub),
        sum(p.z for p in sub) / len(sub),
    ))


def rig_eva_explorer(out_glb, src_glb):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=src_glb)
    bpy.context.view_layer.update()

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"No mesh found in {src_glb}")
    mesh_obj = meshes[0]

    # 将现有世界变换烘焙进网格顶点，并把底脚严格贴齐 Z=0、水平居中，高度归一化至 1.80m
    world_mat = mesh_obj.matrix_world.copy()
    mesh_obj.parent = None
    mesh_obj.matrix_world = world_mat
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    verts = mesh_obj.data.vertices
    pts = [v.co.copy() for v in verts]
    min_z = min(p.z for p in pts)
    max_z = max(p.z for p in pts)
    height = max(0.1, max_z - min_z)
    scale = 1.80 / height
    cx = (min(p.x for p in pts) + max(p.x for p in pts)) * 0.5
    cy = (min(p.y for p in pts) + max(p.y for p in pts)) * 0.5

    for v in verts:
        v.co.x = (v.co.x - cx) * scale
        v.co.y = (v.co.y - cy) * scale
        v.co.z = (v.co.z - min_z) * scale
    mesh_obj.data.update()

    pts = [v.co.copy() for v in verts]
    H = 1.80

    # 自动测量各关节真实解剖坐标（已知正面在 -Y，A-Pose 手臂自然外展）
    hips_c = centroid_for(pts, H * 0.48, H * 0.53, lambda x: abs(x) < 0.16, (0.0, 0.0, H * 0.50))
    spine_c = centroid_for(pts, H * 0.60, H * 0.66, lambda x: abs(x) < 0.18, (0.0, 0.0, H * 0.63))
    chest_c = centroid_for(pts, H * 0.72, H * 0.78, lambda x: abs(x) < 0.20, (0.0, -0.02, H * 0.75))
    neck_c = centroid_for(pts, H * 0.80, H * 0.83, lambda x: abs(x) < 0.13, (0.0, -0.02, H * 0.81))
    head_top = Vector((neck_c.x, neck_c.y - 0.01, H * 0.98))

    # 手臂关节（严格左右侧采样）
    l_sh = centroid_for(pts, H * 0.73, H * 0.78, lambda x: -0.26 <= x <= -0.15, (-0.19, 0.0, H * 0.75))
    r_sh = centroid_for(pts, H * 0.73, H * 0.78, lambda x: 0.15 <= x <= 0.26, (0.19, 0.0, H * 0.75))
    l_el = centroid_for(pts, H * 0.58, H * 0.63, lambda x: x < -0.24, (-0.31, 0.01, H * 0.60))
    r_el = centroid_for(pts, H * 0.58, H * 0.63, lambda x: x > 0.24, (0.31, 0.01, H * 0.60))
    l_wr = centroid_for(pts, H * 0.45, H * 0.50, lambda x: x < -0.32, (-0.39, -0.03, H * 0.47))
    r_wr = centroid_for(pts, H * 0.45, H * 0.50, lambda x: x > 0.32, (0.39, -0.03, H * 0.47))
    l_hand_end = l_wr + (l_wr - l_el).normalized() * 0.13
    r_hand_end = r_wr + (r_wr - r_el).normalized() * 0.13

    # 下肢关节
    l_hip = centroid_for(pts, H * 0.44, H * 0.49, lambda x: -0.18 <= x <= -0.04, (-0.10, -0.02, H * 0.47))
    r_hip = centroid_for(pts, H * 0.44, H * 0.49, lambda x: 0.04 <= x <= 0.18, (0.10, -0.02, H * 0.47))
    l_knee = centroid_for(pts, H * 0.25, H * 0.30, lambda x: x < -0.03, (-0.12, -0.02, H * 0.27))
    r_knee = centroid_for(pts, H * 0.25, H * 0.30, lambda x: x > 0.03, (0.12, -0.02, H * 0.27))
    l_ankle = centroid_for(pts, H * 0.06, H * 0.10, lambda x: x < -0.03, (-0.13, 0.0, H * 0.08))
    r_ankle = centroid_for(pts, H * 0.06, H * 0.10, lambda x: x > 0.03, (0.13, 0.0, H * 0.08))
    l_toe = Vector((l_ankle.x, l_ankle.y - 0.13, 0.02))
    r_toe = Vector((r_ankle.x, r_ankle.y - 0.13, 0.02))

    # 创建标准人形骨架 Armature
    arm_data = bpy.data.armatures.new("EvaArmatureData")
    arm_obj = bpy.data.objects.new("Armature", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones
    bone_defs = {}

    def add_bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = parent
            b.use_connect = connect
        bone_defs[name] = (Vector(head), Vector(tail))
        return b

    b_hips = add_bone("Hips", hips_c, spine_c)
    b_spine = add_bone("Spine", spine_c, chest_c, b_hips, True)
    b_spine2 = add_bone("Spine2", chest_c, neck_c, b_spine, True)
    add_bone("Head", neck_c, head_top, b_spine2, True)

    b_lu = add_bone("LeftUpperArm", l_sh, l_el, b_spine2, False)
    b_ll = add_bone("LeftLowerArm", l_el, l_wr, b_lu, True)
    add_bone("Hand_L", l_wr, l_hand_end, b_ll, True)

    b_ru = add_bone("RightUpperArm", r_sh, r_el, b_spine2, False)
    b_rl = add_bone("RightLowerArm", r_el, r_wr, b_ru, True)
    add_bone("Hand_R", r_wr, r_hand_end, b_rl, True)

    b_lt = add_bone("LeftThigh", l_hip, l_knee, b_hips, False)
    b_ls = add_bone("LeftShin", l_knee, l_ankle, b_lt, True)
    add_bone("Foot_L", l_ankle, l_toe, b_ls, True)

    b_rt = add_bone("RightThigh", r_hip, r_knee, b_hips, False)
    b_rs = add_bone("RightShin", r_knee, r_ankle, b_rt, True)
    add_bone("Foot_R", r_ankle, r_toe, b_rs, True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # 解剖学区域隔离 + 平滑胶囊距离蒙皮（斜线分割确保腰胯挂包与大腿外侧不被手臂骨骼抓扯）
    mesh_obj.vertex_groups.clear()
    vgroups = {name: mesh_obj.vertex_groups.new(name=name) for name in bone_defs.keys()}

    pelvis_z = hips_c.z - 0.04
    shoulder_z = chest_c.z - 0.04
    wrist_z = l_wr.z - 0.05

    for v in verts:
        p = v.co
        # 随高度插值的手臂水平分割线：腕部外侧 x>0.295，肩部 x>0.215，彻底隔离腰胯挂包
        arm_t = max(0.0, min(1.0, (shoulder_z - p.z) / max(0.05, shoulder_z - wrist_z)))
        arm_split_x = 0.215 + 0.085 * arm_t

        if p.z < wrist_z:
            if p.x < -0.015:
                candidates = ["LeftThigh", "LeftShin", "Foot_L"]
            elif p.x > 0.015:
                candidates = ["RightThigh", "RightShin", "Foot_R"]
            else:
                candidates = ["Hips", "LeftThigh" if p.x < 0 else "RightThigh"]
        elif p.z < pelvis_z and abs(p.x) <= arm_split_x:
            if p.x < -0.015:
                candidates = ["LeftThigh", "LeftShin", "Foot_L"]
            elif p.x > 0.015:
                candidates = ["RightThigh", "RightShin", "Foot_R"]
            else:
                candidates = ["Hips", "LeftThigh" if p.x < 0 else "RightThigh"]
        elif p.z <= shoulder_z and p.x < -arm_split_x:
            candidates = ["LeftUpperArm", "LeftLowerArm", "Hand_L"]
        elif p.z <= shoulder_z and p.x > arm_split_x:
            candidates = ["RightUpperArm", "RightLowerArm", "Hand_R"]
        elif p.z >= neck_c.z + 0.02:
            candidates = ["Head", "Spine2"]
        else:
            candidates = ["Hips", "Spine", "Spine2", "Head"]
            if p.x < -0.16 and p.z > shoulder_z - 0.05:
                candidates.append("LeftUpperArm")
            elif p.x > 0.16 and p.z > shoulder_z - 0.05:
                candidates.append("RightUpperArm")

        scores = []
        for bname in candidates:
            a, b = bone_defs[bname]
            d, _ = point_to_segment_dist(p, a, b)
            # 指数柔和衰减，保留关节处自然平滑过渡
            w = 1.0 / ((d + 0.025) ** 3.2)
            scores.append((bname, w))

        scores.sort(key=lambda item: item[1], reverse=True)
        top = scores[:4]
        total_w = sum(w for _, w in top) or 1.0
        for bname, w in top:
            nw = w / total_w
            if nw > 0.005:
                vgroups[bname].add([v.index], nw, "REPLACE")

    arm_mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    arm_mod.object = arm_obj
    mesh_obj.parent = arm_obj

    # 6 条克制、流畅、无穿模的 NLA 动画
    bpy.context.scene.render.fps = 24
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    def reset_pose():
        for b in pb:
            b.location = Vector((0, 0, 0))
            b.rotation_euler = Euler((0, 0, 0), "XYZ")

    def key_all(frame):
        for b in pb:
            b.keyframe_insert("location", frame=frame)
            b.keyframe_insert("rotation_euler", frame=frame)

    def make_clip(name, key_fn, frames):
        act = bpy.data.actions.new(name=name)
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        for f in frames:
            reset_pose()
            key_fn(f)
            key_all(f)
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, int(act.frame_range[0]), act)
        strip.action_frame_start = act.frame_range[0]
        strip.action_frame_end = act.frame_range[1]
        arm_obj.animation_data.action = None

    # 1. Idle (48f) - 清晰可见的战术待机呼吸、重心微晃与警觉扫视
    def pose_idle(f):
        t = (f - 1) / 48.0 * math.tau
        breath = math.sin(t)
        sway = math.sin(t * 0.5)
        pb["Hips"].location = Vector((sway * 0.014, 0, breath * 0.022))
        pb["Hips"].rotation_euler = Euler((0.02, sway * 0.03, 0), "XYZ")
        pb["Spine"].rotation_euler = Euler((0.03 + breath * 0.035, 0, -sway * 0.03), "XYZ")
        pb["Head"].rotation_euler = Euler((breath * 0.025, sway * 0.14, 0), "XYZ")
        pb["RightUpperArm"].rotation_euler = Euler((-0.06 + breath * 0.04, 0.0, -0.04), "XYZ")
        pb["RightLowerArm"].rotation_euler = Euler((-0.18 - breath * 0.03, 0.0, 0.0), "XYZ")
        pb["LeftUpperArm"].rotation_euler = Euler((-0.05 + breath * 0.04, 0.0, 0.04), "XYZ")
        pb["LeftLowerArm"].rotation_euler = Euler((-0.15 - breath * 0.03, 0.0, 0.0), "XYZ")

    make_clip("Idle", pose_idle, [1, 7, 13, 19, 25, 31, 37, 43, 49])

    # 2. Walk (32f) - 清晰稳健战术迈步（双腿迈步、屈膝、脚踝微屈与手臂自然摆动）
    def pose_walk(f):
        t = (f - 1) / 32.0 * math.tau
        s = math.sin(t)
        c = math.cos(t)
        pb["Hips"].location = Vector((0, 0, abs(c) * 0.036 - 0.012))
        pb["Hips"].rotation_euler = Euler((0.03, 0, s * 0.06), "XYZ")
        pb["Spine"].rotation_euler = Euler((0.06, 0, -s * 0.07), "XYZ")
        pb["LeftThigh"].rotation_euler = Euler((-s * 0.44, 0, 0), "XYZ")
        pb["LeftShin"].rotation_euler = Euler((max(0.0, s) * 0.58 + 0.08, 0, 0), "XYZ")
        pb["Foot_L"].rotation_euler = Euler((-max(0.0, -s) * 0.18, 0, 0), "XYZ")
        pb["RightThigh"].rotation_euler = Euler((s * 0.44, 0, 0), "XYZ")
        pb["RightShin"].rotation_euler = Euler((max(0.0, -s) * 0.58 + 0.08, 0, 0), "XYZ")
        pb["Foot_R"].rotation_euler = Euler((-max(0.0, s) * 0.18, 0, 0), "XYZ")
        pb["RightUpperArm"].rotation_euler = Euler((-0.07 + s * 0.22, 0.0, -0.04), "XYZ")
        pb["RightLowerArm"].rotation_euler = Euler((-0.20, 0.0, 0.0), "XYZ")
        pb["LeftUpperArm"].rotation_euler = Euler((-0.07 - s * 0.22, 0.0, 0.04), "XYZ")
        pb["LeftLowerArm"].rotation_euler = Euler((-0.18, 0.0, 0.0), "XYZ")

    make_clip("Walk", pose_walk, [1, 5, 9, 13, 17, 21, 25, 29, 33])

    # 3. Run (24f) - 冲刺前倾大步幅
    def pose_run(f):
        t = (f - 1) / 24.0 * math.tau
        s = math.sin(t)
        c = math.cos(t)
        pb["Hips"].location = Vector((0, -0.02, abs(c) * 0.055 - 0.018))
        pb["Hips"].rotation_euler = Euler((0.12, 0, s * 0.08), "XYZ")
        pb["Spine"].rotation_euler = Euler((0.12, 0, -s * 0.09), "XYZ")
        pb["LeftThigh"].rotation_euler = Euler((-s * 0.62, 0, 0), "XYZ")
        pb["LeftShin"].rotation_euler = Euler((max(0.0, s) * 0.82 + 0.12, 0, 0), "XYZ")
        pb["Foot_L"].rotation_euler = Euler((-max(0.0, -s) * 0.24, 0, 0), "XYZ")
        pb["RightThigh"].rotation_euler = Euler((s * 0.62, 0, 0), "XYZ")
        pb["RightShin"].rotation_euler = Euler((max(0.0, -s) * 0.82 + 0.12, 0, 0), "XYZ")
        pb["Foot_R"].rotation_euler = Euler((-max(0.0, s) * 0.24, 0, 0), "XYZ")
        pb["RightUpperArm"].rotation_euler = Euler((-0.12 + s * 0.26, 0.0, -0.04), "XYZ")
        pb["RightLowerArm"].rotation_euler = Euler((-0.26, 0.0, 0.0), "XYZ")
        pb["LeftUpperArm"].rotation_euler = Euler((-0.12 - s * 0.26, 0.0, 0.04), "XYZ")
        pb["LeftLowerArm"].rotation_euler = Euler((-0.24, 0.0, 0.0), "XYZ")

    make_clip("Run", pose_run, [1, 4, 7, 10, 13, 16, 19, 22, 25])

    # 4. Aim (24f) - 举枪瞄准稳定姿态 + 呼吸微动（消除静态帧）
    def pose_aim(f):
        t = (f - 1) / 24.0 * math.tau
        breath = math.sin(t)
        pb["Hips"].location = Vector((0, 0, breath * 0.010))
        pb["Spine"].rotation_euler = Euler((0.05 + breath * 0.016, 0, -0.06), "XYZ")
        pb["Head"].rotation_euler = Euler((0.02 + breath * 0.01, 0, 0.06), "XYZ")
        pb["RightUpperArm"].rotation_euler = Euler((-0.24 + breath * 0.02, 0.06, -0.06), "XYZ")
        pb["RightLowerArm"].rotation_euler = Euler((-0.30, 0.0, -0.04), "XYZ")
        pb["LeftUpperArm"].rotation_euler = Euler((-0.20 + breath * 0.02, -0.06, 0.06), "XYZ")
        pb["LeftLowerArm"].rotation_euler = Euler((-0.26, 0.0, 0.04), "XYZ")

    make_clip("Aim", pose_aim, [1, 5, 9, 13, 17, 21, 25])

    # 5. Reload (36f) - 换弹收胸动作
    def pose_reload(f):
        p = math.sin(((f - 1) / 35.0) * math.pi)
        pb["Spine"].rotation_euler = Euler((0.09 * p + 0.03, 0, -0.07 * p), "XYZ")
        pb["Head"].rotation_euler = Euler((0.15 * p, 0, 0), "XYZ")
        pb["RightUpperArm"].rotation_euler = Euler((-0.18 - 0.08 * p, 0.05, -0.05), "XYZ")
        pb["RightLowerArm"].rotation_euler = Euler((-0.24 - 0.12 * p, 0.0, 0.0), "XYZ")
        pb["LeftUpperArm"].rotation_euler = Euler((-0.14 - 0.18 * p, -0.08, 0.08), "XYZ")
        pb["LeftLowerArm"].rotation_euler = Euler((-0.22 - 0.16 * p, 0.0, 0.0), "XYZ")

    make_clip("Reload", pose_reload, [1, 7, 13, 19, 25, 31, 36])

    # 6. Dash (16f) - 起势 -> 低姿脉冲前冲峰值 -> 回位（消除静态帧）
    def pose_dash(f):
        p = math.sin(((f - 1) / 15.0) * math.pi)
        pb["Hips"].location = Vector((0, -0.05 * p, -0.11 * p))
        pb["Hips"].rotation_euler = Euler((0.24 * p, 0, 0), "XYZ")
        pb["Spine"].rotation_euler = Euler((0.16 * p, 0, 0), "XYZ")
        pb["LeftThigh"].rotation_euler = Euler((-0.44 * p, 0, 0), "XYZ")
        pb["LeftShin"].rotation_euler = Euler((0.64 * p, 0, 0), "XYZ")
        pb["RightThigh"].rotation_euler = Euler((0.28 * p, 0, 0), "XYZ")
        pb["RightShin"].rotation_euler = Euler((0.40 * p, 0, 0), "XYZ")
        pb["RightUpperArm"].rotation_euler = Euler((-0.16 * p, 0.04 * p, -0.06 * p), "XYZ")
        pb["LeftUpperArm"].rotation_euler = Euler((-0.14 * p, -0.04 * p, 0.06 * p), "XYZ")

    make_clip("Dash", pose_dash, [1, 5, 9, 13, 16])

    bpy.ops.object.mode_set(mode="OBJECT")

    # 适度优化超大 2048px 纹理尺寸 -> 1024px + JPEG 压缩以控制单文件体积同时保留清晰质感
    for img in bpy.data.images:
        if img.name == "Render Result":
            continue
        if max(img.size[0], img.size[1]) > 1024:
            img.scale(1024, 1024)
            img.pack()

    os.makedirs(os.path.dirname(os.path.abspath(out_glb)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(out_glb),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=88,
        export_animations=True,
        export_nla_strips=True,
        export_nla_strips_merged_animation_name="",
        export_skins=True,
    )
    print(f"EVA_RIGGED: {out_glb} ({os.path.getsize(out_glb)} bytes)")


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    out_glb = args[0] if len(args) >= 1 else os.path.abspath(os.path.join(os.path.dirname(__file__), "../../assets/combat/eva-explorer.glb"))
    default_backup = r"D:\SolarAtlasLogs\univee-remake2-20261126\blender-pipeline\backup\eva-explorer.glb"
    src_glb = args[1] if len(args) >= 2 else (default_backup if os.path.exists(default_backup) else out_glb)
    rig_eva_explorer(out_glb, src_glb)


if __name__ == "__main__":
    main()
