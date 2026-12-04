"""Build the ATLAS DRIFT long-range utility corvette. Blender +Y is forward."""
import os
import sys
import bmesh
import bpy

sys.path.insert(0, os.path.dirname(__file__))
import kitbash_scifi as kb
from pbr_textures import create_brushed_armor_image, create_roughness_noise_image, make_pbr_material


def add_lofted_oct(bm, sections):
    """根据 (y, zc, hw, hh, bevel_x, bevel_z) 截面序列放样流线斜切机身"""
    rings = []
    for y, zc, hw, hh, bx, bz in sections:
        pts = [
            (-hw + bx, y, zc + hh),
            (hw - bx, y, zc + hh),
            (hw, y, zc + hh - bz),
            (hw, y, zc - hh + bz * 0.8),
            (hw - bx * 1.15, y, zc - hh),
            (-hw + bx * 1.15, y, zc - hh),
            (-hw, y, zc - hh + bz * 0.8),
            (-hw, y, zc + hh - bz),
        ]
        rings.append([bm.verts.new(p) for p in pts])
    n = len(rings[0])
    for r_idx in range(len(rings) - 1):
        r0, r1 = rings[r_idx], rings[r_idx + 1]
        for i in range(n):
            ni = (i + 1) % n
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


def project_concept_views(obj, image, roughness):
    """Apply the ship sheet's top/side views to corresponding hull faces."""
    mesh = obj.data
    uv = mesh.uv_layers.active
    top = make_pbr_material("Corvette_Concept_Top", metallic=0.46, base_image=image,
                            roughness_image=roughness, use_uv=True)
    side = make_pbr_material("Corvette_Concept_Side", metallic=0.40, base_image=image,
                             roughness_image=roughness, use_uv=True)
    top_slot = len(mesh.materials)
    mesh.materials.append(top)
    mesh.materials.append(side)
    # Sheet coordinates normalized from the 1774 x 887 master.
    for polygon in mesh.polygons:
        facing_up = polygon.normal.z > 0.72
        facing_side = abs(polygon.normal.x) > 0.78
        if not facing_up and not facing_side:
            continue
        polygon.material_index = top_slot if facing_up else top_slot + 1
        for index in polygon.loop_indices:
            x, y, z = mesh.vertices[mesh.loops[index].vertex_index].co
            t = max(0.0, min(1.0, (3.90 - y) / 7.30))
            if facing_up:
                # Keep the samples within the drawn plating of the tapered top view.
                half_width = min(145.0, 26.0 + t * 210.0)
                u = (250.0 + max(-1.0, min(1.0, x / 2.08)) * half_width) / 1774.0
                v = 1.0 - (81.0 + t * 365.0) / 887.0
            else:
                u = (118.0 + t * 628.0) / 1774.0
                v = 1.0 - (736.0 - max(0.0, min(1.0, (z + 0.28) / 0.79)) * 50.0) / 887.0
            uv.data[index].uv = (u, v)


def build_starship(out_glb, clay=False, draco=True):
    kb.clear_scene()
    materials = [
        ("Graphite", (0.14, 0.16, 0.18), 0.52, 0.42, None),
        ("Ceramic", (0.51, 0.49, 0.43), 0.18, 0.45, None),
        ("Titanium", (0.29, 0.30, 0.32), 0.72, 0.31, None),
        ("Recess", (0.025, 0.029, 0.038), 0.35, 0.40, None),
        ("Glazing", (0.035, 0.068, 0.086), 0.65, 0.19, None),
        ("WarpGlow", (1.0, 0.38, 0.09), 0.0, 0.32, (1.0, 0.38, 0.09)),
        ("WindowGlow", (1.0, 0.69, 0.32), 0.0, 0.35, (1.0, 0.69, 0.32)),
    ]
    graphite, ceramic, titanium, recess, glazing, exhaust, running = meshes = [
        bmesh.new() for _ in materials
    ]
    add_lofted_oct(graphite, [
        (3.90, 0.02, 0.24, 0.075, 0.08, 0.04),
        (2.65, 0.06, 0.88, 0.19, 0.18, 0.09),
        (0.88, 0.13, 1.58, 0.31, 0.33, 0.14),
        (-1.30, 0.13, 1.82, 0.42, 0.28, 0.18),
        (-3.40, 0.09, 1.30, 0.29, 0.19, 0.12),
    ])
    add_lofted_oct(glazing, [
        (2.20, 0.26, 0.19, 0.07, 0.06, 0.03),
        (1.36, 0.39, 0.37, 0.16, 0.14, 0.09),
        (0.42, 0.45, 0.38, 0.14, 0.12, 0.07),
        (-0.88, 0.47, 0.32, 0.07, 0.08, 0.04),
    ])
    kb.add_box_bm(titanium, (0, -0.72, -0.31), (0.99, 1.11, 0.13))
    for side in (-1, 1):
        # Nacelle sections share the hull taper at the leading shoulder.
        sections = [
            (1.70, 0.09, 0.20, 0.10, 0.08, 0.05, 1.23),
            (0.32, 0.10, 0.49, 0.31, 0.14, 0.11, 1.40),
            (-1.52, 0.10, 0.57, 0.37, 0.16, 0.14, 1.52),
            (-3.23, 0.10, 0.53, 0.34, 0.14, 0.12, 1.52),
        ]
        first_vert = set(graphite.verts)
        add_lofted_oct(graphite, [row[:6] for row in sections])
        for vert in (v for v in graphite.verts if v not in first_vert):
            vert.co.x += side * next(row[6] for row in sections if abs(row[0] - vert.co.y) < 0.001)
        kb.add_box_bm(ceramic, (side * 1.52, -0.90, 0.459), (0.50, 1.48, 0.045))
        kb.add_box_bm(ceramic, (side * 0.54, 2.33, 0.231), (0.25, 0.85, 0.036), (0.08, 0, side * -0.29))
        kb.add_box_bm(recess, (side * 1.52, -3.27, 0.10), (0.81, 0.10, 0.47))
        for z in (-0.17, 0.37):
            kb.add_box_bm(titanium, (side * 1.52, -3.44, z), (0.82, 0.40, 0.093))
        for x in (1.09, 1.95):
            kb.add_box_bm(titanium, (side * x, -3.44, 0.10), (0.093, 0.40, 0.52))
        for fin in range(9):
            x = side * 1.52 + (fin - 4) * 0.071
            kb.add_box_bm(exhaust, (x, -3.345, 0.070), (0.034, 0.022, 0.29))
        for idx in range(5):
            kb.add_box_bm(recess, (side * 0.67, -1.00 - idx * 0.19, 0.532), (0.32, 0.071, 0.016))
        # Add secondary scales to the detachable upper service covers.
        for row in range(5):
            y = -1.43 + row * 0.23
            kb.add_box_bm(recess, (side * 1.52, y, 0.487), (0.39, 0.046, 0.021))
            kb.add_box_bm(titanium, (side * 1.52, y + 0.065, 0.500), (0.35, 0.050, 0.031))
        for x in (1.31, 1.73):
            for y in (-1.56, -0.26):
                kb.add_box_bm(titanium, (side * x, y, 0.49), (0.046, 0.076, 0.038))
        for beam in (-1, 1):
            x = side * 1.52 + beam * 0.31
            kb.add_box_bm(titanium, (x, -3.55, 0.10), (0.04, 0.16, 0.40))
        for y in (0.72, -2.24):
            kb.add_box_bm(running, (side * 1.82, y, 0.25), (0.047, 0.17, 0.044))
    surface_roughness = create_roughness_noise_image("Corvette_SurfaceRoughness", size=256, min_r=0.30, max_r=0.67)
    concept_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../docs/art-direction/orbital-port/corvette.png"))
    concept = bpy.data.images.load(concept_path, check_existing=True) if not clay and os.path.isfile(concept_path) else None
    for bm, (name, color, metal, roughness, emission) in zip(meshes, materials):
        mat = kb.make_mat(name, color, metallic=metal, roughness=roughness,
                          emission=emission, strength=2.0 if emission else 0.0, clay=clay)
        if name in {"Graphite", "Ceramic", "Titanium"} and not clay:
            plates = create_brushed_armor_image(f"Corvette_{name}_Plates", size=256,
                                                base_rgb=color, seam_dark=0.72, seed=11)
            mat = make_pbr_material(name, (*color, 1.0), metallic=metal, base_image=plates,
                                    roughness_image=surface_roughness, use_uv=True)
        obj = kb.finish_bm(bm, f"Corvette_{name}", mat, bevel_width=0.007 if not emission else 0,
                           uv_scale=0.52)
        if name == "Graphite" and concept is not None:
            project_concept_views(obj, concept, surface_roughness)
    size = kb.export_glb(out_glb, draco=draco)
    print(f"CORVETTE_BUILT: {out_glb} ({size} bytes)")


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    clay = "--clay" in args
    draco = "--no-draco" not in args
    pos_args = [a for a in args if not a.startswith("--")]
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    out = pos_args[0] if pos_args else os.path.join(root, "assets/combat/starship-explorer.glb")
    build_starship(out, clay=clay, draco=draco)


if __name__ == "__main__":
    main()
