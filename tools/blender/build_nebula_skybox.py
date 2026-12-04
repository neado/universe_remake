import math
import os
import sys
import tempfile
import numpy as np
import bpy


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_value_noise_3d(nx, ny, nz, seed=77):
    rng = np.random.default_rng(seed)
    return rng.random((nx, ny, nz), dtype=np.float32)


def sample_noise_3d(grid, px, py, pz):
    nx, ny, nz = grid.shape
    gx = np.mod(px, nx)
    gy = np.mod(py, ny)
    gz = np.mod(pz, nz)

    x0 = np.floor(gx).astype(np.int32) % nx
    y0 = np.floor(gy).astype(np.int32) % ny
    z0 = np.floor(gz).astype(np.int32) % nz

    fx = gx - x0
    fy = gy - y0
    fz = gz - z0

    ux = fx * fx * (3.0 - 2.0 * fx)
    uy = fy * fy * (3.0 - 2.0 * fy)
    uz = fz * fz * (3.0 - 2.0 * fz)

    x1 = (x0 + 1) % nx
    y1 = (y0 + 1) % ny
    z1 = (z0 + 1) % nz

    c000 = grid[x0, y0, z0]
    c100 = grid[x1, y0, z0]
    c010 = grid[x0, y1, z0]
    c110 = grid[x1, y1, z0]
    c001 = grid[x0, y0, z1]
    c101 = grid[x1, y0, z1]
    c011 = grid[x0, y1, z1]
    c111 = grid[x1, y1, z1]

    c00 = c000 * (1.0 - ux) + c100 * ux
    c10 = c010 * (1.0 - ux) + c110 * ux
    c01 = c001 * (1.0 - ux) + c101 * ux
    c11 = c011 * (1.0 - ux) + c111 * ux

    c0 = c00 * (1.0 - uy) + c10 * uy
    c1 = c01 * (1.0 - uy) + c11 * uy
    return c0 * (1.0 - uz) + c1 * uz


def fbm_sphere(grids, x, y, z, base_freq=2.0, octaves=5, lacunarity=2.15, gain=0.52):
    val = np.zeros_like(x, dtype=np.float32)
    amp = 1.0
    freq = base_freq
    norm = 0.0
    for i in range(octaves):
        grid = grids[i % len(grids)]
        val += amp * sample_noise_3d(grid, x * freq + 13.7 * i, y * freq + 29.1 * i, z * freq + 41.9 * i)
        norm += amp
        amp *= gain
        freq *= lacunarity
    return val / max(norm, 1e-6)


def normalize_contrast(arr, low_pct=4.0, high_pct=96.0):
    lo = float(np.percentile(arr, low_pct))
    hi = float(np.percentile(arr, high_pct))
    if hi - lo < 1e-5:
        return np.zeros_like(arr, dtype=np.float32)
    return np.clip((arr - lo) / (hi - lo), 0.0, 1.0)


def generate_nebula_panorama(width=3072, height=1536):
    """生成极深邃高对比度的科幻史诗星空背景：深黑底色 + 精细银河尘埃带 + 锐利多彩微星。"""
    u = (np.arange(width, dtype=np.float32) + 0.5) / width
    v = (np.arange(height, dtype=np.float32) + 0.5) / height
    uu, vv = np.meshgrid(u, v)

    lon = (uu - 0.5) * (2.0 * math.pi)
    lat = (vv - 0.5) * math.pi
    cos_lat = np.cos(lat)
    sx = cos_lat * np.cos(lon)
    sy = np.sin(lat)
    sz = cos_lat * np.sin(lon)

    grids = [make_value_noise_3d(32, 32, 32, seed=409 + i * 53) for i in range(6)]

    # 倾斜银河主带（横贯太阳系总览背景视角，高对比丝状结构而不洗灰黑空）
    plane_val = sx * 0.22 + sy * 0.88 + sz * 0.42
    core_band = np.exp(-(plane_val / 0.16) ** 2)
    outer_band = np.exp(-(plane_val / 0.32) ** 2)

    wx = normalize_contrast(fbm_sphere(grids, sx + 1.2, sy - 0.8, sz + 2.4, base_freq=3.2, octaves=4)) - 0.5
    wy = normalize_contrast(fbm_sphere(grids, sx - 2.1, sy + 1.7, sz - 1.1, base_freq=3.2, octaves=4)) - 0.5
    wz = normalize_contrast(fbm_sphere(grids, sx + 0.5, sy + 2.3, sz - 1.9, base_freq=3.2, octaves=4)) - 0.5

    # 高频丝状星云纤维（Ridged Filament）
    fil_raw = fbm_sphere(grids, sx * 2.8 + wx * 0.85, sy * 2.8 + wy * 0.85, sz * 2.8 + wz * 0.85, base_freq=4.8, octaves=5)
    fil_norm = normalize_contrast(fil_raw, 6, 94)
    filament = np.power(1.0 - np.abs(fil_norm * 2.0 - 1.0), 4.0)

    dust_raw = normalize_contrast(fbm_sphere(grids, sx * 3.4 - wy * 0.55, sy * 3.4 + wz * 0.55, sz * 3.4 + wx * 0.55, base_freq=6.2, octaves=5))
    dust_rift = np.clip((dust_raw - 0.36) / 0.36, 0.0, 1.0) * core_band

    # 极深邃黑空基底 + 清晰可见的银河色彩动态范围（适配 ACES Filmic 色调映射）
    base_space = np.array([0.001, 0.002, 0.006], dtype=np.float32)
    deep_teal = np.array([0.11, 0.32, 0.56], dtype=np.float32)
    royal_indigo = np.array([0.18, 0.13, 0.44], dtype=np.float32)
    warm_core = np.array([0.72, 0.42, 0.19], dtype=np.float32)

    rgb = np.broadcast_to(base_space, (height, width, 3)).copy()
    rgb += deep_teal * (filament * outer_band * 0.78)[..., None]
    rgb += royal_indigo * (np.power(fil_norm, 2.2) * outer_band * 0.48)[..., None]
    rgb += warm_core * (filament * core_band * 0.95)[..., None]
    # 银河中央暗尘埃裂隙强烈遮挡，塑造纵深感
    rgb *= (1.0 - dust_rift * 0.85)[..., None]

    # 精细远景微星（克制密度 + 极高锐度对比）
    rng = np.random.default_rng(7788)
    density = 0.0008 + core_band * 0.0055 + outer_band * 0.0018
    star_rand = rng.random((height, width))
    star_mask = star_rand < density

    star_bri = np.power(rng.random((height, width)), 3.6) * 0.92 + 0.14
    star_temp = rng.random((height, width))
    star_col = np.zeros((height, width, 3), dtype=np.float32)
    cool = star_temp < 0.36
    warm = star_temp > 0.78
    mid = (~cool) & (~warm)
    star_col[cool] = [0.68, 0.85, 1.0]
    star_col[mid] = [0.96, 0.98, 1.0]
    star_col[warm] = [1.0, 0.80, 0.54]

    rgb[star_mask] += star_col[star_mask] * star_bri[star_mask, None]
    return np.clip(rgb, 0.0, 1.0)


def build_nebula_skybox(out_path):
    clear_scene()
    rgb = generate_nebula_panorama(3072, 1536)

    with tempfile.TemporaryDirectory() as tmp_dir:
        h, w, _ = rgb.shape
        img = bpy.data.images.new(name='Nebula_Panorama', width=w, height=h, alpha=False, float_buffer=False)
        rgba = np.ones((h, w, 4), dtype=np.float32)
        rgba[..., :3] = rgb
        img.pixels.foreach_set(rgba.ravel())
        img.update()
        png_path = os.path.join(tmp_dir, 'Nebula_Panorama.png')
        img.filepath_raw = png_path
        img.file_format = 'PNG'
        img.save()
        bpy.data.images.remove(img)

        loaded = bpy.data.images.load(png_path, check_existing=False)
        loaded.name = 'Nebula_Panorama'
        loaded.colorspace_settings.name = 'sRGB'
        loaded.pack()

    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=1.0, location=(0, 0, 0))
    dome = bpy.context.active_object
    dome.name = 'Nebula_Skybox_Dome'
    bpy.ops.object.shade_smooth()

    mat = bpy.data.materials.new(name='Nebula_Skybox_Mat')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out_node = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = loaded
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 1.0
    nt.links.new(bsdf.outputs['BSDF'], out_node.inputs['Surface'])
    dome.data.materials.append(mat)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_image_format='AUTO',
        export_materials='EXPORT',
        export_apply=True,
    )
    print(f'[build_nebula_skybox] Exported {out_path} ({os.path.getsize(out_path)} bytes)')


if __name__ == '__main__':
    argv = sys.argv
    out = argv[argv.index('--') + 1] if '--' in argv else os.path.abspath('assets/solar/nebula-skybox.glb')
    build_nebula_skybox(out)
