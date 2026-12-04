"""
Blender 程序化 PBR 纹理生成器：直接在 Blender 内部生成高细节的装甲拉丝/面板缝纹理、
织物凹凸纹理与战术微屏贴图，打包为轻量化纹理以便导出精悍且富有质感的 GLB。
"""
import math
import bpy


def _hash2(x, y, seed=1):
    n = (x * 374761393 + y * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFFFF) / 4294967296.0


def create_brushed_armor_image(name, size=256, base_rgb=(0.74, 0.63, 0.48), seam_dark=0.55, seed=7):
    if name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[name])
    img = bpy.data.images.new(name, width=size, height=size, alpha=False)
    pixels = [1.0] * (size * size * 4)
    r0, g0, b0 = base_rgb

    for y in range(size):
        streak = (_hash2(0, y, seed) - 0.5) * 0.055
        seam_y = (y % 64 == 0) or (y % 64 == 1)
        for x in range(size):
            grain = (_hash2(x, y, seed + 19) - 0.5) * 0.035
            seam_x = (x % 64 == 0) or (x % 64 == 1)
            panel_edge = seam_x or seam_y
            factor = seam_dark if panel_edge else (1.0 + streak + grain)
            # 角落铆钉点
            rx = x % 64
            ry = y % 64
            if (rx in (5, 59)) and (ry in (5, 59)):
                factor *= 0.72
            idx = (y * size + x) * 4
            pixels[idx] = max(0.0, min(1.0, r0 * factor))
            pixels[idx + 1] = max(0.0, min(1.0, g0 * factor))
            pixels[idx + 2] = max(0.0, min(1.0, b0 * factor))
            pixels[idx + 3] = 1.0

    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def create_roughness_noise_image(name, size=256, min_r=0.28, max_r=0.58, seed=31):
    if name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[name])
    img = bpy.data.images.new(name, width=size, height=size, alpha=False, is_data=True)
    pixels = [1.0] * (size * size * 4)
    for y in range(size):
        row = (_hash2(2, y, seed) - 0.5) * 0.12
        for x in range(size):
            n = _hash2(x, y, seed + 11)
            v = min_r + (max_r - min_r) * max(0.0, min(1.0, n * 0.75 + 0.125 + row))
            if (x % 64 == 0) or (y % 64 == 0):
                v = min(0.95, v + 0.25)
            idx = (y * size + x) * 4
            pixels[idx] = v
            pixels[idx + 1] = v
            pixels[idx + 2] = v
            pixels[idx + 3] = 1.0
    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def create_fabric_bump_image(name, size=256):
    if name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[name])
    img = bpy.data.images.new(name, width=size, height=size, alpha=False, is_data=True)
    pixels = [1.0] * (size * size * 4)
    for y in range(size):
        for x in range(size):
            weave = 0.5 + 0.28 * math.sin((x + y) * 0.9) + 0.14 * math.cos((x - y) * 0.9)
            rib = 0.08 * math.sin(y * 0.25)
            v = max(0.0, min(1.0, weave + rib))
            idx = (y * size + x) * 4
            pixels[idx] = v
            pixels[idx + 1] = v
            pixels[idx + 2] = v
            pixels[idx + 3] = 1.0
    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def make_pbr_material(
    name,
    base_color=(0.5, 0.5, 0.5, 1.0),
    metallic=0.2,
    roughness=0.45,
    base_image=None,
    roughness_image=None,
    bump_image=None,
    bump_strength=0.12,
    emission_color=None,
    emission_strength=0.0,
    alpha=1.0,
    use_uv=False,
):
    if name in bpy.data.materials:
        bpy.data.materials.remove(bpy.data.materials[name])
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (420, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (120, 0)
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Alpha"].default_value = alpha
    if emission_color is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = emission_color
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if alpha < 1.0 and hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    tex_coord.location = (-560, 0)
    coordinates = tex_coord.outputs["UV" if use_uv else "Generated"]

    if base_image is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = base_image
        tex.location = (-260, 220)
        nt.links.new(coordinates, tex.inputs["Vector"])
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    if roughness_image is not None:
        rtex = nt.nodes.new("ShaderNodeTexImage")
        rtex.image = roughness_image
        rtex.location = (-260, -20)
        nt.links.new(coordinates, rtex.inputs["Vector"])
        nt.links.new(rtex.outputs["Color"], bsdf.inputs["Roughness"])

    if bump_image is not None:
        btex = nt.nodes.new("ShaderNodeTexImage")
        btex.image = bump_image
        btex.location = (-260, -260)
        bump = nt.nodes.new("ShaderNodeBump")
        bump.location = (-20, -240)
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.008
        nt.links.new(coordinates, btex.inputs["Vector"])
        nt.links.new(btex.outputs["Color"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat
