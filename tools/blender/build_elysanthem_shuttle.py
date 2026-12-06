"""Build ELYSANTHEM-lineage Teardrop Single-Ring Landing Shuttle (assets/combat/elysanthem-shuttle.glb).

Explore-only replacement (never touches ex27-orion.glb). Features a sculpted teardrop pearl hull,
panoramic deep-azure canopy, a dedicated spinning outer gyro ring (Shuttle_OuterRing), and a
micro golden singularity core.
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
import build_colony_fleet as bcf


def build_elysanthem_shuttle(out_glb, clay=False, draco=True):
    kb.clear_scene()
    mat_pearl, mat_gold, mat_core, mat_glass = bcf.create_elysanthem_materials(clay=clay)

    root = bpy.data.objects.new("Elysanthem_Shuttle_Root", None)
    bpy.context.scene.collection.objects.link(root)

    # 1. Sculpted teardrop pearl-silk primary cabin (+Y is forward, rounded bow -> tapered tail)
    bm_hull = bmesh.new()
    bcf.add_spindle_hull(bm_hull, length=2.65, rx_max=0.46, rz_max=0.30, y_off=0.05, segs_u=18, segs_v=14, nose_bias=-0.28)
    bcf._finish_uv_mesh(bm_hull, "Shuttle_PearlSilk_Cabin", mat_pearl, root)

    # 2. Panoramic curved deep-azure glass cockpit canopy
    bm_glass = bmesh.new()
    bcf.add_spindle_hull(bm_glass, length=1.42, rx_max=0.32, rz_max=0.22, y_off=0.35, z_off=0.16, segs_u=14, segs_v=12, nose_bias=-0.22)
    kb.finish_bm(bm_glass, "Shuttle_AzureGlass_Canopy", mat_glass, parent=root)

    # 3. Delicate golden landing skids & dorsal trim
    bm_gold = bmesh.new()
    for sx in (-0.26, 0.26):
        sse._add_strut(bm_gold, Vector((sx, -0.72, -0.26)), Vector((sx, 0.68, -0.24)), radius=0.014, segs=5)
        sse._add_strut(bm_gold, Vector((sx, -0.40, -0.18)), Vector((sx, -0.52, -0.26)), radius=0.012, segs=4)
        sse._add_strut(bm_gold, Vector((sx, 0.45, -0.18)), Vector((sx, 0.56, -0.24)), radius=0.012, segs=4)
    kb.finish_bm(bm_gold, "Shuttle_GoldFrame_Skids", mat_gold, parent=root)

    # 4. Single tilted slender pearl-gold gimbal ring (named Shuttle_OuterRing for runtime spin)
    segs = 56
    tilt = Euler((0.32, 0.22, 0.0), 'XYZ').to_matrix()
    ring_pts = [tilt @ Vector((1.48 * math.cos(i * math.tau / segs), 1.38 * math.sin(i * math.tau / segs), 0.0)) for i in range(segs)]
    bcf.add_bishop_ribbon(
        root, "Shuttle_OuterRing", ring_pts,
        hw_val=0.085, hth_val=0.024, mat_pearl=mat_pearl, mat_gold=mat_gold, closed=True, rail_r=0.010,
    )

    # 5. Micro golden singularity core beneath aft cabin
    bcf.add_mini_quasicrystal(root, "Shuttle_MicroCore", Vector((0, -0.92, 0.02)), 0.22, mat_gold, mat_core)

    sz = kb.export_glb(out_glb, draco=draco)
    print(f"ELYSANTHEM_SHUTTLE_BUILT: {out_glb} ({sz} bytes, draco={draco}, clay={clay})")


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    clay = "--clay" in args
    draco = "--no-draco" not in args
    pos_args = [a for a in args if not a.startswith("--")]
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    out = pos_args[0] if pos_args else os.path.join(root, "assets/combat/elysanthem-shuttle.glb")
    build_elysanthem_shuttle(out, clay=clay, draco=draco)


if __name__ == "__main__":
    main()
