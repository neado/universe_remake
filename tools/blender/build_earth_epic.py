import math
import os
import sys
import tempfile
import numpy as np
import bpy


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_value_noise_3d(nx, ny, nz, seed=42):
    """生成 3D 周期网格噪声用于无缝球面采样。"""
    rng = np.random.default_rng(seed)
    return rng.random((nx, ny, nz), dtype=np.float32)


def sample_noise_3d(grid, px, py, pz):
    """三线性插值采样 3D 周期噪声，输入坐标任意实数。"""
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

    # Hermite 平滑插值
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


def fbm_sphere(grids, x, y, z, base_freq=2.6, octaves=6, lacunarity=2.05, gain=0.5):
    """在 3D 球面坐标上计算无缝 FBM。"""
    val = np.zeros_like(x, dtype=np.float32)
    amp = 1.0
    freq = base_freq
    norm = 0.0
    for i in range(octaves):
        grid = grids[i % len(grids)]
        val += amp * sample_noise_3d(grid, x * freq + 17.3 * i, y * freq + 31.7 * i, z * freq + 47.1 * i)
        norm += amp
        amp *= gain
        freq *= lacunarity
    return val / max(norm, 1e-6)


def normalize_contrast(arr, low_pct=5.0, high_pct=95.0):
    """拉伸 3D FBM 输出动态范围到 [0, 1]，避免中心极限定理导致分布挤在 0.5 附近。"""
    lo = float(np.percentile(arr, low_pct))
    hi = float(np.percentile(arr, high_pct))
    if hi - lo < 1e-5:
        return np.zeros_like(arr, dtype=np.float32)
    return np.clip((arr - lo) / (hi - lo), 0.0, 1.0)


def generate_earth_textures(width=1536, height=768):
    """利用 3D 球面矢量场生成无缝地球 Albedo、Roughness、NightLights、Normal 与 Clouds 贴图。"""
    u = (np.arange(width, dtype=np.float32) + 0.5) / width
    v = (np.arange(height, dtype=np.float32) + 0.5) / height
    uu, vv = np.meshgrid(u, v)

    lon = (uu - 0.5) * (2.0 * math.pi)
    lat = (vv - 0.5) * math.pi  # -pi/2 .. +pi/2

    cos_lat = np.cos(lat)
    sx = cos_lat * np.cos(lon)
    sy = np.sin(lat)
    sz = cos_lat * np.sin(lon)

    grids = [make_value_noise_3d(32, 32, 32, seed=101 + i * 37) for i in range(6)]

    # 域扭曲（Domain Warping）构造有板块感的大陆与群岛海岸线
    wx = (normalize_contrast(fbm_sphere(grids, sx + 1.3, sy - 0.7, sz + 2.1, base_freq=2.2, octaves=4)) - 0.5)
    wy = (normalize_contrast(fbm_sphere(grids, sx - 2.4, sy + 1.9, sz - 0.8, base_freq=2.2, octaves=4)) - 0.5)
    wz = (normalize_contrast(fbm_sphere(grids, sx + 0.6, sy + 2.7, sz - 1.5, base_freq=2.2, octaves=4)) - 0.5)

    dx = sx + wx * 0.55
    dy = sy + wy * 0.45
    dz = sz + wz * 0.55

    continent = normalize_contrast(fbm_sphere(grids, dx, dy, dz, base_freq=2.1, octaves=6, lacunarity=2.12, gain=0.52), 4, 96)
    detail = normalize_contrast(fbm_sphere(grids, sx * 2.2, sy * 2.2, sz * 2.2, base_freq=5.2, octaves=4, lacunarity=2.15, gain=0.48), 4, 96)
    ridge = 1.0 - np.abs(normalize_contrast(fbm_sphere(grids, dx * 1.4, dy * 1.4, dz * 1.4, base_freq=4.4, octaves=4)) * 2.0 - 1.0)
    ridge = np.power(np.clip(ridge, 0.0, 1.0), 2.2)

    # 海拔高度场：约 32% 陆地、68% 海洋
    elevation = continent * 0.80 + detail * 0.20 + (ridge - 0.28) * 0.14
    sea_level = float(np.percentile(elevation, 66.0))
    land_mask = np.clip((elevation - sea_level) / 0.025, 0.0, 1.0)
    land_height = np.clip((elevation - sea_level) / max(1e-4, float(np.max(elevation) - sea_level)), 0.0, 1.0)
    ocean_depth = np.clip((sea_level - elevation) / max(1e-4, float(sea_level - np.min(elevation))), 0.0, 1.0)

    abs_lat = np.abs(sy)

    # 海洋颜色：浅海珊瑚青 -> 深海幽蓝 -> 海沟深蓝黑
    shallow_col = np.array([0.07, 0.50, 0.72], dtype=np.float32)
    mid_sea_col = np.array([0.025, 0.20, 0.46], dtype=np.float32)
    deep_sea_col = np.array([0.008, 0.05, 0.17], dtype=np.float32)

    shelf_t = np.clip(ocean_depth / 0.24, 0.0, 1.0)[..., None]
    abyss_t = np.clip((ocean_depth - 0.24) / 0.76, 0.0, 1.0)[..., None]
    ocean_rgb = shallow_col * (1.0 - shelf_t) + mid_sea_col * shelf_t
    ocean_rgb = ocean_rgb * (1.0 - abyss_t) + deep_sea_col * abyss_t

    # 陆地生态：赤道/中纬绿洲 -> 副热带沙漠 -> 高寒山岩 -> 雪顶/极冠
    moisture = normalize_contrast(fbm_sphere(grids, sx + 5.1, sy - 3.2, sz + 1.8, base_freq=3.1, octaves=4))
    arid = np.exp(-((abs_lat - 0.36) / 0.18) ** 2) * np.clip(1.2 - moisture * 1.4, 0.0, 1.0)

    forest_col = np.array([0.08, 0.29, 0.12], dtype=np.float32)
    meadow_col = np.array([0.19, 0.40, 0.16], dtype=np.float32)
    desert_col = np.array([0.70, 0.56, 0.34], dtype=np.float32)
    mountain_col = np.array([0.34, 0.31, 0.30], dtype=np.float32)
    snow_col = np.array([0.90, 0.95, 1.00], dtype=np.float32)

    veg_t = np.clip(detail * 1.2 - 0.1, 0.0, 1.0)[..., None]
    land_rgb = forest_col * (1.0 - veg_t) + meadow_col * veg_t
    land_rgb = land_rgb * (1.0 - arid[..., None]) + desert_col * arid[..., None]

    rock_t = np.clip((land_height - 0.40) / 0.42, 0.0, 1.0)[..., None]
    land_rgb = land_rgb * (1.0 - rock_t) + mountain_col * rock_t

    # 极冠与高海拔雪线
    ice_factor = np.clip((abs_lat - (0.81 + (detail - 0.5) * 0.08)) / 0.07, 0.0, 1.0)
    peak_snow = np.clip((land_height - 0.72) / 0.20, 0.0, 1.0)
    snow_mask = np.maximum(ice_factor, peak_snow * land_mask)

    albedo_rgb = ocean_rgb * (1.0 - land_mask[..., None]) + land_rgb * land_mask[..., None]
    albedo_rgb = albedo_rgb * (1.0 - snow_mask[..., None]) + snow_col * snow_mask[..., None]

    # Roughness：海洋镜面反射（低粗糙度），陆地漫反射（高粗糙度），冰雪中等
    roughness = 0.16 * (1.0 - land_mask) + 0.86 * land_mask
    roughness = roughness * (1.0 - snow_mask) + 0.42 * snow_mask

    # 城市夜光（Emissive）：沿海与低海拔宜居带，集群脉冲分布
    coastal = np.exp(-((land_height - 0.06) / 0.16) ** 2) * land_mask
    habitable_lat = np.clip(1.0 - np.maximum(0.0, abs_lat - 0.70) / 0.16, 0.0, 1.0)
    city_clusters = normalize_contrast(fbm_sphere(grids, sx * 3.8, sy * 3.8, sz * 3.8, base_freq=7.5, octaves=4))
    city_specks = sample_noise_3d(grids[4], sx * 96.0, sy * 96.0, sz * 96.0)
    city_core = np.clip((city_clusters - 0.45) / 0.35, 0.0, 1.0)
    lights_intensity = coastal * habitable_lat * city_core * (0.28 + 1.55 * np.power(city_specks, 2.5))
    lights_intensity = np.clip(lights_intensity * (1.0 - snow_mask), 0.0, 1.0)

    night_rgb = np.zeros_like(albedo_rgb)
    night_rgb[..., 0] = lights_intensity * 1.0
    night_rgb[..., 1] = lights_intensity * 0.74
    night_rgb[..., 2] = lights_intensity * 0.34

    # 云层（科氏力旋卷 + 气旋带），用归一化分布保证约 55% 晴空透出地表
    coriolis_shift = np.sin(lat * 3.0) * 0.42 + wx * 0.65
    cx = sx * np.cos(coriolis_shift) - sz * np.sin(coriolis_shift)
    cz = sx * np.sin(coriolis_shift) + sz * np.cos(coriolis_shift)
    cloud_macro = normalize_contrast(fbm_sphere(grids, cx + 8.3, sy * 1.35 - 2.1, cz + 4.7, base_freq=3.1, octaves=5, lacunarity=2.18, gain=0.55))
    cloud_wisps = normalize_contrast(fbm_sphere(grids, cx * 2.4 - 1.7, sy * 2.8, cz * 2.4 + 3.2, base_freq=6.2, octaves=4))
    cloud_raw = cloud_macro * 0.72 + cloud_wisps * 0.28
    cloud_density = np.clip((cloud_raw - 0.54) / 0.38, 0.0, 1.0)
    cloud_density = np.power(cloud_density, 1.25) * 0.94

    # 切线空间法线贴图（由陆地高度场梯度生成）
    height_field = land_height * land_mask * 3.2
    dh_du = np.roll(height_field, -1, axis=1) - np.roll(height_field, 1, axis=1)
    dh_dv = np.roll(height_field, -1, axis=0) - np.roll(height_field, 1, axis=0)
    nx_arr = -dh_du * 1.6
    ny_arr = -dh_dv * 1.6
    nz_arr = np.ones_like(nx_arr)
    n_len = np.sqrt(nx_arr * nx_arr + ny_arr * ny_arr + nz_arr * nz_arr)
    normal_rgb = np.stack([
        (nx_arr / n_len) * 0.5 + 0.5,
        (ny_arr / n_len) * 0.5 + 0.5,
        (nz_arr / n_len) * 0.5 + 0.5,
    ], axis=-1)

    return {
        'albedo': albedo_rgb,
        'roughness': roughness,
        'night': night_rgb,
        'normal': normal_rgb,
        'clouds_alpha': cloud_density,
    }


def np_to_bpy_image(name, rgb_or_rgba, tmp_dir, is_data=False):
    h, w, c = rgb_or_rgba.shape
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=(c == 4), float_buffer=False)
    if c == 3:
        rgba = np.ones((h, w, 4), dtype=np.float32)
        rgba[..., :3] = np.clip(rgb_or_rgba, 0.0, 1.0)
    else:
        rgba = np.clip(rgb_or_rgba, 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    png_path = os.path.join(tmp_dir, f'{name}.png')
    img.filepath_raw = png_path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)

    loaded = bpy.data.images.load(png_path, check_existing=False)
    loaded.name = name
    loaded.colorspace_settings.name = 'Non-Color' if is_data else 'sRGB'
    loaded.pack()
    return loaded


def build_earth_glb(out_path):
    clear_scene()
    tex = generate_earth_textures(2048, 1024)

    with tempfile.TemporaryDirectory() as tmp_dir:
        albedo_img = np_to_bpy_image('Earth_Albedo', tex['albedo'], tmp_dir, is_data=False)
        night_img = np_to_bpy_image('Earth_NightLights', tex['night'], tmp_dir, is_data=False)
        normal_img = np_to_bpy_image('Earth_Normal', tex['normal'], tmp_dir, is_data=True)

        # Roughness 单通道打包为 RGB
        r_val = tex['roughness']
        rough_rgb = np.stack([r_val, r_val, r_val], axis=-1)
        rough_img = np_to_bpy_image('Earth_Roughness', rough_rgb, tmp_dir, is_data=True)

        # Clouds：把云层密度编码进 RGB（黑底白云），避免 glTF JPEG/AUTO 导出丢 Alpha 导致纯白遮罩
        c_val = tex['clouds_alpha']
        clouds_rgb = np.stack([c_val, c_val, c_val], axis=-1)
        clouds_img = np_to_bpy_image('Earth_Clouds', clouds_rgb, tmp_dir, is_data=False)

    # 1. 地表球体
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=48, radius=1.0, location=(0, 0, 0))
    surface = bpy.context.active_object
    surface.name = 'Earth_Surface'
    bpy.ops.object.shade_smooth()

    mat_surf = bpy.data.materials.new(name='Earth_Surface_Mat')
    mat_surf.use_nodes = True
    nt = mat_surf.node_tree
    nt.nodes.clear()

    out_node = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], out_node.inputs['Surface'])

    tex_alb = nt.nodes.new('ShaderNodeTexImage')
    tex_alb.image = albedo_img
    nt.links.new(tex_alb.outputs['Color'], bsdf.inputs['Base Color'])

    tex_rgh = nt.nodes.new('ShaderNodeTexImage')
    tex_rgh.image = rough_img
    nt.links.new(tex_rgh.outputs['Color'], bsdf.inputs['Roughness'])

    tex_nrm = nt.nodes.new('ShaderNodeTexImage')
    tex_nrm.image = normal_img
    nrm_map = nt.nodes.new('ShaderNodeNormalMap')
    nrm_map.inputs['Strength'].default_value = 0.85
    nt.links.new(tex_nrm.outputs['Color'], nrm_map.inputs['Color'])
    nt.links.new(nrm_map.outputs['Normal'], bsdf.inputs['Normal'])

    tex_ngt = nt.nodes.new('ShaderNodeTexImage')
    tex_ngt.image = night_img
    nt.links.new(tex_ngt.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 1.0

    surface.data.materials.append(mat_surf)

    # 2. 独立立体云层球壳
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=48, radius=1.018, location=(0, 0, 0))
    clouds = bpy.context.active_object
    clouds.name = 'Earth_Clouds'
    bpy.ops.object.shade_smooth()

    mat_cld = bpy.data.materials.new(name='Earth_Clouds_Mat')
    mat_cld.use_nodes = True
    mat_cld.blend_method = 'BLEND'
    cnt = mat_cld.node_tree
    cnt.nodes.clear()

    c_out = cnt.nodes.new('ShaderNodeOutputMaterial')
    c_bsdf = cnt.nodes.new('ShaderNodeBsdfPrincipled')
    c_bsdf.inputs['Roughness'].default_value = 0.9
    cnt.links.new(c_bsdf.outputs['BSDF'], c_out.inputs['Surface'])

    tex_cld = cnt.nodes.new('ShaderNodeTexImage')
    tex_cld.image = clouds_img
    cnt.links.new(tex_cld.outputs['Color'], c_bsdf.inputs['Base Color'])
    cnt.links.new(tex_cld.outputs['Alpha'], c_bsdf.inputs['Alpha'])

    clouds.data.materials.append(mat_cld)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_image_format='AUTO',
        export_materials='EXPORT',
        export_apply=True,
    )
    print(f'[build_earth_epic] Exported {out_path} ({os.path.getsize(out_path)} bytes)')


if __name__ == '__main__':
    argv = sys.argv
    out = argv[argv.index('--') + 1] if '--' in argv else os.path.abspath('assets/solar/earth-epic.glb')
    build_earth_glb(out)
