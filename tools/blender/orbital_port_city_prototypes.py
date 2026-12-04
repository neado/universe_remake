"""Sci-fi arcology building prototypes and Hero landmarks for the biosphere interior (Blender 4.2)."""
import math
import bpy
import bmesh
from mathutils import Vector, Euler
from kitbash_scifi import add_box_bm, add_cyl_bm, add_strut_bm, make_mat


def _tag_uv_band(bm, u_min, u_max, v_min=0.0, v_max=1.0):
    """Map every face's UVs into a clean atlas band based on local height & face normal."""
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        nz = abs(f.normal.z)
        for loop in f.loops:
            co = loop.vert.co
            if nz > 0.72:
                # Roofs, terraces & decks -> ceramic/titanium band
                u = u_min + 0.15 * (u_max - u_min)
                v = v_min + 0.5 * (v_max - v_min)
            else:
                ang = (math.atan2(co.y, co.x) / math.tau) + 0.5
                u = u_min + (ang % 1.0) * (u_max - u_min)
                v = v_min + max(0.0, min(1.0, co.z * 0.42)) * (v_max - v_min)
            loop[uv_layer].uv = (u, v)


def _finish_proto(bm, name, mat, parent, u_band=(0.0, 1.0)):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _tag_uv_band(bm, u_band[0], u_band[1])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj.parent = parent
    return obj


def build_city_prototypes(root):
    """Build 6 sci-fi architectural prototypes + 2 Hero landmarks under Port_CityPrototypes."""
    proto_root = bpy.data.objects.new("Port_CityPrototypes", None)
    bpy.context.collection.objects.link(proto_root)
    proto_root.parent = root

    mat_facade = make_mat("Port_CityFacade", (0.86, 0.89, 0.93), metallic=0.35, roughness=0.30)
    mat_pavilion = make_mat(
        "Port_HeroPavilion", (0.92, 0.94, 0.97),
        metallic=0.22, roughness=0.26, emission=(1.0, 0.82, 0.52), strength=0.18,
    )
    objs = []

    # 1. Arch-A: 弧形退台生态公馆 (3-4 stepped rounded terraces + overhanging eaves)
    bm = bmesh.new()
    for tier, (r0, r1, zc, h) in enumerate((
        (0.56, 0.52, 0.18, 0.36),
        (0.44, 0.40, 0.48, 0.28),
        (0.32, 0.28, 0.74, 0.26),
        (0.20, 0.17, 0.98, 0.22),
    )):
        add_cyl_bm(bm, (0, 0, zc), r1, r0, h, segs=10)
        add_cyl_bm(bm, (0, 0, zc + h * 0.48), r0 + 0.05, r0 + 0.05, 0.04, segs=10)
    objs.append(_finish_proto(bm, "Proto_ArchA_TerraceVilla", mat_facade, proto_root, (0.02, 0.48)))

    # 2. Arch-B: 流线翼展摩天塔 (swept twin titanium fins + tapered glass curtain core + spire)
    bm = bmesh.new()
    add_cyl_bm(bm, (0, 0, 1.15), 0.22, 0.40, 2.30, segs=8)
    for sgn in (-1, 1):
        add_box_bm(bm, (sgn * 0.32, 0, 1.25), (0.09, 0.42, 2.48), rot_euler=(0, sgn * 0.06, 0))
    add_cyl_bm(bm, (0, 0, 2.36), 0.26, 0.24, 0.08, segs=8)
    add_strut_bm(bm, (0, 0, 2.40), (0, 0, 2.85), thickness=0.03)
    objs.append(_finish_proto(bm, "Proto_ArchB_WingTower", mat_facade, proto_root, (0.50, 0.98)))

    # 3. Arch-C: 网格穹顶生态馆 (ribbed geodesic shell + stepped podium + portal)
    bm = bmesh.new()
    add_cyl_bm(bm, (0, 0, 0.12), 0.56, 0.60, 0.24, segs=10)
    add_cyl_bm(bm, (0, 0, 0.44), 0.42, 0.52, 0.42, segs=10)
    add_cyl_bm(bm, (0, 0, 0.78), 0.16, 0.42, 0.28, segs=10)
    for ri in range(6):
        ang = ri * math.pi / 3.0
        add_strut_bm(
            bm,
            (math.cos(ang) * 0.52, math.sin(ang) * 0.52, 0.24),
            (math.cos(ang) * 0.14, math.sin(ang) * 0.14, 0.92),
            thickness=0.035,
        )
    objs.append(_finish_proto(bm, "Proto_ArchC_GridDome", mat_facade, proto_root, (0.35, 0.85)))

    # 4. Arch-D: 空中连廊双子塔 (twin slender towers linked by 2 sky-corridors)
    bm = bmesh.new()
    for sgn in (-1, 1):
        add_box_bm(bm, (sgn * 0.28, 0, 1.15), (0.24, 0.30, 2.30))
        add_box_bm(bm, (sgn * 0.28, 0, 2.34), (0.28, 0.34, 0.08))
    for bz in (1.15, 1.82):
        add_box_bm(bm, (0, 0, bz), (0.42, 0.16, 0.14))
        add_strut_bm(bm, (-0.20, 0, bz - 0.10), (0.20, 0, bz - 0.10), thickness=0.025)
    objs.append(_finish_proto(bm, "Proto_ArchD_TwinBridge", mat_facade, proto_root, (0.50, 0.98)))

    # 5. Arch-E: 滨水亲水露台与码头 (stepped waterfront deck + cantilevered pier + bollards)
    bm = bmesh.new()
    add_box_bm(bm, (0, 0, 0.12), (0.85, 0.54, 0.24))
    add_box_bm(bm, (0, 0.18, 0.30), (0.62, 0.36, 0.14))
    add_box_bm(bm, (0, -0.24, 0.20), (0.50, 0.24, 0.06))
    for sx in (-0.34, 0.34):
        add_strut_bm(bm, (sx, -0.28, 0.22), (sx, -0.28, 0.44), thickness=0.03)
    objs.append(_finish_proto(bm, "Proto_ArchE_WaterfrontPier", mat_facade, proto_root, (0.02, 0.46)))

    # 6. Arch-F: 光导/生态中继尖塔 (tripod spire + upper collector halo ring)
    bm = bmesh.new()
    add_cyl_bm(bm, (0, 0, 0.14), 0.36, 0.44, 0.28, segs=8)
    for ti in range(3):
        ang = ti * math.tau / 3.0
        add_strut_bm(
            bm,
            (math.cos(ang) * 0.30, math.sin(ang) * 0.30, 0.26),
            (0, 0, 2.55),
            thickness=0.04,
        )
    add_cyl_bm(bm, (0, 0, 1.88), 0.28, 0.28, 0.08, segs=12)
    add_cyl_bm(bm, (0, 0, 2.60), 0.06, 0.10, 0.25, segs=8)
    objs.append(_finish_proto(bm, "Proto_ArchF_RelaySpire", mat_facade, proto_root, (0.08, 0.72)))

    # 7. Hero 1: 白色张拉膜锥顶中庭圆亭 (32-seg CAD smooth concentric decks + 16-rib colonnade + hyperbolic spire roof)
    bm = bmesh.new()
    add_cyl_bm(bm, (0, 0, 0.18), 1.35, 1.48, 0.36, segs=32)
    add_cyl_bm(bm, (0, 0, 0.50), 1.05, 1.18, 0.28, segs=32)
    add_cyl_bm(bm, (0, 0, 0.80), 0.62, 0.68, 0.36, segs=24)
    add_cyl_bm(bm, (0, 0, 1.25), 0.26, 1.28, 0.72, segs=32)
    add_cyl_bm(bm, (0, 0, 2.02), 0.05, 0.26, 0.88, segs=24)
    for ri in range(16):
        ang = ri * math.tau / 16.0
        ca, sa = math.cos(ang), math.sin(ang)
        add_strut_bm(bm, (ca * 1.28, sa * 1.28, 0.86), (ca * 0.08, sa * 0.08, 2.45), thickness=0.042)
        add_strut_bm(bm, (ca * 1.30, sa * 1.30, 0.34), (ca * 1.12, sa * 1.12, 0.62), thickness=0.034)
        add_strut_bm(bm, (ca * 1.06, sa * 1.06, 0.64), (ca * 0.86, sa * 0.86, 0.92), thickness=0.030)
    objs.append(_finish_proto(bm, "Hero_AtriumPavilion", mat_pavilion, proto_root, (0.02, 0.45)))

    # 8. Hero 2: 跨湖双层磁浮弧桥 (18-seg smooth parabolic arch deck + twin side trusses + guard rails)
    bm = bmesh.new()
    span = 3.2
    segs = 18
    for i in range(segs):
        t0 = (i / segs) - 0.5
        t1 = ((i + 1) / segs) - 0.5
        tm = 0.5 * (t0 + t1)
        x0, x1 = t0 * span, t1 * span
        xm = tm * span
        z0 = 0.14 + (1.0 - (t0 * 2.0) ** 2) * 0.48
        z1 = 0.14 + (1.0 - (t1 * 2.0) ** 2) * 0.48
        zm = 0.5 * (z0 + z1)
        slope = math.atan2(z1 - z0, x1 - x0)
        seg_len = math.hypot(x1 - x0, z1 - z0) + 0.02
        # Solid deck slab + lower spine + side safety rails
        add_box_bm(bm, (xm, 0.0, zm + 0.06), (seg_len, 0.44, 0.06), rot_euler=(0, -slope, 0))
        add_strut_bm(bm, (x0, -0.22, z0), (x1, -0.22, z1), thickness=0.055)
        add_strut_bm(bm, (x0, 0.22, z0), (x1, 0.22, z1), thickness=0.055)
        add_strut_bm(bm, (x0, -0.22, z0 + 0.16), (x1, -0.22, z1 + 0.16), thickness=0.028)
        add_strut_bm(bm, (x0, 0.22, z0 + 0.16), (x1, 0.22, z1 + 0.16), thickness=0.028)
        if i % 2 == 0:
            add_strut_bm(bm, (x0, -0.22, z0), (x0, -0.22, z0 + 0.18), thickness=0.028)
            add_strut_bm(bm, (x0, 0.22, z0), (x0, 0.22, z0 + 0.18), thickness=0.028)
    for sx in (-1.56, 1.56):
        add_box_bm(bm, (sx, 0.0, 0.12), (0.34, 0.56, 0.24))
    objs.append(_finish_proto(bm, "Hero_MaglevSkybridge", mat_facade, proto_root, (0.05, 0.55)))

    return objs
