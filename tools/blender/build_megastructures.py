"""
Blender 5.2 / 4.x Parametric Builder for ELYSANTHEM Pearl-Jade & Filigree Gold Megastructures.

Track A Deliverables (Zero-conflict with Track B; escort-frigate.glb is NOT touched here):
  1) assets/combat/atlas-station.glb      - Five-Petal Pearl-Jade Lotus Crown Citadel Port
  2) assets/combat/ancient-stargate.glb   - Twin Interlocked Pearl-Jade Hyperspace Stargate
  3) assets/combat/research-outpost.glb   - Floating Quasicrystal Astronomical Observatory Tower

Material naming convention (for runtime tri-directional Fresnel gold rim injection in Track C):
  - Mega_PearlSilk   : Warm mutton-fat pearl-jade silk + micro-pave diamond gold geodesic filigree
  - Mega_GoldFrame   : Satin champagne-gold structural filigree
  - Mega_CoreGlow    : Radiant warm champagne-gold quasicrystal star core
  - Mega_AzureGlass  : Deep-sea reflective azure glazing
  - Mega_EcoWater    : Mirror-like azure ecological lagoon
  - Mega_EcoFoliage  : Restrained emerald oasis canopy
"""
import math
import os
import sys
import json
import hashlib
import bmesh
import bpy
from mathutils import Matrix, Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import kitbash_scifi as kb


# =============================================================================
# Shared ELYSANTHEM Pearl-Jade & Hairline Quasicrystal Primitives
# =============================================================================

def _make_pearl_silk_images(w=512, h=128):
    """Generate compact 512x128 mutton-fat pearl-jade silk + localized micro-pave gold filigree."""
    base_name = "Mega_PearlSilk_Base"
    emi_name = "Mega_PearlSilk_Emi"
    for n in (base_name, emi_name):
        if n in bpy.data.images:
            bpy.data.images.remove(bpy.data.images[n])
    base_img = bpy.data.images.new(base_name, width=w, height=h, alpha=False)
    emi_img = bpy.data.images.new(emi_name, width=w, height=h, alpha=False)
    base_px = [0.0] * (w * h * 4)
    emi_px = [0.0] * (w * h * 4)

    for py in range(h):
        v = py / (h - 1)
        v_abs = abs(v - 0.5) * 2.0
        edge_dist = min(v, 1.0 - v)
        edge_rim = math.exp(-((edge_dist / 0.055) ** 2))
        edge_fade = math.sin(math.pi * v) ** 1.15
        for px in range(w):
            u = px / w
            w1 = math.sin((u * 2.0 + v * 0.6) * math.tau)
            w2 = math.sin((u * 3.0 - v * 0.45) * math.tau)
            silk_band = 0.5 + 0.5 * (w1 * 0.62 + w2 * 0.38)
            crest = math.exp(-((abs(w1) / 0.16) ** 2)) * 0.62 + math.exp(-((abs(w2) / 0.18) ** 2)) * 0.32

            g1 = abs(math.sin((u * 48.0 + v * 5.0) * math.pi))
            g2 = abs(math.sin((u * 48.0 - v * 5.0) * math.pi))
            line = max(math.exp(-((g1 / 0.07) ** 2)), math.exp(-((g2 / 0.07) ** 2)))
            node = math.exp(-((g1 / 0.10) ** 2 + (g2 / 0.10) ** 2))
            etch = min(1.0, (line * 0.58 + node * 1.25) * crest * edge_fade)

            r = 0.965 - 0.022 * v_abs + 0.024 * silk_band + 0.020 * edge_rim
            g = 0.935 - 0.026 * v_abs + 0.020 * silk_band + 0.014 * edge_rim
            b = 0.885 - 0.036 * v_abs + 0.012 * silk_band - 0.026 * edge_rim

            r = r * (1.0 - etch * 0.34) + 1.00 * (etch * 0.34)
            g = g * (1.0 - etch * 0.34) + 0.86 * (etch * 0.34)
            b = b * (1.0 - etch * 0.34) + 0.50 * (etch * 0.34)

            idx = (py * w + px) * 4
            base_px[idx] = max(0.0, min(1.0, r))
            base_px[idx + 1] = max(0.0, min(1.0, g))
            base_px[idx + 2] = max(0.0, min(1.0, b))
            base_px[idx + 3] = 1.0

            em = min(1.0, 0.15 + crest * 0.22 + etch * 0.92 + edge_rim * 0.68)
            emi_px[idx] = min(1.0, em * 1.0)
            emi_px[idx + 1] = min(1.0, em * 0.85)
            emi_px[idx + 2] = min(1.0, em * 0.50)
            emi_px[idx + 3] = 1.0

    base_img.pixels.foreach_set(base_px)
    emi_img.pixels.foreach_set(emi_px)
    base_img.pack()
    emi_img.pack()
    return base_img, emi_img


def _make_materials(clay=False):
    """Create the standardized ELYSANTHEM 6-material palette."""
    base_img, emi_img = _make_pearl_silk_images()
    m_pearl = bpy.data.materials.new("Mega_PearlSilk")
    m_pearl.use_nodes = True
    nt = m_pearl.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.14
    bsdf.inputs["Roughness"].default_value = 0.22
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.58
        bsdf.inputs["Coat Roughness"].default_value = 0.12
    if clay:
        bsdf.inputs["Base Color"].default_value = (0.90, 0.87, 0.82, 1.0)
    else:
        tb = nt.nodes.new("ShaderNodeTexImage")
        tb.image = base_img
        te = nt.nodes.new("ShaderNodeTexImage")
        te.image = emi_img
        nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
        if "Emission Color" in bsdf.inputs:
            nt.links.new(te.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = 1.25
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    m_gold = kb.make_mat("Mega_GoldFrame", (0.94, 0.78, 0.44), metallic=0.88, roughness=0.20, clay=clay)
    m_core = kb.make_mat(
        "Mega_CoreGlow", (1.0, 0.86, 0.52), metallic=0.72, roughness=0.14,
        emission=(1.0, 0.82, 0.44), strength=2.6, clay=clay,
    )
    m_glass = kb.make_mat(
        "Mega_AzureGlass", (0.08, 0.26, 0.46), metallic=0.68, roughness=0.08,
        emission=(0.06, 0.22, 0.42), strength=0.55, clay=clay,
    )
    m_water = kb.make_mat(
        "Mega_EcoWater", (0.05, 0.44, 0.66), metallic=0.22, roughness=0.07,
        emission=(0.04, 0.30, 0.50), strength=0.45, clay=clay,
    )
    m_foliage = kb.make_mat(
        "Mega_EcoFoliage", (0.14, 0.52, 0.32), metallic=0.02, roughness=0.72,
        emission=(0.05, 0.20, 0.12), strength=0.20, clay=clay,
    )
    return {
        "pearl": m_pearl,
        "gold": m_gold,
        "core": m_core,
        "glass": m_glass,
        "water": m_water,
        "foliage": m_foliage,
    }


def _add_strut(bm, p0, p1, radius=0.04, radius_end=None, segs=5):
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-5:
        return
    r2 = radius if radius_end is None else radius_end
    rot = Vector((0, 0, 1)).rotation_difference(diff.normalized()).to_matrix().to_4x4()
    mat = Matrix.Translation((v0 + v1) * 0.5) @ rot
    bmesh.ops.create_cone(
        bm, cap_ends=False, cap_tris=False, segments=segs,
        radius1=radius, radius2=r2, depth=length, matrix=mat,
    )


def _sweep_bishop_ribbon(bm, pts, width, thickness, prof_segs=10, closed=False, taper_ends=False, twist_total=0.0, u_scale=1.0):
    """Sweep a smooth flat silk airfoil ribbon using Bishop Parallel Transport Frame (zero twist singularity)."""
    n = len(pts)
    if n < 3:
        return
    pts_v = [Vector(p) for p in pts]
    tangents = []
    for i in range(n):
        if closed:
            p_prev = pts_v[(i - 1) % n]
            p_next = pts_v[(i + 1) % n]
        else:
            p_prev = pts_v[max(0, i - 1)]
            p_next = pts_v[min(n - 1, i + 1)]
        t = p_next - p_prev
        tangents.append(t.normalized() if t.length > 1e-6 else Vector((1, 0, 0)))

    t0 = tangents[0]
    ref = Vector((0, 0, 1)) if abs(t0.z) < 0.85 else Vector((1, 0, 0))
    n0 = (ref - t0 * ref.dot(t0)).normalized()
    frames = [(n0, t0.cross(n0).normalized())]
    for i in range(1, n):
        q = tangents[i - 1].rotation_difference(tangents[i])
        ni = q @ frames[-1][0]
        ni = (ni - tangents[i] * ni.dot(tangents[i])).normalized()
        frames.append((ni, tangents[i].cross(ni).normalized()))

    err_angle = 0.0
    if closed:
        q_close = tangents[-1].rotation_difference(tangents[0])
        n_end = q_close @ frames[-1][0]
        n_end = (n_end - tangents[0] * n_end.dot(tangents[0])).normalized()
        err_angle = math.atan2(n_end.dot(frames[0][1]), max(-1.0, min(1.0, n_end.dot(frames[0][0]))))

    uv_layer = bm.loops.layers.uv.verify()
    rings = []
    denom = float(n if closed else max(1, n - 1))
    for i in range(n):
        u = i / denom
        ni, bi = frames[i]
        corr = (-err_angle * u) + (twist_total * u)
        cc, sc = math.cos(corr), math.sin(corr)
        w_dir = (ni * cc + bi * sc).normalized()
        th_dir = tangents[i].cross(w_dir).normalized()

        if taper_ends and not closed:
            taper = math.sin(u * math.pi) ** 0.72
            hw = max(0.012, width * taper)
            hth = max(0.006, thickness * (0.28 + 0.72 * taper))
        else:
            hw = width
            hth = thickness

        ring = []
        p = pts_v[i]
        for j in range(prof_segs):
            phi = j * math.tau / prof_segs
            # Sculpted flat airfoil cross-section
            ring.append(bm.verts.new(
                p + w_dir * (math.cos(phi) * hw)
                + th_dir * (math.sin(phi) * hth * (0.72 + 0.28 * abs(math.sin(phi))))
            ))
        rings.append(ring)

    seg_count = n if closed else (n - 1)
    for i in range(seg_count):
        ni = (i + 1) % n
        u0 = (i / denom) * u_scale
        u1 = ((i + 1) / denom) * u_scale
        r0, r1 = rings[i], rings[ni]
        for j in range(prof_segs):
            nj = (j + 1) % prof_segs
            v0, v1 = j / prof_segs, (j + 1) / prof_segs
            f = bm.faces.new((r0[j], r1[j], r1[nj], r0[nj]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)


def _add_sculpted_loft(bm, level_rings, cap_top=True, cap_bot=True):
    n_rings = len(level_rings)
    n_pts = len(level_rings[0])
    vert_rings = [[bm.verts.new(Vector(p)) for p in ring] for ring in level_rings]
    for r_idx in range(n_rings - 1):
        r0, r1 = vert_rings[r_idx], vert_rings[r_idx + 1]
        for i in range(n_pts):
            ni = (i + 1) % n_pts
            try:
                f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
                f.smooth = True
            except ValueError:
                pass
    if cap_bot and n_pts >= 3:
        try:
            bm.faces.new(list(reversed(vert_rings[0])))
        except ValueError:
            pass
    if cap_top and n_pts >= 3:
        try:
            bm.faces.new(vert_rings[-1])
        except ValueError:
            pass


def _add_quasicrystal_core(bm_gold, bm_core, center, scale, strut_r=0.025, add_rings=True):
    """Hairline golden quasicrystal icosahedron + Stella Octangula + 12 needles + dual concentric fine rings."""
    c = Vector(center)
    src = bmesh.new()
    bmesh.ops.create_icosphere(src, subdivisions=1, radius=1.0)
    dirs = [v.co.normalized() for v in src.verts]
    for e in src.edges:
        _add_strut(bm_gold, c + e.verts[0].co * scale, c + e.verts[1].co * scale, radius=strut_r, segs=5)
    node_r = max(strut_r * 1.6, scale * 0.028)
    for d in dirs:
        bmesh.ops.create_icosphere(bm_core, subdivisions=1, radius=node_r, matrix=Matrix.Translation(c + d * scale))
    src.free()

    t1 = [Vector((1, 1, 1)), Vector((1, -1, -1)), Vector((-1, 1, -1)), Vector((-1, -1, 1))]
    for verts in (t1, [-v for v in t1]):
        pts = [c + v.normalized() * (scale * 0.74) for v in verts]
        for i in range(4):
            for j in range(i + 1, 4):
                _add_strut(bm_core, pts[i], pts[j], radius=strut_r * 0.9, segs=5)

    for d in dirs:
        _add_strut(bm_core, c + d * (scale * 0.16), c + d * (scale * 1.15), radius=strut_r * 0.45, radius_end=strut_r * 0.12, segs=4)
    bmesh.ops.create_icosphere(bm_core, subdivisions=2, radius=max(0.05, scale * 0.16), matrix=Matrix.Translation(c))

    if add_rings:
        r_segs = 32
        for r_mul, tilt in ((1.24, (0.48, 0.28, 0.0)), (1.38, (-0.44, 0.56, 0.32))):
            rm = Matrix.Rotation(tilt[0], 4, 'X') @ Matrix.Rotation(tilt[1], 4, 'Y') @ Matrix.Rotation(tilt[2], 4, 'Z')
            rad = scale * r_mul
            pts = [c + (rm @ Vector((rad * math.cos(i * math.tau / r_segs), rad * math.sin(i * math.tau / r_segs), 0.0))) for i in range(r_segs)]
            _sweep_bishop_ribbon(bm_gold, pts, width=strut_r * 0.95, thickness=strut_r * 0.65, prof_segs=4, closed=True)


def _add_mini_tri_ribbon_tower(bm_pearl, bm_gold, bm_glass, origin, basis, height=2.2, radius=0.45):
    """4.5:1 slender tri-ribbon pearl-jade skyscraper + recessed deep-azure glass core (oriented by basis)."""
    segs_t = 8
    glass_rings = []
    for lv in range(5):
        u = lv / 4.0
        z = u * height * 0.90
        r_c = radius * 0.36 * (1.0 - 0.70 * (u ** 1.15)) * (1.0 + 0.08 * math.sin(u * math.pi))
        ring = []
        for i in range(segs_t):
            a = i * math.tau / segs_t + u * 0.42
            lp = Vector((r_c * math.cos(a), r_c * math.sin(a), z))
            ring.append(origin + (basis @ lp))
        glass_rings.append(ring)
    _add_sculpted_loft(bm_glass, glass_rings, cap_top=True, cap_bot=True)

    for k in range(3):
        ba = k * math.tau / 3.0
        pts = []
        for s in range(8):
            u = s / 7.0
            a = ba + u * 0.52
            rf = radius * 0.50 * (1.0 - 0.84 * (u ** 1.10)) + radius * 0.04 * math.sin(u * math.pi)
            pts.append(origin + (basis @ Vector((rf * math.cos(a), rf * math.sin(a), u * height * 0.96))))
        _sweep_bishop_ribbon(bm_pearl, pts, width=radius * 0.14, thickness=radius * 0.042, prof_segs=6, taper_ends=True)

    _add_strut(bm_gold, origin + (basis @ Vector((0, 0, height * 0.86))), origin + (basis @ Vector((0, 0, height * 1.12))), radius=radius * 0.024, segs=4)


def _finish_mesh(bm, name, mat, parent=None):
    if len(bm.verts) == 0:
        bm.free()
        return None
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _compute_scene_bbox():
    inf = 1e9
    mn = Vector((inf, inf, inf))
    mx = Vector((-inf, -inf, -inf))
    verts = 0
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or not obj.data:
            continue
        verts += len(obj.data.vertices)
        for corner in obj.bound_box:
            w = obj.matrix_world @ Vector(corner)
            mn.x, mn.y, mn.z = min(mn.x, w.x), min(mn.y, w.y), min(mn.z, w.z)
            mx.x, mx.y, mx.z = max(mx.x, w.x), max(mx.y, w.y), max(mx.z, w.z)
    size = mx - mn
    return {
        "min": [round(mn.x, 3), round(mn.y, 3), round(mn.z, 3)],
        "max": [round(mx.x, 3), round(mx.y, 3), round(mx.z, 3)],
        "size": [round(size.x, 3), round(size.y, 3), round(size.z, 3)],
        "totalVerts": verts,
    }


# =============================================================================
# 1. Atlas Station: Five-Petal Pearl-Jade Lotus Crown Citadel Port
# =============================================================================

def build_station(out_glb, clay=False, draco=True):
    kb.clear_scene()
    mats = _make_materials(clay=clay)
    bm_p, bm_g, bm_c, bm_gl, bm_w, bm_f = (bmesh.new() for _ in range(6))

    base_z = -2.2

    # 1) Central Lagoon & Emerald Oasis Ring + Smooth Pearl Lotus Basin
    basin_pts = [Vector((5.65 * math.cos(i * math.tau / 48), 5.65 * math.sin(i * math.tau / 48), base_z + 0.10)) for i in range(48)]
    _sweep_bishop_ribbon(bm_p, basin_pts, width=0.55, thickness=0.22, prof_segs=10, closed=True, u_scale=3.0)
    inner_gold_rim = [Vector((5.08 * math.cos(i * math.tau / 48), 5.08 * math.sin(i * math.tau / 48), base_z + 0.26)) for i in range(48)]
    _sweep_bishop_ribbon(bm_g, inner_gold_rim, width=0.06, thickness=0.05, prof_segs=5, closed=True)

    # Smooth sculpted underside lotus cone (no harsh dark cylinders)
    under_rings = []
    for rad, z in ((5.4, base_z - 0.08), (4.2, base_z - 0.85), (2.2, base_z - 1.65), (0.45, base_z - 2.15)):
        under_rings.append([Vector((rad * math.cos(i * math.tau / 28), rad * math.sin(i * math.tau / 28), z)) for i in range(28)])
    _add_sculpted_loft(bm_p, under_rings, cap_top=True, cap_bot=True)

    # Mirror-like azure ecological water disc + emerald foliage ring
    kb.add_cyl_bm(bm_w, (0, 0, base_z + 0.04), 5.05, 5.05, 0.10, segs=40)
    fol_pts = [Vector((2.45 * math.cos(i * math.tau / 32), 2.45 * math.sin(i * math.tau / 32), base_z + 0.24)) for i in range(32)]
    _sweep_bishop_ribbon(bm_f, fol_pts, width=0.42, thickness=0.14, prof_segs=6, closed=True)
    island_rim = [Vector((2.88 * math.cos(i * math.tau / 32), 2.88 * math.sin(i * math.tau / 32), base_z + 0.16)) for i in range(32)]
    _sweep_bishop_ribbon(bm_p, island_rim, width=0.26, thickness=0.12, prof_segs=8, closed=True, u_scale=2.0)

    # 2) Sovereign Twin-Peak Council Spire cradled by 3 Spiraling Pearl-Jade Silk Wings + Hairline Quasicrystal Crown
    for k in range(3):
        ba = k * math.tau / 3.0
        wing_pts = []
        for s in range(22):
            u = s / 21.0
            a = ba + u * 1.45
            rad = 2.65 * (1.0 - 0.82 * (u ** 0.92)) + 0.42 * math.sin(u * math.pi)
            z = base_z + 0.25 + u * 18.8
            wing_pts.append(Vector((rad * math.cos(a), rad * math.sin(a), z)))
        _sweep_bishop_ribbon(bm_p, wing_pts, width=0.68, thickness=0.16, prof_segs=10, taper_ends=True, twist_total=0.45, u_scale=2.0)

    # Primary & Secondary slender deep-azure glass spire cores
    for ox, oy, h_sp, r_sp in ((-0.22, 0.14, 17.6, 0.92), (0.58, -0.26, 13.4, 0.62)):
        sp_rings = []
        for lv in range(7):
            u = lv / 6.0
            r_c = r_sp * (1.0 - 0.82 * (u ** 1.12))
            sp_rings.append([
                Vector((ox + r_c * math.cos(i * math.tau / 10 + u * 0.5), oy + r_c * math.sin(i * math.tau / 10 + u * 0.5), base_z + 0.30 + u * h_sp))
                for i in range(10)
            ])
        _add_sculpted_loft(bm_gl, sp_rings, cap_top=True, cap_bot=True)

    # Hairline champagne-gold halo rings & crowning quasicrystal star core
    for rz, rr in ((base_z + 4.5, 1.55), (base_z + 9.2, 1.12), (base_z + 13.8, 0.78)):
        hr = [Vector((rr * math.cos(i * math.tau / 28), rr * math.sin(i * math.tau / 28), rz)) for i in range(28)]
        _sweep_bishop_ribbon(bm_g, hr, width=0.055, thickness=0.04, prof_segs=5, closed=True)
    _add_quasicrystal_core(bm_g, bm_c, (0.0, 0.0, base_z + 19.8), scale=1.45, strut_r=0.032, add_rings=True)

    # 3) Five Curved Pearl-Jade Lotus Petal Ward Arms (18, 90, 162, 234, 306 deg)
    ward_angles_deg = [18.0, 90.0, 162.0, 234.0, 306.0]
    arm_pitch = math.radians(26.0)
    for idx, deg in enumerate(ward_angles_deg):
        az = math.radians(deg)
        rad_h = Vector((math.cos(az), math.sin(az), 0.0))
        tan_d = Vector((-math.sin(az), math.cos(az), 0.0))
        arm_ax = (rad_h * math.cos(arm_pitch) + Vector((0, 0, 1)) * math.sin(arm_pitch)).normalized()
        up_in = (-rad_h * math.sin(arm_pitch) + Vector((0, 0, 1)) * math.cos(arm_pitch)).normalized()
        basis = Matrix((arm_ax, tan_d, up_in)).transposed()

        arm_start = rad_h * 4.85 + Vector((0, 0, base_z + 0.12))
        arm_len = 12.6

        # Flowing central pearl-silk petal deck + twin sculpted outer wing ribbons
        petal_pts = []
        for s in range(16):
            u = s / 15.0
            p = arm_start + arm_ax * (u * arm_len) + up_in * (0.45 * math.sin(u * math.pi))
            petal_pts.append(p)
        _sweep_bishop_ribbon(bm_p, petal_pts, width=2.35, thickness=0.28, prof_segs=10, taper_ends=False, u_scale=2.0)

        for side_s in (-1.0, 1.0):
            wing_edge = []
            for s in range(16):
                u = s / 15.0
                spread = (2.45 - 0.55 * u) * math.sin(0.18 + u * 2.65)
                p = arm_start + arm_ax * (u * arm_len) + tan_d * (side_s * spread) + up_in * (0.55 + 0.85 * math.sin(u * math.pi))
                wing_edge.append(p)
            _sweep_bishop_ribbon(bm_p, wing_edge, width=0.46, thickness=0.14, prof_segs=8, taper_ends=True, u_scale=1.5)
            # Hairline gold guide rail along inner canyon edge
            rail_pts = [
                arm_start + arm_ax * ((s / 12.0) * arm_len) + tan_d * (side_s * 0.42) + up_in * (0.32 + 0.45 * math.sin((s / 12.0) * math.pi))
                for s in range(13)
            ]
            _sweep_bishop_ribbon(bm_g, rail_pts, width=0.045, thickness=0.035, prof_segs=4)

        # 4.5:1 Mini Tri-Ribbon Pearl Towers & Azure Glass Atriums arrayed along each petal (zero blocky cubes)
        tower_basis = Matrix((tan_d, arm_ax, up_in)).transposed()
        for s in range(5):
            u = 0.16 + s * 0.17
            base_c = arm_start + arm_ax * (u * arm_len) + up_in * (0.28 + 0.45 * math.sin(u * math.pi))
            for side_s in (-1.0, 1.0):
                t_pos = base_c + tan_d * (side_s * (1.15 - 0.18 * u))
                t_h = 1.65 + ((idx * 3 + s * 2 + (1 if side_s > 0 else 0)) % 3) * 0.52
                _add_mini_tri_ribbon_tower(bm_p, bm_g, bm_gl, t_pos, tower_basis, height=t_h, radius=0.52)

        # Petal tip radiant golden beacon crystal
        tip_p = arm_start + arm_ax * (arm_len + 0.35) + up_in * 0.45
        _add_quasicrystal_core(bm_g, bm_c, tip_p, scale=0.48, strut_r=0.018, add_rings=False)

    # 4) Smooth Rotating Pearl-Jade Harmonic Outer Habitat Ring (preserves Centrifuge_Habitat_Ring node!)
    centrifuge_root = bpy.data.objects.new("Centrifuge_Habitat_Ring", None)
    bpy.context.scene.collection.objects.link(centrifuge_root)
    bm_rp, bm_rg, bm_rgl = bmesh.new(), bmesh.new(), bmesh.new()

    halo_r = 17.6
    halo_z = base_z + 4.85
    r_segs = 72
    ring_pts = [
        Vector((halo_r * math.cos(i * math.tau / r_segs), halo_r * math.sin(i * math.tau / r_segs), halo_z + 0.32 * math.sin(i * math.tau * 3.0 / r_segs)))
        for i in range(r_segs)
    ]
    _sweep_bishop_ribbon(bm_rp, ring_pts, width=1.18, thickness=0.38, prof_segs=12, closed=True, u_scale=6.0)
    # Inner azure glass observation band + dual hairline champagne-gold rails
    for dz, rad_off, target_bm, w_r in (
        (0.0, -0.52, bm_rgl, 0.36),
        (0.46, 0.0, bm_rg, 0.065),
        (-0.46, 0.0, bm_rg, 0.065),
    ):
        sub_pts = [
            Vector(((halo_r + rad_off) * math.cos(i * math.tau / r_segs), (halo_r + rad_off) * math.sin(i * math.tau / r_segs), halo_z + dz + 0.32 * math.sin(i * math.tau * 3.0 / r_segs)))
            for i in range(r_segs)
        ]
        _sweep_bishop_ribbon(target_bm, sub_pts, width=w_r, thickness=0.08, prof_segs=6, closed=True)

    _finish_mesh(bm_rp, "Centrifuge_PearlSilk", mats["pearl"], parent=centrifuge_root)
    _finish_mesh(bm_rg, "Centrifuge_GoldFrame", mats["gold"], parent=centrifuge_root)
    _finish_mesh(bm_rgl, "Centrifuge_AzureGlass", mats["glass"], parent=centrifuge_root)

    # 5) Flowing Pearl-Silk Transit & Flagship Relay Arches (aligned with existing berth coordinates)
    berth_c = Vector((0.0, -10.8, -6.4))
    for sx in (-1.0, 1.0):
        arch_pts = [
            Vector((sx * 2.4, -2.5, base_z - 1.2)),
            Vector((sx * 4.2, -6.4, -4.6)),
            Vector((sx * 4.6, berth_c.y - 2.0, berth_c.z)),
            Vector((sx * 4.2, berth_c.y - 6.0, berth_c.z)),
        ]
        _sweep_bishop_ribbon(bm_p, arch_pts, width=0.58, thickness=0.18, prof_segs=8, taper_ends=True)
        _sweep_bishop_ribbon(bm_g, [p + Vector((-sx * 0.42, 0, 0.12)) for p in arch_pts], width=0.055, thickness=0.045, prof_segs=4)

    _finish_mesh(bm_p, "Station_PearlSilk", mats["pearl"])
    _finish_mesh(bm_g, "Station_GoldFrame", mats["gold"])
    _finish_mesh(bm_c, "Station_CoreGlow", mats["core"])
    _finish_mesh(bm_gl, "Station_AzureGlass", mats["glass"])
    _finish_mesh(bm_w, "Station_EcoWater", mats["water"])
    _finish_mesh(bm_f, "Station_EcoFoliage", mats["foliage"])

    bbox = _compute_scene_bbox()
    sz = kb.export_glb(out_glb, draco=draco)
    print(f"CITADEL_LOTUS_BUILT: {out_glb} ({sz} bytes, draco={draco})")
    return {"bytes": sz, "bbox": bbox}


# =============================================================================
# 2. Ancient Stargate: Twin Interlocked Pearl-Jade Hyperspace Sacred Gate
# =============================================================================

def build_stargate(out_glb, clay=False, draco=True):
    kb.clear_scene()
    mats = _make_materials(clay=clay)
    bm_p, bm_g, bm_c, bm_gl = (bmesh.new() for _ in range(4))

    R = 15.0
    segs = 84

    # Twin alternating undulating pearl-jade Mobius silk giant rings (center 100% open for wormhole)
    for k, phase in enumerate((0.0, math.pi)):
        pts = []
        for i in range(segs):
            a = i * math.tau / segs
            r_cur = R + 0.58 * math.cos(3.0 * a + phase)
            z_cur = 0.72 * math.sin(3.0 * a + phase)
            pts.append(Vector((r_cur * math.cos(a), r_cur * math.sin(a), z_cur)))
        _sweep_bishop_ribbon(bm_p, pts, width=1.45, thickness=0.34, prof_segs=12, closed=True, twist_total=math.pi, u_scale=6.0)

        # Outer-arc champagne-gold geodesic trim along each silk ring
        g_pts = [
            Vector(((R + 1.05 + 0.58 * math.cos(3.0 * (i * math.tau / segs) + phase)) * math.cos(i * math.tau / segs),
                    (R + 1.05 + 0.58 * math.cos(3.0 * (i * math.tau / segs) + phase)) * math.sin(i * math.tau / segs),
                    0.72 * math.sin(3.0 * (i * math.tau / segs) + phase)))
            for i in range(segs)
        ]
        _sweep_bishop_ribbon(bm_g, g_pts, width=0.075, thickness=0.055, prof_segs=5, closed=True)

    # 12 Floating Golden Phase-Focusing Obelisks around the outer perimeter
    for k in range(12):
        a = k * math.tau / 12.0
        ca, sa = math.cos(a), math.sin(a)
        rad_d = Vector((ca, sa, 0.0))
        tan_d = Vector((-sa, ca, 0.0))
        z_d = Vector((0.0, 0.0, 1.0))
        c_pos = rad_d * (R + 2.35)
        # Sculpted pearl-jade twin cradle fins + radiant golden focusing needle
        for sign in (-1.0, 1.0):
            fin_pts = [
                c_pos - rad_d * 0.65 + z_d * (sign * 0.55),
                c_pos + rad_d * 0.15 + z_d * (sign * 0.85),
                c_pos + rad_d * 1.15 + z_d * (sign * 0.18),
            ]
            _sweep_bishop_ribbon(bm_p, fin_pts, width=0.28, thickness=0.08, prof_segs=6, taper_ends=True)
        _add_strut(bm_c, c_pos - rad_d * 0.85, c_pos + rad_d * 1.25, radius=0.08, radius_end=0.015, segs=6)
        bmesh.ops.create_icosphere(bm_c, subdivisions=1, radius=0.16, matrix=Matrix.Translation(c_pos - rad_d * 0.55))

    _finish_mesh(bm_p, "Gate_PearlSilkRings", mats["pearl"])
    _finish_mesh(bm_g, "Gate_GoldTrim", mats["gold"])
    _finish_mesh(bm_c, "Gate_PhaseObelisks", mats["core"])
    _finish_mesh(bm_gl, "Gate_AzureAccents", mats["glass"])

    # Dual hairline golden calibrated concentric rings (separate objects for phi counter-rotation)
    for name, rad_r, z_off, r_w in (
        ("Gate_InnerGoldRing", R - 1.45, 0.0, 0.048),
        ("Gate_OuterGoldRing", R + 1.68, 0.0, 0.055),
    ):
        bm_r = bmesh.new()
        r_pts = [Vector((rad_r * math.cos(i * math.tau / 72), rad_r * math.sin(i * math.tau / 72), z_off)) for i in range(72)]
        _sweep_bishop_ribbon(bm_r, r_pts, width=r_w, thickness=r_w * 0.8, prof_segs=5, closed=True)
        for tick in range(24):
            ta = tick * math.tau / 24.0
            _add_strut(
                bm_r,
                Vector(((rad_r - 0.18) * math.cos(ta), (rad_r - 0.18) * math.sin(ta), z_off)),
                Vector(((rad_r + 0.18) * math.cos(ta), (rad_r + 0.18) * math.sin(ta), z_off)),
                radius=0.022, segs=4,
            )
        _finish_mesh(bm_r, name, mats["gold"])

    bbox = _compute_scene_bbox()
    sz = kb.export_glb(out_glb, draco=draco)
    print(f"STARGATE_PEARL_BUILT: {out_glb} ({sz} bytes, draco={draco})")
    return {"bytes": sz, "bbox": bbox}


# =============================================================================
# 3. Research Outpost: Floating Quasicrystal Astronomical Observatory Tower
# =============================================================================

def build_research_outpost(out_glb, clay=False, draco=True):
    kb.clear_scene()
    mats = _make_materials(clay=clay)
    bm_p, bm_g, bm_c, bm_gl = (bmesh.new() for _ in range(4))

    # 1) Three Symmetric Vertical Pearl-Jade Silk Arches forming a Graceful Diamond Observatory Spire
    for k in range(3):
        ba = k * math.tau / 3.0
        arch_pts = []
        for s in range(21):
            u = s / 20.0
            z = -4.2 + u * 9.8
            r_belly = 2.35 * (math.sin(u * math.pi) ** 0.85) + 0.12
            a = ba + (u - 0.5) * 0.42
            arch_pts.append(Vector((r_belly * math.cos(a), r_belly * math.sin(a), z)))
        _sweep_bishop_ribbon(bm_p, arch_pts, width=0.58, thickness=0.14, prof_segs=10, taper_ends=True, u_scale=2.0)

    # 2) Mid-Waist Cantilevered Pearl-Jade & Deep-Azure Panoramic Observation Gallery
    g_segs = 36
    gal_pts = [Vector((2.75 * math.cos(i * math.tau / g_segs), 2.75 * math.sin(i * math.tau / g_segs), 0.65)) for i in range(g_segs)]
    _sweep_bishop_ribbon(bm_p, gal_pts, width=0.52, thickness=0.16, prof_segs=10, closed=True, u_scale=3.0)
    for dz in (-0.20, 0.20):
        trim_pts = [Vector((2.82 * math.cos(i * math.tau / g_segs), 2.82 * math.sin(i * math.tau / g_segs), 0.65 + dz)) for i in range(g_segs)]
        _sweep_bishop_ribbon(bm_g, trim_pts, width=0.032, thickness=0.028, prof_segs=4, closed=True)

    # Panoramic deep-azure glass observatory dome nestled in the waist
    obs_rings = []
    for rad, z in ((1.65, -0.15), (2.28, 0.45), (2.28, 0.95), (1.45, 1.55), (0.35, 1.95)):
        obs_rings.append([Vector((rad * math.cos(i * math.tau / 20), rad * math.sin(i * math.tau / 20), z)) for i in range(20)])
    _add_sculpted_loft(bm_gl, obs_rings, cap_top=True, cap_bot=True)

    # 3) Three Floating Golden Geodesic Parabolic Light-Mesh Dishes (pearl rim + hairline golden geodesic web)
    dish_specs = [
        (Vector((-3.6, 1.2, 1.8)), Euler((math.radians(38), math.radians(-28), 0), 'XYZ'), 1.75),
        (Vector((3.4, 1.5, 1.6)), Euler((math.radians(35), math.radians(30), 0), 'XYZ'), 1.58),
        (Vector((0.0, -3.5, -1.6)), Euler((math.radians(-42), 0, 0), 'XYZ'), 1.48),
    ]
    for d_pos, d_rot, d_r in dish_specs:
        rm = d_rot.to_matrix().to_4x4()
        # Pearl-jade sculpted outer rim
        d_segs = 28
        rim_pts = [
            d_pos + (rm @ Vector((d_r * math.cos(i * math.tau / d_segs), d_r * math.sin(i * math.tau / d_segs), d_r * 0.24)))
            for i in range(d_segs)
        ]
        _sweep_bishop_ribbon(bm_p, rim_pts, width=0.14, thickness=0.055, prof_segs=6, closed=True)
        # Hairline golden geodesic parabolic mesh (3 concentric rings + 12 radial ribs + central receiver)
        for ring_f in (0.35, 0.68, 0.94):
            rr = d_r * ring_f
            rz = (rr * rr) / (d_r * 4.2)
            r_pts = [
                d_pos + (rm @ Vector((rr * math.cos(i * math.tau / 20), rr * math.sin(i * math.tau / 20), rz)))
                for i in range(20)
            ]
            _sweep_bishop_ribbon(bm_g, r_pts, width=0.018, thickness=0.014, prof_segs=4, closed=True)
        for rib in range(12):
            ra = rib * math.tau / 12.0
            p0 = d_pos + (rm @ Vector((0, 0, 0)))
            p1 = d_pos + (rm @ Vector((d_r * 0.55 * math.cos(ra), d_r * 0.55 * math.sin(ra), d_r * 0.072)))
            p2 = d_pos + (rm @ Vector((d_r * math.cos(ra), d_r * math.sin(ra), d_r * 0.24)))
            _add_strut(bm_g, p0, p1, radius=0.014, segs=4)
            _add_strut(bm_g, p1, p2, radius=0.014, segs=4)
        # Focal receiver crystal
        focal = d_pos + (rm @ Vector((0, 0, d_r * 0.68)))
        bmesh.ops.create_icosphere(bm_c, subdivisions=1, radius=0.10, matrix=Matrix.Translation(focal))
        for k in range(3):
            ka = k * math.tau / 3.0
            p_base = d_pos + (rm @ Vector((d_r * 0.82 * math.cos(ka), d_r * 0.82 * math.sin(ka), d_r * 0.18)))
            _add_strut(bm_g, p_base, focal, radius=0.012, segs=4)

    # 4) Top & Bottom Hairline Golden Quasicrystal Beacon Cores
    _add_quasicrystal_core(bm_g, bm_c, (0.0, 0.0, 6.2), scale=0.88, strut_r=0.020, add_rings=True)
    _add_quasicrystal_core(bm_g, bm_c, (0.0, 0.0, -4.6), scale=0.68, strut_r=0.018, add_rings=True)

    _finish_mesh(bm_p, "Outpost_PearlSilk", mats["pearl"])
    _finish_mesh(bm_g, "Outpost_GoldFrame", mats["gold"])
    _finish_mesh(bm_c, "Outpost_CoreGlow", mats["core"])
    _finish_mesh(bm_gl, "Outpost_AzureGlass", mats["glass"])

    bbox = _compute_scene_bbox()
    sz = kb.export_glb(out_glb, draco=draco)
    print(f"RESEARCH_OUTPOST_PEARL_BUILT: {out_glb} ({sz} bytes, draco={draco})")
    return {"bytes": sz, "bbox": bbox}


def _sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest().upper()


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    clay = "--clay" in args
    draco = "--no-draco" not in args
    summary_path = None
    for i, a in enumerate(args):
        if a == "--summary" and i + 1 < len(args):
            summary_path = args[i + 1]

    root = os.path.abspath(os.path.join(SCRIPT_DIR, "../.."))
    # Track A ONLY exports these 3 megastructure GLBs (escort-frigate.glb belongs to Track B!)
    targets = [
        ("atlas-station", os.path.join(root, "assets/combat/atlas-station.glb"), build_station),
        ("ancient-stargate", os.path.join(root, "assets/combat/ancient-stargate.glb"), build_stargate),
        ("research-outpost", os.path.join(root, "assets/combat/research-outpost.glb"), build_research_outpost),
    ]
    report = {"track": "A", "draco": draco, "clay": clay, "assets": {}}
    for key, out_path, fn in targets:
        info = fn(out_path, clay=clay, draco=draco)
        info["path"] = out_path
        info["sha256"] = _sha256_file(out_path)
        info["under1_2MB"] = info["bytes"] < int(1.2 * 1024 * 1024)
        report["assets"][key] = info

    if summary_path:
        os.makedirs(os.path.dirname(os.path.abspath(summary_path)), exist_ok=True)
        with open(summary_path, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)
    print("TRACK_A_SUMMARY_JSON=" + json.dumps({
        k: {"bytes": v["bytes"], "sha256": v["sha256"], "under1_2MB": v["under1_2MB"], "size": v["bbox"]["size"]}
        for k, v in report["assets"].items()
    }))


if __name__ == "__main__":
    main()
