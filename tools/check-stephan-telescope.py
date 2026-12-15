"""Check native sky-layer images of Stephan's Quintet. See docs/STEPHAN_TELESCOPE.md."""
import argparse
import gzip
import json
from itertools import combinations
from math import radians, tan
from pathlib import Path

import numpy as np
from PIL import Image

# Projected UV centres: foreground, central pair, southern and northern members.
OLD = [(-0.28, 0.18), (0.06, 0.12), (0.16, -0.06), (-0.08, -0.26), (0.34, 0.26)]
NEW = [(-0.45, 0.19), (0.06, 0.015), (0.21, -0.13), (-0.12, -0.56), (0.30, 0.46)]
CONTROLS = ("m31", "m104", "m13", "3c273", "m16", "m51", "cartwheel",
            "m87", "cena", "m33-isolated", "lmc", "m57", "m1")


def read(folder, name, fov=15):
    with Image.open(folder / f"layer-obs-{name}-{fov}.png") as image:
        if image.size != (1200, 820):
            raise ValueError(f"{image.filename}: expected 1200 x 820")
        return np.asarray(image.convert("RGBA"))


def measure(frame, radius, centres):
    # Sample each nucleus and the darkest point on each segment connecting two nuclei.
    xy = [600, 410] + np.array(centres) * [radius, -radius]

    def luma(points):
        x, y = points.astype(int).T
        return frame[y, x, :3] @ [0.2126, 0.7152, 0.0722]

    cores = luma(xy)
    dips = {}
    for i, j in combinations(range(5), 2):
        line = luma(np.linspace(xy[i], xy[j], 101))
        dips[i, j] = float(line.min() / max(1, min(cores[i], cores[j])))
    return dict(cores=cores.round(1).tolist(), central_ratio=round(dips[1, 2], 4),
                worst_ratio=round(max(dips.values()), 4))


def in_disk(x, y, fov, view, target):
    # Trace changed pixels to each sky plane; the two equal-size objects share the field.
    def unit(v):
        return v / np.linalg.norm(v)

    directions = {"m33": np.array([-0.34, -0.46, 0.82]), "stephan": np.array([-0.16, -0.58, 0.80])}
    forward = unit(directions[view])
    normal = unit(directions[target])
    right = unit(np.cross(forward, [0, 1, 0]))
    up = np.cross(right, forward)
    focal = 410 / tan(radians(fov / 2))
    rays = forward * focal + np.outer(x - 599.5, right) + np.outer(409.5 - y, up)
    hits = rays / (rays @ normal)[:, None]
    return np.linalg.norm(hits - normal, axis=1) <= 1850 / 22000


def linear(folder, name, fov, stage):
    path = folder / f"layer-obs-{name}-{fov}-{stage}.f32.gz"
    with gzip.open(path, "rb") as data:
        pixels = np.frombuffer(data.read(), dtype="<f4").reshape(820, 1200, 4)
    if not np.isfinite(pixels).all() or pixels[:, :, :3].max() <= 0:
        raise ValueError(f"Invalid linear render target: {path}")
    return pixels[::-1]  # WebGL readPixels uses a lower-left origin.


def verify_field(before, after, name, fov):
    folders = before, after
    # Exact comparison before bloom, both in the native linear buffer and after tone mapping.
    for pair in ([linear(d, name, fov, "pre") for d in folders],
                 [read(d, name, f"{fov}-no-bloom") for d in folders]):
        y, x = np.nonzero(np.any(pair[0] != pair[1], axis=2))
        if not len(x) or not in_disk(x, y, fov, name, "stephan").all():
            raise ValueError(f"{name}/{fov}: missing or out-of-bounds direct light")

    old, new = (read(d, name, fov) for d in folders)
    y, x = np.nonzero(np.any(old != new, axis=2))
    outside = ~in_disk(x, y, fov, name, "stephan")
    x, y = x[outside], y[outside]
    # An overlapping view can pick up faint bloom. Every such output change must
    # be on M33 and already present in the measured post-bloom linear buffer.
    post = [linear(d, name, fov, "post")[y, x, :3] for d in folders]
    delta = np.abs(new[y, x].astype(int) - old[y, x])
    if (not in_disk(x, y, fov, name, "m33").all() or not np.any(post[0] != post[1], axis=1).all()
            or np.any(delta > 1) or np.any(delta[:, 3])):
        raise ValueError(f"{name}/{fov}: unexplained change outside Stephan")
    print(f"{name}/{fov}: outside direct disk: 0 before bloom, {len(x)} after, max {delta.max(initial=0)}/255")
    return old, new


def check(before, after):
    for name in CONTROLS:
        if not np.array_equal(read(before, name), read(after, name)):
            raise ValueError(f"Changed 15 degree control: {name}")
    if not np.array_equal(read(before, "m16", 40), read(after, "m16", 40)):
        raise ValueError("Changed M16 transition frame")
    print(f"{len(CONTROLS)} identical controls")
    verify_field(before, after, "m33", 15)
    for fov in (15, 40):
        radius = 3700 * 820 / (4 * 22000 * tan(radians(fov / 2)))
        old, new = verify_field(before, after, "stephan", fov)
        baseline = measure(old, radius, OLD)
        candidate = measure(new, radius, NEW)
        print(json.dumps(dict(fov=fov, before=baseline, after=candidate)))
        if baseline["central_ratio"] < 0.90:
            raise ValueError(f"{fov}: expected pre-change reference")
        if min(candidate["cores"]) < 150 or candidate["worst_ratio"] > 0.83:
            raise ValueError(f"{fov}: dim or unresolved nuclei")
        if candidate["central_ratio"] < 0.25:
            raise ValueError(f"{fov}: shared central envelope lost")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    args = parser.parse_args()
    check(args.before, args.after)
