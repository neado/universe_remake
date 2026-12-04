"""
Blender 4.x Python 脚本：配套神堡殖民舰队三合一 GLB (assets/combat/colony-fleet.glb)
统一家族配色与几何切面语言：纯净陶瓷钛白 + 深曜石黑内衬 + 香槟金精密点缀 + 电光冰蓝能量导轨 + 暖金舷窗
1) Fleet_Shuttle（客运穿梭艇）：流线双前尖几何梭形，成排暖金舷窗与翼根扁平蓝光推进器
2) Fleet_Cargo（模块货船）：超几何曜石黑承力龙骨 + 钛白/香槟金标准化集装箱阵列
3) Fleet_Tug（工程拖船）：低矮棱角双体牵引艇 + 香槟金重工机械抓臂 + 高亮作业灯
"""
import math
import os
import sys
import bpy
import bmesh

sys.path.insert(0, os.path.dirname(__file__))
import kitbash_scifi as kb


def build_colony_fleet(out_glb, clay=False, draco=True):
    kb.clear_scene()

    m_ceramic = kb.make_mat("HullTitanium", (0.89, 0.91, 0.95), metallic=0.12, roughness=0.34, clay=clay)
    m_slate = kb.make_mat("HullSlate", (0.56, 0.62, 0.70), metallic=0.48, roughness=0.32, clay=clay)
    m_obsidian = kb.make_mat("HullCharcoal", (0.07, 0.08, 0.12), metallic=0.84, roughness=0.28, clay=clay)
    m_gold = kb.make_mat("HullAmberCargo", (0.86, 0.68, 0.36), metallic=0.84, roughness=0.25, clay=clay)
    m_warm = kb.make_mat("WindowGlow", (1.0, 0.86, 0.56), metallic=0.0, roughness=0.12, emission=(1.0, 0.86, 0.56), strength=2.6, clay=clay)
    m_work = kb.make_mat("WorkLight", (1.0, 0.92, 0.78), metallic=0.0, roughness=0.10, emission=(1.0, 0.92, 0.78), strength=3.2, clay=clay)
    m_cyan = kb.make_mat("ThrusterGlow", (0.24, 0.86, 1.0), metallic=0.0, roughness=0.10, emission=(0.24, 0.86, 1.0), strength=2.6, clay=clay)

    # =========================================================================
    # 1. 客运穿梭艇 (Fleet_Shuttle)
    # =========================================================================
    root_shuttle = bpy.data.objects.new("Fleet_Shuttle", None)
    bpy.context.scene.collection.objects.link(root_shuttle)

    bm_sc, bm_ss, bm_sd, bm_sgold, bm_sw, bm_sg = (bmesh.new() for _ in range(6))
    kb.add_box_bm(bm_sc, (0, 0.10, 0.06), (0.66, 1.92, 0.34))
    kb.add_box_bm(bm_sd, (0, 0.05, 0.25), (0.36, 1.55, 0.10))
    kb.add_box_bm(bm_sg, (0, -0.05, 0.31), (0.08, 1.20, 0.04))
    kb.add_box_bm(bm_sw, (0, 1.06, 0.14), (0.38, 0.16, 0.09), (math.radians(24), 0, 0))
    for sx in (-1.0, 1.0):
        kb.add_box_bm(bm_sc, (sx * 0.18, 1.24, 0.03), (0.18, 0.58, 0.18), (0, 0, sx * math.radians(-4)))
        kb.add_box_bm(bm_sd, (sx * 0.34, 0.05, 0.08), (0.04, 1.38, 0.14))
        kb.add_box_bm(bm_sgold, (sx * 0.22, 0.20, 0.25), (0.05, 1.15, 0.04))
        for wi in range(5):
            wy = 0.54 - wi * 0.26
            kb.add_box_bm(bm_sw, (sx * 0.365, wy, 0.08), (0.02, 0.16, 0.08))
        kb.add_box_bm(bm_sc, (sx * 0.56, -0.56, 0.02), (0.48, 0.62, 0.09), (0, sx * math.radians(16), 0))
        kb.add_box_bm(bm_sd, (sx * 0.72, -0.78, 0.02), (0.24, 0.52, 0.16))
        kb.add_box_bm(bm_sg, (sx * 0.72, -1.05, 0.02), (0.19, 0.05, 0.10))

    kb.finish_bm(bm_sc, "Shuttle_Titanium", m_ceramic, parent=root_shuttle, bevel_width=0.015)
    kb.finish_bm(bm_ss, "Shuttle_Slate", m_slate, parent=root_shuttle, bevel_width=0.010)
    kb.finish_bm(bm_sd, "Shuttle_Charcoal", m_obsidian, parent=root_shuttle, bevel_width=0.008)
    kb.finish_bm(bm_sgold, "Shuttle_Gold", m_gold, parent=root_shuttle)
    kb.finish_bm(bm_sw, "Shuttle_Windows", m_warm, parent=root_shuttle)
    kb.finish_bm(bm_sg, "Shuttle_Glow", m_cyan, parent=root_shuttle)

    # =========================================================================
    # 2. 模块货船 (Fleet_Cargo)
    # =========================================================================
    root_cargo = bpy.data.objects.new("Fleet_Cargo", None)
    bpy.context.scene.collection.objects.link(root_cargo)

    bm_cc, bm_cs, bm_cd, bm_ca, bm_cw, bm_cg = (bmesh.new() for _ in range(6))
    kb.add_box_bm(bm_cc, (0, 2.08, 0.26), (0.64, 0.76, 0.40))
    kb.add_box_bm(bm_cd, (0, 2.16, 0.50), (0.42, 0.46, 0.14))
    kb.add_box_bm(bm_cw, (0, 2.46, 0.32), (0.40, 0.04, 0.08))
    kb.add_box_bm(bm_cg, (0, 0.0, 0.24), (0.07, 3.65, 0.05))
    for sx in (-0.18, 0.18):
        kb.add_box_bm(bm_cd, (sx, -0.05, 0.0), (0.10, 3.90, 0.10))
    for b in range(7):
        by = -1.75 + b * 0.58
        kb.add_box_bm(bm_cd, (0, by, 0.0), (0.46, 0.08, 0.32))
    for row_i, cy in enumerate([1.05, 0.05, -0.95]):
        for sx_i, sx in enumerate([-0.48, 0.48]):
            mat_bm = bm_ca if (row_i + sx_i) % 3 == 0 else (bm_cc if (row_i + sx_i) % 3 == 1 else bm_cs)
            kb.add_container_module(mat_bm, bm_cd, bm_ca, (sx, cy, 0.02), size=(0.48, 0.84, 0.46), trim_side=0)
    kb.add_box_bm(bm_cc, (0, -2.08, 0.04), (0.78, 0.68, 0.44))
    for sx in (-0.28, 0.28):
        kb.add_box_bm(bm_cd, (sx, -2.46, 0.04), (0.28, 0.24, 0.24))
        kb.add_box_bm(bm_cg, (sx, -2.59, 0.04), (0.22, 0.06, 0.16))

    kb.finish_bm(bm_cc, "Cargo_Titanium", m_ceramic, parent=root_cargo, bevel_width=0.012)
    kb.finish_bm(bm_cs, "Cargo_Slate", m_slate, parent=root_cargo, bevel_width=0.010, greeble_opts={"subdiv": 1, "extrude_min": 0.008, "extrude_max": 0.022, "prob": 0.38, "seed": 33})
    kb.finish_bm(bm_cd, "Cargo_Charcoal", m_obsidian, parent=root_cargo, bevel_width=0.008)
    kb.finish_bm(bm_ca, "Cargo_GoldTrim", m_gold, parent=root_cargo, bevel_width=0.010)
    kb.finish_bm(bm_cw, "Cargo_Windows", m_warm, parent=root_cargo)
    kb.finish_bm(bm_cg, "Cargo_Glow", m_cyan, parent=root_cargo)

    # =========================================================================
    # 3. 工程拖船 (Fleet_Tug)
    # =========================================================================
    root_tug = bpy.data.objects.new("Fleet_Tug", None)
    bpy.context.scene.collection.objects.link(root_tug)

    bm_tc, bm_ts, bm_td, bm_ta, bm_tw, bm_tg = (bmesh.new() for _ in range(6))
    kb.add_box_bm(bm_tc, (0, -0.05, 0.08), (1.18, 1.25, 0.34))
    kb.add_box_bm(bm_td, (0, -0.15, 0.28), (0.86, 0.92, 0.14))
    kb.add_box_bm(bm_ta, (0, 0.18, 0.38), (0.58, 0.44, 0.20))
    kb.add_box_bm(bm_tw, (0, 0.41, 0.40), (0.44, 0.04, 0.10))
    for sx in (-1.0, 1.0):
        kb.add_box_bm(bm_ts, (sx * 0.74, -0.10, 0.04), (0.34, 1.15, 0.28))
        kb.add_box_bm(bm_td, (sx * 0.62, 0.82, 0.04), (0.12, 0.82, 0.12), (0, 0, sx * math.radians(10)))
        kb.add_box_bm(bm_ta, (sx * 0.44, 1.32, 0.04), (0.10, 0.52, 0.10), (0, 0, sx * math.radians(-32)))
        kb.add_box_bm(bm_tc, (sx * 0.30, 1.56, 0.04), (0.08, 0.22, 0.14), (0, 0, sx * math.radians(-52)))
        kb.add_box_bm(bm_tw, (sx * 0.42, 0.62, 0.26), (0.14, 0.04, 0.09))
        kb.add_box_bm(bm_td, (sx * 0.74, -0.74, 0.04), (0.24, 0.22, 0.20))
        kb.add_box_bm(bm_tg, (sx * 0.74, -0.86, 0.04), (0.18, 0.05, 0.12))

    kb.finish_bm(bm_tc, "Tug_Titanium", m_ceramic, parent=root_tug, bevel_width=0.012)
    kb.finish_bm(bm_ts, "Tug_Slate", m_slate, parent=root_tug, bevel_width=0.010)
    kb.finish_bm(bm_td, "Tug_Charcoal", m_obsidian, parent=root_tug, bevel_width=0.008)
    kb.finish_bm(bm_ta, "Tug_GoldBody", m_gold, parent=root_tug, bevel_width=0.010)
    kb.finish_bm(bm_tw, "Tug_WorkLights", m_work, parent=root_tug)
    kb.finish_bm(bm_tg, "Tug_Glow", m_cyan, parent=root_tug)

    sz = kb.export_glb(out_glb, draco=draco)
    print(f"COLONY_FLEET_BUILT: {out_glb} ({sz} bytes, draco={draco}, clay={clay})")


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    clay = "--clay" in args
    draco = "--no-draco" not in args
    pos_args = [a for a in args if not a.startswith("--")]
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    out = pos_args[0] if pos_args else os.path.join(root, "assets/combat/colony-fleet.glb")
    build_colony_fleet(out, clay=clay, draco=draco)


if __name__ == "__main__":
    main()
