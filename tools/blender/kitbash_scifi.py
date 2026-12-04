"""
Blender 4.2+ 参数化科幻硬表面构件库 & Geometry Nodes 程序化装甲生成器 (kitbash_scifi.py)
供 build_megastructures.py / build_colony_fleet.py / build_starship_explorer.py 共享调用：
1) 统一材质、平滑着色、三平面盒子投影 UV 与角度限位倒角器
2) 参数化高频科幻组件（波纹加压廊桥、三脚馈源射电碟阵、太阳能百叶翼、标准集装箱模块、球罐管簇）
3) Blender 4.2 Geometry Nodes 程序化科幻装甲细节节点组（自动切分并沿法线随机厚度挤出凹凸护板+重映射UV）
4) 原生 Draco 高压缩比 glTF/GLB 导出流水线（含多余重复顶点焊接清理）
"""
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Euler, Vector


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.45, roughness=0.42, emission=None, strength=2.0, clay=False):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if clay:
        bsdf.inputs["Base Color"].default_value = (0.58, 0.59, 0.61, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.05
        bsdf.inputs["Roughness"].default_value = 0.62
        return mat
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def apply_bevel(obj, width=0.020, segments=1):
    bpy.context.view_layer.objects.active = obj
    if obj.type == 'MESH':
        for p in obj.data.polygons:
            p.use_smooth = True
        bev = obj.modifiers.new(name="Bevel", type='BEVEL')
        bev.width = width
        bev.segments = segments
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(32)
        bev.harden_normals = True
        bpy.ops.object.modifier_apply(modifier=bev.name)


def project_triplanar_uv(mesh_or_obj, uv_scale=0.35):
    mesh = mesh_or_obj.data if hasattr(mesh_or_obj, "data") else mesh_or_obj
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    bm.faces.ensure_lookup_table()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * uv_scale, co.y * uv_scale)
            elif ax >= ay and ax >= az:
                loop[uv_layer].uv = (co.y * uv_scale, co.z * uv_scale)
            else:
                loop[uv_layer].uv = (co.x * uv_scale, co.z * uv_scale)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True


def add_box_bm(bm, center, size, rot_euler=(0, 0, 0)):
    mat = Matrix.Translation(center) @ Euler(rot_euler, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)


def add_cyl_bm(bm, center, r1, r2, depth, segs=16, rot_euler=(0, 0, 0)):
    mat = Matrix.Translation(center) @ Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth, matrix=mat)


def add_sphere_bm(bm, center, radius, u_segs=14, v_segs=10):
    mat = Matrix.Translation(center)
    bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=radius, matrix=mat)


def add_strut_bm(bm, p0, p1, thickness=0.08):
    v0, v1 = Vector(p0), Vector(p1)
    diff = v1 - v0
    if diff.length < 1e-4:
        return
    mid = (v0 + v1) * 0.5
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    mat = Matrix.Translation(mid) @ quat.to_matrix().to_4x4() @ Matrix.Diagonal((thickness, thickness, diff.length, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)


def add_dish_bm(bm, center, radius, depth, rot_euler=(0, 0, 0), segs=20, rings=5):
    rot_m = Euler(rot_euler, 'XYZ').to_matrix()
    ctr = Vector(center)
    ring_verts = []
    for r_i in range(1, rings + 1):
        t = r_i / rings
        rad = radius * t
        z = (t * t) * depth
        row = []
        for s_i in range(segs):
            a = (s_i / segs) * math.tau
            p = ctr + rot_m @ Vector((math.cos(a) * rad, math.sin(a) * rad, z))
            row.append(bm.verts.new(p))
        ring_verts.append(row)
    apex = bm.verts.new(ctr)
    for s_i in range(segs):
        ns = (s_i + 1) % segs
        bm.faces.new((apex, ring_verts[0][s_i], ring_verts[0][ns]))
    for r_i in range(rings - 1):
        for s_i in range(segs):
            ns = (s_i + 1) % segs
            bm.faces.new((ring_verts[r_i][s_i], ring_verts[r_i + 1][s_i], ring_verts[r_i + 1][ns], ring_verts[r_i][ns]))


# =============================================================================
# 高频参数化科幻构件库 (Parametric Kitbash Primitives)
# =============================================================================

def add_corrugated_gangway(bm_truss, bm_hull, bm_slate, bm_glow, origin, length=1.95, width=0.52, height=0.40, rot_euler=(0, 0, 0), rings=4):
    """生成带金属波纹加强箍、外骨架脊梁与圆形对接气锁接口的加压廊桥。"""
    ctr = Vector(origin)
    rot_m = Euler(rot_euler, 'XYZ').to_matrix()
    add_box_bm(bm_truss, tuple(ctr), (width * 0.92, length, height * 0.92), rot_euler)
    add_box_bm(bm_hull, tuple(ctr + rot_m @ Vector((0, length * 0.12, height * 0.52))), (width * 1.06, length * 0.64, height * 0.28), rot_euler)
    for ri in range(rings):
        t = -0.35 + (ri / max(1, rings - 1)) * 0.72
        rp = ctr + rot_m @ Vector((0, length * t, 0))
        add_box_bm(bm_slate, tuple(rp), (width * 1.12, length * 0.06, height * 1.08), rot_euler)
    tip = ctr + rot_m @ Vector((0, -length * 0.52, 0))
    rz = rot_euler[2]
    add_cyl_bm(bm_slate, tuple(tip), width * 0.54, width * 0.46, 0.16, segs=14, rot_euler=(math.radians(90), 0, rz))
    if bm_glow is not None:
        add_cyl_bm(bm_glow, tuple(tip + rot_m @ Vector((0, -0.08, 0))), width * 0.30, width * 0.30, 0.04, segs=12, rot_euler=(math.radians(90), 0, rz))


def add_dish_array_unit(bm_hull, bm_truss, bm_glow, anchor, center, radius=2.0, depth=0.52, rot_euler=(0, 0, 0)):
    """生成带支撑臂、抛物面碟面与三脚馈源支架的高增益深空射电天线单元。"""
    c_v = Vector(center)
    add_strut_bm(bm_truss, anchor, center, thickness=0.14)
    add_dish_bm(bm_hull, center, radius, depth, rot_euler=rot_euler, segs=22)
    rot_m = Euler(rot_euler, 'XYZ').to_matrix()
    tip = c_v - rot_m @ Vector((0, 0, radius * 0.65))
    for k in range(3):
        a = k * (math.tau / 3.0)
        rim = c_v + rot_m @ Vector((math.cos(a) * radius * 0.72, math.sin(a) * radius * 0.72, depth * 0.45))
        add_strut_bm(bm_truss, tuple(rim), tuple(tip), thickness=0.04)
    if bm_glow is not None:
        add_box_bm(bm_glow, tuple(tip), (0.14, 0.14, 0.14))


def add_solar_louver_wing(bm_solar, bm_truss, bm_slate, root_pos, dir_vec, length=4.8, width=1.55, tilt_rad=0.31, span_dist=5.6):
    """生成带展开主轴桁架与外框架边框的精密太阳能/散热帆板翼。"""
    d_v = Vector(dir_vec).normalized()
    ang = math.atan2(d_v.y, d_v.x)
    add_strut_bm(bm_truss, tuple(Vector(root_pos)), tuple(Vector(root_pos) + d_v * (span_dist + length * 0.48)), thickness=0.13)
    p_mid = Vector(root_pos) + d_v * span_dist
    add_box_bm(bm_solar, tuple(p_mid), (length, width, 0.05), (tilt_rad, 0, ang))
    if bm_slate is not None:
        add_box_bm(bm_slate, tuple(p_mid + Vector((0, 0, 0.04))), (length + 0.12, 0.11, 0.08), (tilt_rad, 0, ang))


def add_container_module(bm_body, bm_truss, bm_trim, center, size=(0.96, 0.62, 0.52), trim_side=1):
    """生成带承重防撞框骨架与警告腰带的工业货柜模块。"""
    cx, cy, cz = center
    sx, sy, sz = size
    add_box_bm(bm_body, center, size)
    if bm_truss is not None:
        add_box_bm(bm_truss, center, (sx + 0.06, sy * 0.16, sz + 0.04))
    if bm_trim is not None and trim_side != 0:
        add_box_bm(bm_trim, (cx, cy + trim_side * (sy * 0.52), cz + 0.02), (sx * 0.72, 0.04, sz * 0.26))


def add_pressurized_tank_cluster(bm_hull, bm_slate, bm_gold, bm_truss, origin, offsets):
    """生成带赤道稳固加强箍、金箔隔热腰带与底部联通管网的压力球罐群。"""
    o_v = Vector(origin)
    for sp_off in offsets:
        sp_p = o_v + Vector(sp_off)
        add_sphere_bm(bm_hull, tuple(sp_p), 0.70, u_segs=14, v_segs=10)
        add_cyl_bm(bm_slate, tuple(sp_p), 0.74, 0.74, 0.14, segs=14)
        if bm_gold is not None:
            add_cyl_bm(bm_gold, tuple(sp_p), 0.76, 0.76, 0.06, segs=14)
        if bm_truss is not None:
            add_strut_bm(bm_truss, tuple(o_v), tuple(sp_p), thickness=0.10)


# =============================================================================
# Blender 4.2 Geometry Nodes 程序化硬表面装甲生成引擎
# =============================================================================

def _get_or_create_greeble_nodegroup(name="AtlasScifiPanelGreeble", subdiv=0, extrude_min=0.015, extrude_max=0.065, prob=0.45, seed=42):
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    ng = bpy.data.node_groups.new(name=name, type='GeometryNodeTree')
    ng.interface.new_socket(name="Geometry", in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket(name="Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry')

    n_in = ng.nodes.new('NodeGroupInput')
    n_out = ng.nodes.new('NodeGroupOutput')
    last_geo = n_in.outputs['Geometry']

    if subdiv > 0:
        n_sub = ng.nodes.new('GeometryNodeSubdivideMesh')
        n_sub.inputs['Level'].default_value = subdiv
        ng.links.new(last_geo, n_sub.inputs['Mesh'])
        last_geo = n_sub.outputs['Mesh']

    # 随机Bool选择器 -> 仅对指定比例的网格面按随机法向偏移挤出（Individual 独立装甲凸起）
    n_sel = ng.nodes.new('FunctionNodeRandomValue')
    n_sel.data_type = 'BOOLEAN'
    n_sel.inputs['Probability'].default_value = prob
    n_sel.inputs['Seed'].default_value = seed

    n_h = ng.nodes.new('FunctionNodeRandomValue')
    n_h.data_type = 'FLOAT'
    n_h.inputs['Min'].default_value = extrude_min
    n_h.inputs['Max'].default_value = extrude_max
    n_h.inputs['Seed'].default_value = seed + 17

    n_ext = ng.nodes.new('GeometryNodeExtrudeMesh')
    n_ext.mode = 'FACES'
    n_ext.inputs['Individual'].default_value = True

    ng.links.new(last_geo, n_ext.inputs['Mesh'])
    ng.links.new(n_sel.outputs['Value'], n_ext.inputs['Selection'])
    ng.links.new(n_h.outputs['Value'], n_ext.inputs['Offset Scale'])
    ng.links.new(n_ext.outputs['Mesh'], n_out.inputs['Geometry'])
    return ng


def apply_scifi_greeble_geonodes(obj, subdiv=0, extrude_min=0.015, extrude_max=0.065, prob=0.45, seed=42, uv_scale=0.35):
    """对目标网格应用 Blender 4.2 Geometry Nodes 程序化凸起/嵌板细节，并重算三平面 UV。"""
    if obj.type != 'MESH' or len(obj.data.polygons) == 0:
        return obj
    ng = _get_or_create_greeble_nodegroup(
        name=f"AtlasGreeble_{subdiv}_{seed}_{int(prob*100)}",
        subdiv=subdiv,
        extrude_min=extrude_min,
        extrude_max=extrude_max,
        prob=prob,
        seed=seed,
    )
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new(name="ScifiGreebleGN", type='NODES')
    mod.node_group = ng
    bpy.ops.object.modifier_apply(modifier=mod.name)
    project_triplanar_uv(obj, uv_scale=uv_scale)
    return obj


def finish_bm(bm, name, mat, parent=None, bevel_width=0.0, uv_scale=0.35, greeble_opts=None):
    bm.faces.ensure_lookup_table()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    project_triplanar_uv(mesh, uv_scale=uv_scale)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    obj.data.materials.append(mat)
    if greeble_opts:
        apply_scifi_greeble_geonodes(obj, uv_scale=uv_scale, **greeble_opts)
    if bevel_width > 0:
        apply_bevel(obj, width=bevel_width)
    return obj


def export_glb(out_glb, draco=True, weld_dist=0.0005, image_format="AUTO"):
    """清理重复微顶点并使用 Blender 4.2 原生 Draco 压缩导出紧凑 GLB。"""
    if weld_dist > 0:
        for obj in bpy.context.scene.collection.objects:
            if obj.type == 'MESH' and len(obj.data.vertices) > 0:
                bm = bmesh.new()
                bm.from_mesh(obj.data)
                bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld_dist)
                bm.to_mesh(obj.data)
                bm.free()

    os.makedirs(os.path.dirname(os.path.abspath(out_glb)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(out_glb),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
        export_image_format=image_format,
        export_image_quality=85,
        export_normals=True,
        export_draco_mesh_compression_enable=draco,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    return os.path.getsize(out_glb)
