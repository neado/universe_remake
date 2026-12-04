"""
生成高精度 2048x1024 生态筒内壁全景地貌 PBR 贴图（Color + Normal + Roughness WebP），
对齐 3 条生态绿带/滨水湖泊/城市退台道路/瀑布泡沫，直接注入 explore-scene.js。
输出：assets/combat/biosphere-terrain-{color,normal,rough}.webp
"""
import math
import os
import numpy as np
from PIL import Image, ImageFilter

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "assets", "combat"))
os.makedirs(OUT_DIR, exist_ok=True)

W, H = 2048, 1024  # U: axial (6 bays), V: circumferential (3 strips)


def fbm2(u, v, octaves=4, seed=42):
    rng = np.random.default_rng(seed)
    acc = np.zeros((v.shape[0], u.shape[1]), dtype=np.float32)
    amp = 0.5
    freq = 1.0
    for _ in range(octaves):
        p1 = rng.uniform(0, math.tau)
        p2 = rng.uniform(0, math.tau)
        acc += amp * (np.sin(u * math.tau * freq + p1) * np.cos(v * math.tau * freq + p2) * 0.5 + 0.5)
        freq *= 2.03
        amp *= 0.5
    return acc


def main():
    u = np.linspace(0.0, 1.0, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, H, endpoint=False, dtype=np.float32)[:, None]

    # 3 ecological strips around circumference (V in [0,1]) + 6 structural bays along U
    strip_phase = (v * 3.0) % 1.0
    bay_phase = (u * 6.0) % 1.0

    # Organic coastline meander
    coast_wobble = 0.045 * np.sin(u * math.tau * 6.0 + 0.6) + 0.025 * np.cos(u * math.tau * 18.0)
    water_mask = np.clip(1.0 - np.abs(strip_phase - 0.50 - coast_wobble) / 0.14, 0.0, 1.0)
    shore_mask = np.clip(1.0 - np.abs(np.abs(strip_phase - 0.50 - coast_wobble) - 0.14) / 0.035, 0.0, 1.0)
    terrace_mask = np.clip((np.abs(strip_phase - 0.50 - coast_wobble) - 0.16) / 0.22, 0.0, 1.0)

    # Structural bay dark ring border lines
    ring_seam = (bay_phase < 0.035) | (bay_phase > 0.965)

    n1 = fbm2(u * 4.0, v * 3.0, 4, seed=101)
    n2 = fbm2(u * 16.0, v * 12.0, 3, seed=202)

    # Base lush parkland palette (rich natural greens, golden-grey stone shore, deep turquoise canal)
    grass = np.stack([
        0.13 + 0.08 * n1 + 0.04 * n2,
        0.31 + 0.14 * n1 + 0.05 * n2,
        0.14 + 0.05 * n1,
    ], axis=-1)

    stone = np.stack([
        0.34 + 0.07 * n2,
        0.35 + 0.07 * n2,
        0.32 + 0.06 * n2,
    ], axis=-1)

    water = np.stack([
        0.04 + 0.05 * n2,
        0.24 + 0.11 * n1 + 0.04 * n2,
        0.38 + 0.14 * n1,
    ], axis=-1)

    # Civic plaza & road grid pattern on upper terrace
    road_u = np.abs((u * 48.0) % 1.0 - 0.5) < 0.055
    road_v = np.abs((v * 36.0) % 1.0 - 0.5) < 0.065
    road_grid = (road_u | road_v) & (terrace_mask > 0.25)

    col = grass * (1.0 - terrace_mask[..., None] * 0.28) + stone * (terrace_mask[..., None] * 0.28)
    col = col * (1.0 - shore_mask[..., None] * 0.72) + stone * (shore_mask[..., None] * 0.72)
    col = col * (1.0 - water_mask[..., None]) + water * water_mask[..., None]

    # Add paved light-titanium civic paths
    paving_col = np.array([0.48, 0.51, 0.54], dtype=np.float32)
    col = np.where(road_grid[..., None], col * 0.35 + paving_col * 0.65, col)

    # Subtle bay ring steel foundation seam
    seam_col = np.array([0.16, 0.19, 0.23], dtype=np.float32)
    col = np.where(ring_seam[..., None], seam_col, col)

    # Heightfield for normal + roughness
    height = (
        0.12 * n1 + 0.06 * n2
        + 0.35 * terrace_mask
        - 0.25 * water_mask
        + np.where(road_grid, 0.04, 0.0)
        + np.where(ring_seam, 0.08, 0.0)
    )
    # Water ripples
    ripples = 0.025 * np.sin(u * math.tau * 90.0 + n2 * 6.0) * np.cos(v * math.tau * 70.0)
    height = np.where(water_mask > 0.3, height + ripples, height)

    gx = np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)
    gy = np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)
    strength = 4.2
    nx = -gx * strength
    ny = -gy * strength
    nz = np.ones_like(nx)
    norm_len = np.sqrt(nx * nx + ny * ny + nz * nz)
    normal = np.stack([(nx / norm_len) * 0.5 + 0.5, (ny / norm_len) * 0.5 + 0.5, (nz / norm_len) * 0.5 + 0.5], axis=-1)

    rough = np.full((H, W), 0.84, dtype=np.float32)
    rough = np.where(road_grid, 0.46, rough)
    rough = np.where(water_mask > 0.35, 0.10, rough)
    rough = np.where(ring_seam, 0.38, rough)

    c_path = os.path.join(OUT_DIR, "biosphere-terrain-color.webp")
    n_path = os.path.join(OUT_DIR, "biosphere-terrain-normal.webp")
    r_path = os.path.join(OUT_DIR, "biosphere-terrain-rough.webp")

    Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8), "RGB").save(c_path, "WEBP", quality=85)
    Image.fromarray((np.clip(normal, 0, 1) * 255).astype(np.uint8), "RGB").save(n_path, "WEBP", quality=85)
    Image.fromarray((np.clip(rough, 0, 1) * 255).astype(np.uint8), "L").save(r_path, "WEBP", quality=82)
    for p in (c_path, n_path, r_path):
        print(f"[TERRAIN] {os.path.basename(p)}: {os.path.getsize(p)} B")


if __name__ == "__main__":
    main()
