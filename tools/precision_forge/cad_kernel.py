"""
PrecisionForge - L2-A 纯代码精密几何内核 (CAD B-Rep / 自适应解析曲面)
优先使用 build123d (Open CASCADE B-Rep 内核) 生成零破面水密网格；
若当前 Python 环境未安装 build123d，自动回退至基于弦高误差(Chordal Error)控制的解析曲面生成器，
确保零外部依赖即可跑通高精度水密网格导出。
"""
import importlib.util
import math
import os


def has_build123d() -> bool:
    return importlib.util.find_spec("build123d") is not None


def adaptive_segments(radius: float, chordal_error: float, angular_tol_deg: float, min_seg: int = 24, max_seg: int = 256) -> int:
    """根据最大弦高误差 e = R * (1 - cos(dtheta/2)) 与角度公差计算自适应分段数。"""
    ratio = max(1e-6, min(0.5, chordal_error / max(radius, 1e-4)))
    dtheta_chord = 2.0 * math.acos(max(-1.0, min(1.0, 1.0 - ratio)))
    dtheta_ang = math.radians(max(0.5, angular_tol_deg))
    dtheta = min(dtheta_chord, dtheta_ang)
    n = int(math.ceil(2.0 * math.pi / max(dtheta, 1e-3)))
    return max(min_seg, min(max_seg, n))


def _write_obj(filepath: str, vertices: list, faces: list, obj_name: str):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(f"# PrecisionForge Watertight Analytical Mesh: {obj_name}\n")
        f.write(f"o {obj_name}\n")
        for vx, vy, vz in vertices:
            f.write(f"v {vx:.6f} {vy:.6f} {vz:.6f}\n")
        for face in faces:
            idx_str = " ".join(str(i + 1) for i in face)
            f.write(f"f {idx_str}\n")


def _generate_flange_analytical(cfg: dict, tol: dict, out_path: str):
    """生成带精确圆角倒角与圆周轮廓的密封法兰环（B-Rep 回退解析实现）。"""
    r_out = cfg["outer_radius"]
    r_in = cfg["inner_radius"]
    h = cfg["thickness"]
    z0 = cfg.get("z_offset", 0.0)
    chamfer = min(0.006, h * 0.15, (r_out - r_in) * 0.1)

    seg = adaptive_segments(r_out, tol["chordal_error"], tol["angular_tolerance_deg"])
    # 截面轮廓点 (r, z)，逆时针闭合形成水密旋转体
    profile = [
        (r_in + chamfer, z0),
        (r_out - chamfer, z0),
        (r_out, z0 + chamfer),
        (r_out, z0 + h - chamfer),
        (r_out - chamfer, z0 + h),
        (r_in + chamfer, z0 + h),
        (r_in, z0 + h - chamfer),
        (r_in, z0 + chamfer),
    ]
    p_len = len(profile)
    vertices = []
    for i in range(seg):
        ang = 2.0 * math.pi * i / seg
        ca, sa = math.cos(ang), math.sin(ang)
        for r, z in profile:
            vertices.append((r * ca, r * sa, z))

    faces = []
    for i in range(seg):
        ni = (i + 1) % seg
        b0 = i * p_len
        b1 = ni * p_len
        for j in range(p_len):
            nj = (j + 1) % p_len
            faces.append((b0 + j, b1 + j, b1 + nj, b0 + nj))

    _write_obj(out_path, vertices, faces, "flange_ring")
    return {"engine_used": "analytical_fallback", "segments": seg, "vertices": len(vertices), "faces": len(faces)}


def _generate_nozzle_analytical(cfg: dict, tol: dict, out_path: str):
    """生成拉瓦尔(De Laval)曲线高精度矢量喷管双壁水密壳体。"""
    r_throat = cfg["throat_radius"]
    r_exit = cfg["exit_radius"]
    length = cfg["length"]
    wall = cfg["wall_thickness"]
    z0 = cfg.get("z_offset", 0.0)

    seg_u = adaptive_segments(r_exit, tol["chordal_error"], tol["angular_tolerance_deg"])
    seg_v = max(24, int(round(length / max(0.01, tol["chordal_error"] * 30))))
    seg_v = min(96, seg_v)

    # 构造内外壁闭合截面轮廓
    profile = []
    # 外壁：从 z0 到 z0 + length
    for k in range(seg_v + 1):
        t = k / seg_v
        z = z0 + t * length
        # 抛物线+余弦喉部收缩扩张曲线
        r_in_t = r_throat + (r_exit - r_throat) * (0.5 - 0.5 * math.cos(math.pi * (t ** 0.85)))
        profile.append((r_in_t + wall, z))
    # 内壁：从 z0 + length 回到 z0
    for k in range(seg_v, -1, -1):
        t = k / seg_v
        z = z0 + t * length
        r_in_t = r_throat + (r_exit - r_throat) * (0.5 - 0.5 * math.cos(math.pi * (t ** 0.85)))
        profile.append((r_in_t, z))

    p_len = len(profile)
    vertices = []
    for i in range(seg_u):
        ang = 2.0 * math.pi * i / seg_u
        ca, sa = math.cos(ang), math.sin(ang)
        for r, z in profile:
            vertices.append((r * ca, r * sa, z))

    faces = []
    for i in range(seg_u):
        ni = (i + 1) % seg_u
        b0 = i * p_len
        b1 = ni * p_len
        for j in range(p_len):
            nj = (j + 1) % p_len
            faces.append((b0 + j, b1 + j, b1 + nj, b0 + nj))

    _write_obj(out_path, vertices, faces, "nozzle_bell")
    return {"engine_used": "analytical_fallback", "segments": f"{seg_u}x{seg_v}", "vertices": len(vertices), "faces": len(faces)}


def _generate_with_build123d(part_name: str, cfg: dict, tol: dict, out_path: str):
    """若环境安装了 build123d，执行真正 Open CASCADE B-Rep 布尔开孔与倒角。"""
    import build123d as bd  # type: ignore

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if part_name == "flange_ring":
        r_out = cfg["outer_radius"]
        r_in = cfg["inner_radius"]
        h = cfg["thickness"]
        z0 = cfg.get("z_offset", 0.0)
        b_cnt = cfg.get("bolt_count", 12)
        b_rad = cfg.get("bolt_radius", 0.018)
        b_cr = cfg.get("bolt_circle_radius", (r_out + r_in) * 0.5)

        with bd.BuildPart() as part:
            bd.Cylinder(radius=r_out, height=h, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
            bd.Cylinder(radius=r_in, height=h, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN), mode=bd.Mode.SUBTRACT)
            with bd.PolarLocations(radius=b_cr, count=b_cnt):
                bd.Cylinder(radius=b_rad, height=h, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN), mode=bd.Mode.SUBTRACT)
            bd.chamfer(part.edges(), length=min(0.004, h * 0.1))
            sol = part.part.moved(bd.Location((0, 0, z0)))
        bd.export_stl(sol, out_path, tolerance=tol["chordal_error"], angular_tolerance=tol["angular_tolerance_deg"])
        return {"engine_used": "build123d_occt", "file": out_path}

    return None


def build_cad_parts(spec: dict, work_dir: str) -> dict:
    """构建所有声明为 cad_brep 的部件，返回输出文件路径与元数据。"""
    tol = spec["tolerances"]
    results = {}
    use_occt = has_build123d()

    for name, cfg in spec["parts"].items():
        if cfg.get("engine") != "cad_brep":
            continue
        if use_occt and name == "flange_ring":
            out_stl = os.path.join(work_dir, f"{name}.stl")
            meta = _generate_with_build123d(name, cfg, tol, out_stl)
            if meta is not None:
                results[name] = {"path": out_stl, **meta}
                continue

        out_obj = os.path.join(work_dir, f"{name}.obj")
        if name == "flange_ring":
            meta = _generate_flange_analytical(cfg, tol, out_obj)
        elif name == "nozzle_bell":
            meta = _generate_nozzle_analytical(cfg, tol, out_obj)
        else:
            raise ValueError(f"Unsupported analytical CAD part: {name}")
        results[name] = {"path": out_obj, **meta}

    return results
