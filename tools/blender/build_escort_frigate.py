"""Build ELYSANTHEM-lineage Twin-Lobe Pearl Escort Frigate (assets/combat/escort-frigate.glb).

Shares exact PearlSilk + GoldFrame + CoreGlow + AzureGlass design DNA with the player's
trefoil flagship, forming a clear family hierarchy (twin-interlocked ribbons + sleek bow +
hairline golden quasicrystal core).
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
import kitbash_scifi as kb
import build_starship_explorer as sse
import build_colony_fleet as bcf


def build_escort_frigate(out_glb, clay=False, draco=True):
    kb.clear_scene()
    mat_pearl, mat_gold, mat_core, mat_glass = bcf.create_elysanthem_materials(clay=clay)

    root = bpy.data.objects.new("Escort_Frigate_Root", None)
    bpy.context.scene.collection.objects.link(root)

    # 1. Sleek sharp pearl-silk bow & aft keel (+Y is forward)
    bm_hull = bmesh.new()
    bcf.add_spindle_hull(bm_hull, length=4.20, rx_max=0.34, rz_max=0.22, y_off=0.25, segs_u=18, segs_v=14, nose_bias=0.32)
    bcf._finish_uv_mesh(bm_hull, "Frigate_PearlSilk_Hull", mat_pearl, root)

    # 2. Deep azure panoramic bridge dome & warm gold dorsal spine ridge
    bm_glass = bmesh.new()
    bcf.add_spindle_hull(bm_glass, length=1.65, rx_max=0.22, rz_max=0.14, y_off=0.72, z_off=0.13, segs_u=12, segs_v=10)
    kb.finish_bm(bm_glass, "Frigate_AzureGlass_Bridge", mat_glass, parent=root)

    bm_gold = bmesh.new()
    sse._add_strut(bm_gold, Vector((0, -1.65, 0.16)), Vector((0, 2.25, 0.04)), radius=0.016, radius_end=0.006, segs=5)
    kb.finish_bm(bm_gold, "Frigate_GoldFrame_Spine", mat_gold, parent=root)

    # 3. Twin 3D-canted interlocking pearl-silk wing loops (clear family lineage with trefoil flagship)
    segs = 64
    for idx, tilt_sign in enumerate((-1.0, 1.0)):
        centers = []
        for i in range(segs):
            t = i * math.tau / segs
            x0 = 1.28 * math.sin(t)
            y0 = -0.15 + 1.05 * math.cos(t)
            z0 = tilt_sign * (0.48 * math.sin(t) + 0.24 * math.cos(t))
            rot = Matrix.Rotation(tilt_sign * 0.48, 3, 'Y')
            centers.append(rot @ Vector((x0, y0, z0)))
        bcf.add_bishop_ribbon(
            root, f"Frigate_PearlSilk_Wing_{idx}", centers,
            hw_val=lambda u: 0.14 + 0.04 * math.cos(u * math.tau),
            hth_val=0.042, mat_pearl=mat_pearl, mat_gold=mat_gold, closed=True, rail_r=0.012,
        )

    # 4. Central hairline golden quasicrystal core + concentric fine rings
    bcf.add_mini_quasicrystal(root, "Frigate_Core", Vector((0, -0.15, 0.0)), 0.42, mat_gold, mat_core)

    sz = kb.export_glb(out_glb, draco=draco)
    print(f"ESCORT_FRIGATE_BUILT: {out_glb} ({sz} bytes, draco={draco}, clay={clay})")


def main():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    clay = "--clay" in args
    draco = "--no-draco" not in args
    pos_args = [a for a in args if not a.startswith("--")]
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    out = pos_args[0] if pos_args else os.path.join(root, "assets/combat/escort-frigate.glb")
    build_escort_frigate(out, clay=clay, draco=draco)


if __name__ == "__main__":
    main()
