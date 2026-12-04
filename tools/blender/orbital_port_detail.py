"""Physical architectural detail for the existing colony coordinates (Blender 4.2)."""
import math
import bmesh
from mathutils import Vector
from kitbash_scifi import add_box_bm, add_cyl_bm, add_strut_bm, make_mat, finish_bm


def arc_shell(bm, center, axis, u, v, radius, thickness, near, far, a0, a1, steps=8):
    """Closed curved panel: independently thick glazing/terrace, never an end cap."""
    rows = []
    for i in range(steps + 1):
        angle = a0 + (a1 - a0) * i / steps
        radial = u * math.cos(angle) + v * math.sin(angle)
        rows.append([
            bm.verts.new(center + radial * r + axis * z)
            for r, z in (
                (radius, near),
                (radius, far),
                (radius - thickness, far),
                (radius - thickness, near),
            )
        ])
    for i in range(steps):
        for j in range(4):
            bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % 4], rows[i][(j + 1) % 4]))
    bm.faces.new(tuple(reversed(rows[0])))
    bm.faces.new(tuple(rows[-1]))


def add_truss_beam(bm, p0, p1, width=1.4, depth=1.4, bays=6, thick=0.11):
    """Lightweight industrial truss beam for dock tiers and spreader arms."""
    a, b = Vector(p0), Vector(p1)
    d = b - a
    if d.length < 0.3:
        return
    dn = d.normalized()
    ref = Vector((0, 0, 1)) if abs(dn.z) < 0.9 else Vector((1, 0, 0))
    u = dn.cross(ref).normalized() * (width * 0.5)
    v = u.cross(dn).normalized() * (depth * 0.5)
    for su in (-1, 1):
        for sv in (-1, 1):
            off = u * su + v * sv
            add_strut_bm(bm, a + off, b + off, thickness=thick)
    n = max(3, min(bays, 10))
    for i in range(n):
        q0 = a.lerp(b, i / n)
        q1 = a.lerp(b, (i + 1) / n)
        add_strut_bm(bm, q0 + u + v, q0 - u + v, thickness=thick * 0.7)
        add_strut_bm(bm, q0 - u - v, q0 + u - v, thickness=thick * 0.7)
        add_strut_bm(bm, q0 + u + v, q1 - u + v, thickness=thick * 0.58)
        add_strut_bm(bm, q0 - u - v, q1 + u - v, thickness=thick * 0.58)


def add_tower_crane(bm_yellow, bm_dark, base_pos, arm_dir, side_dir, up_dir, basis, height=6.2, boom=9.5):
    """Industrial yellow dockyard crane mounted inboard/clear of landing lanes."""
    bp = Vector(base_pos)
    add_box_bm(bm_dark, bp, (1.8, 1.8, 0.5), rot_euler=basis)
    add_strut_bm(bm_yellow, bp, bp + up_dir * height, thickness=0.38)
    top = bp + up_dir * height
    add_box_bm(bm_dark, top - arm_dir * 1.4, (2.4, 1.3, 1.1), rot_euler=basis)
    add_strut_bm(bm_yellow, top - arm_dir * 2.4, top + arm_dir * boom, thickness=0.26)
    add_strut_bm(bm_yellow, top + up_dir * 1.8, top + arm_dir * (boom * 0.78), thickness=0.10)
    add_strut_bm(bm_yellow, top + up_dir * 1.8, top - arm_dir * 2.2, thickness=0.10)
    hook_top = top + arm_dir * (boom * 0.72)
    add_strut_bm(bm_dark, hook_top, hook_top - up_dir * (height * 0.55), thickness=0.07)
    add_box_bm(bm_yellow, hook_top - up_dir * (height * 0.55), (0.55, 0.55, 0.45), rot_euler=basis)


def build_port_detail(root, oc, ax, u, v, eb, ed, pa, pb, basis, ring_specs):
    specs = {
        'Port_Ceramic': ((0.52, 0.58, 0.64), 0.38, 0.36),
        'Port_WindowRecess': ((0.018, 0.035, 0.052), 0.25, 0.27),
        'Port_TerraceStone': ((0.19, 0.21, 0.18), 0.0, 0.89),
        'Port_Parkland': ((0.065, 0.22, 0.075), 0.0, 0.92),
        'Port_Water': ((0.025, 0.23, 0.34), 0.28, 0.15),
        'Port_Bridge': ((0.48, 0.46, 0.38), 0.35, 0.46),
        'Port_CraneYellow': ((0.88, 0.64, 0.08), 0.48, 0.36),
        'Port_PavilionRoof': ((0.82, 0.86, 0.90), 0.18, 0.32),
    }
    mats = {
        n: make_mat(n, color, metallic=metal, roughness=rough)
        for n, (color, metal, rough) in specs.items()
    }
    mats['Port_HabitatWindows'] = make_mat(
        'Port_HabitatWindows', (0.76, 0.55, 0.29),
        metallic=0.12, roughness=0.38, emission=(1.0, 0.69, 0.34), strength=0.72,
    )
    mats['Port_HangarWarm'] = make_mat(
        'Port_HangarWarm', (0.96, 0.72, 0.34),
        metallic=0.12, roughness=0.35, emission=(1.0, 0.74, 0.36), strength=0.88,
    )
    mats['Port_Waterfall'] = make_mat(
        'Port_Waterfall', (0.76, 0.90, 0.98),
        metallic=0.05, roughness=0.22, emission=(0.45, 0.72, 0.85), strength=0.35,
    )
    glass = make_mat('Port_Glazing', (0.64, 0.84, 0.92), metallic=0.08, roughness=0.08)
    node = glass.node_tree.nodes.get('Principled BSDF')
    node.inputs['Alpha'].default_value = 0.15
    node.inputs['Coat Weight'].default_value = 0.85
    glass.surface_render_method = 'DITHERED'
    glass.use_transparency_overlap = False
    mats['Port_Glazing'] = glass
    meshes = {n: bmesh.new() for n in mats}

    # 1. Three habitation rings: readable dark recess, warm discrete windows, ceramic brow & ribs.
    for off, radius, width, height, segments, spokes in ring_specs:
        center = oc + ax * off
        bays = 72 if radius > 70 else 56 if radius > 50 else 40
        for i in range(bays):
            a = i * math.tau / bays
            radial = u * math.cos(a) + v * math.sin(a)
            tangent = -u * math.sin(a) + v * math.cos(a)
            eul = basis(radial, tangent, ax)
            p = center + radial * (radius + width * 0.51)
            baywidth = radius * math.tau / bays * 0.78
            add_box_bm(meshes['Port_WindowRecess'], p, (0.18, baywidth, height * 0.61), rot_euler=eul)
            for row in (-1, 0, 1):
                for col in range(5):
                    if (i + col + row) % 7 == 0:
                        continue
                    win = p + radial * 0.13 + tangent * ((col - 2) * baywidth / 5) + ax * (row * height * 0.17)
                    add_box_bm(meshes['Port_HabitatWindows'], win, (0.055, baywidth * 0.115, height * 0.065), rot_euler=eul)
            for side in (-1, 1):
                add_box_bm(
                    meshes['Port_Ceramic'],
                    p + radial * 0.32 + ax * (side * height * 0.34),
                    (0.7, baywidth * 1.06, 0.28),
                    rot_euler=eul,
                )
            if i % 7 == 0:
                add_box_bm(
                    meshes['Port_Ceramic'],
                    center + radial * (radius + width * 0.5 + 1.0),
                    (1.6, baywidth * 0.42, height * 0.84),
                    rot_euler=eul,
                )
            # Segmented outer armor plates (ARMOR 01-08 feel) + service rail posts on outer rings
            if radius > 55 and i % 3 == 0:
                add_box_bm(
                    meshes['Port_WindowRecess'],
                    center + radial * (radius + width * 0.5 + 1.45),
                    (0.55, baywidth * 2.35, height * 0.62),
                    rot_euler=eul,
                )
                add_box_bm(
                    meshes['Port_Ceramic'],
                    center + radial * (radius + width * 0.5 + 1.85),
                    (0.32, baywidth * 1.85, height * 0.48),
                    rot_euler=eul,
                )
            if radius > 42 and i % 4 == 0:
                rail_base = center + radial * (radius + width * 0.5 + 0.6) + ax * (height * 0.48)
                add_strut_bm(meshes['Port_CraneYellow'], rail_base, rail_base + radial * 1.15, thickness=0.09)
                next_a = (i + 4) * math.tau / bays
                next_rad = u * math.cos(next_a) + v * math.sin(next_a)
                next_base = center + next_rad * (radius + width * 0.5 + 1.75) + ax * (height * 0.48)
                add_strut_bm(meshes['Port_CraneYellow'], rail_base + radial * 1.15, next_base, thickness=0.07)

    # 2. Six structural bays x eighteen glazing panels + fine circumferential window mullions + longitudinal truss spines.
    for bay in range(6):
        near = 22.0 + bay * (100.0 / 6.0)
        far = near + 12.65
        mid_z = 0.5 * (near + far)
        for sector in range(18):
            a0 = (sector + 0.5) * math.tau / 18.0
            a1 = a0 + math.tau / 18.0
            arc_shell(meshes['Port_Glazing'], oc, ax, u, v, 35.72, 0.16, near, far, a0 + 0.012, a1 - 0.012, 6)
            arc_shell(meshes['Port_WindowRecess'], oc, ax, u, v, 35.86, 0.14, mid_z - 0.16, mid_z + 0.16, a0 + 0.004, a1 - 0.004, 4)
            # Pressure seal clamp boxes + warm indicator strip on structural rib joints
            if sector % 3 == 0:
                radial = u * math.cos(a0) + v * math.sin(a0)
                tangent = -u * math.sin(a0) + v * math.cos(a0)
                ceul = basis(radial, tangent, ax)
                cp = oc + ax * (near - 0.8) + radial * 36.8
                add_box_bm(meshes['Port_Ceramic'], cp, (1.1, 2.2, 1.8), rot_euler=ceul)
                add_box_bm(meshes['Port_HabitatWindows'], cp + radial * 0.58, (0.14, 1.4, 0.45), rot_euler=ceul)

    # Longitudinal dorsal/ventral external truss spines + yellow service walkways along biosphere hull
    for spine_i in range(3):
        sang = 0.52 + spine_i * math.tau / 3.0
        srad = u * math.cos(sang) + v * math.sin(sang)
        stan = -u * math.sin(sang) + v * math.cos(sang)
        seul = basis(srad, stan, ax)
        add_truss_beam(
            meshes['Port_Ceramic'],
            oc + ax * 18.0 + srad * 37.8,
            oc + ax * 124.0 + srad * 37.8,
            width=2.1, depth=1.6, bays=10, thick=0.14,
        )
        for side in (-1, 1):
            p0 = oc + ax * 18.0 + srad * 38.8 + stan * (side * 1.25)
            p1 = oc + ax * 124.0 + srad * 38.8 + stan * (side * 1.25)
            add_strut_bm(meshes['Port_CraneYellow'], p0, p1, thickness=0.07)
            for bpost in range(11):
                pp = p0.lerp(p1, bpost / 10.0)
                add_strut_bm(meshes['Port_CraneYellow'], pp - srad * 0.7, pp, thickness=0.06)
        for jz in (36.0, 62.0, 88.0, 114.0):
            add_box_bm(meshes['Port_WindowRecess'], oc + ax * jz + srad * 38.0, (1.8, 3.6, 3.4), rot_euler=seul)
            add_box_bm(meshes['Port_HangarWarm'], oc + ax * jz + srad * 38.9, (0.22, 2.4, 1.1), rot_euler=seul)

    # 3. Three broad multi-tiered terraced inhabited ribbons + water canal + waterfalls + central pavilion.
    # All new landscape stays strictly outside r >= 29.2 (existing navigable radius 24.0).
    for strip in range(3):
        angle = 0.52 + strip * math.tau / 3.0 + 0.44
        for bay in range(6):
            near = 23.0 + bay * 16.4
            far = near + 13.3
            # Lower rocky terrace + stepped upper greenery terrace + blue canal + waterfall drop.
            arc_shell(meshes['Port_TerraceStone'], oc, ax, u, v, 34.35, 0.70, near, far, angle, angle + 0.95, 12)
            arc_shell(meshes['Port_TerraceStone'], oc, ax, u, v, 33.45, 0.48, near + 1.2, far - 1.2, angle + 0.05, angle + 0.54, 8)
            arc_shell(meshes['Port_Parkland'], oc, ax, u, v, 33.58, 0.20, near + 0.5, far - 0.5, angle + 0.05, angle + 0.67, 9)
            arc_shell(meshes['Port_Parkland'], oc, ax, u, v, 32.92, 0.18, near + 2.0, far - 2.0, angle + 0.10, angle + 0.46, 6)
            arc_shell(meshes['Port_Water'], oc, ax, u, v, 33.56, 0.14, near + 0.4, far - 0.4, angle + 0.70, angle + 0.92, 5)
            # Waterfall cascade connecting upper green shelf to canal.
            if bay in (1, 3, 4):
                arc_shell(meshes['Port_Waterfall'], oc, ax, u, v, 33.25, 0.36, near + 5.6, near + 7.2, angle + 0.63, angle + 0.73, 4)
            # Curved civic bridge (never crosses the r=24 axis).
            arc_shell(meshes['Port_Bridge'], oc, ax, u, v, 31.15, 0.32, near + 6.0, near + 7.1, angle + 0.55, angle + 0.96, 8)

    # 4. Elevator Anchor Station: Vertical tower levels, stepped crown, 3rd lower dock tier,
    #    vertical inter-tier trusses, warm recessed hangars, yellow cranes, cable spreaders & R=44 base ring.
    for side in range(4):
        angle = side * math.tau / 4.0
        radial = pa * math.cos(angle) + pb * math.sin(angle)
        tangent = -pa * math.sin(angle) + pb * math.cos(angle)
        eul = basis(radial, tangent, ed)
        for level in range(12):
            z = -56.0 + level * 9.6
            p = eb + ed * z + radial * (11.6 if z < 5.0 else 10.4)
            add_box_bm(meshes['Port_WindowRecess'], p, (0.24, 3.4, 5.2), rot_euler=eul)
            add_box_bm(meshes['Port_Ceramic'], p + radial * 0.34 + ed * 2.6, (0.72, 4.8, 0.64), rot_euler=eul)
            for w in (-1, 0, 1):
                add_box_bm(meshes['Port_HabitatWindows'], p + radial * 0.16 + tangent * w * 0.92, (0.09, 0.48, 3.0), rot_euler=eul)
        # Vertical external conduit pipes & structural truss fins along tower flanks
        for ts in (-1, 1):
            pipe_bot = eb + ed * 56.0 + radial * 11.8 + tangent * (ts * 3.4)
            pipe_top = eb - ed * 62.0 + radial * 10.8 + tangent * (ts * 3.4)
            add_strut_bm(meshes['Port_Ceramic'], pipe_bot, pipe_top, thickness=0.28)
            add_strut_bm(meshes['Port_CraneYellow'], pipe_bot + radial * 0.45, pipe_top + radial * 0.45, thickness=0.09)
        # Crown antenna needles around tower top.
        crown_p = eb - ed * 66.0 + radial * 5.4
        add_strut_bm(meshes['Port_Ceramic'], crown_p, crown_p - ed * 20.0, thickness=0.22)
        add_box_bm(meshes['Port_HabitatWindows'], crown_p - ed * 19.5, (0.42, 0.42, 0.42), rot_euler=eul)

        # Lower cable spreader truss arm (eb + ed * 33) + diagonal suspension brace from tower (eb + ed * 19).
        spreader_in = eb + ed * 33.0 + radial * 9.0
        spreader_out = eb + ed * 33.0 + radial * 42.0
        add_truss_beam(meshes['Port_Ceramic'], spreader_in, spreader_out, width=1.6, depth=1.6, bays=6, thick=0.14)
        add_strut_bm(meshes['Port_Bridge'], eb + ed * 19.0 + radial * 8.5, eb + ed * 32.5 + radial * 40.5, thickness=0.56)
        add_box_bm(meshes['Port_Ceramic'], spreader_out, (2.2, 5.4, 1.8), rot_euler=eul)
        add_box_bm(meshes['Port_HabitatWindows'], spreader_out - ed * 1.1, (0.75, 0.75, 0.75), rot_euler=eul)

    # Four horizontal dock arms: add 3rd lower dock tier, inter-tier vertical trusses,
    # warm recessed hangars, and yellow dockyard cranes (keep ai == 0 outer berth 100% clear!).
    for ai in range(4):
        ang = (ai / 4.0) * math.tau + 0.28
        arm_dir = pa * math.cos(ang) + pb * math.sin(ang)
        side_dir = -pa * math.sin(ang) + pb * math.cos(ang)
        aeul = bl_basis = basis(arm_dir, side_dir, ed)
        arm_len = 67.0 if ai % 2 == 0 else 56.0
        low_len = arm_len * 0.74

        # 3rd lower dock deck at eb + ed * 17.5
        low_center = eb + ed * 17.5 + arm_dir * (11.0 + (low_len - 11.0) * 0.5)
        add_box_bm(meshes['Port_Ceramic'], low_center, (low_len - 12.0, 5.6, 1.4), rot_euler=aeul)
        add_truss_beam(
            meshes['Port_WindowRecess'],
            eb + ed * 17.5 + arm_dir * 11.0,
            eb + ed * 17.5 + arm_dir * low_len,
            width=4.0, depth=2.6, bays=8, thick=0.13,
        )
        # Vertical truss columns linking upper (-ed*8), mid (+ed*4) and lower (+ed*17.5) tiers.
        for col_r in (22.0, 34.0, 46.0):
            if col_r < low_len - 2.0:
                for side in (-1, 1):
                    p_top = eb - ed * 8.0 + arm_dir * col_r + side_dir * (side * 2.4)
                    p_bot = eb + ed * 17.5 + arm_dir * col_r + side_dir * (side * 2.2)
                    add_strut_bm(meshes['Port_Ceramic'], p_top, p_bot, thickness=0.22)
                add_strut_bm(
                    meshes['Port_Bridge'],
                    eb - ed * 8.0 + arm_dir * col_r,
                    eb + ed * 4.0 + arm_dir * (col_r + 6.0),
                    thickness=0.16,
                )

        # Warm recessed hangar bays on upper/mid tiers (inboard at r=26..38, away from ai==0 outer pad at r=53.5).
        for hz in (-6.5, 4.2):
            hc = eb + ed * hz + arm_dir * 31.0
            add_box_bm(meshes['Port_WindowRecess'], hc, (11.5, 6.8, 3.0), rot_euler=aeul)
            for side in (-1, 1):
                add_box_bm(meshes['Port_HangarWarm'], hc + side_dir * (side * 3.35), (9.2, 0.22, 1.9), rot_euler=aeul)

        # Industrial yellow dock cranes (for ai==0 keep inboard at r=30; others also get outer crane at r=47).
        add_tower_crane(
            meshes['Port_CraneYellow'], meshes['Port_WindowRecess'],
            eb - ed * 10.6 + arm_dir * 29.0 + side_dir * 3.2,
            arm_dir, side_dir, -ed, aeul, height=5.8, boom=8.8,
        )
        if ai != 0:
            add_tower_crane(
                meshes['Port_CraneYellow'], meshes['Port_WindowRecess'],
                eb - ed * 10.8 + arm_dir * (arm_len - 18.0) - side_dir * 3.4,
                arm_dir, side_dir, -ed, aeul, height=6.4, boom=9.5,
            )

    # 5. Wide circular cloud-sea anchor base ring (R = 44) at eb + ed * 66 (72-seg smooth ring + 24 claws).
    base_c = eb + ed * 66.0
    arc_shell(meshes['Port_WindowRecess'], base_c, ed, pa, pb, 45.2, 5.5, -2.4, 2.4, 0.0, math.tau, 72)
    arc_shell(meshes['Port_Ceramic'], base_c, ed, pa, pb, 46.0, 2.2, -2.0, -0.8, 0.0, math.tau, 72)
    arc_shell(meshes['Port_Ceramic'], base_c, ed, pa, pb, 46.0, 2.2, 0.8, 2.0, 0.0, math.tau, 72)
    arc_shell(meshes['Port_HabitatWindows'], base_c, ed, pa, pb, 45.4, 0.4, -0.5, 0.5, 0.0, math.tau, 72)
    for ri in range(24):
        ang = (ri / 24.0) * math.tau
        r_dir = pa * math.cos(ang) + pb * math.sin(ang)
        t_dir = -pa * math.sin(ang) + pb * math.cos(ang)
        r_eul = basis(r_dir, t_dir, ed)
        add_box_bm(meshes['Port_Ceramic'], base_c + r_dir * 46.6, (2.4, 2.2, 4.4), rot_euler=r_eul)
        if ri % 3 == 0:
            add_box_bm(meshes['Port_Ceramic'], base_c + r_dir * 25.5, (34.0, 2.4, 3.0), rot_euler=r_eul)
            add_strut_bm(meshes['Port_Bridge'], eb + ed * 46.0 + r_dir * 9.0, base_c - ed * 1.5 + r_dir * 42.0, thickness=0.52)

    from trimsheet_material import make_trimsheet_material, merge_strip_bms
    trim_mat = make_trimsheet_material("SciFi_TrimSheet_Mat", emit_strength=1.50)
    trim_keys = {
        'Port_Ceramic': (0, 0.08),        # Strip 0: Heavy Armor Seams & Rivets
        'Port_WindowRecess': (1, 0.10),   # Strip 1: Radiator Louvers & Grilles
        'Port_HabitatWindows': (2, 0.12), # Strip 2: Warm Illuminated Habitat Windows
        'Port_CraneYellow': (4, 0.14),    # Strip 4: Industrial Yellow Caution Trim
    }
    objects = []
    strip_bms = {}
    for n in mats:
        if n in trim_keys:
            s_idx, u_sc = trim_keys[n]
            strip_bms[s_idx] = (meshes[n], u_sc)
        else:
            objects.append(finish_bm(meshes[n], n, mats[n], parent=root, uv_scale=0.04))
    objects.append(merge_strip_bms(strip_bms, "Port_TrimSheet_Detail", trim_mat, parent=root, edge_split_deg=32))
    from orbital_port_city_prototypes import build_city_prototypes
    objects.extend(build_city_prototypes(root))
    return objects
