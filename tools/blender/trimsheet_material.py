"""
Blender 4.2 科幻 Trim Sheet 材质构建与条带 UV 映射工具：
8 条横向无缝条带 (V 方向 [0..1] 均分 8 份，V=0 在图像底部)：
  0: Heavy Armor Seams & Rivets       (重型装甲缝隙与铆钉)
  1: Radiator Louvers & Grilles       (密集散热百叶窗)
  2: Warm Illuminated Habitat Windows (错落暖金舷窗)
  3: Pressure Seal Flange & Bolts     (压力密封法兰与螺栓)
  4: Industrial Yellow Caution Trim   (黄黑警示边与检修踏板)
  5: Pressurized Conduits & Clamps    (液压管线与管箍)
  6: Biosphere Civic Glass & Gold     (生态城蓝青玻璃与香槟腰线)
  7: Solar Array Cells & Busbars      (光伏太阳翼栅格)
"""
import bpy
import bmesh
import os
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
TRIM_DIR = os.path.join(SCRIPT_DIR, "cache", "trimsheet")


def _load_img(name, colorspace="sRGB"):
    path = os.path.join(TRIM_DIR, name)
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def make_trimsheet_material(name="SciFi_TrimSheet_Mat", emit_strength=1.55):
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (620, 0)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (260, 0)
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Base Color (sRGB)
    tex_alb = nodes.new("ShaderNodeTexImage")
    tex_alb.location = (-360, 320)
    tex_alb.image = _load_img("final_albedo.png", "sRGB")
    links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])

    # ORM (R=AO, G=Roughness, B=Metallic)
    tex_orm = nodes.new("ShaderNodeTexImage")
    tex_orm.location = (-360, 0)
    tex_orm.image = _load_img("final_orm.png", "Non-Color")
    sep = nodes.new("ShaderNodeSeparateColor")
    sep.location = (-40, 0)
    links.new(tex_orm.outputs["Color"], sep.inputs["Color"])
    links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    # glTF Occlusion node if supported by Blender glTF exporter
    try:
        gltf_ng = bpy.data.node_groups.get("glTF Material Output")
        if gltf_ng is None:
            gltf_ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
            gltf_ng.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
        gltf_out = nodes.new("ShaderNodeGroup")
        gltf_out.node_tree = gltf_ng
        gltf_out.location = (260, -240)
        links.new(sep.outputs["Red"], gltf_out.inputs["Occlusion"])
    except Exception:
        pass

    # Normal Map
    tex_nor = nodes.new("ShaderNodeTexImage")
    tex_nor.location = (-360, -300)
    tex_nor.image = _load_img("final_normal.png", "Non-Color")
    nrm_node = nodes.new("ShaderNodeNormalMap")
    nrm_node.location = (-40, -300)
    nrm_node.inputs["Strength"].default_value = 1.15
    links.new(tex_nor.outputs["Color"], nrm_node.inputs["Color"])
    links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

    # Emissive
    tex_emi = nodes.new("ShaderNodeTexImage")
    tex_emi.location = (-360, -560)
    tex_emi.image = _load_img("final_emissive.png", "sRGB")
    links.new(tex_emi.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = emit_strength

    return mat


def assign_strip_uv(bm, strip_idx=0, u_scale=0.18, v_repeat=1.0, v_margin=0.014):
    """Map all faces in bm onto horizontal Trim Sheet strip [0..7] with crisp triplanar U."""
    bm.faces.ensure_lookup_table()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv_layer = bm.loops.layers.uv.verify()

    v0 = strip_idx * 0.125 + v_margin
    v1 = (strip_idx + 1) * 0.125 - v_margin
    v_span = max(0.01, v1 - v0)

    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        # Pick primary tangent plane for U and local V
        vs = [l.vert.co for l in f.loops]
        if az >= ax and az >= ay:
            coords = [(p.x * u_scale, p.y * v_repeat) for p in vs]
        elif ax >= ay and ax >= az:
            coords = [(p.y * u_scale, p.z * v_repeat) for p in vs]
        else:
            coords = [(p.x * u_scale, p.z * v_repeat) for p in vs]

        min_v = min(c[1] for c in coords)
        max_v = max(c[1] for c in coords)
        dv = max(1e-5, max_v - min_v)
        for loop, (cu, cv) in zip(f.loops, coords):
            t = (cv - min_v) / dv
            loop[uv_layer].uv = (cu, v0 + t * v_span)


def merge_strip_bms(strip_bms, name, mat, parent=None, edge_split_deg=32):
    """
    Combine dict {strip_idx: (bm, u_scale)} into a single unified Mesh sharing one Trim Sheet material!
    """
    master = bmesh.new()
    master_uv = master.loops.layers.uv.verify()

    for strip_idx, (bm, u_scale) in strip_bms.items():
        if bm is None or len(bm.faces) == 0:
            if bm is not None:
                bm.free()
            continue
        assign_strip_uv(bm, strip_idx=strip_idx, u_scale=u_scale)
        src_uv = bm.loops.layers.uv.verify()
        vert_map = {}
        for v in bm.verts:
            vert_map[v] = master.verts.new(v.co)
        for f in bm.faces:
            nf = master.faces.new(tuple(vert_map[v] for v in f.verts))
            for src_l, dst_l in zip(f.loops, nf.loops):
                dst_l[master_uv].uv = src_l[src_uv].uv
        bm.free()

    master.faces.ensure_lookup_table()
    bmesh.ops.recalc_face_normals(master, faces=master.faces)
    mesh = bpy.data.meshes.new(name)
    master.to_mesh(mesh)
    master.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    obj.data.materials.append(mat)

    if edge_split_deg and edge_split_deg > 0:
        import math
        es = obj.modifiers.new(name="EdgeSplitTrim", type="EDGE_SPLIT")
        es.split_angle = math.radians(edge_split_deg)
        es.use_edge_angle = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=es.name)
    return obj
