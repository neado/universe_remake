"""
Blender 4.2 High-to-Low Cycles Trim Sheet 烘焙管线
在 2m x 2m ([-1,1] x [-1,1]) 空间内构建 8 条横向无缝高模科幻硬表面条带，
利用 Cycles Selected-to-Active 烘焙 2048x2048：
  - trim_albedo.png
  - trim_normal.png
  - trim_roughness.png
  - trim_metallic.png
  - trim_ao.png
  - trim_emissive.png
输出目录：tools/blender/cache/trimsheet/
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(SCRIPT_DIR, "cache", "trimsheet")
PBR_DIR = os.path.join(SCRIPT_DIR, "cache", "pbr")
os.makedirs(OUT_DIR, exist_ok=True)

RES = 2048


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for dev_type in ("OPTIX", "CUDA"):
            prefs.compute_device_type = dev_type
            prefs.get_devices()
            gpu_devs = [d for d in prefs.devices if d.type == dev_type]
            if gpu_devs:
                for d in prefs.devices:
                    d.use = (d.type == dev_type)
                scene.cycles.device = "GPU"
                print(f"[CYCLES] Enabled GPU {dev_type}: {[d.name for d in gpu_devs]}")
                break
    except Exception as e:
        print(f"[CYCLES WARN] GPU fallback to CPU: {e}")
    scene.cycles.samples = 8
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = False
    scene.cycles.bake_type = "NORMAL"
    scene.render.bake.use_selected_to_active = True
    scene.render.bake.cage_extrusion = 0.28
    scene.render.bake.max_ray_distance = 0.45
    scene.render.bake.margin = 4
    return scene


def make_bake_mat(name, color, metallic=0.8, roughness=0.35, emission=(0, 0, 0), emit_str=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit_str > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str

    # Subtle micro-detail noise into roughness so surfaces never look flat plastic
    tex_coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 48.0
    noise.inputs["Detail"].default_value = 6.0
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (max(0.05, roughness - 0.12),) * 3 + (1.0,)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (min(0.95, roughness + 0.14),) * 3 + (1.0,)
    links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
    return mat


def add_tapered_plate(bm, cx, cy, z0, sx, sy, h, inset=0.008):
    """Beveled/tapered plate so orthographic normal baking captures crisp slopes."""
    hx, hy = sx * 0.5, sy * 0.5
    ix, iy = max(0.001, hx - inset), max(0.001, hy - inset)
    b = [
        bm.verts.new((cx - hx, cy - hy, z0)),
        bm.verts.new((cx + hx, cy - hy, z0)),
        bm.verts.new((cx + hx, cy + hy, z0)),
        bm.verts.new((cx - hx, cy + hy, z0)),
    ]
    t = [
        bm.verts.new((cx - ix, cy - iy, z0 + h)),
        bm.verts.new((cx + ix, cy - iy, z0 + h)),
        bm.verts.new((cx + ix, cy + iy, z0 + h)),
        bm.verts.new((cx - ix, cy + iy, z0 + h)),
    ]
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((b[i], b[ni], t[ni], t[i]))
    bm.faces.new(tuple(t))


def add_cylinder_z(bm, cx, cy, z0, r, h, segs=12):
    b = [bm.verts.new((cx + r * math.cos(i * math.tau / segs), cy + r * math.sin(i * math.tau / segs), z0)) for i in range(segs)]
    t = [bm.verts.new((cx + (r * 0.78) * math.cos(i * math.tau / segs), cy + (r * 0.78) * math.sin(i * math.tau / segs), z0 + h)) for i in range(segs)]
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((b[i], b[ni], t[ni], t[i]))
    bm.faces.new(tuple(t))


def add_pipe_x(bm, x0, x1, cy, cz, r, segs=10):
    r0 = [bm.verts.new((x0, cy + r * math.cos(i * math.tau / segs), cz + r * math.sin(i * math.tau / segs))) for i in range(segs)]
    r1 = [bm.verts.new((x1, cy + r * math.cos(i * math.tau / segs), cz + r * math.sin(i * math.tau / segs))) for i in range(segs)]
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((r0[i], r1[i], r1[ni], r0[ni]))


def build_highpoly_strips():
    mats = {
        "Dark": make_bake_mat("TS_Dark", (0.07, 0.09, 0.12), metallic=0.82, roughness=0.40),
        "Armor": make_bake_mat("TS_Armor", (0.24, 0.28, 0.34), metallic=0.88, roughness=0.32),
        "Ceramic": make_bake_mat("TS_Ceramic", (0.68, 0.72, 0.76), metallic=0.35, roughness=0.28),
        "Gold": make_bake_mat("TS_Gold", (0.82, 0.64, 0.26), metallic=0.88, roughness=0.26),
        "Yellow": make_bake_mat("TS_Yellow", (0.90, 0.66, 0.08), metallic=0.40, roughness=0.36),
        "Glass": make_bake_mat("TS_Glass", (0.14, 0.36, 0.48), metallic=0.20, roughness=0.08),
        "Solar": make_bake_mat("TS_Solar", (0.06, 0.14, 0.32), metallic=0.65, roughness=0.14),
        "WarmLit": make_bake_mat("TS_WarmLit", (1.0, 0.74, 0.34), metallic=0.05, roughness=0.22, emission=(1.0, 0.72, 0.32), emit_str=2.0),
        "CyanLit": make_bake_mat("TS_CyanLit", (0.42, 0.86, 1.0), metallic=0.05, roughness=0.20, emission=(0.42, 0.88, 1.0), emit_str=2.0),
    }
    bms = {k: bmesh.new() for k in mats}

    # Base backing slab covering [-1.08, 1.08] so seamless U tiling has zero edge misses
    add_tapered_plate(bms["Dark"], 0.0, 0.0, -0.02, 2.24, 2.24, 0.022, inset=0.0)

    def strip_y(idx):
        return -1.0 + (idx + 0.5) * 0.25

    # Strip 0: Heavy Armor Seams & Countersunk Rivets
    y0 = strip_y(0)
    for px in (-0.75, -0.25, 0.25, 0.75, -1.25, 1.25):
        add_tapered_plate(bms["Armor"], px, y0, 0.002, 0.485, 0.22, 0.028, inset=0.014)
        add_tapered_plate(bms["Ceramic"], px, y0, 0.028, 0.40, 0.11, 0.012, inset=0.010)
        for rx in (-0.19, 0.0, 0.19):
            for ry in (-0.082, 0.082):
                add_cylinder_z(bms["Gold"], px + rx, y0 + ry, 0.028, 0.011, 0.009, 10)

    # Strip 1: Angled Radiator Louvers & Grilles
    y1 = strip_y(1)
    add_tapered_plate(bms["Armor"], 0.0, y1 - 0.105, 0.002, 2.24, 0.032, 0.026, inset=0.006)
    add_tapered_plate(bms["Armor"], 0.0, y1 + 0.105, 0.002, 2.24, 0.032, 0.026, inset=0.006)
    for lx in [(-1.05 + i * 0.075) for i in range(29)]:
        add_tapered_plate(bms["Ceramic"], lx, y1, 0.004, 0.042, 0.175, 0.030, inset=0.010)

    # Strip 2: Warm Illuminated Habitat Windows & Mullion Frames
    y2 = strip_y(2)
    add_tapered_plate(bms["Armor"], 0.0, y2 - 0.105, 0.002, 2.24, 0.034, 0.028, inset=0.007)
    add_tapered_plate(bms["Armor"], 0.0, y2 + 0.105, 0.002, 2.24, 0.034, 0.028, inset=0.007)
    for col in range(16):
        wx = -0.9375 + col * 0.125
        add_tapered_plate(bms["Armor"], wx - 0.0625, y2, 0.002, 0.026, 0.185, 0.026, inset=0.005)
        for row, ry in enumerate((-0.052, 0.0, 0.052)):
            lit = ((col * 3 + row) % 7 != 0)
            key = "WarmLit" if lit else "Dark"
            add_tapered_plate(bms[key], wx, y2 + ry, 0.006, 0.088, 0.034, 0.010, inset=0.003)

    # Strip 3: Pressure Seal Flange & Bolt Rail
    y3 = strip_y(3)
    add_tapered_plate(bms["Ceramic"], 0.0, y3, 0.002, 2.24, 0.19, 0.024, inset=0.010)
    add_tapered_plate(bms["Armor"], 0.0, y3, 0.024, 2.24, 0.09, 0.018, inset=0.012)
    for bi in range(24):
        bx = -0.958 + bi * (2.0 / 24.0)
        add_cylinder_z(bms["Gold"], bx, y3 - 0.070, 0.024, 0.013, 0.012, 8)
        add_cylinder_z(bms["Gold"], bx, y3 + 0.070, 0.024, 0.013, 0.012, 8)
        if bi % 4 == 0:
            add_tapered_plate(bms["CyanLit"], bx, y3, 0.040, 0.034, 0.018, 0.008, inset=0.003)

    # Strip 4: Industrial Yellow Caution Trim & Walkway Tread
    y4 = strip_y(4)
    add_tapered_plate(bms["Armor"], 0.0, y4, 0.002, 2.24, 0.14, 0.016, inset=0.005)
    for sx in [(-1.0 + i * 0.125) for i in range(18)]:
        add_tapered_plate(bms["Yellow"], sx, y4 - 0.095, 0.002, 0.078, 0.032, 0.014, inset=0.004)
        add_tapered_plate(bms["Yellow"], sx + 0.06, y4 + 0.095, 0.002, 0.078, 0.032, 0.014, inset=0.004)
        add_tapered_plate(bms["Ceramic"], sx, y4, 0.016, 0.052, 0.095, 0.008, inset=0.004)

    # Strip 5: Pressurized Conduits & Pipe Clamps
    y5 = strip_y(5)
    for dy, r, matk in ((-0.068, 0.020, "Armor"), (-0.022, 0.024, "Ceramic"), (0.024, 0.018, "Armor"), (0.068, 0.022, "Ceramic")):
        add_pipe_x(bms[matk], -1.12, 1.12, y5 + dy, 0.022, r, 12)
    for cx in (-0.875, -0.625, -0.375, -0.125, 0.125, 0.375, 0.625, 0.875):
        add_tapered_plate(bms["Gold"], cx, y5, 0.002, 0.048, 0.21, 0.048, inset=0.008)

    # Strip 6: Biosphere Civic Facade (Reflective Glass + Champagne Spandrels)
    y6 = strip_y(6)
    for col in range(12):
        fx = -0.916 + col * (2.0 / 12.0)
        add_tapered_plate(bms["Glass"], fx, y6, 0.002, 0.145, 0.20, 0.012, inset=0.005)
        add_tapered_plate(bms["Gold"], fx, y6 - 0.062, 0.012, 0.165, 0.016, 0.010, inset=0.003)
        add_tapered_plate(bms["Gold"], fx, y6 + 0.062, 0.012, 0.165, 0.016, 0.010, inset=0.003)
        if col % 3 != 0:
            add_tapered_plate(bms["WarmLit"], fx, y6, 0.012, 0.075, 0.042, 0.006, inset=0.002)

    # Strip 7: Solar Array Cells & Silver Busbars
    y7 = strip_y(7)
    for col in range(16):
        sx = -0.9375 + col * 0.125
        for ry in (-0.056, 0.056):
            add_tapered_plate(bms["Solar"], sx, y7 + ry, 0.002, 0.112, 0.095, 0.012, inset=0.004)
            add_tapered_plate(bms["Ceramic"], sx, y7 + ry, 0.013, 0.112, 0.006, 0.003, inset=0.001)

    high_objs = []
    for k, bm in bms.items():
        mesh = bpy.data.meshes.new(f"High_{k}")
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(f"High_{k}", mesh)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(mats[k])
        high_objs.append(obj)
    return high_objs


def build_lowpoly_plane():
    bm = bmesh.new()
    v0 = bm.verts.new((-1.0, -1.0, 0.0))
    v1 = bm.verts.new((1.0, -1.0, 0.0))
    v2 = bm.verts.new((1.0, 1.0, 0.0))
    v3 = bm.verts.new((-1.0, 1.0, 0.0))
    f = bm.faces.new((v0, v1, v2, v3))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(f.loops, uvs):
        loop[uv_layer].uv = uv
    mesh = bpy.data.meshes.new("LowBakePlane")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("LowBakePlane", mesh)
    bpy.context.collection.objects.link(obj)

    mat = bpy.data.materials.new("LowBakeMat")
    mat.use_nodes = True
    obj.data.materials.append(mat)
    return obj, mat


def bake_pass(scene, high_objs, low_obj, mat, bake_type, pass_filter, filepath, colorspace="sRGB", samples=8):
    scene.cycles.samples = samples
    nodes = mat.node_tree.nodes
    for n in list(nodes):
        if n.type == "TEX_IMAGE":
            nodes.remove(n)
    img = bpy.data.images.new(os.path.basename(filepath), width=RES, height=RES, alpha=False, float_buffer=(bake_type == "NORMAL"))
    img.colorspace_settings.name = colorspace
    tex_node = nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    nodes.active = tex_node

    bpy.ops.object.select_all(action="DESELECT")
    for o in high_objs:
        o.select_set(True)
    low_obj.select_set(True)
    bpy.context.view_layer.objects.active = low_obj

    kwargs = {"type": bake_type}
    if pass_filter is not None:
        kwargs["pass_filter"] = pass_filter
    bpy.ops.object.bake(**kwargs)

    img.filepath_raw = filepath
    img.file_format = "PNG"
    img.save()
    print(f"[BAKED] {filepath}")


def main():
    scene = reset_scene()
    # World light for AO / Diffuse
    world = bpy.data.worlds.new("BakeWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs["Strength"].default_value = 1.0

    high_objs = build_highpoly_strips()
    low_obj, mat = build_lowpoly_plane()

    bake_pass(scene, high_objs, low_obj, mat, "NORMAL", None, os.path.join(OUT_DIR, "trim_normal.png"), colorspace="Non-Color", samples=4)
    bake_pass(scene, high_objs, low_obj, mat, "DIFFUSE", {"COLOR"}, os.path.join(OUT_DIR, "trim_albedo.png"), colorspace="sRGB", samples=4)
    bake_pass(scene, high_objs, low_obj, mat, "ROUGHNESS", None, os.path.join(OUT_DIR, "trim_roughness.png"), colorspace="Non-Color", samples=4)
    bake_pass(scene, high_objs, low_obj, mat, "AO", None, os.path.join(OUT_DIR, "trim_ao.png"), colorspace="Non-Color", samples=12)
    bake_pass(scene, high_objs, low_obj, mat, "EMIT", None, os.path.join(OUT_DIR, "trim_emissive.png"), colorspace="sRGB", samples=4)
    print("TRIMSHEET_BAKE_DONE")


if __name__ == "__main__":
    main()
