"""
Blender 5.2 / 4.2 Parametric Builder for the 28,000 x 700 km (Width:Diameter = 1:40, D:L = 40:1) Rotating Habitat Ring.

World scale: 1 engine unit = 10 km
  - Outer Diameter D = 2,800 units (R_OUT = 1,400) -> 28,000 km
  - Inner Habitat Radius R_IN = 1,390 units -> radial wall depth 10 units (100 km)
  - Axial Width L = 70 units -> 700 km (strictly Width:Diameter = 1:40)
  - Central cavity r < 1,378 in z in [-35, +35] is 100% clear (zero spokes, zero beams).
  - Outer shell: smooth pearl-ivory dual-frequency diagonal mathematical harmonic waves + warm gold edge glow.
  - Coaxial spindle/field-bearing modules beyond axial end faces (|z| > 35).
  - Open wireframe quasicrystal Central Landmark (NO solid enclosure sphere!) + sharp tech inner masterplan.

Exports: assets/combat/colony-complex.glb (Draco compressed)
"""
import math
import os
import sys
import json
import hashlib
import bmesh
import bpy
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import kitbash_scifi as kb

R_OUT = 1400.0
R_IN = 1390.0
L_RING = 280.0
HALF_L = L_RING * 0.5


def _make_pearl_harmonic_images(w=1024, h=256):
    """Generate ELYSANTHEM-aligned warm mutton-fat pearl-jade silk + micro-pave gold geodesic filigree texture."""
    base_name = "Ring_PearlHarmonic_Base"
    emi_name = "Ring_PearlHarmonic_Emi"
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
        edge_rim = math.exp(-((edge_dist / 0.048) ** 2))
        edge_fade = math.sin(math.pi * v) ** 1.15
        for px in range(w):
            u = px / w
            # Low-frequency sweeping organic silk waves
            w1 = math.sin((u * 2.0 + v * 0.65) * math.tau)
            w2 = math.sin((u * 3.0 - v * 0.45 + 0.16 * math.sin(u * math.tau)) * math.tau)
            silk_band = 0.5 + 0.5 * (w1 * 0.62 + w2 * 0.38)
            crest = math.exp(-((abs(w1) / 0.15) ** 2)) * 0.58 + math.exp(-((abs(w2) / 0.17) ** 2)) * 0.34

            # Localized micro-pave diamond gold filigree along the silk wave crests (fades seamlessly into pure jade)
            g1 = abs(math.sin((u * 64.0 + v * 6.0) * math.pi))
            g2 = abs(math.sin((u * 64.0 - v * 6.0) * math.pi))
            line = max(math.exp(-((g1 / 0.068) ** 2)), math.exp(-((g2 / 0.068) ** 2)))
            node = math.exp(-((g1 / 0.095) ** 2 + (g2 / 0.095) ** 2))
            etch = min(1.0, (line * 0.58 + node * 1.25) * crest * edge_fade)

            # Warm mutton-fat pearl-jade silk base (zero harsh dark grey)
            r = 0.965 - 0.022 * v_abs + 0.025 * silk_band + 0.020 * edge_rim
            g = 0.935 - 0.026 * v_abs + 0.022 * silk_band + 0.014 * edge_rim
            b = 0.885 - 0.036 * v_abs + 0.012 * silk_band - 0.028 * edge_rim

            # Blend delicate champagne-gold micro-etching
            r = r * (1.0 - etch * 0.34) + 1.00 * (etch * 0.34)
            g = g * (1.0 - etch * 0.34) + 0.86 * (etch * 0.34)
            b = b * (1.0 - etch * 0.34) + 0.50 * (etch * 0.34)

            idx = (py * w + px) * 4
            base_px[idx] = max(0.0, min(1.0, r))
            base_px[idx + 1] = max(0.0, min(1.0, g))
            base_px[idx + 2] = max(0.0, min(1.0, b))
            base_px[idx + 3] = 1.0

            em = min(1.0, 0.14 + crest * 0.24 + etch * 0.92 + edge_rim * 0.72)
            emi_px[idx] = min(1.0, em * 1.0)
            emi_px[idx + 1] = min(1.0, em * 0.85)
            emi_px[idx + 2] = min(1.0, em * 0.50)
            emi_px[idx + 3] = 1.0

    base_img.pixels.foreach_set(base_px)
    emi_img.pixels.foreach_set(emi_px)
    base_img.pack()
    emi_img.pack()
    return base_img, emi_img


def _make_inner_masterplan_images(w=2048, h=1024):
    """Generate 2048x1024 seamless deep-azure metallic urban base with non-repeating micro-lights & fine golden arcs."""
    base_name = "Ring_InnerMasterplan_Base"
    emi_name = "Ring_InnerMasterplan_Emi"
    for n in (base_name, emi_name):
        if n in bpy.data.images:
            bpy.data.images.remove(bpy.data.images[n])
    base_img = bpy.data.images.new(base_name, width=w, height=h, alpha=False)
    emi_img = bpy.data.images.new(emi_name, width=w, height=h, alpha=False)
    base_px = [0.0] * (w * h * 4)
    emi_px = [0.0] * (w * h * 4)

    for py in range(h):
        v = py / (h - 1)
        in_buffer = v < 0.045 or v > 0.955
        # Single slender central golden spine + gentle secondary hairline axes
        main_spine = math.exp(-((abs(v - 0.5) / 0.0016) ** 2))
        sec_spine_a = math.exp(-((abs(v - 0.26) / 0.00095) ** 2))
        sec_spine_b = math.exp(-((abs(v - 0.74) / 0.00095) ** 2))
        zone_warm = math.exp(-((abs(v - 0.5) / 0.20) ** 2))

        for px in range(w):
            u = px / w

            # Gentle low-frequency sweeping golden transit arcs (non-busy, grand scale)
            wave1 = 0.5 + 0.30 * math.sin((u + 0.12) * math.tau)
            wave2 = 0.5 - 0.30 * math.sin((u + 0.62) * math.tau)
            arc1 = math.exp(-((abs(v - wave1) / 0.0014) ** 2)) * 0.85
            arc2 = math.exp(-((abs(v - wave2) / 0.0014) ** 2)) * 0.85

            # Seamless deep ocean blue-slate metallic urban ground (zero checkerboard blocks!)
            macro_var = 0.5 + 0.5 * math.sin(u * 12.0 + v * 7.0) * math.cos(u * 19.0 - v * 11.0)
            micro_var = 0.5 + 0.5 * math.sin(u * 53.0 - v * 37.0)
            if in_buffer:
                r, g, b = 0.065, 0.105, 0.175
            else:
                lum = 0.052 + 0.024 * macro_var + 0.010 * micro_var
                r = lum * (0.86 + 0.22 * zone_warm)
                g = lum * (1.04 + 0.06 * zone_warm)
                b = lum * (1.44 - 0.16 * zone_warm)

            # Aperiodic tri-tone micro-lights (warm gold / pearl ivory / ice blue) without grid artifacts
            micro_gold = 0.0
            micro_ivory = 0.0
            micro_ice = 0.0
            if not in_buffer:
                sub_h = (px * 2654435761 ^ py * 2246822519 ^ ((px * 73856093) >> 4)) & 1023
                if sub_h < 185:
                    pick = sub_h % 10
                    if pick < 3:
                        micro_ice = (0.48 + 0.38 * micro_var) * (1.12 - 0.30 * zone_warm)
                    elif pick < 6:
                        micro_ivory = 0.52 + 0.32 * macro_var
                    else:
                        micro_gold = (0.46 + 0.45 * ((sub_h % 5) / 4.0)) * (0.76 + 0.34 * zone_warm)

            gold_line = min(1.0, main_spine * 1.12 + sec_spine_a * 0.65 + sec_spine_b * 0.65 + arc1 + arc2)
            r = r * (1.0 - gold_line * 0.86) + 1.00 * (gold_line * 0.86)
            g = g * (1.0 - gold_line * 0.86) + 0.84 * (gold_line * 0.86)
            b = b * (1.0 - gold_line * 0.86) + 0.46 * (gold_line * 0.86)

            idx = (py * w + px) * 4
            base_px[idx] = min(1.0, r)
            base_px[idx + 1] = min(1.0, g)
            base_px[idx + 2] = min(1.0, b)
            base_px[idx + 3] = 1.0

            em_r = min(1.0, gold_line * 0.90 + micro_gold * 0.88 + micro_ivory * 0.82 + micro_ice * 0.50)
            em_g = min(1.0, gold_line * 0.74 + micro_gold * 0.70 + micro_ivory * 0.78 + micro_ice * 0.78)
            em_b = min(1.0, gold_line * 0.36 + micro_gold * 0.30 + micro_ivory * 0.68 + micro_ice * 0.96)
            emi_px[idx] = em_r
            emi_px[idx + 1] = em_g
            emi_px[idx + 2] = em_b
            emi_px[idx + 3] = 1.0

    base_img.pixels.foreach_set(base_px)
    emi_img.pixels.foreach_set(emi_px)
    base_img.pack()
    emi_img.pack()
    return base_img, emi_img


def _make_textured_mat(name, base_img, emi_img, metallic=0.14, roughness=0.26, emi_strength=1.2, coat=0.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    tb = nt.nodes.new("ShaderNodeTexImage")
    tb.image = base_img
    te = nt.nodes.new("ShaderNodeTexImage")
    te.image = emi_img
    nt.links.new(tb.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(te.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emi_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def _build_swept_ring_wall(name, prof_pts, mat, segs=192):
    """Sweep an open 2D (radius, z_axial) profile 360 deg around Z axis (outer shell + end caps only)."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    n_p = len(prof_pts)
    rings = []
    for si in range(segs):
        ang = si * math.tau / segs
        ca, sa = math.cos(ang), math.sin(ang)
        rings.append([bm.verts.new((r * ca, r * sa, z)) for (r, z) in prof_pts])

    for si in range(segs):
        nsi = (si + 1) % segs
        u0, u1 = si / segs, (si + 1) / segs
        r0, r1 = rings[si], rings[nsi]
        for pi in range(n_p - 1):
            npi = pi + 1
            v0, v1 = pi / (n_p - 1), npi / (n_p - 1)
            f = bm.faces.new((r0[pi], r1[pi], r1[npi], r0[npi]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def _build_cylindrical_band(name, radius, z_min, z_max, mat, segs=192, inward=False):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    ring_bot = []
    ring_top = []
    for si in range(segs):
        ang = si * math.tau / segs
        x, y = radius * math.cos(ang), radius * math.sin(ang)
        ring_bot.append(bm.verts.new((x, y, z_min)))
        ring_top.append(bm.verts.new((x, y, z_max)))
    for si in range(segs):
        nsi = (si + 1) % segs
        u0, u1 = si / segs, (si + 1) / segs
        verts = (
            (ring_bot[si], ring_top[si], ring_top[nsi], ring_bot[nsi])
            if inward
            else (ring_bot[si], ring_bot[nsi], ring_top[nsi], ring_top[si])
        )
        uvs = ((u0, 0.0), (u0, 1.0), (u1, 1.0), (u1, 0.0)) if inward else ((u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0))
        f = bm.faces.new(verts)
        f.smooth = True
        for loop, uv in zip(f.loops, uvs):
            loop[uv_layer].uv = uv
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def _add_arch_tube(bm, pts, rx, rz, prof_segs=12, taper_ends=False):
    """Sweep an elliptical ribbon/tube along pts using singularity-free Bishop parallel transport."""
    n = len(pts)
    if n < 2:
        return
    is_closed = (pts[0] - pts[-1]).length < 1e-4 and n > 3
    tangents = []
    for i in range(n):
        if is_closed and (i == 0 or i == n - 1):
            t = (pts[1] - pts[-2]).normalized()
        else:
            t = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        tangents.append(t)

    # Pick initial side vector strictly perpendicular to the arch plane / tangent (never flips at vertical feet)
    t0 = tangents[0]
    chord = (pts[-1] - pts[0]) if not is_closed else (pts[n // 4] - pts[0])
    if chord.length > 1e-4:
        arch_plane_n = chord.cross(Vector((0, 0, 1)))
        if arch_plane_n.length < 1e-4:
            arch_plane_n = Vector((1, 0, 0)) if abs(t0.x) < 0.8 else Vector((0, 1, 0))
        side = arch_plane_n.normalized()
        side = (side - t0 * side.dot(t0)).normalized()
    else:
        ref = Vector((0, 0, 1)) if abs(t0.z) < 0.85 else Vector((1, 0, 0))
        side = t0.cross(ref).normalized()

    frames = []
    cur_side = side
    for i in range(n):
        ti = tangents[i]
        if i > 0:
            q = tangents[i - 1].rotation_difference(ti)
            cur_side = (q @ cur_side)
            cur_side = (cur_side - ti * cur_side.dot(ti)).normalized()
        normal = cur_side.cross(ti).normalized()
        frames.append((cur_side, normal))

    rings = []
    for i, p in enumerate(pts):
        cur_side, normal = frames[i]
        s_fac = 1.0
        if taper_ends and n > 2:
            u = i / (n - 1)
            # Smoothly taper width/thickness slightly at landing feet so arches seat cleanly into the ring plaza
            s_fac = 0.68 + 0.32 * math.sin(u * math.pi)
        ring = []
        for j in range(prof_segs):
            a = j * math.tau / prof_segs
            ring.append(bm.verts.new(p + cur_side * (math.cos(a) * rx * s_fac) + normal * (math.sin(a) * rz * s_fac)))
        rings.append(ring)

    uv_layer = bm.loops.layers.uv.verify()
    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        u0 = i / max(1, n - 1)
        u1 = (i + 1) / max(1, n - 1)
        for j in range(prof_segs):
            nj = (j + 1) % prof_segs
            v0 = j / prof_segs
            v1 = (j + 1) / prof_segs
            f = bm.faces.new((r0[j], r1[j], r1[nj], r0[nj]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)
    if not is_closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])


def _add_strut(bm, p0, p1, radius=0.04, segs=6):
    d = p1 - p0
    length = d.length
    if length < 1e-5:
        return
    z_axis = d.normalized()
    ref = Vector((0, 0, 1)) if abs(z_axis.z) < 0.9 else Vector((1, 0, 0))
    x_axis = ref.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()
    rot = Matrix((x_axis, y_axis, z_axis)).transposed().to_4x4()
    mat = Matrix.Translation((p0 + p1) * 0.5) @ rot
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=length, matrix=mat)


def _add_wireframe_star(bm, center, scale, strut_r=0.012, add_concentric_rings=True):
    """Build a hairline-delicate golden quasicrystal star core + orthogonal concentric fine rings (matches Starship)."""
    src = bmesh.new()
    bmesh.ops.create_icosphere(src, subdivisions=1, radius=1.0)
    ico_dirs = [v.co.normalized() for v in src.verts]
    for e in src.edges:
        _add_strut(bm, center + e.verts[0].co * scale, center + e.verts[1].co * scale, radius=strut_r, segs=5)
    # 12 tiny vertex micro-nodes (jewelry-grade)
    node_r = max(strut_r * 1.45, scale * 0.018)
    for d in ico_dirs:
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=node_r, matrix=Matrix.Translation(center + d * scale))
    src.free()

    # Nested dual-tetrahedra star (Stella Octangula) - hairline struts
    t1 = [Vector((1, 1, 1)), Vector((1, -1, -1)), Vector((-1, 1, -1)), Vector((-1, -1, 1))]
    for verts in (t1, [-v for v in t1]):
        pts = [center + v.normalized() * (scale * 0.74) for v in verts]
        for i in range(4):
            for j in range(i + 1, 4):
                _add_strut(bm, pts[i], pts[j], radius=strut_r * 0.95, segs=5)

    # 12 symmetry-aligned hairline radial needles + refined central singularity
    for d in ico_dirs:
        _add_strut(bm, center + d * (scale * 0.16), center + d * (scale * 1.12), radius=strut_r * 0.42, segs=4)
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=max(0.06, scale * 0.13), matrix=Matrix.Translation(center))

    # Dual orthogonal hairline champagne-gold concentric rings (matches Starship gimbal elegance)
    if add_concentric_rings:
        ring_segs = 32
        for ring_scale, tilt in ((1.22, (0.48, 0.26, 0.0)), (1.36, (-0.42, 0.58, 0.35))):
            rot_m = Matrix.Rotation(tilt[0], 4, 'X') @ Matrix.Rotation(tilt[1], 4, 'Y') @ Matrix.Rotation(tilt[2], 4, 'Z')
            r_rad = scale * ring_scale
            pts = [
                center + (rot_m @ Vector((r_rad * math.cos(i * math.tau / ring_segs), r_rad * math.sin(i * math.tau / ring_segs), 0.0)))
                for i in range(ring_segs + 1)
            ]
            _add_arch_tube(bm, pts, rx=strut_r * 0.85, rz=strut_r * 0.65, prof_segs=4)


def _add_elysanthem_wave_ribbon(bm_pearl, pts, max_w, max_th, prof_segs=14):
    """Sweep a flowing silk ribbon that tapers to razor-sharp wingtips at both ends (matches Reference Right)."""
    n = len(pts)
    if n < 3:
        return
    tangents = [(pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized() for i in range(n)]
    t0 = tangents[0]
    ref = Vector((0, 0, 1)) if abs(t0.z) < 0.85 else Vector((1, 0, 0))
    cur_side = t0.cross(ref).normalized()
    frames = []
    for i in range(n):
        ti = tangents[i]
        if i > 0:
            q = tangents[i - 1].rotation_difference(ti)
            cur_side = (q @ cur_side)
            cur_side = (cur_side - ti * cur_side.dot(ti)).normalized()
        frames.append((cur_side, cur_side.cross(ti).normalized()))

    uv_layer = bm_pearl.loops.layers.uv.verify()
    rings = []
    for i, p in enumerate(pts):
        u = i / (n - 1)
        # Sharp acute wingtips at ends (u=0, u=1), broad sculptural silk belly in middle
        taper = math.sin(u * math.pi) ** 0.72
        hw = max(0.012, max_w * taper)
        hth = max(0.005, max_th * (0.25 + 0.75 * taper))
        s_dir, n_dir = frames[i]
        ring = []
        for j in range(prof_segs):
            phi = j * math.tau / prof_segs
            ring.append(bm_pearl.verts.new(p + s_dir * (math.cos(phi) * hw) + n_dir * (math.sin(phi) * hth * (0.72 + 0.28 * abs(math.sin(phi))))))
        rings.append(ring)

    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        u0, u1 = i / (n - 1), (i + 1) / (n - 1)
        for j in range(prof_segs):
            nj = (j + 1) % prof_segs
            v0, v1 = j / prof_segs, (j + 1) / prof_segs
            f = bm_pearl.faces.new((r0[j], r1[j], r1[nj], r0[nj]))
            f.smooth = True
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)


def _add_elysanthem_trefoil(bm_pearl, bm_gold, scale_xy=1.0, z_height=1.8, rib_w=0.48, rib_th=0.10, core_scale=1.35, segs=84):
    """Build ELYSANTHEM-style 3 interlocked sweeping wave-ribbon loops + open golden quasicrystal core."""
    rx = 1.62 * scale_xy
    ry = 1.28 * scale_xy
    cy = 0.42 * scale_xy
    uv_layer = bm_pearl.loops.layers.uv.verify()

    for k in range(3):
        rot_angle = k * math.tau / 3.0
        ca, sa = math.cos(rot_angle), math.sin(rot_angle)
        centers = []
        for i in range(segs):
            t = i * math.tau / segs
            x0 = rx * math.sin(t)
            y0 = cy + ry * math.cos(t)
            # Sweeping sinusoidal wave: graceful high crest on outer arc, low dip at inner pass (matches Close Perspective)
            arch_wave = 0.48 + 0.44 * math.cos(t) + 0.34 * math.sin(t)
            z0 = max(0.05, z_height * (0.28 + 0.68 * arch_wave))
            centers.append(Vector((x0 * ca - y0 * sa, x0 * sa + y0 * ca, z0)))

        tangents = [(centers[(i + 1) % segs] - centers[(i - 1) % segs]).normalized() for i in range(segs)]
        t0 = tangents[0]
        init_ref = Vector((math.cos(rot_angle + math.pi * 0.5), math.sin(rot_angle + math.pi * 0.5), 0.36)).normalized()
        n0 = (init_ref - t0 * init_ref.dot(t0)).normalized()
        frames = [(n0, t0.cross(n0).normalized())]
        for i in range(1, segs):
            q = tangents[i - 1].rotation_difference(tangents[i])
            ni = q @ frames[-1][0]
            ni = (ni - tangents[i] * ni.dot(tangents[i])).normalized()
            frames.append((ni, tangents[i].cross(ni).normalized()))

        q_close = tangents[-1].rotation_difference(tangents[0])
        n_end = q_close @ frames[-1][0]
        n_end = (n_end - tangents[0] * n_end.dot(tangents[0])).normalized()
        err_angle = math.atan2(n_end.dot(frames[0][1]), max(-1.0, min(1.0, n_end.dot(frames[0][0]))))

        prof_segs = 14
        rings = []
        for i in range(segs):
            t = i * math.tau / segs
            p = centers[i]
            ni, bi = frames[i]
            corr = -err_angle * (i / segs)
            cc, sc = math.cos(corr), math.sin(corr)
            w_dir = (ni * cc + bi * sc).normalized()
            th_dir = tangents[i].cross(w_dir).normalized()
            # Sculptural taper at outer wingtips & inner crossovers
            hw = rib_w * (0.68 + 0.38 * abs(math.cos(t * 0.5)))
            hth = rib_th * (0.75 + 0.25 * math.cos(t))
            ring = []
            for j in range(prof_segs):
                phi = j * math.tau / prof_segs
                ring.append(bm_pearl.verts.new(p + w_dir * (math.cos(phi) * hw) + th_dir * (math.sin(phi) * hth * (0.72 + 0.28 * abs(math.sin(phi))))))
            rings.append(ring)

        for i in range(segs):
            ni = (i + 1) % segs
            u0, u1 = i / segs, (i + 1) / segs
            r0, r1 = rings[i], rings[ni]
            for j in range(prof_segs):
                nj = (j + 1) % prof_segs
                v0, v1 = j / prof_segs, (j + 1) / prof_segs
                f = bm_pearl.faces.new((r0[j], r1[j], r1[nj], r0[nj]))
                f.smooth = True
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)

    _add_wireframe_star(
        bm_gold,
        Vector((0, 0, z_height * 0.68)),
        scale=core_scale,
        strut_r=max(0.008, 0.011 * scale_xy * 0.42),
        add_concentric_rings=True,
    )


def _assign_cylindrical_box_uvs(bm, scale_u=0.65, scale_v=0.72):
    """Assign clean cylindrical/height-aligned UVs for runtime PBR facade atlases."""
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            ang = math.atan2(co.y, co.x)
            u = ((ang / math.tau) + 0.5) * 4.0 * scale_u
            v = co.z * scale_v
            loop[uv_layer].uv = (u, v)


def _create_module_object(parent, name, bm_pearl, bm_gold, mat_pearl, mat_gold, extra_bms=None, gen_uv=False):
    bm_all = bmesh.new()
    if gen_uv:
        _assign_cylindrical_box_uvs(bm_pearl)
    me_tmp = bpy.data.meshes.new("_tmp_p")
    bm_pearl.to_mesh(me_tmp)
    bm_all.from_mesh(me_tmp)
    bpy.data.meshes.remove(me_tmp)
    for f in bm_all.faces:
        f.material_index = 0
        f.smooth = True

    mats = [mat_pearl, mat_gold]
    if len(bm_gold.verts) > 0:
        if gen_uv:
            _assign_cylindrical_box_uvs(bm_gold)
        prev_faces = set(bm_all.faces)
        me_tmp2 = bpy.data.meshes.new("_tmp_g")
        bm_gold.to_mesh(me_tmp2)
        bm_all.from_mesh(me_tmp2)
        bpy.data.meshes.remove(me_tmp2)
        for f in bm_all.faces:
            if f not in prev_faces:
                f.material_index = 1
                f.smooth = True

    if extra_bms:
        for bm_ex, mat_ex in extra_bms:
            if len(bm_ex.verts) == 0:
                bm_ex.free()
                continue
            slot_idx = len(mats)
            mats.append(mat_ex)
            prev_faces = set(bm_all.faces)
            me_ex = bpy.data.meshes.new("_tmp_ex")
            bm_ex.to_mesh(me_ex)
            bm_all.from_mesh(me_ex)
            bpy.data.meshes.remove(me_ex)
            for f in bm_all.faces:
                if f not in prev_faces:
                    f.material_index = slot_idx
                    f.smooth = True
            bm_ex.free()

    bmesh.ops.recalc_face_normals(bm_all, faces=bm_all.faces)
    mesh = bpy.data.meshes.new(name)
    bm_all.to_mesh(mesh)
    bm_all.free()
    bm_pearl.free()
    bm_gold.free()

    obj = bpy.data.objects.new(name, mesh)
    for m in mats:
        obj.data.materials.append(m)
    obj.parent = parent
    bpy.context.collection.objects.link(obj)
    return obj


def _add_sculpted_loft(bm, level_rings, cap_top=True, cap_bot=True):
    """Loft a smooth closed tubular surface across concentric horizontal rings."""
    n_rings = len(level_rings)
    n_pts = len(level_rings[0])
    vert_rings = [[bm.verts.new(p) for p in ring] for ring in level_rings]
    for r_idx in range(n_rings - 1):
        r0 = vert_rings[r_idx]
        r1 = vert_rings[r_idx + 1]
        for i in range(n_pts):
            ni = (i + 1) % n_pts
            try:
                bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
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


def _build_7_prototypes(mat_pearl, mat_gold, mat_water, mat_foliage, mat_glass):
    """Build 7 architectural/technical prototypes + lightweight sculptural urban skyline prototypes."""
    proto_root = bpy.data.objects.new("Port_CityPrototypes", None)
    bpy.context.collection.objects.link(proto_root)

    # 1. Central Civic-Energy Landmark: True ELYSANTHEM 3 interlocked flat silk loops + open quasicrystal core
    bp, bg = bmesh.new(), bmesh.new()
    _add_elysanthem_trefoil(bp, bg, scale_xy=2.65, z_height=2.2, rib_w=0.62, rib_th=0.13, core_scale=1.95, segs=96)
    _create_module_object(proto_root, "Mod_1_CentralLandmark", bp, bg, mat_pearl, mat_gold)

    # 2. Transit Interchange (3.2 x 2.0 x 0.8) - Flowing pearl silk base ring + dual wave ribbons + hairline quasicrystal
    bp, bg = bmesh.new(), bmesh.new()
    ring_p2 = [Vector((1.55 * math.cos(i * math.tau / 28), 0.95 * math.sin(i * math.tau / 28), 0.08)) for i in range(29)]
    _add_arch_tube(bp, ring_p2, rx=0.16, rz=0.055, prof_segs=8)
    for sign in (-1, 1):
        pts = [
            Vector((math.cos(t) * 1.48, sign * 0.34 + math.sin(t) * 0.54, 0.14 + 0.60 * math.sin(t * 0.5) ** 1.4))
            for t in [i * math.pi / 18.0 for i in range(19)]
        ]
        _add_elysanthem_wave_ribbon(bp, pts, max_w=0.22, max_th=0.045, prof_segs=10)
    _add_wireframe_star(bg, Vector((0, 0, 0.48)), scale=0.40, strut_r=0.009, add_concentric_rings=True)
    _create_module_object(proto_root, "Mod_2_TransitHub", bp, bg, mat_pearl, mat_gold)

    # 3. Inner-Wall Ship / Shuttle Terminal (4.8 x 2.4 x 1.2) - 4 woven pearl-silk sanctuary hangar vaults + hairline gold guides
    bp, bg = bmesh.new(), bmesh.new()
    term_ring = [Vector((2.35 * math.cos(i * math.tau / 32), 1.15 * math.sin(i * math.tau / 32), 0.07)) for i in range(33)]
    _add_arch_tube(bp, term_ring, rx=0.18, rz=0.055, prof_segs=8)
    for bay in range(4):
        bx = -1.65 + bay * 1.10
        # Dual interwoven flat pearl-silk ribbon vaults forming a sacred arched hangar canopy
        for lean in (-1, 1):
            pts = []
            for s in range(15):
                u = s / 14.0
                ang = u * math.pi
                px = bx - 0.52 * math.cos(ang)
                py = lean * (0.28 * math.sin(ang) - 0.14 * math.cos(ang))
                pz = 0.09 + 1.08 * (math.sin(ang) ** 0.88)
                pts.append(Vector((px, py, pz)))
            _add_elysanthem_wave_ribbon(bp, pts, max_w=0.28, max_th=0.042, prof_segs=10)
        # Hairline champagne-gold entrance guidance arch & docking light rails
        gold_arc = [
            Vector((bx - 0.40 * math.cos(u * math.pi), 0.88, 0.12 + 0.82 * math.sin(u * math.pi)))
            for u in [s / 12.0 for s in range(13)]
        ]
        _add_arch_tube(bg, gold_arc, rx=0.012, rz=0.012, prof_segs=4)
        _add_strut(bg, Vector((bx - 0.34, 0.92, 0.14)), Vector((bx + 0.34, 0.92, 0.14)), radius=0.011, segs=4)
    _create_module_object(proto_root, "Mod_3_ShipTerminal", bp, bg, mat_pearl, mat_gold)

    # 4. Sector Service Node (2.0 x 1.6 x 0.8) - Elliptic pearl silk ring + twin silk wave arches + hairline star core
    bp, bg = bmesh.new(), bmesh.new()
    ring_p4 = [Vector((0.96 * math.cos(i * math.tau / 24), 0.76 * math.sin(i * math.tau / 24), 0.07)) for i in range(25)]
    _add_arch_tube(bp, ring_p4, rx=0.12, rz=0.045, prof_segs=8)
    for sy in (-0.34, 0.34):
        pts = [
            Vector((-0.90 + 1.80 * (s / 14.0), sy * math.cos((s / 14.0 - 0.5) * 0.6), 0.10 + 0.68 * math.sin((s / 14.0) * math.pi)))
            for s in range(15)
        ]
        _add_elysanthem_wave_ribbon(bp, pts, max_w=0.16, max_th=0.036, prof_segs=8)
    _add_wireframe_star(bg, Vector((0, 0, 0.44)), scale=0.30, strut_r=0.008, add_concentric_rings=False)
    _create_module_object(proto_root, "Mod_4_ServiceNode", bp, bg, mat_pearl, mat_gold)

    # A. Fusion Power & Field Distribution Plant (4.0 x 3.2 x 1.6) - Tri-silk canopy + hairline quasicrystal reactor
    bp, bg = bmesh.new(), bmesh.new()
    ring_pa = [Vector((1.85 * math.cos(i * math.tau / 28), 1.55 * math.sin(i * math.tau / 28), 0.08)) for i in range(29)]
    _add_arch_tube(bp, ring_pa, rx=0.18, rz=0.06, prof_segs=8)
    for k in range(3):
        ang = k * math.tau / 3.0
        ca, sa = math.cos(ang), math.sin(ang)
        pts = [
            Vector((r * ca, r * sa, 0.12 + 1.42 * math.sin(math.pi * (r + 1.8) / 3.6)))
            for r in [-1.8 + 3.6 * (s / 14.0) for s in range(15)]
        ]
        _add_elysanthem_wave_ribbon(bp, pts, max_w=0.26, max_th=0.052, prof_segs=10)
    _add_wireframe_star(bg, Vector((0, 0, 0.84)), scale=0.68, strut_r=0.011, add_concentric_rings=True)
    _create_module_object(proto_root, "Mod_A_FusionPlant", bp, bg, mat_pearl, mat_gold)

    # B. Thermal Management / Heat Rejection (3.2 x 2.0 x 0.8) - Pearl silk ring + twin arches + 6 hairline gold radiator arcs
    bp, bg = bmesh.new(), bmesh.new()
    ring_pb = [Vector((1.55 * math.cos(i * math.tau / 28), 0.95 * math.sin(i * math.tau / 28), 0.07)) for i in range(29)]
    _add_arch_tube(bp, ring_pb, rx=0.14, rz=0.05, prof_segs=8)
    for sign in (-1, 1):
        pts = [
            Vector((-1.48 + 2.96 * (s / 14.0), sign * 0.22 * math.sin((s / 14.0) * math.pi), 0.10 + 0.68 * math.sin((s / 14.0) * math.pi)))
            for s in range(15)
        ]
        _add_elysanthem_wave_ribbon(bp, pts, max_w=0.18, max_th=0.038, prof_segs=8)
    for fin in range(6):
        fx = -1.10 + fin * 0.44
        fin_pts = [
            Vector((fx, -0.74 + 1.48 * (s / 8.0), 0.12 + 0.44 * math.sin((s / 8.0) * math.pi)))
            for s in range(9)
        ]
        _add_arch_tube(bg, fin_pts, rx=0.011, rz=0.014, prof_segs=4)
    _create_module_object(proto_root, "Mod_B_ThermalStation", bp, bg, mat_pearl, mat_gold)

    # C. Inner-Wall Logistics / Emergency Isolation Node (1.6 x 1.2 x 0.8) - Pearl silk oval + twin ribbons + micro star wick
    bp, bg = bmesh.new(), bmesh.new()
    ring_pc = [Vector((0.76 * math.cos(i * math.tau / 20), 0.56 * math.sin(i * math.tau / 20), 0.06)) for i in range(21)]
    _add_arch_tube(bp, ring_pc, rx=0.10, rz=0.04, prof_segs=6)
    for sign in (-1, 1):
        pts = [
            Vector((-0.70 + 1.40 * (s / 10.0), sign * 0.16 * math.sin((s / 10.0) * math.pi), 0.09 + 0.62 * math.sin((s / 10.0) * math.pi)))
            for s in range(11)
        ]
        _add_elysanthem_wave_ribbon(bp, pts, max_w=0.14, max_th=0.032, prof_segs=8)
    _add_wireframe_star(bg, Vector((0, 0, 0.36)), scale=0.22, strut_r=0.007, add_concentric_rings=False)
    _create_module_object(proto_root, "Mod_C_LogisticsNode", bp, bg, mat_pearl, mat_gold)

    # Urban Prototype 1: Slender 4.5:1 Tri-Ribbon Pearl Silk Skyscraper + Recessed Deep Azure Glass Core + Champagne Gold Crown
    bp, bg, bgl = bmesh.new(), bmesh.new(), bmesh.new()
    tower_h = 2.25
    # Slightly recessed deep-azure glass core so pearl-jade silk ribbons remain the luminous protagonist
    segs_t = 9
    glass_rings = []
    for lv in range(6):
        u = lv / 5.0
        z = u * (tower_h * 0.92)
        taper = 1.0 - 0.74 * (u ** 1.15)
        swell = 1.0 + 0.07 * math.sin(u * math.pi)
        r_core = 0.182 * taper * swell
        glass_rings.append([
            Vector((r_core * math.cos(i * math.tau / segs_t + u * 0.45), r_core * math.sin(i * math.tau / segs_t + u * 0.45), z))
            for i in range(segs_t)
        ])
    _add_sculpted_loft(bgl, glass_rings, cap_top=True, cap_bot=True)
    # 3 gently twisted flat pearl-silk structural ribbons sweeping upward to converge at the champagne-gold apex
    for k in range(3):
        base_a = k * math.tau / 3.0
        fin_pts = []
        for s in range(10):
            u = s / 9.0
            a = base_a + u * 0.56
            r_fin = 0.255 * (1.0 - 0.86 * (u ** 1.10)) + 0.022 * math.sin(u * math.pi)
            fin_pts.append(Vector((r_fin * math.cos(a), r_fin * math.sin(a), u * tower_h * 0.98)))
        _add_elysanthem_wave_ribbon(bp, fin_pts, max_w=0.068, max_th=0.018, prof_segs=6)
    # 3 hairline champagne-gold belt rings + fine apex needle
    for ring_u in (0.28, 0.56, 0.80):
        rz = ring_u * tower_h * 0.92
        rt = 0.195 * (1.0 - 0.74 * (ring_u ** 1.15)) * (1.0 + 0.07 * math.sin(ring_u * math.pi))
        belt_pts = [
            Vector((rt * math.cos(i * math.tau / 10), rt * math.sin(i * math.tau / 10), rz))
            for i in range(11)
        ]
        _add_arch_tube(bg, belt_pts, rx=0.009, rz=0.008, prof_segs=4)
    _add_strut(bg, Vector((0, 0, tower_h * 0.88)), Vector((0, 0, tower_h + 0.26)), radius=0.009, segs=4)
    _create_module_object(proto_root, "Proto_UrbanTower", bp, bg, mat_pearl, mat_gold, extra_bms=[(bgl, mat_glass)])

    # Urban Prototype 2: Dual-Tier Interlaced Pearl Silk Elliptic Ring Pavilion + Azure Glass Dome Atrium + Hairline Gold Rim
    bp, bg, bgl = bmesh.new(), bmesh.new(), bmesh.new()
    segs_b = 16
    # Lower & upper flowing flat pearl-silk elliptic terrace rings (replacing blocky prisms)
    for rx0, ry0, z0, off_x, ang_off, rw, rth in [
        (0.84, 0.56, 0.08, 0.0, 0.0, 0.16, 0.048),
        (0.64, 0.44, 0.28, 0.10, 0.34, 0.14, 0.042),
    ]:
        ring_pts = [
            Vector((
                off_x + rx0 * math.cos(i * math.tau / segs_b + ang_off),
                ry0 * math.sin(i * math.tau / segs_b + ang_off),
                z0 + 0.035 * math.sin(i * math.tau * 2.0 / segs_b),
            ))
            for i in range(segs_b + 1)
        ]
        _add_arch_tube(bp, ring_pts, rx=rw, rz=rth, prof_segs=6)
    # Soft azure glass dome atrium nestled inside the twin pearl rings
    atrium_rings = []
    for lv, (sc, z) in enumerate(((1.0, 0.10), (0.86, 0.28), (0.58, 0.42), (0.18, 0.48))):
        atrium_rings.append([
            Vector((0.08 + 0.50 * sc * math.cos(i * math.tau / 10 + 0.34), 0.34 * sc * math.sin(i * math.tau / 10 + 0.34), z))
            for i in range(10)
        ])
    _add_sculpted_loft(bgl, atrium_rings, cap_top=True, cap_bot=False)
    eaves_ring = [Vector((0.10 + 0.66 * math.cos(i * math.tau / 16 + 0.34), 0.45 * math.sin(i * math.tau / 16 + 0.34), 0.32)) for i in range(17)]
    _add_arch_tube(bg, eaves_ring, rx=0.011, rz=0.009, prof_segs=4)
    _create_module_object(proto_root, "Proto_UrbanBlock", bp, bg, mat_pearl, mat_gold, extra_bms=[(bgl, mat_glass)])

    # Urban Prototype 3: Secondary ELYSANTHEM Trefoil Hub (miniature 3 interlocked loops + hairline golden quasicrystal core)
    bp, bg = bmesh.new(), bmesh.new()
    _add_elysanthem_trefoil(bp, bg, scale_xy=0.72, z_height=0.68, rib_w=0.18, rib_th=0.036, core_scale=0.52, segs=48)
    _create_module_object(proto_root, "Proto_SpireCenter", bp, bg, mat_pearl, mat_gold)

    # Urban Prototype 4: Bounded Circular Eco-Park Oasis Ring (pearl silk rim + hairline champagne inner trim + azure water + emerald foliage + slender bridge)
    bp, bg = bmesh.new(), bmesh.new()
    bw, bf = bmesh.new(), bmesh.new()
    eco_ring = [Vector((1.45 * math.cos(i * math.tau / 22), 1.45 * math.sin(i * math.tau / 22), 0.06)) for i in range(23)]
    _add_arch_tube(bp, eco_ring, rx=0.12, rz=0.042, prof_segs=6)
    inner_gold_rim = [Vector((1.31 * math.cos(i * math.tau / 22), 1.31 * math.sin(i * math.tau / 22), 0.085)) for i in range(23)]
    _add_arch_tube(bg, inner_gold_rim, rx=0.012, rz=0.010, prof_segs=4)
    _add_arch_tube(bg, [Vector((-1.32, 0, 0.09)), Vector((0, 0, 0.22)), Vector((1.32, 0, 0.09))], rx=0.022, rz=0.014, prof_segs=4)
    kb.add_cyl_bm(bw, (0, 0, 0.035), 1.04, 1.04, 0.03, segs=20)
    foliage_ring = [Vector((1.16 * math.cos(i * math.tau / 20), 1.16 * math.sin(i * math.tau / 20), 0.075)) for i in range(21)]
    _add_arch_tube(bf, foliage_ring, rx=0.18, rz=0.055, prof_segs=5)
    _create_module_object(
        proto_root, "Proto_EcoRingPark", bp, bg, mat_pearl, mat_gold,
        extra_bms=[(bw, mat_water), (bf, mat_foliage)]
    )

    return proto_root


def build_colony_complex(out_glb, draco=True):
    kb.clear_scene()

    pearl_base, pearl_emi = _make_pearl_harmonic_images()
    inner_base, inner_emi = _make_inner_masterplan_images()

    mat_pearl_outer = _make_textured_mat(
        "Ring_PearlShell", pearl_base, pearl_emi, metallic=0.14, roughness=0.22, emi_strength=1.1, coat=0.65
    )
    mat_inner_ground = _make_textured_mat(
        "Ring_InnerMasterplan", inner_base, inner_emi, metallic=0.26, roughness=0.52, emi_strength=0.95, coat=0.10
    )
    mat_glazing = kb.make_mat("Port_Glazing", (0.58, 0.84, 1.0), metallic=0.15, roughness=0.06, clay=False)
    mat_bearing = kb.make_mat(
        "Port_BearingField", (0.72, 0.90, 1.0), metallic=0.10, roughness=0.10,
        emission=(0.62, 0.86, 1.0), strength=2.4
    )
    mat_proto_pearl = kb.make_mat("Port_Ceramic", (0.93, 0.90, 0.85), metallic=0.18, roughness=0.24)
    mat_proto_gold = kb.make_mat(
        "Port_HangarWarm", (1.0, 0.82, 0.45), metallic=0.65, roughness=0.20,
        emission=(1.0, 0.80, 0.40), strength=2.6
    )
    mat_eco_water = kb.make_mat("Port_EcoWater", (0.04, 0.34, 0.58), metallic=0.24, roughness=0.08)
    mat_eco_foliage = kb.make_mat("Port_EcoFoliage", (0.10, 0.46, 0.24), metallic=0.02, roughness=0.78)
    mat_facade_glass = kb.make_mat("Port_AzureGlass", (0.08, 0.23, 0.40), metallic=0.72, roughness=0.10)

    # 1. Smooth Pearl-Ivory outer shell (D=2800, L=150 -> 28,000 x 1,500 km O'Neill Living World Ring)
    outer_profile = [
        (R_IN, -HALF_L),
        (R_OUT - 1.8, -HALF_L),
        (R_OUT, -HALF_L + 4.5),
        (R_OUT + 1.8, 0.0),
        (R_OUT, HALF_L - 4.5),
        (R_OUT - 1.8, HALF_L),
        (R_IN, HALF_L),
    ]
    _build_swept_ring_wall("Ring_Pearl_OuterShell", outer_profile, mat_pearl_outer, segs=192)

    # 2. Inner inhabited cylindrical wall (r = R_IN = 1390, z in [-75, +75])
    _build_cylindrical_band("Ring_Inner_Ground", R_IN, -HALF_L, HALF_L, mat_inner_ground, segs=192, inward=True)

    # 3. Transparent Fresnel protective shield layer (r = 1383)
    _build_cylindrical_band("Ring_Fresnel_Shield", R_IN - 7.0, -HALF_L + 0.8, HALF_L - 0.8, mat_glazing, segs=128, inward=True)

    # 4. Visible slender transparent coaxial field-bearing / spindle modules BEYOND axial end faces
    # (Central cavity z in [-75, +75] stays 100% clear with ZERO spokes!)
    for sign in (-1.0, 1.0):
        # Outer rim transparent field collar
        z_rim = sign * (HALF_L + 4.0)
        _build_cylindrical_band(f"Ring_Bearing_Outer_{int(sign)}", R_OUT - 3.5, z_rim, z_rim + sign * 6.0, mat_bearing, segs=128, inward=False)
        # Coaxial suspended field-bearing rings & ultra-slender crystalline optical spindle outside end faces
        for idx, (rad, z_off, height) in enumerate(((182.0, HALF_L + 30.0, 2.8), (120.0, HALF_L + 67.0, 2.5), (66.0, HALF_L + 107.0, 2.2))):
            zb = sign * z_off
            _build_cylindrical_band(f"Ring_Bearing_Coax_{int(sign)}_{idx}", rad, zb, zb + sign * height, mat_bearing, segs=64, inward=False)
        _build_cylindrical_band(f"Ring_Bearing_Spindle_{int(sign)}", 4.8, sign * (HALF_L + 21.0), sign * (HALF_L + 177.0), mat_bearing, segs=24, inward=False)

    # 5. 7 Inner-wall modules + 4 urban skyline & eco-oasis prototypes
    _build_7_prototypes(mat_proto_pearl, mat_proto_gold, mat_eco_water, mat_eco_foliage, mat_facade_glass)

    size = kb.export_glb(out_glb, draco=draco)
    print(f"HOMEPORT_ONEILL_1500KM_BUILT: {out_glb} ({size} bytes)")

    meta = {
        "scale_km_per_unit": 10.0,
        "diameter_km": 28000,
        "width_km": int(L_RING * 10.0),
        "diameter_units": R_OUT * 2.0,
        "length_units": L_RING,
        "half_length_units": HALF_L,
        "ratio_d_l": round((R_OUT * 2.0) / L_RING, 4),
        "inner_radius_units": R_IN,
        "glb_bytes": size,
        "sha256": hashlib.sha256(open(out_glb, "rb").read()).hexdigest().upper(),
    }
    with open(out_glb + ".json", "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    draco = "--no-draco" not in args
    pos_args = [a for a in args if not a.startswith("--")]
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    out = pos_args[0] if pos_args else os.path.join(root, "assets/combat/colony-complex.glb")
    build_colony_complex(out, draco=draco)


if __name__ == "__main__":
    main()
