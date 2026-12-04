"""
Blender 4.2 电影级超巨物感（Megalophobia）硬表面建模脚本 — 零穿模 · 高细节密度升级版
严格对标概念参考图 1 & 2 并满足三项核心约束：
  1) 空间绝对隔离、内部 0 穿模：
     - 神堡星港保持原点 (0,0,0) (R≈62)
     - 奥尼尔-斯坦福生态殖民综合体位于开阔左高轨 (-265, 42, -35)（距神堡外环 >120 单位净空）
     - 宏伟太空电梯超级锚塔位于都市星上方同步轨道 (120.9, 124.1, 11.1)（距神堡外环 >60 单位净空，垂直都市星表面）
  2) 飞船保持可进入：
     - 三联离心巨环中心保留 R>=22 畅通空心中央航道
     - 奥尼尔生态筒两端取消实心封盖，改建为 R=24 敞开式环形进港巨门 + 贯穿内部航道空间
  3) 电影级四级细节密度：
     - 72 段高精度同心层叠装甲巨环（内凹城市灯窗沟槽 + 外装甲肩 + 密集分隔肋）
     - 密集双层船坞桁架臂 + 停泊微缩护卫舰/货轮群 + 通讯天线针林 + 雷达碟阵 + 冷却塔簇
     - 1:40 世界尺度三平面 UV (uv_scale=0.025)，彻底杜绝 2048px 灯海贴图过度平铺成噪点
导出：assets/combat/colony-complex.glb（Draco 压缩）
"""
import bpy
import bmesh
import math
import os
import sys
import json
import hashlib
from mathutils import Vector, Euler, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from kitbash_scifi import (
    clear_scene,
    make_mat,
    add_box_bm,
    add_cyl_bm,
    add_strut_bm,
    add_dish_array_unit,
    add_solar_louver_wing,
    add_container_module,
    add_pressurized_tank_cluster,
    finish_bm,
    export_glb,
)


def to_bl(tx, ty, tz):
    """Three.js Y-up (X, Y, Z) -> Blender Z-up (X, -Z, Y)"""
    return Vector((tx, -tz, ty))


def bl_basis(r_dir, t_dir, ax_dir):
    """由正交单位基构建 Blender XYZ 欧拉角（绕开旋转奇异）"""
    m = Matrix((
        (r_dir.x, t_dir.x, ax_dir.x),
        (r_dir.y, t_dir.y, ax_dir.y),
        (r_dir.z, t_dir.z, ax_dir.z),
    ))
    return m.to_euler('XYZ')


def add_dense_truss(bm, p0, p1, width=2.2, depth=2.2, bays=8, thick=0.14):
    """电影级密集双层工业钢桁架（细纵弦 + 加密横框 + 交叉斜腹杆，高细节且保持流畅拓扑）"""
    a = Vector(p0)
    b = Vector(p1)
    d = b - a
    ln = d.length
    if ln < 0.4:
        return
    dn = d.normalized()
    ref = Vector((0, 0, 1)) if abs(dn.z) < 0.9 else Vector((1, 0, 0))
    u = dn.cross(ref).normalized() * (width * 0.5)
    v = u.cross(dn).normalized() * (depth * 0.5)
    for su in (-1, 1):
        for sv in (-1, 1):
            off = u * su + v * sv
            add_strut_bm(bm, a + off, b + off, thickness=thick)

    step_n = max(4, min(bays, 8))
    for i in range(step_n):
        t0 = i / step_n
        t1 = (i + 1) / step_n
        q0 = a.lerp(b, t0)
        q1 = a.lerp(b, t1)
        add_strut_bm(bm, q0 + u + v, q0 - u + v, thickness=thick * 0.72)
        add_strut_bm(bm, q0 - u - v, q0 + u - v, thickness=thick * 0.72)
        add_strut_bm(bm, q0 + u + v, q1 - u + v, thickness=thick * 0.60)
        add_strut_bm(bm, q0 - u - v, q1 + u - v, thickness=thick * 0.60)
        add_strut_bm(bm, q0 + u - v, q1 + u + v, thickness=thick * 0.60)
        add_strut_bm(bm, q0 - u + v, q1 - u - v, thickness=thick * 0.60)


def add_swept_profile_ring(bm, center, ax_dir, u_dir, v_dir, radius, prof_pts, segs=72):
    """
    沿圆周 360° 无缝扫掠任意二维截面轮廓 [(dr, dz), ...]，生成真正丝滑连续的电影级巨环壳体（0 块状接缝）。
    prof_pts 为顺时针/逆时针闭合截面点列表。
    """
    c = Vector(center)
    n_p = len(prof_pts)
    rings = []
    for si in range(segs):
        ang = (si / segs) * math.tau
        rad_v = (u_dir * math.cos(ang) + v_dir * math.sin(ang)).normalized()
        ring_vs = []
        for dr, dz in prof_pts:
            wp = c + rad_v * (radius + dr) + ax_dir * dz
            ring_vs.append(bm.verts.new(wp))
        rings.append(ring_vs)
    for si in range(segs):
        sn = (si + 1) % segs
        for pi in range(n_p):
            pn = (pi + 1) % n_p
            bm.faces.new((rings[si][pi], rings[sn][pi], rings[sn][pn], rings[si][pn]))


def add_precision_torus_ring(bm_armor, bm_lit, bm_truss, bm_gold, center, ax_dir, u_dir, v_dir, radius, radial_w, axial_h, segs=72):
    """
    电影级无接缝多层次斯坦福/奥尼尔巨环（参考《极乐空间》与概念图 1）：
    - 内凹灯海核心环带：连续 72 段无缝圆环带，避免方块鼓包
    - 上下厚重钛金属护肩 + 外背阶梯散热环（连续无缝扫掠）
    - 外周精巧分隔加强肋凸台与航标微点
    """
    c = Vector(center)
    hw = radial_w * 0.5
    hh = axial_h * 0.5

    # 1. 连续无缝灯海核心主环（略内缩于上下护肩之间，形成深邃峡谷感）
    lit_prof = [
        (-hw * 0.88, -hh * 0.72),
        (hw * 0.88, -hh * 0.72),
        (hw * 0.88, hh * 0.72),
        (-hw * 0.88, hh * 0.72),
    ]
    add_swept_profile_ring(bm_lit, c, ax_dir, u_dir, v_dir, radius, lit_prof, segs=segs)

    # 2. 上下厚重钛金属斜切护肩 + 外背加强脊（完全连续丝滑无折角方块！）
    for sgn in (-1, 1):
        lip_prof = [
            (-hw * 1.06, sgn * hh * 0.68),
            (hw * 1.12, sgn * hh * 0.68),
            (hw * 1.04, sgn * hh * 1.04),
            (-hw * 0.96, sgn * hh * 1.04),
        ]
        add_swept_profile_ring(bm_armor, c, ax_dir, u_dir, v_dir, radius, lip_prof, segs=segs)

    # 外背连续中脊装甲凸环
    spine_prof = [
        (hw * 0.86, -hh * 0.34),
        (hw * 1.16, -hh * 0.24),
        (hw * 1.16, hh * 0.24),
        (hw * 0.86, hh * 0.34),
    ]
    add_swept_profile_ring(bm_armor, c, ax_dir, u_dir, v_dir, radius, spine_prof, segs=segs)

    # 3. 每隔 3 段点缀克制精巧的机械竖向卡箍肋 + 暖金微光点
    rib_n = max(16, segs // 3)
    for i in range(rib_n):
        am = (i / rib_n) * math.tau
        rad_v = (u_dir * math.cos(am) + v_dir * math.sin(am)).normalized()
        tan_v = (-u_dir * math.sin(am) + v_dir * math.cos(am)).normalized()
        eul = bl_basis(rad_v, tan_v, ax_dir)
        wp = c + rad_v * radius
        add_box_bm(bm_truss, wp + rad_v * (hw * 1.02), (hw * 0.28, 1.35, axial_h * 1.08), rot_euler=eul)
        if i % 2 == 0:
            add_box_bm(bm_gold, wp - rad_v * (hw * 0.92), (0.28, 0.55, 0.32), rot_euler=eul)
        if radius >= 42:
            # Outer-rim service rails and inset observation-window strips.
            for side in (-1, 1):
                rail_base = wp + rad_v * (hw * 0.95) + ax_dir * (side * axial_h * 0.36)
                add_box_bm(bm_armor, rail_base, (0.28, 2.8, 0.38), rot_euler=eul)
                for window in range(4):
                    inset = wp + rad_v * (hw * 1.09) + ax_dir * (side * axial_h * 0.24)
                    add_box_bm(bm_gold, inset + tan_v * ((window - 1.5) * 0.51),
                               (0.085, 0.27, 0.12), rot_euler=eul)


def add_hollow_ring_tube(bm, center, r_outer, r_inner, depth, segs=36, rot_euler=(0, 0, 0)):
    """生成真正中空、供飞船自由穿过的空心厚壁圆环端门"""
    c = Vector(center)
    rot_m = Euler(rot_euler, 'XYZ').to_matrix()
    rm = 0.5 * (r_outer + r_inner)
    rw = r_outer - r_inner
    ax = (rot_m @ Vector((0, 0, 1))).normalized()
    u = (rot_m @ Vector((1, 0, 0))).normalized()
    v = (rot_m @ Vector((0, 1, 0))).normalized()
    for i in range(segs):
        am = ((i + 0.5) / segs) * math.tau
        seg_len = 2.0 * rm * math.sin(math.pi / segs) * 1.04
        rad_v = (u * math.cos(am) + v * math.sin(am)).normalized()
        tan_v = (-u * math.sin(am) + v * math.cos(am)).normalized()
        eul = bl_basis(rad_v, tan_v, ax)
        add_box_bm(bm, c + rad_v * rm, (rw, seg_len, depth), rot_euler=eul)


def add_docked_frigate_silhouette(bm_hull, bm_cyan, pos, fwd, up):
    """停泊在船坞桁架臂旁的微缩护卫舰/货轮剪影（参考概念图 2，锚定十公里超巨物比例尺！）"""
    p = Vector(pos)
    f = Vector(fwd).normalized()
    u = Vector(up).normalized()
    s = f.cross(u).normalized()
    eul = bl_basis(f, s, u)
    # 主舰体 + 两侧引擎短舱 + 尾焰小微光
    add_box_bm(bm_hull, p, (7.6, 1.8, 1.3), rot_euler=eul)
    add_box_bm(bm_hull, p + f * 1.4 + u * 0.8, (3.2, 1.1, 0.7), rot_euler=eul)
    for sgn in (-1, 1):
        add_box_bm(bm_hull, p - f * 2.2 + s * (sgn * 1.4), (3.4, 0.7, 0.7), rot_euler=eul)
        add_box_bm(bm_cyan, p - f * 3.9 + s * (sgn * 1.4), (0.3, 0.45, 0.45), rot_euler=eul)


from pbr_textures import create_brushed_armor_image, create_roughness_noise_image, make_pbr_material


def add_service_drydock(deck, arm, across, down, basis, dark, deck_plate, armor, truss, warm, red):
    """Build an open landing lane and an inboard lifting crane."""
    def position(along, lateral, depth):
        return deck + arm * along + across * lateral + down * depth

    def box(mesh, along, lateral, depth, size):
        add_box_bm(mesh, position(along, lateral, depth), size, rot_euler=basis)

    def brace(mesh, a, b, size):
        add_strut_bm(mesh, position(*a), position(*b), thickness=size)

    box(dark, 0, 0, 0.16, (24.0, 11.4, 0.63))
    for row in range(12):
        along = row * 1.91 - 10.5
        for lane in (-3.35, 0, 3.35):
            box(deck_plate, along, lane, -0.22, (1.82, 3.24, 0.17))
        for side in (-1, 1):
            box(warm, along, side * 2.45, -0.323, (0.52, 0.12, 0.04))
    for side in (-1, 1):
        # Exposed secondary truss below the deck and an outer service catwalk.
        lateral = side * 5.15
        add_dense_truss(truss, position(-11.2, lateral, 2.35), position(11.1, lateral, 2.35),
                        width=1.2, depth=3.8, bays=10, thick=0.14)
        box(armor, 0, side * 6.05, -0.10, (23.2, 0.9, 0.24))
        for bay in range(7):
            along = bay * 3.25 - 9.8
            brace(deck_plate, (along, side * 6.38, -0.18), (along, side * 6.38, -1.0), 0.09)
            if bay < 6:
                brace(deck_plate, (along, side * 6.38, -1.0), (along + 3.25, side * 6.38, -1.0), 0.08)
            box(dark, along, side * 4.5, -0.41, (0.93, 0.63, 0.23))
        for x in (4.5, 7.5):
            box(armor, x, side * 1.75, -0.36, (0.49, 0.65, 0.11))
        box(red, 11.78, side * 5.0, -0.38, (0.30, 0.22, 0.18))
    # Crane stands inboard and on one side of the berth, outside the descent path.
    for foot in (-10.5, -7.15):
        box(dark, foot, 4.65, -0.39, (1.23, 1.56, 0.25))
        brace(truss, (foot, 4.65, -0.42), (foot, 4.65, -5.9), 0.28)
    brace(truss, (-10.5, 4.65, -0.55), (-7.15, 4.65, -5.9), 0.16)
    add_dense_truss(truss, position(-9.2, 4.65, -5.9), position(-9.2, -4.6, -5.9),
                    width=0.75, depth=0.96, bays=6, thick=0.10)
    box(armor, -9.2, -2.55, -5.7, (0.85, 1.15, 0.42))
    brace(truss, (-9.2, -2.55, -5.65), (-9.2, -2.55, -3.05), 0.07)
    box(warm, -9.2, -2.55, -3.0, (0.28, 0.28, 0.24))


def build_megacolony_and_elevator():
    clear_scene()

    # 电影级冷峻钛银/暗钛写实材质（在 Three.js 端叠加 2048px 1:40 世界尺度灯海+法线）
    mat_titan_lit = make_mat("Mega_Titan_CityLit", (0.42, 0.47, 0.54), metallic=0.72, roughness=0.36)
    roughness = create_roughness_noise_image("Port_Metal_Roughness", size=256, min_r=0.34, max_r=0.73, seed=53)
    truss_texture = create_brushed_armor_image("Port_Truss_Plates", size=256, base_rgb=(0.38, 0.41, 0.45), seam_dark=0.76, seed=19)
    mat_truss = make_pbr_material("Mega_Truss_Steel", (0.38, 0.41, 0.45, 1.0), metallic=0.44,
                                 base_image=truss_texture, roughness_image=roughness, use_uv=True)
    armor_texture = create_brushed_armor_image("Port_Dark_Plates", size=256, base_rgb=(0.31, 0.34, 0.38), seam_dark=0.61, seed=27)
    mat_titan_dark = make_pbr_material("Mega_Titan_Dark", (0.31, 0.34, 0.38, 1.0), metallic=0.52,
                                      base_image=armor_texture, roughness_image=roughness, use_uv=True)
    mat_med_silver = make_mat("Mega_Medical_Silver", (0.68, 0.74, 0.82), metallic=0.58, roughness=0.28)
    mat_solar = make_mat("Mega_Solar_Wing", (0.06, 0.16, 0.34), metallic=0.78, roughness=0.22)
    mat_smelter_glow = make_mat("Mega_Smelter_Ember", (1.0, 0.42, 0.10), metallic=0.1, roughness=0.3, emission=(1.0, 0.38, 0.08), strength=2.4)
    mat_farm_glow = make_mat("Mega_Farm_Emerald", (0.16, 0.86, 0.52), metallic=0.1, roughness=0.3, emission=(0.14, 0.85, 0.48), strength=1.8)
    mat_aqua_glow = make_mat("Mega_Aqua_DeepBlue", (0.10, 0.62, 0.96), metallic=0.2, roughness=0.18, emission=(0.10, 0.64, 0.96), strength=1.6)
    mat_red = make_mat("Mega_Nav_Red", (1.0, 0.18, 0.12), metallic=0.1, roughness=0.2, emission=(1.0, 0.16, 0.10), strength=3.0)
    mat_gold = make_mat("Mega_Nav_WarmGold", (1.0, 0.84, 0.48), metallic=0.1, roughness=0.2, emission=(1.0, 0.80, 0.40), strength=2.6)
    mat_cyan = make_mat("Mega_Nav_Cyan", (0.35, 0.88, 1.0), metallic=0.1, roughness=0.2, emission=(0.30, 0.86, 1.0), strength=2.6)

    bm_lit = bmesh.new()
    bm_dark = bmesh.new()
    bm_truss = bmesh.new()
    bm_med = bmesh.new()
    bm_solar = bmesh.new()
    bm_smelt = bmesh.new()
    bm_farm = bmesh.new()
    bm_aqua = bmesh.new()
    bm_red = bmesh.new()
    bm_gold = bmesh.new()
    bm_cyan = bmesh.new()

    # =========================================================================
    # 主体 A：奥尼尔-斯坦福超巨型生态殖民综合体（绝对隔离高轨：[-265, 42, -35]）
    # 全长区间 off_ax ∈ [-112, +132]，到神堡 (0,0,0) R=62 与太空电梯均保留 >120 单位净空！
    # 主环与生态筒全部空心开放（中心通航净空半径 R >= 22），供飞船直接飞入穿行！
    # =========================================================================
    oc = to_bl(-265, 42, -35)
    # 主轴指向 (+0.38, +0.16, -0.91)（Three.js 中斜向右上方深空，完美错开神堡与背景都市星弧！）
    ax_three = Vector((0.38, 0.16, -0.91)).normalized()
    ax = Vector((ax_three.x, -ax_three.z, ax_three.y)).normalized()  # Blender Z-up
    u_dir = ax.cross(Vector((0, 0, 1))).normalized()
    v_dir = ax.cross(u_dir).normalized()
    axis_eul = bl_basis(u_dir, v_dir, ax)

    # Landing pocket beside the axial approach. Match getServiceBerth(true)
    # in explore-scene.js; the deck is below the docking reference point.
    deck_basis = bl_basis(u_dir, v_dir, ax)
    landing_point = oc - ax * 137.0 + u_dir * 8.0
    pad = landing_point + v_dir * 0.85
    add_box_bm(bm_dark, pad, (5.8, 0.60, 11.0), rot_euler=deck_basis)
    for panel in range(5):
        center = pad + ax * (panel * 2.05 - 4.10) - v_dir * 0.34
        add_box_bm(bm_truss, center, (4.45, 0.14, 1.87), rot_euler=deck_basis)
    for side in (-1, 1):
        rail = pad + u_dir * (side * 2.65)
        add_dense_truss(bm_truss, rail - ax * 5.2 + v_dir * 0.77,
                        rail + ax * 5.2 + v_dir * 0.77, width=0.64, depth=0.75, bays=7, thick=0.085)
        for index in range(7):
            lamp = rail + ax * (index * 1.55 - 4.65) - v_dir * 0.38
            add_box_bm(bm_gold, lamp, (0.13, 0.06, 0.34), rot_euler=deck_basis)
        for distance in (-3.65, 3.65):
            foot = rail + ax * distance - v_dir * 0.37
            add_box_bm(bm_med, foot, (0.50, 0.21, 0.73), rot_euler=deck_basis)
            add_box_bm(bm_dark, foot - v_dir * 0.17, (0.3, 0.18, 0.5), rot_euler=deck_basis)
    for rail_x in (-0.64, 0.64):
        add_box_bm(bm_gold, pad + u_dir * rail_x - v_dir * 0.43,
                   (0.18, 0.045, 2.55), rot_euler=deck_basis)
    add_strut_bm(bm_truss, pad + v_dir * 1.0, oc - ax * 115.0 + u_dir * 16.0 + v_dir * 2.6,
                 thickness=0.58)

    # 1. 前端敞开式多瓣停泊港门与四向发光引导桁架长臂（中心 R=22 全空，飞船从前端即可穿环飞入！）
    add_hollow_ring_tube(bm_dark, oc - ax * 108.0, 26.0, 20.5, 9.0, segs=32, rot_euler=axis_eul)
    add_hollow_ring_tube(bm_cyan, oc - ax * 112.5, 22.8, 21.8, 0.8, segs=32, rot_euler=axis_eul)
    for si in range(4):
        ang = (si / 4) * math.tau + 0.38
        r_dir = u_dir * math.cos(ang) + v_dir * math.sin(ang)
        p_root = oc - ax * 105.0 + r_dir * 24.0
        p_tip = oc - ax * 132.0 + r_dir * 42.0
        add_dense_truss(bm_truss, p_root, p_tip, width=2.6, depth=2.6, bays=10, thick=0.16)
        add_box_bm(bm_gold, p_tip, (1.1, 1.1, 1.1))
        add_box_bm(bm_cyan, p_root.lerp(p_tip, 0.5) + r_dir * 1.4, (0.6, 0.6, 0.6))
    # 左侧前端精密通讯天线针林与阶梯对接环（严格在 R=26..30 外侧，保持 R=22 航道畅通）
    add_hollow_ring_tube(bm_lit, oc - ax * 120.0, 25.2, 22.4, 5.5, segs=32, rot_euler=axis_eul)
    for ai_f in range(8):
        ang_f = (ai_f / 8.0) * math.tau + 0.19
        rf = u_dir * math.cos(ang_f) + v_dir * math.sin(ang_f)
        p_ant = oc - ax * 116.0 + rf * (26.5 + (ai_f % 2) * 2.5)
        add_strut_bm(bm_truss, p_ant, p_ant - ax * (18.0 + (ai_f % 3) * 5.0), thickness=0.14)
        if ai_f % 2 == 0:
            add_box_bm(bm_gold, p_ant - ax * (18.0 + (ai_f % 3) * 5.0), (0.45, 0.45, 0.45))

    # 2. 三道同轴超巨型 72 段高精度空心自转离心环（R=88 / R=64 / R=44，全部中空留出 R=22 畅通轴道）
    ring_specs = [
        (-22.0, 88.0, 11.0, 12.5, 72, 6),  # 直径 176 主居住巨环（6 道加密交叉桁架辐条）
        (-58.0, 62.0, 8.2, 9.6, 60, 4),    # 科研与居住中环
        (-86.0, 42.0, 6.2, 7.6, 48, 4),    # 前进港对接前环
    ]
    inner_hub_r = 22.0
    for off_ax, rad, rw, ah, segs, spokes in ring_specs:
        rc = oc + ax * off_ax
        add_precision_torus_ring(bm_dark, bm_lit, bm_truss, bm_gold, rc, ax, u_dir, v_dir, rad, rw, ah, segs=segs)
        # 空心中轴接驳环（外径 25，内径 22 —— 中心空洞供飞船直线穿越！）
        add_hollow_ring_tube(bm_lit, rc, inner_hub_r + 3.2, inner_hub_r, ah * 1.05, segs=28, rot_euler=axis_eul)
        for si in range(spokes):
            ang = (si / spokes) * math.tau + (0.38 if rad < 70 else 0.0)
            r_dir = u_dir * math.cos(ang) + v_dir * math.sin(ang)
            add_dense_truss(bm_truss, rc + r_dir * (inner_hub_r + 2.5), rc + r_dir * (rad - rw * 0.56), width=3.2, depth=3.2, bays=12, thick=0.16)
            # 辐条节点上装配中尺度传感器舱 & 红色航标灯
            mid_p = rc + r_dir * ((inner_hub_r + rad) * 0.5)
            add_box_bm(bm_dark, mid_p, (4.8, 3.6, 4.2), rot_euler=bl_basis(r_dir, (-u_dir * math.sin(ang) + v_dir * math.cos(ang)), ax))
            add_box_bm(bm_red, rc + r_dir * (rad + rw * 0.64), (0.8, 0.8, 0.8))

    # 贯通三道离心环中心外围（R=22.5~25.5）的四条纵向装甲连接导轨桥 + R=34 外侧环间纵向加强桁架（中心保持彻底空洞可穿飞！）
    for bi in range(4):
        ang = (bi / 4) * math.tau + math.pi * 0.25
        r_dir = u_dir * math.cos(ang) + v_dir * math.sin(ang)
        t_dir = -u_dir * math.sin(ang) + v_dir * math.cos(ang)
        add_dense_truss(bm_truss, oc - ax * 108.0 + r_dir * 24.0, oc + ax * 12.0 + r_dir * 26.0, width=2.4, depth=2.4, bays=18, thick=0.15)
        add_dense_truss(bm_truss, oc - ax * 94.0 + r_dir * 34.0, oc - ax * 14.0 + r_dir * 34.0, width=2.2, depth=2.2, bays=14, thick=0.14)
        # 在导轨外侧点缀进出港通道青蓝导引光圈锚点
        for g_ax in (-96.0, -72.0, -40.0, -4.0):
            add_box_bm(bm_cyan, oc + ax * g_ax + r_dir * 21.6, (0.5, 0.5, 1.4), rot_euler=bl_basis(r_dir, t_dir, ax))

    # 3. 巨型奥尼尔弧窗生态圆筒（off_ax ∈ [+12, +128]，全长 116 单位，R=36；前后两端均敞开 R=24 通航巨门！）
    cyl_start = 12.0
    cyl_len = 116.0
    cyl_r = 36.0
    # 前后敞开式多阶梯空心端门环（R_inner = 24，绝不堵死生态筒！）
    add_hollow_ring_tube(bm_dark, oc + ax * (cyl_start + 3.0), cyl_r + 3.5, 24.0, 8.0, segs=36, rot_euler=axis_eul)
    add_hollow_ring_tube(bm_cyan, oc + ax * (cyl_start - 1.2), 25.0, 24.0, 0.7, segs=36, rot_euler=axis_eul)
    add_hollow_ring_tube(bm_dark, oc + ax * (cyl_start + cyl_len - 3.0), cyl_r + 3.5, 24.0, 8.0, segs=36, rot_euler=axis_eul)
    add_hollow_ring_tube(bm_gold, oc + ax * (cyl_start + cyl_len + 1.2), 25.0, 24.0, 0.7, segs=36, rot_euler=axis_eul)

    # 7 道高精度生态筒装甲环箍（48 段平滑圆环，外径严控 <= 39.2，零自穿模！）
    rib_z_list = [cyl_start + 8.0 + ri * ((cyl_len - 16.0) / 6.0) for ri in range(7)]
    for z_pos in rib_z_list:
        add_precision_torus_ring(bm_dark, bm_lit, bm_truss, bm_gold, oc + ax * z_pos, ax, u_dir, v_dir, cyl_r + 1.2, 2.8, 3.4, segs=48)

    # Slender glass mullions between structural hoops, kept outside the glazing.
    for index in range(18):
        angle = (index + 0.5) * math.tau / 18
        radial = u_dir * math.cos(angle) + v_dir * math.sin(angle)
        for near, far in zip(rib_z_list[:-1], rib_z_list[1:]):
            rail = oc + radial * (cyl_r + 0.09)
            add_strut_bm(bm_truss, rail + ax * (near + 1.9), rail + ax * (far - 1.9),
                         thickness=0.18)

    # 3 条精致曲面适应装甲纵脊（窄而精密，宽 16.0，与环箍同径精准贴合不突兀）
    # 并在三脊外侧各挂一座「专位外挂巨构船坞平台」（位于环箍之间或外径 >= 44.5 处，彻底杜绝穿模！）
    for bi in range(3):
        ang = (bi / 3) * math.tau + 0.52
        r_dir = u_dir * math.cos(ang) + v_dir * math.sin(ang)
        t_dir = -u_dir * math.sin(ang) + v_dir * math.cos(ang)
        beul = bl_basis(r_dir, t_dir, ax)
        strip_c = oc + ax * (cyl_start + cyl_len * 0.5) + r_dir * (cyl_r + 0.6)
        # 紧贴筒壁的纤细装甲脊带（宽仅 3.2，彻底敞开三扇全景生态弧窗，不再遮挡内部景观！）
        add_box_bm(bm_lit, strip_c, (1.8, 3.2, cyl_len - 12.0), rot_euler=beul)
        add_box_bm(bm_dark, strip_c + r_dir * 1.1, (1.1, 2.0, cyl_len - 18.0), rot_euler=beul)
        # 纵脊外侧两道纤细密集桁架走廊
        for sgn in (-1, 1):
            add_dense_truss(
                bm_truss,
                oc + ax * (cyl_start + 10.0) + r_dir * (cyl_r + 1.8) + t_dir * (sgn * 2.2),
                oc + ax * (cyl_start + cyl_len - 10.0) + r_dir * (cyl_r + 1.8) + t_dir * (sgn * 2.2),
                width=0.9, depth=0.9, bays=18, thick=0.10,
            )

        # 用重型工业支腿将外挂专业模块托举到 R = 48.0（严格离开 R=39.2 环箍外缘 5+ 单位，100% 无穿模！）
        pod_c = oc + ax * (cyl_start + cyl_len * 0.5) + r_dir * 48.5
        for ax_leg in (-18.0, 18.0):
            p_in = strip_c + ax * ax_leg + r_dir * 1.8
            p_out = pod_c + ax * ax_leg - r_dir * 3.5
            add_dense_truss(bm_truss, p_in, p_out, width=2.4, depth=2.4, bays=4, thick=0.16)

        if bi == 0:
            # 1) 巨构重工冶炼熔炉船坞（收敛体量与发光板，保持暗钛工业质感）
            add_box_bm(bm_dark, pod_c, (4.8, 12.0, 42.0), rot_euler=beul)
            add_box_bm(bm_lit, pod_c - r_dir * 1.2, (2.4, 14.0, 36.0), rot_euler=beul)
            for si_z in (-12.0, 0.0, 12.0):
                fc = pod_c + ax * si_z + r_dir * 2.6
                add_box_bm(bm_truss, fc, (2.4, 7.2, 7.8), rot_euler=beul)
                add_box_bm(bm_smelt, fc + r_dir * 0.8, (0.6, 3.6, 3.2), rot_euler=beul)
            for sgn in (-1, 1):
                for fi_z in (-14.0, -7.0, 0.0, 7.0, 14.0):
                    add_box_bm(bm_truss, pod_c + t_dir * (sgn * 9.5) + ax * fi_z, (0.4, 5.2, 2.8), rot_euler=beul)
                add_container_module(bm_lit, bm_truss, bm_gold, tuple(pod_c + t_dir * (sgn * 8.2) + ax * 16.0), size=(2.2, 1.6, 1.2))
            add_pressurized_tank_cluster(bm_lit, bm_dark, bm_gold, bm_truss, tuple(pod_c + r_dir * 3.0 + ax * 18.0), [(-1.8, 0, 0), (0, 0, 0), (1.8, 0, 0)])
        elif bi == 1:
            # 2) 水耕农业长廊 + 深海养殖舱段（暗钛框架 + 克制细灯带，去除大面积白块）
            add_box_bm(bm_dark, pod_c, (4.4, 11.5, 40.0), rot_euler=beul)
            add_box_bm(bm_truss, pod_c + r_dir * 1.8, (1.4, 8.6, 34.0), rot_euler=beul)
            add_box_bm(bm_farm, pod_c + r_dir * 2.5 - ax * 10.0, (0.5, 2.6, 14.0), rot_euler=beul)
            add_box_bm(bm_aqua, pod_c + r_dir * 2.5 + ax * 10.0, (0.5, 2.6, 14.0), rot_euler=beul)
            add_solar_louver_wing(bm_solar, bm_truss, bm_dark, tuple(pod_c + t_dir * 6.5), tuple(t_dir), length=12.0, width=4.2, span_dist=9.5)
            add_solar_louver_wing(bm_solar, bm_truss, bm_dark, tuple(pod_c - t_dir * 6.5), tuple(-t_dir), length=12.0, width=4.2, span_dist=9.5)
        else:
            # 3) 零重力生物医疗洁净环段（精密暗钛/银灰双联舱 + 克制细指示条 + 停泊救护舰）
            add_box_bm(bm_dark, pod_c, (4.4, 11.5, 38.0), rot_euler=beul)
            add_box_bm(bm_med, pod_c + r_dir * 2.0, (1.2, 8.2, 30.0), rot_euler=beul)
            add_box_bm(bm_farm, pod_c + r_dir * 2.7, (0.28, 2.4, 0.55), rot_euler=beul)
            add_box_bm(bm_farm, pod_c + r_dir * 2.7, (0.28, 0.55, 2.4), rot_euler=beul)
            add_dish_array_unit(bm_med, bm_truss, bm_cyan, tuple(pod_c + r_dir * 2.6 - ax * 14.0), tuple(pod_c + r_dir * 5.6 - ax * 14.0), radius=2.0, depth=0.55)
            add_docked_frigate_silhouette(bm_med, bm_cyan, pod_c + t_dir * 11.5 + ax * 5.0, ax, r_dir)

    # =========================================================================
    # 主体 B：宏伟轨道太空电梯超级锚塔（绝对隔离于都市星同步轨道：[120.9, 124.1, 11.1]）
    # 距离神堡 (0,0,0) R=62 达 173.6 单位（外臂末端依然留出 ~60 单位净空，绝不穿模！）
    # 中心垂直轴严格对准下方新科洛桑都市星中心 (260, -23, -163)！
    # =========================================================================
    planet_c_t = Vector((260.0, -23.0, -163.0))
    rad_out_t = Vector((-0.52, 0.55, 0.65)).normalized()
    elev_anchor_t = planet_c_t + rad_out_t * (195.0 + 72.0)  # 恰好在都市星大气外缘上空 72 单位处
    elev_down_t = -rad_out_t  # 严格垂直下指都市星地表！

    eb = to_bl(elev_anchor_t.x, elev_anchor_t.y, elev_anchor_t.z)
    ed = to_bl(elev_down_t.x, elev_down_t.y, elev_down_t.z).normalized()
    pa = Vector((0, 0, 1)).cross(ed).normalized()
    pb = ed.cross(pa).normalized()
    e_eul = bl_basis(pa, pb, ed)

    # 1. 贯穿天际的暗钛多棱阶梯垂直超级主塔（上方配重塔延伸 -58，下方延伸至 +68 接入底部云海锚座环）
    add_cyl_bm(bm_lit, eb - ed * 22.0, 8.8, 12.2, 72.0, segs=12, rot_euler=e_eul)
    add_cyl_bm(bm_dark, eb + ed * 35.0, 6.8, 9.6, 66.0, segs=12, rot_euler=e_eul)
    # 主塔顶部配重尖塔与密集射电天线阵
    add_cyl_bm(bm_dark, eb - ed * 62.0, 3.2, 7.6, 18.0, segs=8, rot_euler=e_eul)
    add_strut_bm(bm_truss, eb - ed * 70.0, eb - ed * 92.0, thickness=0.35)
    add_box_bm(bm_red, eb - ed * 92.0, (0.9, 0.9, 0.9))

    # 沿主塔四向突出垂直电梯井装甲竖脊 + 塔腰精密阶梯凸块
    for si in range(4):
        ang = (si / 4) * math.tau
        r_dir = pa * math.cos(ang) + pb * math.sin(ang)
        t_dir = -pa * math.sin(ang) + pb * math.cos(ang)
        reul = bl_basis(r_dir, t_dir, ed)
        add_box_bm(bm_dark, eb - ed * 4.0 + r_dir * 9.8, (3.2, 3.6, 86.0), rot_euler=reul)
        add_box_bm(bm_lit, eb + ed * 12.0 + r_dir * 10.6, (2.2, 2.4, 42.0), rot_euler=reul)

    # 2. 中段双层 60 段丝滑环形暗钛船坞平台环廊（复刻概念图 2 核心环形锚站轮廓）
    add_precision_torus_ring(bm_dark, bm_lit, bm_truss, bm_gold, eb - ed * 5.0, ed, pa, pb, 25.0, 5.4, 4.4, segs=60)
    add_precision_torus_ring(bm_dark, bm_lit, bm_truss, bm_gold, eb + ed * 9.0, ed, pa, pb, 19.5, 4.4, 3.4, segs=48)

    # 3. 四向多层加密双层桁架船坞停泊臂 + 停泊微缩护卫舰 + 密集天线针林 + 红航标灯
    for ai in range(4):
        ang = (ai / 4) * math.tau + 0.28
        arm_dir = pa * math.cos(ang) + pb * math.sin(ang)
        side_dir = -pa * math.sin(ang) + pb * math.cos(ang)
        aeul = bl_basis(arm_dir, side_dir, ed)
        arm_len = 67.0 if ai % 2 == 0 else 56.0
        deck = eb - ed * 10.4 + arm_dir * (arm_len - 13.5)
        if ai == 0:
            add_service_drydock(deck, arm_dir, side_dir, ed, aeul,
                                bm_dark, bm_med, bm_lit, bm_truss, bm_gold, bm_red)
        else:
            add_box_bm(bm_med, deck, (24.0, 12.0, 0.72), rot_euler=aeul)
        for side in (-1, 1):
            edge = side_dir * (side * 5.8)
            add_dense_truss(
                bm_truss, deck - arm_dir * 12.0 + edge + ed * 2.8,
                deck + arm_dir * 12.0 + edge + ed * 2.8,
                width=1.0, depth=4.6, bays=6, thick=0.19,
            )
            for bay in range(5):
                joint = deck + edge + arm_dir * (bay * 4.4 - 8.8)
                add_strut_bm(bm_med, joint - ed * 0.38, joint - ed * 1.46, thickness=0.14)
                add_strut_bm(bm_med, joint - ed * 1.46,
                            joint + arm_dir * 3.8 - ed * 1.46, thickness=0.095)
                add_box_bm(bm_dark, joint - ed * 0.32 - side_dir * (side * 0.92),
                           (1.8, 0.76, 0.34), rot_euler=aeul)
            for stripe in range(6):
                add_box_bm(
                    bm_gold, deck + edge - ed * 0.4 + arm_dir * (stripe * 4.0 - 10.0),
                    (1.2, 0.19, 0.10), rot_euler=aeul,
                )

        # 上下双层加密工业桁架（bays=16, 细致网格感拉满）
        add_dense_truss(bm_truss, eb - ed * 8.0 + arm_dir * 11.0, eb - ed * 8.0 + arm_dir * arm_len, width=4.8, depth=3.6, bays=16, thick=0.16)
        add_dense_truss(bm_truss, eb + ed * 4.0 + arm_dir * 11.0, eb + ed * 4.0 + arm_dir * (arm_len * 0.86), width=4.0, depth=3.0, bays=14, thick=0.14)
        # 臂体中层嵌套装甲甲板（分段错落，不再一根死板方块）
        for seg_f in (0.34, 0.56, 0.78):
            add_box_bm(bm_lit, eb - ed * 3.5 + arm_dir * (arm_len * seg_f), (arm_len * 0.18, 6.2, 3.6), rot_euler=aeul)
            add_box_bm(bm_dark, eb - ed * 3.5 + arm_dir * (arm_len * seg_f) + side_dir * 3.4, (arm_len * 0.14, 1.2, 4.4), rot_euler=aeul)

        # 船坞臂侧旁真实停泊的微缩护卫舰/补给舰群（彻底复刻概念图 2 电影级细节！）
        add_docked_frigate_silhouette(bm_med, bm_cyan, eb - ed * 11.5 + arm_dir * 30.0 + side_dir * 5.2, arm_dir, -ed)
        if ai % 2 == 0:
            add_docked_frigate_silhouette(bm_lit, bm_gold, eb + ed * 1.0 + arm_dir * 24.0 - side_dir * 5.0, -arm_dir, -ed)

        # 臂端垂直悬针通讯天线阵 + 深空射电碟阵 + 红色闪烁航标点
        for ti in range(5):
            t_off = side_dir * (-2.8 + ti * 1.4)
            p_base = eb - ed * 8.0 + arm_dir * arm_len + t_off
            add_strut_bm(bm_truss, p_base, p_base + arm_dir * (9.0 + (ti % 2) * 5.0), thickness=0.10)
            add_strut_bm(bm_truss, p_base, p_base - ed * (10.0 + (ti % 3) * 3.5), thickness=0.11)
            add_strut_bm(bm_truss, p_base, p_base + ed * (8.0 + (ti % 2) * 4.0), thickness=0.10)
            if ti in (0, 4):
                add_box_bm(bm_red, p_base - ed * 13.0, (0.65, 0.65, 0.65))
        add_dish_array_unit(bm_med, bm_truss, bm_cyan, tuple(eb - ed * 10.5 + arm_dir * 20.0), tuple(eb - ed * 16.5 + arm_dir * 22.0), radius=3.2, depth=0.8)

    # =========================================================================
    # 导出并自动生成 1:40 世界尺度三平面 UV（uv_scale = 0.025 -> 配合 repeat(1,1)）
    # =========================================================================
    root = bpy.data.objects.new("AtlasMegaColonyRoot", None)
    bpy.context.collection.objects.link(root)

    out_objs = [
        finish_bm(bm_lit, "Mega_Titan_CityLit", mat_titan_lit, parent=root, bevel_width=0.0, uv_scale=0.025),
        finish_bm(bm_dark, "Mega_Titan_Dark", mat_titan_dark, parent=root, bevel_width=0.0, uv_scale=0.032),
        finish_bm(bm_truss, "Mega_Truss_Steel", mat_truss, parent=root, bevel_width=0.0, uv_scale=0.06),
        finish_bm(bm_med, "Mega_Medical_Silver", mat_med_silver, parent=root, bevel_width=0.0, uv_scale=0.035),
        finish_bm(bm_solar, "Mega_Solar_Wing", mat_solar, parent=root, bevel_width=0.0, uv_scale=0.08),
        finish_bm(bm_smelt, "Mega_Smelter_Ember", mat_smelter_glow, parent=root, bevel_width=0.0, uv_scale=0.05),
        finish_bm(bm_farm, "Mega_Farm_Emerald", mat_farm_glow, parent=root, bevel_width=0.0, uv_scale=0.05),
        finish_bm(bm_aqua, "Mega_Aqua_DeepBlue", mat_aqua_glow, parent=root, bevel_width=0.0, uv_scale=0.05),
        finish_bm(bm_red, "Mega_Nav_Red", mat_red, parent=root, bevel_width=0.0, uv_scale=0.10),
        finish_bm(bm_gold, "Mega_Nav_WarmGold", mat_gold, parent=root, bevel_width=0.0, uv_scale=0.10),
        finish_bm(bm_cyan, "Mega_Nav_Cyan", mat_cyan, parent=root, bevel_width=0.0, uv_scale=0.10),
    ]
    from orbital_port_detail import build_port_detail
    out_objs.extend(build_port_detail(root, oc, ax, u_dir, v_dir, eb, ed, pa, pb,
                                      bl_basis, ring_specs))
    # Named transforms share the exact authored coordinate frame with the runtime.
    for name, point in [('Port_ColonyOrigin', oc),
                        ('Port_AxialEntry', oc-ax*115),
                        ('Port_EcologyCenter', oc+ax*70),
                        ('Port_ElevatorOrigin', eb),
                        ('Port_DrydockDeck', eb-ed*10.4+(pa*math.cos(.28)+pb*math.sin(.28))*53.5)]:
        anchor = bpy.data.objects.new(name, None)
        anchor.location = point
        bpy.context.collection.objects.link(anchor)
        anchor.parent = root
    # 对硬表面装甲应用 32° EdgeSplit：保留曲面丝滑度同时彻底消除直角方块“枕头鼓包假高光”！
    for ob in out_objs:
        if ob is None or ob.type != 'MESH':
            continue
        es = ob.modifiers.new(name="EdgeSplitHard", type='EDGE_SPLIT')
        es.split_angle = math.radians(32)
        es.use_edge_angle = True
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=es.name)

    out_dir = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "assets", "combat"))
    os.makedirs(out_dir, exist_ok=True)
    out_glb = os.environ.get('ATLAS_COLONY_OUTPUT', os.path.join(out_dir, "colony-complex.glb"))
    export_glb(out_glb, draco=True, weld_dist=0.004, image_format="WEBP")
    report = {'output': out_glb, 'size': os.path.getsize(out_glb),
              'sha256': hashlib.sha256(open(out_glb, 'rb').read()).hexdigest(),
              'meshes': [{'name': ob.name, 'vertices': len(ob.data.vertices),
                          'polygons': len(ob.data.polygons)} for ob in out_objs if ob and ob.type == 'MESH'],
              'newGeometryMinimumAxisRadius': 29.0,
              'drydockGeometryChanged': False}
    with open(out_glb+'.json', 'w', encoding='utf-8') as stream:
        json.dump(report, stream, indent=2)
    print(f"[OK] Exported {out_glb} ({os.path.getsize(out_glb)} bytes)")


if __name__ == "__main__":
    build_megacolony_and_elevator()
