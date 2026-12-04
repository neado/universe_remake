"""
Blender 4.x Python 脚本：ATLAS DRIFT 神堡级五悬臂轨道城市 + 科研前哨 + 古星门 + 巡逻护卫舰
设计规范（按用户审定方案）：
1) assets/combat/atlas-station.glb：
   - 经典五悬臂半围合峡谷式神堡构型（Citadel 5-Ward Canyon）
   - 中心碧蓝环状水景生态区 + 双倍高耸白金不对称双峰议会主塔（Citadel Sovereign Spire）
   - 5 条纯净陶瓷钛白 × 深曜石黑 × 电光冰蓝导轨 × 香槟金点缀的巨型斜切城市悬臂，内壁铺满阶梯摩天楼暖金窗带、跨线冰蓝光桥与内嵌蓝色几何停泊港门
   - 五条悬臂外围环绕一圈 10 分节「悬浮能量护盾外环」（Segmented Floating Halo Shield Ring）
   - 左翼一体式客运空港、右翼模块化重工货港、底部磁轨几何深空旗舰船坞与现有航线坐标 100% 对齐
2) assets/combat/research-outpost.glb：钛白黑金冰蓝三碟射电科研前哨
3) assets/combat/ancient-stargate.glb：24 分节精密阶梯合金古星门
4) assets/combat/escort-frigate.glb：神堡舰队锋利斜切巡逻护卫舰
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix, Euler, Vector

sys.path.insert(0, os.path.dirname(__file__))
import kitbash_scifi as kb


def build_station(out_glb, clay=False, draco=True):
    kb.clear_scene()
    # 纯净陶瓷钛白主甲 + 深曜石黑内衬 + 电光冰蓝能量导轨 + 香槟金精密点缀
    m_hull = kb.make_mat("StationTitanium", (0.88, 0.90, 0.94), metallic=0.14, roughness=0.34, clay=clay)
    m_slate = kb.make_mat("StationSlate", (0.58, 0.63, 0.70), metallic=0.48, roughness=0.30, clay=clay)
    m_obsidian = kb.make_mat("StationCharcoal", (0.07, 0.08, 0.12), metallic=0.82, roughness=0.28, clay=clay)
    m_solar = kb.make_mat("StationSolar", (0.05, 0.14, 0.30), metallic=0.88, roughness=0.18, clay=clay)
    m_gold = kb.make_mat("StationGold", (0.86, 0.68, 0.36), metallic=0.86, roughness=0.24, clay=clay)
    m_cyan = kb.make_mat("StationCyan", (0.24, 0.84, 1.0), metallic=0.0, roughness=0.10, emission=(0.24, 0.84, 1.0), strength=2.8, clay=clay)
    m_warm = kb.make_mat("StationWarm", (1.0, 0.84, 0.50), metallic=0.0, roughness=0.12, emission=(1.0, 0.84, 0.50), strength=2.6, clay=clay)
    m_bio = kb.make_mat("StationBioDome", (0.18, 0.46, 0.30), metallic=0.04, roughness=0.72, clay=clay)
    m_water = kb.make_mat("StationBioWater", (0.06, 0.58, 0.78), metallic=0.15, roughness=0.10, emission=(0.05, 0.42, 0.62), strength=0.85, clay=clay)
    m_red = kb.make_mat("StationRed", (1.0, 0.28, 0.18), metallic=0.0, roughness=0.12, emission=(1.0, 0.28, 0.18), strength=2.2, clay=clay)

    bm_hull, bm_slate, bm_obs = bmesh.new(), bmesh.new(), bmesh.new()
    bm_solar, bm_gold, bm_cyan = bmesh.new(), bmesh.new(), bmesh.new()
    bm_warm, bm_bio, bm_water, bm_red = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    bm_greeble = bmesh.new()

    base_z = -2.2

    # =========================================================================
    # 1. 中心璀璨碧蓝水景神堡环 (Presidium Ring) & 双倍高耸白金双峰议会主塔 (Citadel Spire)
    # =========================================================================
    # 底部多阶梯神堡圆盘基座（零杂乱黑棍，全部采用干净利落的钛白/曜石黑几何倒锥盘）
    kb.add_cyl_bm(bm_obs, (0, 0, base_z - 1.55), 2.4, 4.8, 1.35, segs=40)
    kb.add_cyl_bm(bm_hull, (0, 0, base_z - 0.55), 4.9, 5.85, 0.72, segs=48)
    kb.add_cyl_bm(bm_gold, (0, 0, base_z - 0.16), 5.88, 5.92, 0.10, segs=48)
    # 外堤钛白环岸 + 内环璀璨碧蓝发光水景渠
    for i in range(48):
        a = (i / 48.0) * math.tau
        rx, ry = math.cos(a) * 5.45, math.sin(a) * 5.45
        kb.add_box_bm(bm_hull, (rx, ry, base_z + 0.14), (0.68, 0.76, 0.34), (0, 0, a))
        kb.add_box_bm(bm_cyan, (rx * 0.94, ry * 0.94, base_z + 0.28), (0.08, 0.74, 0.06), (0, 0, a))
    kb.add_cyl_bm(bm_water, (0, 0, base_z + 0.04), 5.12, 5.12, 0.12, segs=48)

    # 中心翡翠绿洲岛屿与香槟金环廊
    kb.add_cyl_bm(bm_hull, (0, 0, base_z + 0.18), 2.55, 2.35, 0.28, segs=36)
    kb.add_cyl_bm(bm_gold, (0, 0, base_z + 0.33), 2.38, 2.32, 0.06, segs=36)
    kb.add_cyl_bm(bm_bio, (0, 0, base_z + 0.36), 2.18, 2.05, 0.12, segs=32)
    for p_i in range(10):
        pa = (p_i / 10.0) * math.tau
        px, py = math.cos(pa) * 1.82, math.sin(pa) * 1.82
        kb.add_cyl_bm(bm_bio, (px, py, base_z + 0.50), 0.28, 0.14, 0.22, segs=8)

    # 双倍高耸宏伟的白金不对称双峰议会主塔（总高从 base_z 直冲 +19.8，比旧版高整整一倍！）
    # 塔座优雅内收飞扶壁（6 道流线白金斜翼）
    for f_i in range(6):
        fa = (f_i / 6.0) * math.tau + math.radians(15)
        fx, fy = math.cos(fa), math.sin(fa)
        kb.add_strut_bm(bm_hull, (fx * 1.95, fy * 1.95, base_z + 0.35), (fx * 0.68, fy * 0.68, base_z + 5.8), thickness=0.34)
        kb.add_strut_bm(bm_gold, (fx * 2.04, fy * 2.04, base_z + 0.40), (fx * 0.74, fy * 0.74, base_z + 5.6), thickness=0.09)

    # 主峰 A（最高白瓷刀锋巨塔：直达 z = +19.6）
    spire_levels_a = [
        (base_z + 2.8, 1.15, 0.92, 5.2),
        (base_z + 7.6, 0.86, 0.66, 5.0),
        (base_z + 12.2, 0.62, 0.44, 4.8),
        (base_z + 16.5, 0.40, 0.18, 4.4),
        (base_z + 19.6, 0.16, 0.03, 2.4),
    ]
    for sz_c, r_bot, r_top, h_seg in spire_levels_a:
        kb.add_cyl_bm(bm_hull, (-0.18, 0.12, sz_c), r_bot, r_top, h_seg, segs=6, rot_euler=(0, 0, math.radians(18)))
    # 副峰 B（不对称伴生副刀锋塔：直达 z = +15.2，形成图 1 经典双峰剪影）
    spire_levels_b = [
        (base_z + 2.4, 0.82, 0.65, 4.4),
        (base_z + 6.4, 0.62, 0.46, 4.2),
        (base_z + 10.2, 0.44, 0.28, 3.8),
        (base_z + 13.6, 0.26, 0.05, 3.4),
    ]
    for sz_c, r_bot, r_top, h_seg in spire_levels_b:
        kb.add_cyl_bm(bm_hull, (0.52, -0.22, sz_c), r_bot, r_top, h_seg, segs=6, rot_euler=(0, math.radians(1.5), math.radians(-12)))

    # 主塔香槟金环箍、曜石黑内槽与贯通式电光冰蓝垂直能量光脉
    for ring_z, ring_r in [(base_z + 2.2, 1.38), (base_z + 5.6, 1.02), (base_z + 9.8, 0.72), (base_z + 14.0, 0.46)]:
        kb.add_cyl_bm(bm_gold, (-0.05, 0.0, ring_z), ring_r, ring_r * 0.96, 0.18, segs=12)
        kb.add_cyl_bm(bm_cyan, (-0.05, 0.0, ring_z + 0.12), ring_r * 0.98, ring_r * 0.98, 0.06, segs=12)
    kb.add_box_bm(bm_obs, (0.16, -0.05, base_z + 8.6), (0.22, 0.28, 13.5))
    kb.add_box_bm(bm_cyan, (0.16, -0.20, base_z + 9.2), (0.09, 0.08, 14.2))
    kb.add_box_bm(bm_cyan, (-0.18, -0.32, base_z + 10.5), (0.07, 0.07, 15.6))
    kb.add_box_bm(bm_gold, (-0.18, 0.12, base_z + 18.2), (0.10, 0.10, 4.2))
    kb.add_box_bm(bm_cyan, (-0.18, 0.12, base_z + 21.0), (0.14, 0.14, 0.45))

    # =========================================================================
    # 2. 五条半围合峡谷式超级几何城市悬臂 (5 Massive Canyon Ward Arms)
    # 角度：18°, 90°, 162°, 234°, 306° —— 正前方 270° (-Y = Three.js +Z) 留出宏伟出港主峡谷！
    # =========================================================================
    ward_angles_deg = [18.0, 90.0, 162.0, 234.0, 306.0]
    arm_pitch = math.radians(27.0)  # 半围合峡谷仰角

    def build_ward_arm(idx, deg):
        bm_wh, bm_ws, bm_wo, bm_wg, bm_wc, bm_ww, bm_wb = (bmesh.new() for _ in range(7))
        az = math.radians(deg)
        # 局部坐标系：X_arm 沿径向向外并向上仰起 arm_pitch，Y_arm 沿切向，Z_arm 指向内侧上方（城市楼群生长方向）
        rad_horiz = Vector((math.cos(az), math.sin(az), 0.0))
        tan_dir = Vector((-math.sin(az), math.cos(az), 0.0))
        arm_axis = (rad_horiz * math.cos(arm_pitch) + Vector((0, 0, 1)) * math.sin(arm_pitch)).normalized()
        inward_up = (-rad_horiz * math.sin(arm_pitch) + Vector((0, 0, 1)) * math.cos(arm_pitch)).normalized()
        basis = Matrix((arm_axis, tan_dir, inward_up)).transposed().to_4x4()

        arm_start = rad_horiz * 4.85 + Vector((0, 0, base_z + 0.15))
        arm_len = 12.6

        # A. 跨水景环的放射状发光交通光桥（连接中心神堡岛与每条悬臂起点）
        bridge_p0 = rad_horiz * 2.25 + Vector((0, 0, base_z + 0.26))
        bridge_p1 = arm_start + inward_up * 0.12
        kb.add_strut_bm(bm_wh, tuple(bridge_p0), tuple(bridge_p1), thickness=0.52)
        kb.add_strut_bm(bm_wo, tuple(bridge_p0 + Vector((0, 0, 0.16))), tuple(bridge_p1 + Vector((0, 0, 0.16))), thickness=0.34)
        kb.add_strut_bm(bm_wc, tuple(bridge_p0 + tan_dir * 0.22 + Vector((0, 0, 0.22))), tuple(bridge_p1 + tan_dir * 0.22 + Vector((0, 0, 0.22))), thickness=0.06)
        kb.add_strut_bm(bm_wc, tuple(bridge_p0 - tan_dir * 0.22 + Vector((0, 0, 0.22))), tuple(bridge_p1 - tan_dir * 0.22 + Vector((0, 0, 0.22))), thickness=0.06)

        # B. 悬臂主体斜切钛白底壳与左右高耸护翼脊梁（还原图 1 的纯净白瓷+黑槽斜切巨臂）
        segs = 7
        for s in range(segs):
            t0 = (s + 0.5) / segs
            dist = t0 * arm_len
            seg_l = (arm_len / segs) * 0.98
            # 悬臂由内向外略微收窄成锋利梯形楔体
            half_w = 2.75 - t0 * 0.72
            center_p = arm_start + arm_axis * dist

            # 外侧厚重斜切钛白主装甲底板
            m_bed = Matrix.Translation(center_p - inward_up * 0.36) @ basis @ Matrix.Diagonal((seg_l, half_w * 2.0, 0.46, 1.0))
            bmesh.ops.create_cube(bm_wh, size=1.0, matrix=m_bed)
            # 外底背脊深曜石黑散热槽与香槟金加强肋
            m_keel = Matrix.Translation(center_p - inward_up * 0.62) @ basis @ Matrix.Diagonal((seg_l * 0.92, half_w * 0.85, 0.18, 1.0))
            bmesh.ops.create_cube(bm_wo, size=1.0, matrix=m_keel)
            if s % 2 == 0:
                m_grib = Matrix.Translation(center_p - inward_up * 0.72) @ basis @ Matrix.Diagonal((0.18, half_w * 1.35, 0.12, 1.0))
                bmesh.ops.create_cube(bm_wg, size=1.0, matrix=m_grib)

            # 悬臂中轴高速立体冰蓝光河大道
            m_hwy = Matrix.Translation(center_p + inward_up * 0.02) @ basis @ Matrix.Diagonal((seg_l, 0.54, 0.10, 1.0))
            bmesh.ops.create_cube(bm_wo, size=1.0, matrix=m_hwy)
            for side_s in (-1.0, 1.0):
                m_lane = Matrix.Translation(center_p + tan_dir * (side_s * 0.22) + inward_up * 0.09) @ basis @ Matrix.Diagonal((seg_l, 0.055, 0.04, 1.0))
                bmesh.ops.create_cube(bm_wc, size=1.0, matrix=m_lane)

                # 左右高耸的钛白×曜石黑斜切护墙翼（图 1 标志性的黑白分明大斜脊）
                wall_p = center_p + tan_dir * (side_s * (half_w + 0.18)) + inward_up * 0.48
                m_wall = Matrix.Translation(wall_p) @ basis @ Matrix.Diagonal((seg_l, 0.44, 1.32, 1.0))
                bmesh.ops.create_cube(bm_wh, size=1.0, matrix=m_wall)
                m_trim_blk = Matrix.Translation(wall_p - tan_dir * (side_s * 0.18) + inward_up * 0.36) @ basis @ Matrix.Diagonal((seg_l * 0.96, 0.16, 0.66, 1.0))
                bmesh.ops.create_cube(bm_wo, size=1.0, matrix=m_trim_blk)
                m_rail_c = Matrix.Translation(wall_p - tan_dir * (side_s * 0.24) + inward_up * 0.56) @ basis @ Matrix.Diagonal((seg_l * 0.94, 0.05, 0.07, 1.0))
                bmesh.ops.create_cube(bm_wc, size=1.0, matrix=m_rail_c)

                # C. 悬臂内侧流线阶梯裙楼 + 高低错落瘦高摩天塔楼群（告别整齐豆腐块，还原图 1 层叠灯海）
                b_offset_y = side_s * (0.64 + (half_w - 0.82) * 0.50)
                podium_h = 0.48 + (s % 2) * 0.18
                bw_seg = seg_l * 0.90
                bd_seg = max(0.48, (half_w - 0.74) * 0.82)
                podium_p = center_p + tan_dir * b_offset_y + inward_up * (podium_h * 0.5 - 0.08)
                bmesh.ops.create_cube(bm_wo, size=1.0, matrix=Matrix.Translation(podium_p) @ basis @ Matrix.Diagonal((bw_seg, bd_seg, podium_h, 1.0)))
                # 裙楼连续横向暖金流光窗带（加宽为醒目黄金灯廊，内外两侧同步点亮）
                for pf_r in (0.26, 0.56, 0.86):
                    for face_s in (-1.0, 1.0):
                        wp = podium_p + tan_dir * (face_s * (bd_seg * 0.515)) + inward_up * (-podium_h * 0.5 + podium_h * pf_r)
                        bmesh.ops.create_cube(bm_ww, size=1.0, matrix=Matrix.Translation(wp) @ basis @ Matrix.Diagonal((bw_seg * 0.94, 0.04, 0.075, 1.0)))

                # 裙楼上方错落拔起 2 栋高矮不一的瘦高斜切摩天塔楼
                for sub_t in (-0.24, 0.26):
                    th = 0.55 + ((idx * 5 + s * 7 + (3 if sub_t > 0 else 0) + (1 if side_s > 0 else 0)) % 5) * 0.36
                    tw = bw_seg * (0.36 if sub_t < 0 else 0.30)
                    td = bd_seg * (0.72 if sub_t < 0 else 0.58)
                    t_pos = podium_p + arm_axis * (bw_seg * sub_t) + inward_up * (podium_h * 0.5 + th * 0.5)
                    bmesh.ops.create_cube(bm_wh if (s + (1 if sub_t > 0 else 0)) % 2 == 0 else bm_ws, size=1.0, matrix=Matrix.Translation(t_pos) @ basis @ Matrix.Diagonal((tw, td, th, 1.0)))
                    bmesh.ops.create_cube(bm_wo, size=1.0, matrix=Matrix.Translation(t_pos + inward_up * (th * 0.5 + 0.10)) @ basis @ Matrix.Diagonal((tw * 0.62, td * 0.62, 0.20, 1.0)))
                    for fl_r in (0.22, 0.50, 0.78):
                        for t_face in (-1.0, 1.0):
                            twp = t_pos + tan_dir * (t_face * (td * 0.515)) + inward_up * (-th * 0.5 + th * fl_r)
                            bmesh.ops.create_cube(bm_ww, size=1.0, matrix=Matrix.Translation(twp) @ basis @ Matrix.Diagonal((tw * 0.86, 0.04, 0.068, 1.0)))
                        twp_f = t_pos + arm_axis * (tw * 0.515) + inward_up * (-th * 0.5 + th * fl_r)
                        bmesh.ops.create_cube(bm_ww, size=1.0, matrix=Matrix.Translation(twp_f) @ basis @ Matrix.Diagonal((0.04, td * 0.84, 0.068, 1.0)))
                    if (s + idx) % 2 == 0 and sub_t > 0:
                        hp = t_pos - tan_dir * (side_s * (td * 0.55))
                        bmesh.ops.create_cube(bm_wc, size=1.0, matrix=Matrix.Translation(hp) @ basis @ Matrix.Diagonal((0.08, 0.05, th * 0.78, 1.0)))

        # D. 悬臂顶端超级几何斜切双肩巨碑（外斜面加装曜石黑凹槽、香槟金横徽与蓝光导脉，背面不再素平）
        tip_p = arm_start + arm_axis * (arm_len + 0.55)
        crown_rot = basis @ Euler((0, math.radians(-18), 0), 'XYZ').to_matrix().to_4x4()
        bmesh.ops.create_cube(bm_wh, size=1.0, matrix=Matrix.Translation(tip_p + inward_up * 0.92) @ crown_rot @ Matrix.Diagonal((1.35, 3.95, 2.55, 1.0)))
        # 外端面精密装甲刻槽、香槟金饰带与双排暖金观景舷窗（消除正面大灰板）
        bmesh.ops.create_cube(bm_wo, size=1.0, matrix=Matrix.Translation(tip_p + inward_up * 0.96 + arm_axis * 0.58) @ crown_rot @ Matrix.Diagonal((0.32, 3.15, 1.72, 1.0)))
        bmesh.ops.create_cube(bm_wg, size=1.0, matrix=Matrix.Translation(tip_p + inward_up * 1.48 + arm_axis * 0.66) @ crown_rot @ Matrix.Diagonal((0.24, 3.45, 0.14, 1.0)))
        for ext_z in (-0.35, 0.15):
            bmesh.ops.create_cube(bm_ww, size=1.0, matrix=Matrix.Translation(tip_p + inward_up * (0.96 + ext_z) + arm_axis * 0.72) @ crown_rot @ Matrix.Diagonal((0.12, 2.65, 0.10, 1.0)))
        for ext_y in (-1.35, 0.0, 1.35):
            bmesh.ops.create_cube(bm_wc, size=1.0, matrix=Matrix.Translation(tip_p + inward_up * 0.92 + arm_axis * 0.70 + tan_dir * ext_y) @ crown_rot @ Matrix.Diagonal((0.14, 0.09, 1.85, 1.0)))
        m_crown_obs = Matrix.Translation(tip_p + inward_up * 1.05 - arm_axis * 0.52) @ basis @ Matrix.Diagonal((0.48, 3.10, 1.85, 1.0))
        bmesh.ops.create_cube(bm_wo, size=1.0, matrix=m_crown_obs)
        gate_c = tip_p + inward_up * 1.12 - arm_axis * 0.78
        for gz in (-0.64, 0.64):
            bmesh.ops.create_cube(bm_wc, size=1.0, matrix=Matrix.Translation(gate_c + inward_up * gz) @ basis @ Matrix.Diagonal((0.12, 2.45, 0.11, 1.0)))
        for gy in (-1.20, 1.20):
            bmesh.ops.create_cube(bm_wc, size=1.0, matrix=Matrix.Translation(gate_c + tan_dir * gy) @ basis @ Matrix.Diagonal((0.12, 0.11, 1.36, 1.0)))

        # 悬臂间高位跨峡谷弧形连接天桥（连接相邻悬臂中段，形成图 1 环抱式立体天际线）
        next_az = math.radians(ward_angles_deg[(idx + 1) % 5])
        # 正前方 234° -> 306° 留作出港开阔主门户，不做低位实心遮挡桥，改在高空护盾环相连
        if not (abs(deg - 234.0) < 1.0):
            r_span = 11.2
            z_span = base_z + 0.15 + 7.2 * math.sin(arm_pitch) + 0.95
            for sub_k in range(6):
                a0 = az + (sub_k / 6.0) * math.radians(72.0)
                a1 = az + ((sub_k + 1) / 6.0) * math.radians(72.0)
                p0 = Vector((math.cos(a0) * r_span, math.sin(a0) * r_span, z_span))
                p1 = Vector((math.cos(a1) * r_span, math.sin(a1) * r_span, z_span))
                kb.add_strut_bm(bm_wh, tuple(p0), tuple(p1), thickness=0.38)
                kb.add_strut_bm(bm_wc, tuple(p0 + Vector((0, 0, 0.22))), tuple(p1 + Vector((0, 0, 0.22))), thickness=0.07)

        kb.finish_bm(bm_wh, f"Ward_{idx}_Titanium", m_hull, bevel_width=0.018, uv_scale=0.30)
        kb.finish_bm(bm_ws, f"Ward_{idx}_Slate", m_slate, bevel_width=0.012, uv_scale=0.35)
        kb.finish_bm(bm_wo, f"Ward_{idx}_Obsidian", m_obsidian, bevel_width=0.010, uv_scale=0.35)
        kb.finish_bm(bm_wg, f"Ward_{idx}_Gold", m_gold, uv_scale=0.35)
        kb.finish_bm(bm_wc, f"Ward_{idx}_Cyan", m_cyan)
        kb.finish_bm(bm_ww, f"Ward_{idx}_WarmWindows", m_warm)
        kb.finish_bm(bm_wb, f"Ward_{idx}_Bio", m_bio, uv_scale=0.50)

    for idx, w_deg in enumerate(ward_angles_deg):
        build_ward_arm(idx, w_deg)

    # =========================================================================
    # 3. 外圈「缓慢自转封闭式离心重力居住环」(Closed Rotating Centrifugal Habitat Ring)
    # 独立挂载在空节点 Centrifuge_Habitat_Ring 下，在 Three.js 场景中绕中轴优雅自转！
    # =========================================================================
    centrifuge_root = bpy.data.objects.new("Centrifuge_Habitat_Ring", None)
    bpy.context.scene.collection.objects.link(centrifuge_root)
    bm_rh, bm_ro, bm_rg, bm_rc, bm_rw, bm_rb = (bmesh.new() for _ in range(6))

    halo_r = 17.6
    halo_z = base_z + 4.85
    ring_segs = 48
    for i in range(ring_segs):
        a0 = (i / ring_segs) * math.tau
        a1 = ((i + 1) / ring_segs) * math.tau
        am = 0.5 * (a0 + a1)
        seg_len = halo_r * (a1 - a0) * 1.03
        pm = Vector((math.cos(am) * halo_r, math.sin(am) * halo_r, halo_z))
        # 外侧封闭式厚重防辐射钛白主环壳（上下倒角折面）
        kb.add_box_bm(bm_rh, tuple(pm), (1.18, seg_len, 1.38), (0, 0, am))
        kb.add_box_bm(bm_ro, tuple(pm + Vector((0, 0, 0.72))), (0.82, seg_len * 0.96, 0.16), (0, 0, am))
        kb.add_box_bm(bm_ro, tuple(pm - Vector((0, 0, 0.72))), (0.82, seg_len * 0.96, 0.16), (0, 0, am))
        # 内环面封闭透光观景廊道 + 双层暖金居住窗带（向心人工重力生活层）
        inner_p = Vector((math.cos(am) * (halo_r - 0.58), math.sin(am) * (halo_r - 0.58), halo_z))
        kb.add_box_bm(bm_ro, tuple(inner_p), (0.14, seg_len * 0.98, 0.96), (0, 0, am))
        kb.add_box_bm(bm_rw, tuple(inner_p + Vector((0, 0, 0.24))), (0.08, seg_len * 0.92, 0.14), (0, 0, am))
        kb.add_box_bm(bm_rw, tuple(inner_p - Vector((0, 0, 0.24))), (0.08, seg_len * 0.92, 0.14), (0, 0, am))
        if i % 3 == 0:
            # 内部封闭生态绿植观察舱段
            kb.add_box_bm(bm_rb, tuple(inner_p), (0.10, seg_len * 0.72, 0.22), (0, 0, am))
        # 外壁封闭观景细窗 + 磁悬浮无摩擦自转冰蓝导轨滑环
        outer_p = Vector((math.cos(am) * (halo_r + 0.60), math.sin(am) * (halo_r + 0.60), halo_z))
        kb.add_box_bm(bm_rc, tuple(outer_p + Vector((0, 0, 0.34))), (0.08, seg_len * 0.98, 0.09), (0, 0, am))
        kb.add_box_bm(bm_rc, tuple(outer_p - Vector((0, 0, 0.34))), (0.08, seg_len * 0.98, 0.09), (0, 0, am))
        if i % 2 == 0:
            kb.add_box_bm(bm_rw, tuple(outer_p), (0.08, seg_len * 0.78, 0.14), (0, 0, am))
        # 每隔 4 段（共 12 处）设置香槟金重型承力环形肋箍与散热翼片，让自转速度肉眼清晰可读！
        if i % 4 == 0:
            kb.add_box_bm(bm_rg, tuple(pm), (1.38, 0.36, 1.62), (0, 0, am))
            kb.add_box_bm(bm_ro, tuple(pm + Vector((math.cos(am) * 0.85, math.sin(am) * 0.85, 0))), (0.45, 0.22, 1.10), (0, 0, am))

    kb.finish_bm(bm_rh, "Centrifuge_Titanium", m_hull, parent=centrifuge_root, bevel_width=0.016, uv_scale=0.28)
    kb.finish_bm(bm_ro, "Centrifuge_Obsidian", m_obsidian, parent=centrifuge_root, bevel_width=0.010, uv_scale=0.32)
    kb.finish_bm(bm_rg, "Centrifuge_GoldRibs", m_gold, parent=centrifuge_root, bevel_width=0.008, uv_scale=0.35)
    kb.finish_bm(bm_rc, "Centrifuge_MaglevCyan", m_cyan, parent=centrifuge_root)
    kb.finish_bm(bm_rw, "Centrifuge_WarmWindows", m_warm, parent=centrifuge_root)
    kb.finish_bm(bm_rb, "Centrifuge_BioBand", m_bio, parent=centrifuge_root, uv_scale=0.45)

    # =========================================================================
    # 4. 左侧一体式神堡客运空港翼 (Presidium Transit Wing — 对齐 Three.js (-13.2, 2.0, +2..5.2))
    # Blender 坐标: (-12.6, -2.2, 2.0) 承接穿梭艇航线
    # =========================================================================
    pax_pos = Vector((-12.5, -2.4, 2.0))
    # 用厚重利落的钛白×曜石黑斜切悬挑翼梁与左前悬臂连为一体（淘汰细黑铁棍）
    kb.add_strut_bm(bm_hull, (-8.2, -5.8, 0.8), tuple(pax_pos + Vector((1.2, 0.2, -0.1))), thickness=0.85)
    kb.add_strut_bm(bm_obs, (-8.2, -5.8, 1.25), tuple(pax_pos + Vector((1.2, 0.2, 0.35))), thickness=0.45)
    kb.add_box_bm(bm_hull, tuple(pax_pos), (4.6, 3.4, 0.62))
    kb.add_box_bm(bm_obs, tuple(pax_pos + Vector((0, 0, 0.42))), (3.8, 2.6, 0.36))
    kb.add_box_bm(bm_gold, tuple(pax_pos + Vector((0, 0, 0.64))), (2.8, 1.8, 0.10))
    kb.add_box_bm(bm_warm, tuple(pax_pos + Vector((0, -1.72, 0.12))), (3.8, 0.08, 0.16))
    # 两座面向 -Y (Three.js +Z) 的发光冰蓝几何客运接驳门框（对齐 shuttle-1 / shuttle-2 泊位）
    for px_off in (-0.7, 0.65):
        gc = pax_pos + Vector((px_off, -2.35, 0.05))
        kb.add_corrugated_gangway(bm_obs, bm_hull, bm_slate, bm_cyan, tuple(pax_pos + Vector((px_off, -1.95, 0.0))), length=1.15, width=0.56, height=0.42, rings=3)
        kb.add_box_bm(bm_cyan, tuple(gc + Vector((0, -0.45, 0.42))), (1.10, 0.08, 0.07))
        kb.add_box_bm(bm_cyan, tuple(gc + Vector((0, -0.45, -0.36))), (1.10, 0.08, 0.07))
        kb.add_box_bm(bm_cyan, tuple(gc + Vector((-0.52, -0.45, 0.03))), (0.07, 0.08, 0.84))
        kb.add_box_bm(bm_cyan, tuple(gc + Vector((0.52, -0.45, 0.03))), (0.07, 0.08, 0.84))

    # =========================================================================
    # 5. 右侧模块化超几何重工物流翼 (Outer Logistics Array — 对齐 Three.js (+13.8, 3.6, -2.8))
    # Blender 坐标: (13.8, 2.8, 3.6)
    # =========================================================================
    cargo_pos = Vector((13.8, 2.8, 3.6))
    kb.add_strut_bm(bm_hull, (9.8, 3.2, 1.4), tuple(cargo_pos + Vector((-1.6, 0.0, -0.2))), thickness=0.92)
    kb.add_strut_bm(bm_gold, (9.8, 3.2, 1.95), tuple(cargo_pos + Vector((-1.6, 0.0, 0.35))), thickness=0.18)
    kb.add_box_bm(bm_hull, tuple(cargo_pos), (5.6, 4.2, 0.52))
    kb.add_box_bm(bm_obs, tuple(cargo_pos + Vector((0, 0, -0.34))), (5.0, 3.6, 0.24))
    # 面向 +X 货船进港方向的巨型双柱蓝金几何货运龙门
    kb.add_box_bm(bm_hull, tuple(cargo_pos + Vector((2.2, 0, 1.72))), (1.2, 4.0, 0.38))
    kb.add_box_bm(bm_cyan, tuple(cargo_pos + Vector((2.82, 0, 1.72))), (0.08, 3.6, 0.12))
    for py in (-1.82, 1.82):
        kb.add_box_bm(bm_obs, tuple(cargo_pos + Vector((2.2, py, 0.92))), (0.85, 0.36, 1.55))
        kb.add_box_bm(bm_cyan, tuple(cargo_pos + Vector((2.66, py, 0.92))), (0.08, 0.10, 1.42))
        kb.add_box_bm(bm_gold, tuple(cargo_pos + Vector((2.4, py, 1.96))), (0.48, 0.28, 0.16))
    for cx_i in (-1.4, -0.1, 1.1):
        for cy_i in (-0.95, 0.95):
            mat_bm = bm_hull if (int(cx_i + cy_i) % 2 == 0) else bm_slate
            kb.add_container_module(mat_bm, bm_obs, bm_gold, tuple(cargo_pos + Vector((cx_i, cy_i, 0.62))), trim_side=(1 if cy_i > 0 else -1))

    # =========================================================================
    # 6. 底部旗舰深空星门级磁轨泊位 (Deep-Space Relay Berth — 对齐 Blender (0, -10.8, -6.4))
    # =========================================================================
    berth_c = Vector((0.0, -10.8, -6.4))
    # 由神堡底锥引出的对称双斜切钛白承力主梁（干净利落无细碎交叉棍）
    for sx in (-1.0, 1.0):
        kb.add_strut_bm(bm_hull, (sx * 2.2, -2.2, base_z - 1.2), (sx * 3.8, berth_c.y + 3.2, berth_c.z + 0.2), thickness=0.78)
        kb.add_strut_bm(bm_obs, (sx * 2.2, -2.2, base_z - 1.65), (sx * 3.8, berth_c.y + 3.2, berth_c.z - 0.28), thickness=0.42)
        kb.add_strut_bm(bm_cyan, (sx * 2.55, -2.2, base_z - 1.15), (sx * 4.18, berth_c.y + 3.2, berth_c.z + 0.25), thickness=0.09)

    # 船坞后横梁与两侧超几何磁轨导流翼臂（净空宽 8.8u，确保新诺曼底宽翼旗舰优雅离泊不擦碰）
    kb.add_box_bm(bm_hull, (0, berth_c.y + 3.6, berth_c.z + 0.15), (9.8, 1.25, 0.95))
    kb.add_box_bm(bm_obs, (0, berth_c.y + 3.1, berth_c.z + 0.15), (8.6, 0.45, 0.62))
    kb.add_box_bm(bm_gold, (0, berth_c.y + 3.6, berth_c.z + 0.68), (9.2, 0.85, 0.12))
    for bx in (-3.2, -1.6, 0.0, 1.6, 3.2):
        kb.add_box_bm(bm_warm, (bx, berth_c.y + 2.85, berth_c.z + 0.15), (0.42, 0.06, 0.16))

    for sx in (-1.0, 1.0):
        arm_x = sx * 4.65
        # 厚重流线斜切磁轨翼身
        kb.add_box_bm(bm_hull, (arm_x, berth_c.y - 1.3, berth_c.z), (0.95, 9.8, 0.92))
        kb.add_box_bm(bm_obs, (arm_x - sx * 0.36, berth_c.y - 1.3, berth_c.z), (0.34, 9.4, 0.56))
        kb.add_box_bm(bm_greeble, (arm_x + sx * 0.52, berth_c.y - 1.3, berth_c.z), (0.18, 8.6, 0.68))
        # 贯通导臂内侧的 Mass Relay 电光冰蓝磁轨加速灯带
        kb.add_box_bm(bm_cyan, (arm_x - sx * 0.54, berth_c.y - 1.3, berth_c.z + 0.18), (0.07, 9.2, 0.10))
        kb.add_box_bm(bm_cyan, (arm_x - sx * 0.54, berth_c.y - 1.3, berth_c.z - 0.18), (0.07, 9.2, 0.10))
        # 4 对斜切神堡导引翼肋
        for g_i in range(4):
            gy = berth_c.y + 2.0 - g_i * 2.25
            kb.add_box_bm(bm_slate, (arm_x, gy, berth_c.z + 0.58), (1.28, 0.42, 0.24))
            kb.add_box_bm(bm_gold, (arm_x + sx * 0.52, gy, berth_c.z + 0.62), (0.28, 0.32, 0.18))
            kb.add_box_bm(bm_cyan, (arm_x - sx * 0.56, gy, berth_c.z + 0.58), (0.12, 0.24, 0.10))
        # 导臂前端双色领航信标
        kb.add_box_bm(bm_cyan, (arm_x, berth_c.y - 6.28, berth_c.z), (0.62, 0.16, 0.56))
        kb.add_box_bm(bm_red, (arm_x + sx * 0.25, berth_c.y - 6.25, berth_c.z + 0.52), (0.14, 0.14, 0.14))

    kb.finish_bm(bm_hull, "Station_Titanium", m_hull, bevel_width=0.020, uv_scale=0.28)
    kb.finish_bm(bm_greeble, "Station_ArmorGreeble", m_hull, bevel_width=0.012, uv_scale=0.32, greeble_opts={"subdiv": 1, "extrude_min": 0.015, "extrude_max": 0.048, "prob": 0.38, "seed": 108})
    kb.finish_bm(bm_slate, "Station_Slate", m_slate, bevel_width=0.014, uv_scale=0.32)
    kb.finish_bm(bm_obs, "Station_Truss", m_obsidian, bevel_width=0.010, uv_scale=0.32)
    kb.finish_bm(bm_solar, "Station_Solar", m_solar, uv_scale=0.35)
    kb.finish_bm(bm_gold, "Station_Gold", m_gold, bevel_width=0.008, uv_scale=0.35)
    kb.finish_bm(bm_cyan, "Station_CyanGlow", m_cyan)
    kb.finish_bm(bm_warm, "Station_WarmWindows", m_warm)
    kb.finish_bm(bm_bio, "Station_BioDome", m_bio, uv_scale=0.50)
    kb.finish_bm(bm_water, "Station_BioWater", m_water, uv_scale=0.35)
    kb.finish_bm(bm_red, "Station_NavBeacons", m_red)

    sz = kb.export_glb(out_glb, draco=draco)
    print(f"CITADEL_COLONY_BUILT: {out_glb} ({sz} bytes, draco={draco}, clay={clay})")


def build_research_outpost(out_glb, clay=False, draco=True):
    kb.clear_scene()
    m_hull = kb.make_mat("OutpostTitanium", (0.86, 0.89, 0.93), metallic=0.18, roughness=0.34, clay=clay)
    m_slate = kb.make_mat("OutpostSlate", (0.50, 0.56, 0.64), metallic=0.58, roughness=0.30, clay=clay)
    m_truss = kb.make_mat("OutpostCharcoal", (0.08, 0.10, 0.14), metallic=0.84, roughness=0.30, clay=clay)
    m_solar = kb.make_mat("OutpostSolar", (0.05, 0.15, 0.34), metallic=0.90, roughness=0.18, clay=clay)
    m_gold = kb.make_mat("OutpostGold", (0.86, 0.68, 0.36), metallic=0.86, roughness=0.24, clay=clay)
    m_warm = kb.make_mat("OutpostWarm", (1.0, 0.84, 0.56), metallic=0.0, roughness=0.12, emission=(1.0, 0.84, 0.56), strength=2.0, clay=clay)
    m_cyan = kb.make_mat("OutpostCyan", (0.26, 0.84, 1.0), metallic=0.0, roughness=0.10, emission=(0.26, 0.84, 1.0), strength=2.4, clay=clay)

    bm_h, bm_s, bm_t, bm_sol, bm_g, bm_w, bm_c = (bmesh.new() for _ in range(7))
    bm_gr = bmesh.new()

    # 超几何八棱科研核心塔 + 冰蓝能量环
    kb.add_cyl_bm(bm_h, (0, 0, 0.0), 2.45, 2.05, 1.35, segs=8)
    kb.add_cyl_bm(bm_t, (0, 0, 0.95), 1.85, 1.35, 0.65, segs=8)
    kb.add_cyl_bm(bm_g, (0, 0, -0.78), 2.15, 1.45, 0.36, segs=8)
    kb.add_cyl_bm(bm_c, (0, 0, 0.42), 2.38, 2.38, 0.12, segs=16)
    kb.add_cyl_bm(bm_w, (0, 0, -0.18), 2.48, 2.48, 0.12, segs=16)
    for i in range(8):
        a = (i / 8.0) * math.tau
        kb.add_box_bm(bm_gr, (math.cos(a) * 2.28, math.sin(a) * 2.28, 0.05), (0.28, 0.82, 0.92), (0, 0, a))

    # 高耸超几何传感器尖碑（取代单薄铁架）
    kb.add_cyl_bm(bm_h, (0, 0, 3.6), 0.52, 0.14, 4.8, segs=6)
    kb.add_box_bm(bm_c, (0, -0.32, 3.6), (0.08, 0.08, 4.2))
    kb.add_cyl_bm(bm_g, (0, 0, 2.4), 0.72, 0.68, 0.16, segs=8)

    dish_specs = [
        ((-3.6, 1.2, 1.8), (math.radians(38), math.radians(-28), 0), 1.85),
        ((3.4, 1.5, 1.6), (math.radians(35), math.radians(30), 0), 1.65),
        ((0.0, -3.5, -1.8), (math.radians(-42), 0, 0), 1.55),
    ]
    for d_pos, d_rot, d_r in dish_specs:
        kb.add_dish_array_unit(bm_h, bm_t, bm_c, (0, 0, 0.4), d_pos, radius=d_r, depth=d_r * 0.25, rot_euler=d_rot)

    for sx in (-1.0, 1.0):
        kb.add_solar_louver_wing(bm_sol, bm_t, bm_s, (sx * 1.9, 0, -0.15), (sx, 0, 0), length=4.8, width=1.6, tilt_rad=math.radians(15), span_dist=3.6)

    kb.finish_bm(bm_h, "Outpost_Titanium", m_hull, bevel_width=0.018)
    kb.finish_bm(bm_gr, "Outpost_Greeble", m_slate, bevel_width=0.010, greeble_opts={"subdiv": 1, "extrude_min": 0.015, "extrude_max": 0.045, "prob": 0.45, "seed": 77})
    kb.finish_bm(bm_s, "Outpost_Slate", m_slate, bevel_width=0.012)
    kb.finish_bm(bm_t, "Outpost_Truss", m_truss, bevel_width=0.008)
    kb.finish_bm(bm_sol, "Outpost_Solar", m_solar)
    kb.finish_bm(bm_g, "Outpost_Gold", m_gold)
    kb.finish_bm(bm_w, "Outpost_Warm", m_warm)
    kb.finish_bm(bm_c, "Outpost_Cyan", m_cyan)

    sz = kb.export_glb(out_glb, draco=draco)
    print(f"RESEARCH_OUTPOST_BUILT: {out_glb} ({sz} bytes, draco={draco})")


def build_stargate(out_glb, clay=False, draco=True):
    kb.clear_scene()
    m_ring = kb.make_mat("GateAlloy", (0.82, 0.86, 0.92), metallic=0.32, roughness=0.32, clay=clay)
    m_trim = kb.make_mat("GateTrim", (0.84, 0.66, 0.34), metallic=0.84, roughness=0.26, clay=clay)
    m_dark = kb.make_mat("GateDark", (0.08, 0.10, 0.15), metallic=0.86, roughness=0.30, clay=clay)
    m_energy = kb.make_mat("GateEnergy", (0.28, 0.86, 1.0), metallic=0.0, roughness=0.10, emission=(0.28, 0.86, 1.0), strength=2.2, clay=clay)

    bm_ring, bm_trim, bm_dark, bm_energy = (bmesh.new() for _ in range(4))
    R = 15.0
    segs = 24
    for i in range(segs):
        a = (i / segs) * math.tau
        cx, cy = math.cos(a) * R, math.sin(a) * R
        rot = (0, 0, a)
        kb.add_box_bm(bm_ring, (cx, cy, 0), (1.65, 3.85, 1.45), rot)
        kb.add_box_bm(bm_dark, (math.cos(a) * (R - 0.72), math.sin(a) * (R - 0.72), 0), (0.48, 3.6, 0.88), rot)
        kb.add_box_bm(bm_energy, (math.cos(a) * (R - 0.96), math.sin(a) * (R - 0.96), 0), (0.08, 2.2, 0.18), rot)
        if i % 3 == 0:
            kb.add_box_bm(bm_trim, (math.cos(a) * (R + 1.08), math.sin(a) * (R + 1.08), 0), (1.35, 1.85, 1.95), rot)
            kb.add_box_bm(bm_energy, (math.cos(a) * (R + 1.72), math.sin(a) * (R + 1.72), 0), (0.14, 0.56, 0.52), rot)

    kb.finish_bm(bm_ring, "Gate_MainRing", m_ring, bevel_width=0.06)
    kb.finish_bm(bm_trim, "Gate_Chevrons", m_trim, bevel_width=0.05, greeble_opts={"subdiv": 1, "extrude_min": 0.02, "extrude_max": 0.06, "prob": 0.40, "seed": 55})
    kb.finish_bm(bm_dark, "Gate_Truss", m_dark, bevel_width=0.03)
    kb.finish_bm(bm_energy, "Gate_Energy", m_energy)

    sz = kb.export_glb(out_glb, draco=draco)
    print(f"STARGATE_BUILT: {out_glb} ({sz} bytes, draco={draco})")


def build_escort_frigate(out_glb, clay=False, draco=True):
    kb.clear_scene()
    hull = kb.make_mat("HullTitanium", (0.88, 0.90, 0.94), metallic=0.14, roughness=0.34, clay=clay)
    gold = kb.make_mat("HullSlate", (0.86, 0.68, 0.36), metallic=0.84, roughness=0.25, clay=clay)
    dark = kb.make_mat("HullCharcoal", (0.07, 0.08, 0.12), metallic=0.84, roughness=0.28, clay=clay)
    glow = kb.make_mat("DeflectorGlow", (0.24, 0.86, 1.0), metallic=0.0, roughness=0.10, emission=(0.24, 0.86, 1.0), strength=2.6, clay=clay)
    red = kb.make_mat("PatrolNav", (1.0, 0.28, 0.20), metallic=0.0, roughness=0.12, emission=(1.0, 0.28, 0.20), strength=2.0, clay=clay)

    bm_h, bm_g, bm_d, bm_c, bm_r = (bmesh.new() for _ in range(5))
    # 神堡护航舰：分叉剑首 + 曜石黑背脊蓝光槽 + 斜掠翼片
    kb.add_box_bm(bm_h, (0, 0.35, 0.04), (0.54, 2.25, 0.22))
    kb.add_box_bm(bm_d, (0, 0.30, 0.17), (0.26, 1.85, 0.08))
    kb.add_box_bm(bm_c, (0, 0.25, 0.22), (0.08, 1.35, 0.04))
    kb.add_box_bm(bm_g, (0, 0.85, 0.16), (0.32, 0.42, 0.05))
    for sx in (-1.0, 1.0):
        # 双分叉前剑尖
        kb.add_box_bm(bm_h, (sx * 0.17, 1.92, 0.03), (0.14, 1.15, 0.12), (0, 0, sx * math.radians(-3)))
        kb.add_box_bm(bm_c, (sx * 0.08, 1.88, 0.03), (0.03, 0.92, 0.05))
        # 下掠侧翼 + 扁平磁流体推进舱
        kb.add_box_bm(bm_h, (sx * 0.56, -0.58, -0.02), (0.68, 0.95, 0.08), (0, sx * math.radians(14), sx * math.radians(-22)))
        kb.add_box_bm(bm_h, (sx * 0.84, -0.92, -0.08), (0.22, 1.12, 0.16))
        kb.add_box_bm(bm_d, (sx * 0.84, -1.48, -0.08), (0.18, 0.12, 0.12))
        kb.add_box_bm(bm_c, (sx * 0.84, -1.55, -0.08), (0.15, 0.05, 0.09))
        kb.add_box_bm(bm_r if sx < 0 else bm_c, (sx * 0.96, -0.85, -0.06), (0.04, 0.08, 0.04))

    kb.finish_bm(bm_h, "Patrol_Titanium", hull, bevel_width=0.012)
    kb.finish_bm(bm_g, "Patrol_Gold", gold, bevel_width=0.008)
    kb.finish_bm(bm_d, "Patrol_Charcoal", dark, bevel_width=0.008)
    kb.finish_bm(bm_c, "Patrol_Glow", glow)
    kb.finish_bm(bm_r, "Patrol_Nav", red)

    sz = kb.export_glb(out_glb, draco=draco)
    print(f"PATROL_CORVETTE_BUILT: {out_glb} ({sz} bytes, draco={draco}, clay={clay})")


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    clay = "--clay" in args
    draco = "--no-draco" not in args
    pos_args = [a for a in args if not a.startswith("--")]
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    if clay and len(pos_args) >= 2:
        build_station(pos_args[0], clay=True, draco=draco)
        build_escort_frigate(pos_args[1], clay=True, draco=draco)
    else:
        build_station(os.path.join(root, "assets/combat/atlas-station.glb"), clay=clay, draco=draco)
        build_research_outpost(os.path.join(root, "assets/combat/research-outpost.glb"), clay=clay, draco=draco)
        build_stargate(os.path.join(root, "assets/combat/ancient-stargate.glb"), clay=clay, draco=draco)
        build_escort_frigate(os.path.join(root, "assets/combat/escort-frigate.glb"), clay=clay, draco=draco)


if __name__ == "__main__":
    main()
