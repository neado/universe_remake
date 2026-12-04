import math
import os
import sys
import numpy as np
import bpy
import bmesh


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def create_asteroid_mesh(name, seed, scale_vec, loc_x):
    rng = np.random.default_rng(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)

    # 3 个随机撞击坑中心
    craters = []
    for _ in range(3):
        v = rng.normal(size=3)
        v /= max(np.linalg.norm(v), 1e-6)
        craters.append((v, rng.uniform(0.32, 0.56), rng.uniform(0.14, 0.28)))

    # 3 个随机劈裂面方向
    planes = []
    for _ in range(4):
        v = rng.normal(size=3)
        v /= max(np.linalg.norm(v), 1e-6)
        planes.append((v, rng.uniform(0.68, 0.88)))

    # 随机正弦叠加构造非规则岩块置换
    freqs = rng.uniform(1.8, 5.2, size=(5, 3))
    phases = rng.uniform(0.0, math.tau, size=5)
    amps = rng.uniform(0.06, 0.16, size=5)

    for vert in bm.verts:
        p = np.array([vert.co.x, vert.co.y, vert.co.z], dtype=np.float64)
        n = p / max(np.linalg.norm(p), 1e-6)

        disp = 1.0
        for k in range(5):
            disp += amps[k] * math.sin(float(np.dot(n, freqs[k])) + float(phases[k]))

        for c_dir, c_rad, c_depth in craters:
            d = float(np.linalg.norm(n - c_dir))
            if d < c_rad:
                t = d / c_rad
                # 坑底凹陷 + 坑缘微凸起
                if t < 0.78:
                    disp -= c_depth * (1.0 - (t / 0.78) ** 2)
                else:
                    disp += c_depth * 0.25 * (1.0 - abs(t - 0.88) / 0.12)

        p = n * max(0.45, disp)
        for p_dir, p_limit in planes:
            proj = float(np.dot(p, p_dir))
            if proj > p_limit:
                p -= p_dir * (proj - p_limit) * 0.65

        vert.co.x = p[0] * scale_vec[0]
        vert.co.y = p[1] * scale_vec[1]
        vert.co.z = p[2] * scale_vec[2]

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = (loc_x, 0.0, 0.0)
    bpy.context.collection.objects.link(obj)
    return obj


def make_rock_material(name, base_rgb, metallic=0.14, roughness=0.78):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*base_rgb, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    return mat


def build_asteroid_pack(out_path):
    clear_scene()
    variants = [
        ('Asteroid_Silicate', 11, (1.18, 0.84, 0.92), -4.5, (0.48, 0.43, 0.38), 0.12, 0.82),
        ('Asteroid_Metallic', 23, (0.92, 1.25, 0.78), -1.5, (0.42, 0.45, 0.49), 0.45, 0.48),
        ('Asteroid_Basalt', 37, (1.32, 0.72, 1.04), 1.5, (0.29, 0.27, 0.26), 0.16, 0.86),
        ('Asteroid_IceRock', 53, (0.88, 0.96, 1.22), 4.5, (0.54, 0.62, 0.71), 0.18, 0.56),
    ]

    for name, seed, scale_vec, loc_x, rgb, metal, rough in variants:
        obj = create_asteroid_mesh(name, seed, scale_vec, loc_x)
        mat = make_rock_material(f'{name}_Mat', rgb, metal, rough)
        obj.data.materials.append(mat)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_materials='EXPORT',
        export_apply=True,
    )
    print(f'[build_asteroid_pack] Exported {out_path} ({os.path.getsize(out_path)} bytes)')


if __name__ == '__main__':
    argv = sys.argv
    out = argv[argv.index('--') + 1] if '--' in argv else os.path.abspath('assets/solar/asteroid-pack.glb')
    build_asteroid_pack(out)
