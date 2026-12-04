"""
PrecisionForge - 混合精度建模 CLI 编排器
串联: L1 Spec -> L2-A CAD精密内核 -> L2-B Blender Geometry Nodes/PBR/GLB -> L4 几何与防穿模质检
用法:
  python tools/precision_forge/forge.py build tools/precision_forge/specs/thruster_demo.json
  python tools/precision_forge/forge.py check assets/combat/port-dock-arm.glb
"""
import argparse
import json
import os
import subprocess
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from cad_kernel import build_cad_parts, has_build123d


def find_blender() -> str:
    candidates = [
        os.environ.get("BLENDER_BIN"),
        r"D:\Apps\Blender\5.2.1\blender.exe",
        r"D:\Tools\blender\blender.exe",
        r"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe",
        r"C:\Program Files\Blender Foundation\Blender 4.2\blender.exe",
        r"C:\Program Files\Blender Foundation\Blender 4.3\blender.exe",
        "blender",
    ]
    for bin_path in candidates:
        if not bin_path:
            continue
        if bin_path == "blender" or os.path.exists(bin_path):
            return bin_path
    raise FileNotFoundError("Blender executable not found. Set BLENDER_BIN.")


def run_blender(script_name: str, args: list, log_file: str):
    blender = find_blender()
    script_path = os.path.join(SCRIPT_DIR, script_name)
    cmd = [blender, "--background", "--python", script_path, "--", *args]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    os.makedirs(os.path.dirname(log_file), exist_ok=True)
    with open(log_file, "w", encoding="utf-8") as f:
        f.write(f"CMD: {' '.join(cmd)}\nEXIT: {res.returncode}\n\n--- STDOUT ---\n{res.stdout}\n\n--- STDERR ---\n{res.stderr}\n")
    if res.returncode != 0:
        tail = "\n".join((res.stdout + "\n" + res.stderr).splitlines()[-25:])
        raise RuntimeError(f"{script_name} failed (exit {res.returncode}). Log: {log_file}\n{tail}")
    return res.stdout


def cmd_build(spec_path: str):
    spec_abs = os.path.abspath(spec_path)
    with open(spec_abs, "r", encoding="utf-8") as f:
        spec = json.load(f)

    out_glb = os.path.abspath(spec["output_glb"])
    report_json = os.path.abspath(spec["report_json"])
    work_dir = os.path.join(os.path.dirname(out_glb), "_work")
    os.makedirs(work_dir, exist_ok=True)

    # 1. L2-A 纯代码精密内核
    cad_manifest = build_cad_parts(spec, work_dir)
    cad_manifest_path = os.path.join(work_dir, "cad_manifest.json")
    with open(cad_manifest_path, "w", encoding="utf-8") as f:
        json.dump(cad_manifest, f, indent=2, ensure_ascii=False)

    # 2. L2-B Blender 4.2 Geometry Nodes + PBR + GLB 导出
    run_blender(
        "blender_bridge.py",
        [spec_abs, cad_manifest_path],
        os.path.join(work_dir, "blender_bridge.log"),
    )

    # 3. L4 自动化几何与防穿模质检
    run_blender(
        "precision_inspector.py",
        [out_glb, report_json, spec_abs],
        os.path.join(work_dir, "precision_inspector.log"),
    )

    with open(report_json, "r", encoding="utf-8") as f:
        report = json.load(f)

    compact = {
        "name": spec["name"],
        "build123d_available": has_build123d(),
        "cad_parts": {k: v["engine_used"] for k, v in cad_manifest.items()},
        "verdict": report["verdict"],
        "summary": report["summary"],
        "output_glb": out_glb,
        "report_json": report_json,
    }
    print(json.dumps(compact, indent=2, ensure_ascii=False))


def cmd_check(glb_path: str, out_json: str = None):
    glb_abs = os.path.abspath(glb_path)
    if not out_json:
        out_json = os.path.join(os.path.dirname(glb_abs), f"{os.path.splitext(os.path.basename(glb_abs))[0]}_inspect.json")
    log_file = os.path.join(os.path.dirname(out_json), "_inspect.log")
    run_blender("precision_inspector.py", [glb_abs, out_json], log_file)
    with open(out_json, "r", encoding="utf-8") as f:
        print(f.read())


def main():
    parser = argparse.ArgumentParser(description="PrecisionForge Hybrid High-Precision Modeling CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_build = sub.add_parser("build", help="Build GLB from JSON spec and run precision inspection")
    p_build.add_argument("spec", help="Path to spec JSON")

    p_check = sub.add_parser("check", help="Run precision inspection on an existing GLB")
    p_check.add_argument("glb", help="Path to GLB file")
    p_check.add_argument("--out", help="Output report JSON path", default=None)

    args = parser.parse_args()
    if args.cmd == "build":
        cmd_build(args.spec)
    elif args.cmd == "check":
        cmd_check(args.glb, args.out)


if __name__ == "__main__":
    main()
