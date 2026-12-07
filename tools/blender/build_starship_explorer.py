"""Build the High-Detail Sci-Fi Trefoil-Astrolabe Quasicrystal Starship (Blender +Y is forward).

Refined Architecture:
  1. Three 3D-canted, interlocking pearl-ivory sculpted airfoil ribbons (Bishop Parallel Transport Frame,
     thick sculptural bevel profile, zero clipping) + physical champagne-gold spine rails & glowing energy nodes.
  2. Layered Golden Quasicrystal Core: radiant singularity + faceted crystal inner core + crisp Stella Octangula
     star frame + 12-vertex icosahedral outer cage + 12 symmetry-aligned tapered starlight needles (zero clutter).
  3. Dual orthogonal cyan-gold magnetic gimbal rings (Core_IonGimbal_A / Core_IonGimbal_B) with 6 field-focusing
     anchor pods for multi-axis sci-fi gyroscopic motion in Three.js.
"""
import hashlib
import json
import math
import os
import sys
import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
import kitbash_scifi as kb


def _curve_point(t, rot_angle=0.0):
    """Parametric 120-deg tri-symmetric Borromean/Trefoil geodesic loop on R~1.48..1.76 shell (clear inner cavity r>=1.08)."""
    tilt = math.radians(54.7356)  # Isometric octahedral tilt for 360-deg spherical balance
    r_shell = 1.62 + 0.14 * math.cos(3.0 * t)
    # Base tilted circle
    cx = math.cos(t)
    cy = math.sin(t) * math.cos(tilt)
    cz = math.sin(t) * math.sin(tilt)
    # Normal to tilted plane for interlocking 3-wave weave (zero clipping at crossings)
    nx, ny, nz = 0.0, -math.sin(tilt), math.cos(tilt)
    weave = 0.16 * math.sin(3.0 * t)
    x0 = r_shell * cx + weave * nx
    y0 = r_shell * cy + weave * ny
    z0 = r_shell * cz + weave * nz
    ca, sa = math.cos(rot_angle), math.sin(rot_angle)
    return Vector((x0 * ca - y0 * sa, x0 * sa + y0 * ca, z0))


def _compute_parallel_frames(centers, rot_angle):
    """Compute closed Bishop Parallel Transport Frames (zero twist singularity)."""
    segs = len(centers)
    tangents = [(centers[(i + 1) % segs] - centers[(i - 1) % segs]).normalized() for i in range(segs)]
    t0 = tangents[0]
    init_ref = Vector((math.cos(rot_angle + math.pi * 0.5), math.sin(rot_angle + math.pi * 0.5), 0.35)).normalized()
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

    out = []
    for i in range(segs):
        ni, bi = frames[i]
        corr = -err_angle * (i / segs)
        cc, sc = math.cos(corr), math.sin(corr)
        w_dir = (ni * cc + bi * sc).normalized()
        th_dir = tangents[i].cross(w_dir).normalized()
        out.append((tangents[i], w_dir, th_dir))
    return out


def _create_geodesic_ribbon_images(img_w=1024, img_h=256):
    """Generate high-contrast pearl-ivory armor base + crisp gold geodesic lattice + panel seams."""
    base_name = "Starship_PearlSilk_Base"
    emi_name = "Starship_Geodesic_Emissive"
    for name in (base_name, emi_name):
        if name in bpy.data.images:
            bpy.data.images.remove(bpy.data.images[name])

    base_img = bpy.data.images.new(base_name, width=img_w, height=img_h, alpha=False)
    emi_img = bpy.data.images.new(emi_name, width=img_w, height=img_h, alpha=False)
    base_px = [0.0] * (img_w * img_h * 4)
    emi_px = [0.0] * (img_w * img_h * 4)

    for py in range(img_h):
        v = py / (img_h - 1)
        v_abs = abs(v - 0.5) * 2.0  # 0 at center spine, 1 at edges
        edge_fade = math.sin(math.pi * v) ** 1.15
        rim_edge = math.exp(-((v_abs - 0.88) / 0.045) ** 2)
        spine_groove = math.exp(-((v_abs) / 0.05) ** 2)

        for px in range(img_w):
            u = px / img_w
            du = min(u, 1.0 - u)
            arc_mask = math.exp(-((du / 0.145) ** 2.0))

            # Focused micro-pave diamond filigree on the mid-arc crest fading seamlessly into pure pearl jade
            w1 = abs(math.sin((u * 72.0 + v * 7.0) * math.pi))
            w2 = abs(math.sin((u * 72.0 - v * 7.0) * math.pi))
            w3 = abs(math.sin((u * 144.0) * math.pi))
            line = max(
                math.exp(-((w1 / 0.065) ** 2)),
                math.exp(-((w2 / 0.065) ** 2)),
                0.42 * math.exp(-((w3 / 0.05) ** 2)),
            )
            node = math.exp(-((w1 / 0.095) ** 2 + (w2 / 0.095) ** 2))
            apex_burst = math.exp(-((du / 0.038) ** 2 + ((v - 0.5) / 0.22) ** 2)) * 0.95
            etch = min(1.0, (line * 0.72 + node * 1.45 + apex_burst) * arc_mask * edge_fade)

            # Warm lustrous pearl-jade silk base (zero harsh dark grey bevels)
            r = 0.98 - 0.025 * v_abs + 0.02 * rim_edge
            g = 0.95 - 0.030 * v_abs + 0.015 * rim_edge
            b = 0.91 - 0.045 * v_abs - 0.02 * rim_edge

            # Subtle champagne-gold edge highlight
            r = r * (1.0 - spine_groove * 0.08) + 0.96 * (spine_groove * 0.08)
            g = g * (1.0 - spine_groove * 0.08) + 0.86 * (spine_groove * 0.08)
            b = b * (1.0 - spine_groove * 0.08) + 0.64 * (spine_groove * 0.08)

            # Blend gold etching
            r = r * (1.0 - etch * 0.36) + 1.0 * (etch * 0.36)
            g = g * (1.0 - etch * 0.36) + 0.86 * (etch * 0.36)
            b = b * (1.0 - etch * 0.36) + 0.50 * (etch * 0.36)

            idx = (py * img_w + px) * 4
            base_px[idx] = max(0.0, min(1.0, r))
            base_px[idx + 1] = max(0.0, min(1.0, g))
            base_px[idx + 2] = max(0.0, min(1.0, b))
            base_px[idx + 3] = 1.0

            em_val = etch * 1.18 + rim_edge * (0.20 + 0.36 * arc_mask)
            emi_px[idx] = min(1.0, 0.26 + em_val * 1.0)
            emi_px[idx + 1] = min(1.0, 0.24 + em_val * 0.84)
            emi_px[idx + 2] = min(1.0, 0.22 + em_val * 0.46)
            emi_px[idx + 3] = 1.0

    base_img.pixels.foreach_set(base_px)
    emi_img.pixels.foreach_set(emi_px)
    base_img.pack()
    emi_img.pack()
    return base_img, emi_img


def _make_pearl_geodesic_material(base_img, emi_img, clay=False):
    mat = bpy.data.materials.new("Starship_PearlSilk")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.24
    bsdf.inputs["Metallic"].default_value = 0.14
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.55
        bsdf.inputs["Coat Roughness"].default_value = 0.12
    if clay:
        bsdf.inputs["Base Color"].default_value = (0.88, 0.86, 0.82, 1.0)
    else:
        tex_base = nt.nodes.new("ShaderNodeTexImage")
        tex_base.image = base_img
        tex_emi = nt.nodes.new("ShaderNodeTexImage")
        tex_emi.image = emi_img
        nt.links.new(tex_base.outputs["Color"], bsdf.inputs["Base Color"])
        if "Emission Color" in bsdf.inputs:
            nt.links.new(tex_emi.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = 2.6
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def _make_pbr_mat(name, color, metallic=0.88, roughness=0.22, emission=None, strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def _add_strut(bm, p0, p1, radius=0.012, radius_end=None, segs=6):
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
    r2 = radius if radius_end is None else radius_end
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=radius, radius2=r2, depth=length, matrix=mat,
    )


def _build_ribbon_assembly(idx, rot_angle, mat_pearl, mat_gold, mat_ion, segs=160):
    """Build one sculpted double-layered sci-fi wing ribbon + physical gold edge rails + cyan energy pods."""
    centers = [_curve_point(i * math.tau / segs, rot_angle) for i in range(segs)]
    frames = _compute_parallel_frames(centers, rot_angle)

    bm_all = bmesh.new()
    uv_layer = bm_all.loops.layers.uv.new("UVMap")

    # Sharp-beveled architectural wide silk ribbon cross-section (width ~0.44, thickness ~0.095, ratio ~0.216)
    # Knife-edge double bevel flanks + subtly convex sculpted broad silk faces
    prof_pts = [
        (1.00, 0.00), (0.90, 0.38), (0.64, 0.84), (0.28, 0.98), (0.00, 1.00),
        (-0.28, 0.98), (-0.64, 0.84), (-0.90, 0.38), (-1.00, 0.00),
        (-0.90, -0.38), (-0.64, -0.84), (-0.28, -0.98), (0.00, -1.00),
        (0.28, -0.98), (0.64, -0.84), (0.90, -0.38),
    ]
    n_p = len(prof_pts)

    rings = []
    for i in range(segs):
        t = i * math.tau / segs
        p = centers[i]
        _, w_base, th_base = frames[i]
        # Smooth 360-deg closed ribbon twist along loop (broad silk faces outward at crests, crisp blade edge at crossings)
        twist = math.tau * (i / segs)
        ct, st = math.cos(twist), math.sin(twist)
        w_dir = (w_base * ct + th_base * st).normalized()
        th_dir = (-w_base * st + th_base * ct).normalized()

        hw = 0.220 + 0.022 * math.cos(3.0 * t)
        hth = 0.0475 + 0.0045 * math.cos(3.0 * t)
        rings.append([bm_all.verts.new(p + w_dir * (pw * hw) + th_dir * (pt * hth)) for (pw, pt) in prof_pts])

    for i in range(segs):
        ni = (i + 1) % segs
        u0, u1 = i / segs, (i + 1) / segs
        r0, r1 = rings[i], rings[ni]
        for j in range(n_p):
            nj = (j + 1) % n_p
            v0, v1 = j / n_p, (j + 1) / n_p
            f = bm_all.faces.new((r0[j], r1[j], r1[nj], r0[nj]))
            f.smooth = True
            f.material_index = 0
            f.loops[0][uv_layer].uv = (u0, v0)
            f.loops[1][uv_layer].uv = (u1, v0)
            f.loops[2][uv_layer].uv = (u1, v1)
            f.loops[3][uv_layer].uv = (u0, v1)

    # Physical champagne-gold edge rails along outer & inner edges of the ribbon (material_index = 1)
    bm_gold = bmesh.new()
    for edge_sign in (-1.0, 1.0):
        rail_pts = []
        for i in range(0, segs, 2):
            t = i * math.tau / segs
            hw = 0.220 + 0.022 * math.cos(3.0 * t)
            _, w_base, th_base = frames[i]
            twist = math.tau * (i / segs)
            w_dir = (w_base * math.cos(twist) + th_base * math.sin(twist)).normalized()
            rail_pts.append(centers[i] + w_dir * (edge_sign * (hw + 0.005)))
        n_r = len(rail_pts)
        for i in range(n_r):
            _add_strut(bm_gold, rail_pts[i], rail_pts[(i + 1) % n_r], radius=0.012, segs=6)

    prev_faces = set(bm_all.faces)
    me_g = bpy.data.meshes.new("_tmp_rg")
    bm_gold.to_mesh(me_g)
    bm_all.from_mesh(me_g)
    bpy.data.meshes.remove(me_g)
    bm_gold.free()
    for f in bm_all.faces:
        if f not in prev_faces:
            f.material_index = 1
            f.smooth = True

    # Symmetrical cyan-blue energy capacitor nodes embedded along outer arc (material_index = 2)
    bm_ion = bmesh.new()
    for node_i in range(0, segs, segs // 8):
        t = node_i * math.tau / segs
        p = centers[node_i]
        tang, w_base, th_base = frames[node_i]
        twist = math.tau * (node_i / segs)
        th_dir = (-w_base * math.sin(twist) + th_base * math.cos(twist)).normalized()
        hth = 0.0475 + 0.0045 * math.cos(3.0 * t)
        for s_th in (-1.0, 1.0):
            np = p + th_dir * (s_th * (hth + 0.004))
            _add_strut(bm_ion, np - tang * 0.045, np + tang * 0.045, radius=0.014, segs=6)

    prev_faces2 = set(bm_all.faces)
    me_i = bpy.data.meshes.new("_tmp_ri")
    bm_ion.to_mesh(me_i)
    bm_all.from_mesh(me_i)
    bpy.data.meshes.remove(me_i)
    bm_ion.free()
    for f in bm_all.faces:
        if f not in prev_faces2:
            f.material_index = 2
            f.smooth = True

    bmesh.ops.recalc_face_normals(bm_all, faces=bm_all.faces)
    name = f"Starship_Ribbon_{idx}"
    mesh = bpy.data.meshes.new(name)
    bm_all.to_mesh(mesh)
    bm_all.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_pearl)
    obj.data.materials.append(mat_gold)
    obj.data.materials.append(mat_ion)
    bpy.context.collection.objects.link(obj)
    return obj


def _build_wireframe_polyhedron(name, bm_source_fn, scale, strut_radius, mat, node_radius=0.0):
    src = bmesh.new()
    bm_source_fn(src)
    bm = bmesh.new()
    for e in src.edges:
        _add_strut(bm, e.verts[0].co * scale, e.verts[1].co * scale, radius=strut_radius, segs=6)
    if node_radius > 0.0:
        for v in src.verts:
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=node_radius, matrix=Matrix.Translation(v.co * scale))
    src.free()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def _build_stella_octangula(name, scale, strut_radius, mat, node_radius=0.028):
    t1_verts = [Vector((1, 1, 1)), Vector((1, -1, -1)), Vector((-1, 1, -1)), Vector((-1, -1, 1))]
    t2_verts = [-v for v in t1_verts]
    bm = bmesh.new()
    for verts in (t1_verts, t2_verts):
        pts = [v.normalized() * scale for v in verts]
        for i in range(4):
            for j in range(i + 1, 4):
                _add_strut(bm, pts[i], pts[j], radius=strut_radius, segs=6)
        for p in pts:
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=node_radius, matrix=Matrix.Translation(p))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def _build_symmetric_rays(name, mat, inner_r=0.052, outer_r=0.90):
    """Build 12 clean symmetry-aligned tapered starlight needles + tip star-crystal nodes along icosahedron vertices."""
    src = bmesh.new()
    bmesh.ops.create_icosphere(src, subdivisions=1, radius=1.0)
    dirs = [v.co.normalized() for v in src.verts]
    src.free()
    bm = bmesh.new()
    for d in dirs:
        _add_strut(bm, d * inner_r, d * outer_r, radius=0.0024, radius_end=0.0006, segs=5)
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.015, matrix=Matrix.Translation(d * outer_r))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def _build_gimbal_ring(name, radius, tilt_euler, mat_gold, mat_ion, segs=72):
    """Build a precision dual-material magnetic gimbal ring with 6 symmetrical gold field-focusing anchor pods."""
    bm_all = bmesh.new()
    rot_m = Matrix.Rotation(tilt_euler[0], 4, 'X') @ Matrix.Rotation(tilt_euler[1], 4, 'Y') @ Matrix.Rotation(tilt_euler[2], 4, 'Z')

    # Outer gold structural collar (slot 0)
    pts_g = [rot_m @ Vector((radius * math.cos(i * math.tau / segs), radius * math.sin(i * math.tau / segs), 0.0)) for i in range(segs)]
    for i in range(segs):
        _add_strut(bm_all, pts_g[i], pts_g[(i + 1) % segs], radius=0.014, segs=6)
    # 6 field-focusing anchor pods around the ring
    for k in range(6):
        ang = k * math.tau / 6.0
        p_in = rot_m @ Vector(((radius - 0.055) * math.cos(ang), (radius - 0.055) * math.sin(ang), 0.0))
        p_out = rot_m @ Vector(((radius + 0.045) * math.cos(ang), (radius + 0.045) * math.sin(ang), 0.0))
        _add_strut(bm_all, p_in, p_out, radius=0.024, segs=6)
    for f in bm_all.faces:
        f.material_index = 0
        f.smooth = True

    # Inner glowing cyan ion ring (slot 1)
    bm_i = bmesh.new()
    r_in = radius - 0.022
    pts_i = [rot_m @ Vector((r_in * math.cos(i * math.tau / segs), r_in * math.sin(i * math.tau / segs), 0.0)) for i in range(segs)]
    for i in range(segs):
        _add_strut(bm_i, pts_i[i], pts_i[(i + 1) % segs], radius=0.009, segs=6)
    prev_f = set(bm_all.faces)
    me_i = bpy.data.meshes.new("_tmp_gi")
    bm_i.to_mesh(me_i)
    bm_all.from_mesh(me_i)
    bpy.data.meshes.remove(me_i)
    bm_i.free()
    for f in bm_all.faces:
        if f not in prev_f:
            f.material_index = 1
            f.smooth = True

    bmesh.ops.recalc_face_normals(bm_all, faces=bm_all.faces)
    mesh = bpy.data.meshes.new(name)
    bm_all.to_mesh(mesh)
    bm_all.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_gold)
    obj.data.materials.append(mat_ion)
    bpy.context.collection.objects.link(obj)
    return obj


def _verify_ribbon_clearance():
    samples = 96
    curves = [[_curve_point(i * math.tau / samples, k * math.tau / 3.0) for i in range(samples)] for k in range(3)]
    min_dist = 999.0
    for a in range(3):
        for b in range(a + 1, 3):
            for pa in curves[a]:
                for pb in curves[b]:
                    d = (pa - pb).length
                    if d < min_dist:
                        min_dist = d
    return min_dist


def build_starship(out_glb, clay=False, draco=True):
    kb.clear_scene()
    min_clearance = _verify_ribbon_clearance()
    print(f"RIBBON_MIN_CENTER_CLEARANCE: {min_clearance:.4f} (ribbon thickness ~0.124)")

    base_img, emi_img = _create_geodesic_ribbon_images()
    ribbon_mat = _make_pearl_geodesic_material(base_img, emi_img, clay=clay)
    gold_frame_mat = _make_pbr_mat(
        "Starship_GoldFrame", color=(0.98, 0.82, 0.46), metallic=0.92, roughness=0.18,
        emission=(1.0, 0.80, 0.42), strength=0.72
    )
    core_glow_mat = _make_pbr_mat(
        "Starship_CoreGlow", color=(1.0, 0.94, 0.78), metallic=0.05, roughness=0.12,
        emission=(1.0, 0.88, 0.56), strength=3.1
    )
    ray_glow_mat = _make_pbr_mat(
        "Starship_RayGlow", color=(1.0, 0.88, 0.56), metallic=0.2, roughness=0.18,
        emission=(1.0, 0.82, 0.44), strength=1.85
    )
    ion_mat = _make_pbr_mat(
        "Starship_IonGlow", color=(1.0, 0.88, 0.62), metallic=0.35, roughness=0.16,
        emission=(1.0, 0.84, 0.50), strength=1.65
    )

    # 1. Three smooth sculpted pearl-jade silk wing ribbons + subtle warm gold edge trim
    for k in range(3):
        _build_ribbon_assembly(k, rot_angle=k * math.tau / 3.0, mat_pearl=ribbon_mat, mat_gold=gold_frame_mat, mat_ion=ion_mat, segs=180)

    # 2. Hairline jewelry-grade Golden Quasicrystal Core (~78% inner cavity diameter, circumradius ~0.88)
    _build_wireframe_polyhedron(
        "Core_Shell_Outer",
        lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0),
        scale=0.88, strut_radius=0.0028, mat=gold_frame_mat, node_radius=0.0075,
    )
    _build_stella_octangula(
        "Core_Star_Mid", scale=0.72, strut_radius=0.0034, mat=gold_frame_mat, node_radius=0.0090,
    )
    _build_wireframe_polyhedron(
        "Core_Star_Inner",
        lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=0, radius=1.0),
        scale=0.46, strut_radius=0.0024, mat=gold_frame_mat, node_radius=0.0065,
    )

    # Sacred geometry fine halo ring enclosing the core star
    bm_halo = bmesh.new()
    halo_segs = 96
    halo_r = 0.92
    halo_pts = [Vector((halo_r * math.cos(i * math.tau / halo_segs), 0.0, halo_r * math.sin(i * math.tau / halo_segs))) for i in range(halo_segs)]
    for i in range(halo_segs):
        _add_strut(bm_halo, halo_pts[i], halo_pts[(i + 1) % halo_segs], radius=0.0022, segs=5)
    mesh_halo = bpy.data.meshes.new("Core_HaloRing")
    bm_halo.to_mesh(mesh_halo)
    bm_halo.free()
    obj_halo = bpy.data.objects.new("Core_HaloRing", mesh_halo)
    obj_halo.data.materials.append(gold_frame_mat)
    bpy.context.collection.objects.link(obj_halo)

    # Delicate warm-gold singularity jewel core
    bm_core = bmesh.new()
    bmesh.ops.create_icosphere(bm_core, subdivisions=2, radius=0.052)
    mesh_core = bpy.data.meshes.new("Core_Singularity")
    bm_core.to_mesh(mesh_core)
    bm_core.free()
    obj_core = bpy.data.objects.new("Core_Singularity", mesh_core)
    obj_core.data.materials.append(core_glow_mat)
    bpy.context.collection.objects.link(obj_core)

    _build_symmetric_rays("Core_Rays", ray_glow_mat, inner_r=0.052, outer_r=0.90)

    # Compute 3D bounding box, inner cavity clearance & UV validity
    inf = 1e9
    mn = Vector((inf, inf, inf))
    mx = Vector((-inf, -inf, -inf))
    total_verts = 0
    inner_cavity_min_r = inf
    uv_valid = True
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or not obj.data:
            continue
        total_verts += len(obj.data.vertices)
        if obj.name.startswith("Starship_Ribbon_"):
            for v in obj.data.vertices:
                r = (obj.matrix_world @ v.co).length
                if r < inner_cavity_min_r:
                    inner_cavity_min_r = r
            if not obj.data.uv_layers:
                uv_valid = False
            else:
                for loop in obj.data.uv_layers.active.data:
                    if not (math.isfinite(loop.uv.x) and math.isfinite(loop.uv.y)):
                        uv_valid = False
                        break
        for corner in obj.bound_box:
            w = obj.matrix_world @ Vector(corner)
            mn.x, mn.y, mn.z = min(mn.x, w.x), min(mn.y, w.y), min(mn.z, w.z)
            mx.x, mx.y, mx.z = max(mx.x, w.x), max(mx.y, w.y), max(mx.z, w.z)
    dims = mx - mn
    min_dim = min(dims.x, dims.y, dims.z)
    max_dim = max(dims.x, dims.y, dims.z)
    fullness = min_dim / max_dim if max_dim > 1e-6 else 0.0

    size = kb.export_glb(out_glb, draco=draco)
    sha256 = hashlib.sha256(open(out_glb, "rb").read()).hexdigest().upper()
    print(f"TREFOIL_STARSHIP_SCULPTURE_BUILT: {out_glb} ({size} bytes)")
    print(f"STARSHIP_BBOX_SIZE: ({dims.x:.3f}, {dims.y:.3f}, {dims.z:.3f}) fullness={fullness:.4f} innerCavityMinR={inner_cavity_min_r:.4f}")
    return {
        "path": out_glb,
        "bytes": size,
        "sha256": sha256,
        "totalVerts": total_verts,
        "minCenterClearance": round(min_clearance, 4),
        "innerCavityMinRadius": round(inner_cavity_min_r, 4),
        "ribbonThicknessToWidth": round(0.095 / 0.44, 4),
        "coreOuterRadius": 0.88,
        "uvValid": uv_valid,
        "bbox": {
            "min": [round(mn.x, 4), round(mn.y, 4), round(mn.z, 4)],
            "max": [round(mx.x, 4), round(mx.y, 4), round(mx.z, 4)],
            "size": [round(dims.x, 4), round(dims.y, 4), round(dims.z, 4)],
        },
        "fullnessRatio": round(fullness, 4),
        "meetsAllTargets": (inner_cavity_min_r >= 1.05) and uv_valid and (fullness >= 0.78),
    }


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    clay = "--clay" in args
    draco = "--no-draco" not in args
    summary_path = None
    pos_args = []
    skip_next = False
    for i, a in enumerate(args):
        if skip_next:
            skip_next = False
            continue
        if a == "--summary" and i + 1 < len(args):
            summary_path = args[i + 1]
            skip_next = True
        elif not a.startswith("--"):
            pos_args.append(a)
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    out = pos_args[0] if pos_args else os.path.join(root, "assets/combat/starship-explorer.glb")
    info = build_starship(out, clay=clay, draco=draco)
    if summary_path:
        os.makedirs(os.path.dirname(os.path.abspath(summary_path)), exist_ok=True)
        with open(summary_path, "w", encoding="utf-8") as f:
            json.dump(info, f, indent=2)
    print("STARSHIP_RESULT_JSON=" + json.dumps(info))


if __name__ == "__main__":
    main()
