"""
将 Poly Haven CC0 金属肌理 (blue_metal_plate) 混合到 Cycles 烘焙的 Trim Sheet 中，
输出供 Blender/Three.js 共享的高精 PBR 贴图（PNG + WebP 轻量版）。
"""
import os
import numpy as np
from PIL import Image

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
TRIM_DIR = os.path.join(SCRIPT_DIR, "cache", "trimsheet")
PBR_METAL = os.path.join(SCRIPT_DIR, "cache", "pbr", "blue_metal_plate")
OUT_RES = 1536  # Sharp high-res while compact for single-file HTML bundle


def load_rgb(path, size):
    return np.asarray(Image.open(path).convert("RGB").resize((size, size), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0


def load_gray(path, size):
    return np.asarray(Image.open(path).convert("L").resize((size, size), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0


def main():
    albedo = load_rgb(os.path.join(TRIM_DIR, "trim_albedo.png"), OUT_RES)
    normal = load_rgb(os.path.join(TRIM_DIR, "trim_normal.png"), OUT_RES)
    rough = load_gray(os.path.join(TRIM_DIR, "trim_roughness.png"), OUT_RES)
    ao = load_gray(os.path.join(TRIM_DIR, "trim_ao.png"), OUT_RES)
    emit = load_rgb(os.path.join(TRIM_DIR, "trim_emissive.png"), OUT_RES)

    # Blend CC0 metal micro-grain if available
    ph_rough = os.path.join(PBR_METAL, "blue_metal_plate_Rough.jpg")
    ph_nor = os.path.join(PBR_METAL, "blue_metal_plate_nor_gl.jpg")
    if os.path.exists(ph_rough) and os.path.exists(ph_nor):
        mr = load_gray(ph_rough, OUT_RES)
        mn = load_rgb(ph_nor, OUT_RES)
        # Tile 2x2 subtle micro-roughness & micro-normal onto armor/panel zones
        rough = np.clip(rough * 0.72 + mr * 0.34, 0.06, 0.96)
        n_xy = (normal[..., :2] - 0.5) + (mn[..., :2] - 0.5) * 0.22
        normal[..., :2] = np.clip(n_xy + 0.5, 0.0, 1.0)
        # Subtle tonal variation from micro-roughness
        albedo = np.clip(albedo * (0.92 + 0.14 * mr[..., None]), 0.0, 1.0)

    # Bake AO subtly into albedo for crisp panel crevice contrast
    ao_factor = 0.58 + 0.42 * ao[..., None]
    albedo_ao = np.clip(albedo * ao_factor, 0.0, 1.0)

    # Construct metallic mask per strip (V=0 is bottom in glTF, top in image y=0 -> flipud)
    # Image y=0..H: Strip 7 (Solar), 6 (Glass), 5 (Pipes), 4 (Yellow), 3 (Flange), 2 (Windows), 1 (Louvers), 0 (Armor)
    metal = np.full((OUT_RES, OUT_RES), 0.78, dtype=np.float32)
    h8 = OUT_RES // 8
    # Strip 6 (Glass) -> row 1*h8 .. 2*h8
    metal[1 * h8 : 2 * h8, :] = 0.25
    # Strip 2 (Windows) -> row 5*h8 .. 6*h8 (low metallic on lit/glass areas)
    emit_lum = emit.max(axis=-1)
    metal = np.where(emit_lum > 0.15, 0.05, metal)

    # Save glTF-ready PNGs (compact 1536px) & ORM packed map (R=AO, G=Roughness, B=Metallic)
    Image.fromarray((albedo_ao * 255).astype(np.uint8), "RGB").save(os.path.join(TRIM_DIR, "final_albedo.png"), optimize=True)
    Image.fromarray((normal * 255).astype(np.uint8), "RGB").save(os.path.join(TRIM_DIR, "final_normal.png"), optimize=True)
    orm = np.stack([ao, rough, metal], axis=-1)
    Image.fromarray((np.clip(orm, 0.0, 1.0) * 255).astype(np.uint8), "RGB").save(os.path.join(TRIM_DIR, "final_orm.png"), optimize=True)
    Image.fromarray((np.clip(emit, 0.0, 1.0) * 255).astype(np.uint8), "RGB").save(os.path.join(TRIM_DIR, "final_emissive.png"), optimize=True)

    for fn in ("final_albedo.png", "final_normal.png", "final_orm.png", "final_emissive.png"):
        p = os.path.join(TRIM_DIR, fn)
        print(f"[OUT] {fn}: {os.path.getsize(p)} B")


if __name__ == "__main__":
    main()
