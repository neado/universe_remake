"""Build ELYSANTHEM-lineage Colony Fleet 3-in-1 GLB (assets/combat/colony-fleet.glb).

Preserves exact Explore scene root names (Fleet_Shuttle, Fleet_Cargo, Fleet_Tug) while
unifying all vessels under the PearlSilk + GoldFrame + CoreGlow + AzureGlass design language.
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
import kitbash_scifi as kb
import build_starship_explorer as sse


def create_elysanthem_materials(clay=False):
    """Create unified ELYSANTHEM materials matching standard naming conventions."""
    base_img, emi_img = sse._create_geodesic_ribbon_images(img_w=512, img_h=128)
    mat_pearl = sse._make_pearl_geodesic_material(base_img, emi_img, clay=clay)
    mat_pearl.name = "Elysanthem_PearlSilk"

    mat_gold = sse._make_pbr_mat(
        "Elysanthem_GoldFrame", (0.98, 0.84, 0.48), metallic=0.90, roughness=0.18,
        emission=(1.0, 0.82, 0.42), strength=0.35,
    )
    mat_core = sse._make_pbr_mat(
        "Elysanthem_CoreGlow", (1.0, 0.90, 0.62), metallic=0.12, roughness=0.08,
        emission=(1.0, 0.86, 0.48), strength=2.6,
    )
    mat_glass = sse._make_pbr_mat(
        "Elysanthem_AzureGlass", (0.06, 0.22, 0.42), metallic=0.72, roughness=0.08,
        emission=(0.12, 0.44, 0.78), strength=0.45,
    )
    return mat_pearl, mat_gold, mat_core, mat_glass


def add_bishop_ribbon(parent, name, centers, hw_val, hth_val, mat_pearl, mat_gold=None, closed=True, rail_r=0.012):
    """Sweep a Bishop Parallel Transport Frame airfoil ribbon with optional gold edge rails."""
    segs = len(centers)
    if closed:
        frames = sse._compute_parallel_frames(centers, 0.0)
    else:
        tangents = []
        for i in range(segs):
            p_prev = centers[max(0, i - 1)]
            p_next = centers[min(segs - 1, i + 1)]
            tangents.append((p_next - p_prev).normalized())
        t0 = tangents[0]
        ref = Vector((0, 0, 1)) if abs(t0.z) < 0.9 else Vector((1, 0, 0))
        n0 = (ref - t0 * ref.dot(t0)).normalized()
        frames = [(t0, n0, t0.cross(n0).normalized())]
        for i in range(1, segs):
            q = tangents[i - 1].rotation_difference(tangents[i])
            ni = (q @ frames[-1][1])
            ni = (ni - tangents[i] * ni.dot(tangents[i])).normalized()
            frames.append((tangents[i], ni, tangents[i].cross(ni).normalized()))

    bm_all = bmesh.new()
    uv_layer = bm_all.loops.layers.uv.new("UVMap")
    prof_pts = [
        (1.00, 0.00), (0.76, 0.54), (0.00, 1.00), (-0.76, 0.54),
        (-1.00, 0.00), (-0.76, -0.54), (0.00, -1.00), (0.76, -0.54),
    ]
    n_p = len(prof_pts)
    rings = []
    for i in range(segs):
        u = i / max(1, segs - (0 if closed else 1))
        hw = hw_val(u) if callable(hw_val) else hw_val
        hth = hth_val(u) if callable(hth_val) else hth_val
        p = centers[i]
        _, w_dir, th_dir = frames[i]
        rings.append([bm_all.verts.new(p + w_dir * (pw * hw) + th_dir * (pt * hth)) for (pw, pt) in prof_pts])

    end_i = segs if closed else segs - 1
    for i in range(end_i):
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

    if not closed:
        for cap_ring in (rings[0], list(reversed(rings[-1]))):
            try:
                f = bm_all.faces.new(cap_ring)
                f.material_index = 0
            except ValueError:
                pass

    if mat_gold is not None and rail_r > 0:
        bm_gold = bmesh.new()
        for edge_sign in (-1.0, 1.0):
            for i in range(end_i):
                ni = (i + 1) % segs
                u0 = i / max(1, segs - (0 if closed else 1))
                u1 = (i + 1) / max(1, segs - (0 if closed else 1))
                hw0 = hw_val(u0) if callable(hw_val) else hw_val
                hw1 = hw_val(u1 % 1.0) if callable(hw_val) else hw_val
                p0 = centers[i] + frames[i][1] * (edge_sign * hw0 * 0.96)
                p1 = centers[ni] + frames[ni][1] * (edge_sign * hw1 * 0.96)
                sse._add_strut(bm_gold, p0, p1, radius=rail_r, segs=4)
        me_g = bpy.data.meshes.new("_tmp_ribbon_g")
        bm_gold.to_mesh(me_g)
        bm_gold.free()
        prev_faces = set(bm_all.faces)
        bm_all.from_mesh(me_g)
        bpy.data.meshes.remove(me_g)
        for f in bm_all.faces:
            if f not in prev_faces:
                f.material_index = 1
                f.smooth = True

    bmesh.ops.recalc_face_normals(bm_all, faces=bm_all.faces)
    mesh = bpy.data.meshes.new(name)
    bm_all.to_mesh(mesh)
    bm_all.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_pearl)
    if mat_gold is not None and rail_r > 0:
        obj.data.materials.append(mat_gold)
    obj.parent = parent
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_spindle_hull(bm, length, rx_max, rz_max, y_off=0.0, z_off=0.0, segs_u=16, segs_v=12, nose_bias=0.0):
    """Add a sculpted streamline spindle hull (+Y is forward) with zero-UV pearl silk compatibility."""
    rings = []
    for iu in range(segs_u + 1):
        u = iu / segs_u  # 0 at aft, 1 at bow
        y = y_off + (u - 0.5) * length
        # Asymmetric teardrop/spindle envelope
        env = math.sin(u * math.pi) ** 0.78
        if nose_bias != 0.0:
            env *= (1.0 - nose_bias * (u - 0.5))
        rx = max(0.012, rx_max * env)
        rz = max(0.010, rz_max * env)
        ring = []
        for iv in range(segs_v):
            a = iv * math.tau / segs_v
            ring.append(bm.verts.new(Vector((rx * math.cos(a), y, z_off + rz * math.sin(a)))))
        rings.append(ring)

    for iu in range(segs_u):
        r0, r1 = rings[iu], rings[iu + 1]
        for iv in range(segs_v):
            niv = (iv + 1) % segs_v
            f = bm.faces.new((r0[iv], r1[iv], r1[niv], r0[niv]))
            f.smooth = True
    for cap in (list(reversed(rings[0])), rings[-1]):
        try:
            bm.faces.new(cap)
        except ValueError:
            pass


def add_mini_quasicrystal(parent, name_prefix, center, scale, mat_gold, mat_core):
    """Build a hairline golden quasicrystal core + radiant singularity bead."""
    bm_g = bmesh.new()
    # Octahedral star frame
    pts = [
        Vector((scale, 0, 0)), Vector((-scale, 0, 0)),
        Vector((0, scale, 0)), Vector((0, -scale, 0)),
        Vector((0, 0, scale)), Vector((0, 0, -scale)),
    ]
    edges = [
        (0, 2), (2, 1), (1, 3), (3, 0),
        (4, 0), (4, 1), (4, 2), (4, 3),
        (5, 0), (5, 1), (5, 2), (5, 3),
    ]
    for a, b in edges:
        sse._add_strut(bm_g, center + pts[a], center + pts[b], radius=max(0.006, scale * 0.032), segs=4)
    # Fine concentric golden rings
    for r_mul, tilt in ((0.85, (0.4, 0.0, 0.2)), (0.65, (-0.3, 0.5, 0.0))):
        rot = Euler(tilt, 'XYZ').to_matrix()
        r_pts = [center + rot @ Vector((scale * r_mul * math.cos(i * math.tau / 24), scale * r_mul * math.sin(i * math.tau / 24), 0)) for i in range(24)]
        for i in range(24):
            sse._add_strut(bm_g, r_pts[i], r_pts[(i + 1) % 24], radius=max(0.005, scale * 0.022), segs=4)
    kb.finish_bm(bm_g, f"{name_prefix}_GoldFrame", mat_gold, parent=parent)

    bm_c = bmesh.new()
    bmesh.ops.create_icosphere(bm_c, subdivisions=1, radius=scale * 0.24, matrix=Matrix.Translation(center))
    kb.finish_bm(bm_c, f"{name_prefix}_CoreGlow", mat_core, parent=parent)


def _finish_uv_mesh(bm, name, mat, parent):
    """Finalize bmesh with cylindrical UV projection so PearlSilk geodesic texture maps cleanly."""
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        f.smooth = True
        for loop in f.loops:
            co = loop.vert.co
            u = (math.atan2(co.x, co.z) / math.tau) + 0.5
            v = (co.y * 0.25) + 0.5
            loop[uv_layer].uv = (u, max(0.05, min(0.95, v)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    obj.parent = parent
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_colony_fleet(out_glb, clay=False, draco=True):
    kb.clear_scene()
    mat_pearl, mat_gold, mat_core, mat_glass = create_elysanthem_materials(clay=clay)

    # =========================================================================
    # 1. Type B: Fleet_Shuttle — Twin-Wing Pearl Light-Wing Passenger Flyer
    # =========================================================================
    root_shuttle = bpy.data.objects.new("Fleet_Shuttle", None)
    bpy.context.scene.collection.objects.link(root_shuttle)

    bm_sp, bm_sgl, bm_sg, bm_sc = (bmesh.new() for _ in range(4))
    add_spindle_hull(bm_sp, length=2.65, rx_max=0.30, rz_max=0.20, y_off=0.08, segs_u=16, segs_v=12)
    add_spindle_hull(bm_sgl, length=1.25, rx_max=0.20, rz_max=0.14, y_off=0.36, z_off=0.12, segs_u=12, segs_v=10)
    _finish_uv_mesh(bm_sp, "Shuttle_PearlSilk", mat_pearl, root_shuttle)
    kb.finish_bm(bm_sgl, "Shuttle_AzureGlass", mat_glass, parent=root_shuttle)

    # Twin symmetric Bishop pearl-silk swept arc wings embracing a central golden energy orb
    for sgn in (-1.0, 1.0):
        wing_pts = []
        segs = 36
        for i in range(segs):
            t = i * math.tau / segs
            x = sgn * (0.28 + 0.58 * (0.5 - 0.5 * math.cos(t)))
            y = -0.10 + 1.05 * math.sin(t)
            z = 0.06 + 0.22 * math.sin(t * 2.0)
            wing_pts.append(Vector((x, y, z)))
        add_bishop_ribbon(
            root_shuttle, f"Shuttle_Wing_{'L' if sgn < 0 else 'R'}", wing_pts,
            hw_val=lambda u: 0.075 + 0.04 * math.sin(u * math.pi),
            hth_val=0.022, mat_pearl=mat_pearl, mat_gold=mat_gold, closed=True, rail_r=0.009,
        )
    add_mini_quasicrystal(root_shuttle, "Shuttle_Orb", Vector((0, -0.35, 0.14)), 0.22, mat_gold, mat_core)

    # =========================================================================
    # 2. Type C: Fleet_Cargo — Quasicrystal Keel Cargo Shuttle (3 glowing pods)
    # =========================================================================
    root_cargo = bpy.data.objects.new("Fleet_Cargo", None)
    bpy.context.scene.collection.objects.link(root_cargo)

    bm_cp, bm_cgl, bm_cg, bm_cc = (bmesh.new() for _ in range(4))
    add_spindle_hull(bm_cp, length=1.35, rx_max=0.38, rz_max=0.24, y_off=1.75, segs_u=12, segs_v=12)
    add_spindle_hull(bm_cgl, length=0.72, rx_max=0.26, rz_max=0.16, y_off=1.82, z_off=0.14, segs_u=10, segs_v=10)
    add_spindle_hull(bm_cp, length=1.10, rx_max=0.34, rz_max=0.22, y_off=-1.85, segs_u=12, segs_v=12)
    _finish_uv_mesh(bm_cp, "Cargo_PearlSilk", mat_pearl, root_cargo)

    # Curved pearl-silk upper & lower dorsal keel ribbons
    for sgn_z, h_arc in ((1.0, 0.42), (-1.0, -0.32)):
        keel_pts = [
            Vector((0.0, -1.95 + (i / 23.0) * 3.85, h_arc * math.sin((i / 23.0) * math.pi) + 0.08 * sgn_z))
            for i in range(24)
        ]
        add_bishop_ribbon(
            root_cargo, f"Cargo_Keel_{'Top' if sgn_z > 0 else 'Bot'}", keel_pts,
            hw_val=0.14, hth_val=0.032, mat_pearl=mat_pearl, mat_gold=mat_gold, closed=False, rail_r=0.011,
        )

    # 3 luminous azure-gold crystal cargo pods suspended along the keel
    for py in (0.85, -0.05, -0.95):
        bmesh.ops.create_icosphere(bm_cgl, subdivisions=1, radius=0.34, matrix=Matrix.Translation((0, py, 0.02)) @ Matrix.Diagonal((1.15, 1.35, 0.85, 1.0)))
        bmesh.ops.create_icosphere(bm_cc, subdivisions=1, radius=0.14, matrix=Matrix.Translation((0, py, 0.02)))
        for sgn_x in (-1.0, 1.0):
            sse._add_strut(bm_cg, Vector((sgn_x * 0.36, py - 0.38, 0.02)), Vector((sgn_x * 0.36, py + 0.38, 0.02)), radius=0.018, segs=5)
        ring_p = [Vector((0.38 * math.cos(i * math.tau / 16), py, 0.28 * math.sin(i * math.tau / 16) + 0.02)) for i in range(16)]
        for i in range(16):
            sse._add_strut(bm_cg, ring_p[i], ring_p[(i + 1) % 16], radius=0.014, segs=4)

    kb.finish_bm(bm_cgl, "Cargo_AzureGlass", mat_glass, parent=root_cargo)
    kb.finish_bm(bm_cg, "Cargo_GoldFrame", mat_gold, parent=root_cargo)
    kb.finish_bm(bm_cc, "Cargo_CoreGlow", mat_core, parent=root_cargo)

    # =========================================================================
    # 3. Type A: Fleet_Tug — Eco-Ark Carrier (Slender Pearl Spindle + Twin Halo Rings)
    # =========================================================================
    root_tug = bpy.data.objects.new("Fleet_Tug", None)
    bpy.context.scene.collection.objects.link(root_tug)

    bm_tp, bm_tgl, bm_tg, bm_tc = (bmesh.new() for _ in range(4))
    add_spindle_hull(bm_tp, length=2.85, rx_max=0.42, rz_max=0.28, y_off=0.0, segs_u=16, segs_v=14)
    add_spindle_hull(bm_tgl, length=1.45, rx_max=0.30, rz_max=0.20, y_off=0.12, z_off=0.18, segs_u=12, segs_v=12)
    _finish_uv_mesh(bm_tp, "Tug_PearlSilk", mat_pearl, root_tug)
    kb.finish_bm(bm_tgl, "Tug_AzureGlass", mat_glass, parent=root_tug)

    # Twin tilted pearl-silk stabilizer rings around the Eco-Ark hull
    for idx, tilt in enumerate((0.42, -0.42)):
        rot = Euler((tilt, 0.18 * (1 if idx == 0 else -1), 0.0), 'XYZ').to_matrix()
        r_pts = [rot @ Vector((0.88 * math.cos(i * math.tau / 36), 0.72 * math.sin(i * math.tau / 36), 0.04)) for i in range(36)]
        add_bishop_ribbon(
            root_tug, f"Tug_HaloRing_{idx}", r_pts,
            hw_val=0.09, hth_val=0.024, mat_pearl=mat_pearl, mat_gold=mat_gold, closed=True, rail_r=0.009,
        )

    # Warm gold window strips along flanks & aft core emitter
    for sgn_x in (-1.0, 1.0):
        sse._add_strut(bm_tc, Vector((sgn_x * 0.40, -0.75, 0.04)), Vector((sgn_x * 0.40, 0.75, 0.04)), radius=0.018, segs=4)
    add_mini_quasicrystal(root_tug, "Tug_AftCore", Vector((0, -1.35, 0.02)), 0.24, mat_gold, mat_core)
    kb.finish_bm(bm_tg, "Tug_GoldFrame", mat_gold, parent=root_tug)
    kb.finish_bm(bm_tc, "Tug_CoreGlow", mat_core, parent=root_tug)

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
