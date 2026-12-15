"""
Blender 参数化构建器：双弧星港同源 ELYSANTHEM 极简科考观测塔（research-outpost.glb）
严格沿用 `build_megastructures.py -> build_station` 双弧星港的四色材质规范与截面美学：
- PearlSilk  : (0.86, 0.90, 0.96), metallic=0.14, roughness=0.24, emission=(0.095, 0.119, 0.16)
- GoldFrame  : (0.93, 0.59, 0.23), metallic=0.82, roughness=0.24, emission=(0.24, 0.12, 0.034)
- AzureGlass : (0.012, 0.046, 0.095), metallic=0.23, roughness=0.12, emission=(0.025, 0.115, 0.23)
- CoreGlow   : (0.95, 0.69, 0.36), metallic=0.16, roughness=0.22, emission=(1.0, 0.68, 0.34)

造型设计（同源而不复制双弧港）：
- 彻底移除旧版繁复的三个抛物网碟与上下金球；
- 采用「垂直错层双弧立翼 + 开放中腰悬空深蓝玻璃观星环廊」架构：
  1. 两道相对的垂直收尖珠白陶瓷长弧（双唇包覆内凹深蓝玻璃带 + 香槟细金唇缘 + 内嵌暖色观测舷窗）；
  2. 中部横向开放双短弧观测台（保留 40° 前后通透视野开口，中央完全镂空）；
  3. 顶部与底部极简细金相位校准环，正面保留 ~75% 洁净陶瓷曲面留白。
"""
import hashlib
import json
import math
import os
import sys
import bmesh
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import kitbash_scifi as kb


def _finish_mesh(bm, name, mat, extra_mats=()):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    for m in extra_mats:
        obj.data.materials.append(m)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _make_twin_arc_materials(clay=False):
    pearl = kb.make_mat("PearlSilk", (0.86, 0.90, 0.96), 0.14, 0.24,
                        (0.095, 0.119, 0.16), 1.0, clay)
    gold = kb.make_mat("GoldFrame", (0.93, 0.59, 0.23), 0.82, 0.24,
                       (0.24, 0.12, 0.034), 1.0, clay)
    glass = kb.make_mat("AzureGlass", (0.012, 0.046, 0.095), 0.23, 0.12,
                        (0.025, 0.115, 0.23), 1.0, clay)
    lights = kb.make_mat("CoreGlow", (0.95, 0.69, 0.36), 0.16, 0.22,
                         (1.0, 0.68, 0.34), 1.0, clay)
    return pearl, gold, glass, lights


def _sweep_profile(bm, samples, profile, point_fn):
    last = None
    for t in samples:
        row = [bm.verts.new(point_fn(t, x, z)) for x, z, _ in profile]
        if last is None:
            bm.faces.new(row).material_index = profile[0][2]
        else:
            for j in range(len(row)):
                face = bm.faces.new((last[j - 1], row[j - 1], row[j], last[j]))
                face.material_index = profile[j - 1][2]
                face.smooth = True
        last = row
    bm.faces.new(last[::-1]).material_index = profile[0][2]


def build_research_outpost_v2(out_glb, clay=False, draco=True):
    """构建双弧星港同源极简科考观测站（Blender +Z -> Three.js +Y）。"""
    kb.clear_scene()
    pearl, gold, glass, lights = _make_twin_arc_materials(clay=clay)

    # 双弧星港同款双唇珠白陶瓷 + 内凹深蓝玻璃 + 香槟细金缘截面
    section = [
        (-.98, -.24, 0), (-1.0, -.32, 0), (-.94, -.42, 0), (-.72, -.56, 0),
        (-.26, -.66, 0), (.28, -.64, 0), (.74, -.50, 0), (.95, -.34, 0),
        (.99, -.25, 1), (.94, -.20, 2), (.92, -.14, 2), (.92, .14, 2),
        (.95, .20, 1), (1.0, .24, 0), (.98, .32, 0), (.88, .44, 0),
        (.56, .58, 0), (.06, .68, 0), (-.44, .66, 0), (-.74, .58, 1),
        (-.92, .46, 0), (-1.0, .34, 0), (-.99, .26, 1), (-.93, .20, 2),
        (-.91, .14, 2), (-.91, -.14, 2), (-.94, -.20, 1),
    ]
    samples = sorted({i / 96 for i in range(97)} | {.002, .008, .992, .998})

    # 1) 两道错层垂直收尖珠白陶瓷观测立翼（修长玉刃比例，中央完全镂空，无上下金球）
    v_span = math.radians(146)
    v_radius = 4.85
    for side, name in ((-1, "Outpost_VerticalArc_West"), (1, "Outpost_VerticalArc_East")):
        bm = bmesh.new()
        z_shift = -side * 0.52

        def v_point(t, x, y_local):
            angle = (t - 0.5) * v_span
            taper = math.sin(math.pi * t) ** 2
            cap = math.sqrt(max(0.002, 1.0 - max(0.0, 1.0 - min(t, 1.0 - t) * 75.0) ** 2))
            # 对标双弧星港修长纵横比：端尖极细、中部舒展轻盈、厚度节制不肥厚
            w = (0.09 + 0.44 * taper) * cap
            h = (0.07 + 0.21 * math.sqrt(taper)) * cap
            r = v_radius + w * x
            cx = side * r * math.cos(angle)
            cz = z_shift + r * math.sin(angle)
            cy = y_local * h + side * 0.22 * math.sin(angle)
            return Vector((cx, cy, cz))

        _sweep_profile(bm, samples, section, v_point)

        # 内弧深蓝玻璃槽内嵌极节制暖色观测微窗（与双弧星港同款节奏）
        for i in range(44):
            if i % 6 == 0 or i % 7 == 0:
                continue
            t = 0.14 + i * 0.0165
            _sweep_profile(bm, (t, t + 0.006), [
                (-.93, -.032, 3), (-.922, -.032, 3), (-.922, .032, 3), (-.93, .032, 3)
            ], v_point)

        # 内侧 2 处极简平齐观测/停靠微台（呼应双弧星港内壁悬台）
        for t0 in (0.36, 0.64):
            _sweep_profile(bm, (t0 - 0.018, t0 + 0.018), [
                (-1.02, -0.26, 0), (-1.28, -0.22, 0), (-1.30, -0.10, 1),
                (-1.26, -0.06, 2), (-1.26, 0.06, 2), (-1.30, 0.10, 1),
                (-1.28, 0.22, 0), (-1.02, 0.26, 0),
            ], v_point)

        _finish_mesh(bm, name, pearl, (gold, glass, lights))

    # 2) 中腰水平双错层开放观星廊弧（与垂直立翼严格保留 >1.0 单位真空间隙，绝对零穿插）
    h_span = math.radians(134)
    h_radius = 2.95
    for side, name in ((-1, "Outpost_GalleryArc_Upper"), (1, "Outpost_GalleryArc_Lower")):
        bm = bmesh.new()
        z_elev = -side * 0.48

        def h_point(t, x, z_local):
            angle = (t - 0.5) * h_span + math.pi * 0.5
            taper = math.sin(math.pi * t) ** 2
            cap = math.sqrt(max(0.002, 1.0 - max(0.0, 1.0 - min(t, 1.0 - t) * 75.0) ** 2))
            w = (0.07 + 0.34 * taper) * cap
            h = (0.055 + 0.16 * math.sqrt(taper)) * cap
            r = h_radius + w * x
            return Vector((side * r * math.cos(angle), side * r * math.sin(angle), z_elev + z_local * h))

        _sweep_profile(bm, samples, section, h_point)
        for i in range(30):
            if i % 5 == 0:
                continue
            t = 0.16 + i * 0.022
            _sweep_profile(bm, (t, t + 0.008), [
                (-.93, -.028, 3), (-.922, -.028, 3), (-.922, .028, 3), (-.93, .028, 3)
            ], h_point)

        _finish_mesh(bm, name, pearl, (gold, glass, lights))

    # 3) 中央两道极纤细收尖开口香槟金相位校准丝弧（拒绝封闭粗铁环，保持中央通透禅意）
    bm_fil = bmesh.new()
    fil_span = math.radians(112)
    fil_samples = [i / 48 for i in range(49)]
    fil_prof = [(-1.0, -0.6, 0), (1.0, -0.6, 0), (1.0, 0.6, 0), (-1.0, 0.6, 0)]
    for side in (-1, 1):
        z_off = side * 0.24
        tilt = math.radians(16 * side)
        ct, st = math.cos(tilt), math.sin(tilt)

        def f_point(t, x, z_local):
            angle = (t - 0.5) * fil_span + (0.0 if side < 0 else math.pi)
            taper = math.sin(math.pi * t) ** 1.6
            rad = 1.48 + (0.012 + 0.036 * taper) * x
            px = rad * math.cos(angle)
            py = rad * math.sin(angle)
            pz = z_off + (0.010 + 0.024 * taper) * z_local
            return Vector((px, py * ct - pz * st, py * st + pz * ct))

        _sweep_profile(bm_fil, fil_samples, fil_prof, f_point)
    _finish_mesh(bm_fil, "Outpost_GoldCalibrationArcs", gold)

    sz = kb.export_glb(out_glb, draco=draco)
    h = hashlib.sha256(open(out_glb, "rb").read()).hexdigest().upper()
    print(json.dumps({"status": "PASS", "out": out_glb, "bytes": sz, "sha256": h}))


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    clay = "--clay" in args
    draco = "--no-draco" not in args
    pos = [a for a in args if not a.startswith("--")]
    root = os.path.abspath(os.path.join(SCRIPT_DIR, "../.."))
    out = pos[0] if pos else os.path.join(root, "assets/combat/research-outpost.glb")
    build_research_outpost_v2(out, clay=clay, draco=draco)


if __name__ == "__main__":
    main()
