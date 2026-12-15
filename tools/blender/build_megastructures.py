"""
Blender 5.2 / 4.x Parametric Builder for ELYSANTHEM Pearl-Jade & Filigree Gold Megastructures.

Track A Deliverables (Zero-conflict with Track B; escort-frigate.glb is NOT touched here):
  1) assets/combat/atlas-station.glb      - Atlas Orbital Port
  2) assets/combat/ancient-stargate.glb   - Twin Interlocked Pearl-Jade Hyperspace Stargate
  3) assets/combat/research-outpost.glb   - Twin-Arc Research Observatory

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
        "Mega_AzureGlass", (0.03, 0.06, 0.13), metallic=0.82, roughness=0.06,
        emission=(0.03, 0.09, 0.20), strength=0.32, clay=clay,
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
# 1. Atlas Station: Atlas Orbital Port
# =============================================================================

def build_station(out_glb, clay=False, draco=True):
    """Twin open harbour crescents. Blender +Z becomes Three.js +Y."""
    kb.clear_scene()
    pearl = kb.make_mat("PearlSilk", (0.86, 0.90, 0.96), 0.14, 0.24,
                        (0.095, 0.119, 0.16), 1.0, clay)
    gold = kb.make_mat("GoldFrame", (0.93, 0.59, 0.23), 0.82, 0.24,
                       (0.24, 0.12, 0.034), 1.0, clay)
    glass = kb.make_mat("AzureGlass", (0.012, 0.046, 0.095), 0.23, 0.12,
                        (0.025, 0.115, 0.23), 1.0, clay)
    lights = kb.make_mat("CoreGlow", (0.95, 0.69, 0.36), 0.16, 0.22,
                         (1.0, 0.68, 0.34), 1.0, clay)
    with open(os.path.join(SCRIPT_DIR, "../../src/explore/harbour.json"), encoding="utf8") as f:
        layout = json.load(f)
    radius = layout["radius"]
    span = math.radians(layout["span"])
    # Cross-section as fractional half-width, deck height, outgoing material.
    # Two porcelain lips shade a recessed continuous strip of blue glazing.
    section = [
        (-.98, -.25, 0), (-1, -.32, 0), (-.96, -.41, 0), (-.76, -.55, 0),
        (-.30, -.67, 0), (.30, -.64, 0), (.75, -.51, 0), (.96, -.34, 0),
        (.99, -.25, 1), (.94, -.20, 2), (.92, -.15, 2), (.92, .14, 2),
        (.95, .20, 1), (1, .23, 0), (.99, .31, 0), (.89, .43, 0),
        (.60, .57, 0), (.08, .70, 0), (-.42, .68, 0), (-.72, .59, 1),
        (-.77, .57, 0), (-.94, .46, 0), (-1, .34, 0), (-.99, .26, 1),
        (-.93, .21, 2), (-.91, .16, 2), (-.91, -.16, 2), (-.94, -.21, 1),
    ]

    for side, name in ((-1, "Upper_Arc"), (1, "Lower_Arc")):
        bm = bmesh.new()

        def point(t, x, z):
            angle = (t - .5) * span
            taper = math.sin(math.pi * t) ** 2
            # Rounded end caps. The planform narrows independently of depth.
            cap = math.sqrt(max(.001, 1 - max(0, 1 - min(t, 1-t) * 110) ** 2))
            w = (.30 + 1.27 * taper) * cap
            h = (.32 + .68 * math.sqrt(taper)) * cap
            r = radius + w * x
            return (side * r * math.cos(angle), side * r * math.sin(angle),
                    -side * layout["elevation"] + z * h)

        def sweep(samples, profile):
            last = None
            for t in samples:
                row = [bm.verts.new(point(t, x, z)) for x, z, _ in profile]
                if last is None:
                    bm.faces.new(row).material_index = profile[0][2]
                else:
                    for j in range(len(row)):
                        face = bm.faces.new((last[j-1], row[j-1], row[j], last[j]))
                        face.material_index = profile[j-1][2]
                        face.smooth = True
                last = row
            bm.faces.new(last[::-1]).material_index = profile[0][2]

        samples = sorted({i / 192 for i in range(193)} | {.00045, .0018, .008, .992, .9982, .99955})
        sweep(samples, section)
        # Warm fenestration set into the gallery. Keep the upper shell uninterrupted.
        for i in range(120):
            if i % 10 in (0, 1) or i % 7 == 0:
                continue
            t = .09 + i * .0068
            for x in (-.928, .938):
                sweep((t, t + .0033), [(x, -.04, 3), (x+.006, -.04, 3),
                                         (x+.006, .035, 3), (x, .035, 3)])
        for angle in layout["piers"]:
            t = .5 + math.radians(angle) / span
            # Short terraces point into the bay with clear space for docking.
            sweep([t + i * .004 for i in range(-4, 5)], [
                (-.9, -.15, 2), (-1.42, -.15, 1), (-1.50, -.08, 2), (-1.50, .07, 1),
                (-1.42, .14, 0), (-.9, .14, 0)])
        obj = _finish_mesh(bm, name, pearl)
        for material in (gold, glass, lights):
            obj.data.materials.append(material)
    bbox = _compute_scene_bbox()
    sz = kb.export_glb(out_glb, draco=draco)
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
# 3. Research Outpost: Twin-Arc Research Observatory
# =============================================================================

def build_research_outpost(out_glb, clay=False, draco=True):
    # Share the standalone generator so --only research-outpost and bulk
    # rebuilds cannot bring back the legacy wire dishes.
    from build_elysanthem_outpost_v2 import build_research_outpost_v2
    build_research_outpost_v2(out_glb, clay=clay, draco=draco)
    return {"bytes": os.path.getsize(out_glb), "bbox": _compute_scene_bbox()}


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
    only_key = None
    for i, a in enumerate(args):
        if a == "--summary" and i + 1 < len(args):
            summary_path = args[i + 1]
        elif a == "--only" and i + 1 < len(args):
            only_key = args[i + 1]

    root = os.path.abspath(os.path.join(SCRIPT_DIR, "../.."))
    # Track A ONLY exports these 3 megastructure GLBs (escort-frigate.glb belongs to Track B!)
    targets = [
        ("atlas-station", os.path.join(root, "assets/combat/atlas-station.glb"), build_station),
        ("ancient-stargate", os.path.join(root, "assets/combat/ancient-stargate.glb"), build_stargate),
        ("research-outpost", os.path.join(root, "assets/combat/research-outpost.glb"), build_research_outpost),
    ]
    if only_key:
        targets = [t for t in targets if t[0] == only_key]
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
