"""Measure matched --surface-limit PNGs from test-gallery-galilean-browser.mjs."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(path):
    report = json.loads(path.read_text(encoding="utf-8"))
    require(report.get("pass") is True and report["errors"] == [], f"Failed capture: {path}")
    frames = {f["file"]: f for f in report["frames"]}
    require(len(frames) == len(report["frames"]), f"Duplicate frame: {path}")
    return report, frames


def sample(folder, frame, box):
    path = folder / frame["file"]
    require(hashlib.sha256(path.read_bytes()).hexdigest() == frame["sha256"], f"PNG changed: {path}")
    with Image.open(path) as im:
        require(frame["viewport"] == dict(width=im.width, height=im.height), f"Viewport: {path}")
        require(box[2] <= im.width and box[3] <= im.height, f"Crop outside viewport: {path}")
        return np.asarray(im.crop(box).convert("RGB"), dtype=np.float32)


def stats(rgb):
    g = rgb.mean(axis=2)
    p5, p95 = np.percentile(g, [5, 95])
    near = (g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:]) / 4
    # High residuals include actual edges. Inspect both light directions.
    return dict(contrast95=round(float(p95 - p5), 4),
                high=int(np.count_nonzero(abs(g[1:-1, 1:-1] - near) > 14)))


def compare(args):
    a, left = load(args.first)
    b, right = load(args.second)
    require((a["id"], a["browser"]) == (b["id"], b["browser"]), "Different body or browser")
    zoom = "iceZoom" if a["id"] == "europa" else "surfaceZoom"
    require(a["checks"][zoom] and a["checks"][zoom] == b["checks"][zoom], "Different zoom sequence")
    renderers = [r["checks"]["renderer"] for r in (a, b)]
    if args.backends:
        require(renderers[0] != renderers[1], "Expected different renderers")
        # A full run also loads the neighbouring exhibit and its own poster.
        def modules(r):
            return {(k, v) for k, v in r["build"].items() if k.endswith((".js", ".html", ".css", ".json"))}
        m, n = modules(a), modules(b)
        require(m and n and (m <= n or n <= m), "Different builds")
    else:
        require(renderers[0] == renderers[1], "Compare revisions with the same renderer")
    x, y, w, h = args.crop
    require(min(x, y) >= 0 and min(w, h) >= 3, "Invalid crop")
    box = x, y, x + w, y + h
    names = ["global-natural"]
    for i in range(1, 5 if a["id"] == "ganymede" else 4):
        if a["id"] == "ganymede":
            names += [f"close-{i}", f"deep-{i}"]
            if i in (1, 4):
                names += [f"close-{light}-{i}" for light in ("left", "right", "albedo")]
            names += ["deep-left" if i == 1 else f"deep-left-{i}", f"deep-right-{i}"]
        names += [f"{key}-{i}" for key in ("site", "deepest", "macro-left", "macro-right",
                  "macro-albedo", "limit", "limit-left", "limit-right", "limit-albedo")]
        for folder, frames in ((args.first.parent, left), (args.second.parent, right)):
            repeat = frames[f"limit-repeat-{i}.png"]
            require(repeat["sha256"] == frames[f"limit-{i}.png"]["sha256"], f"Zoom stop: {folder}, {i}")
            sample(folder, repeat, box)
    measurements = {}
    for name in names:
        f, g = left[name + ".png"], right[name + ".png"]
        require(all(f[k] == g[k] for k in ("viewport", "route", "readout")), f"Mismatched view: {name}")
        before = sample(args.first.parent, f, box)
        after = sample(args.second.parent, g, box)
        measurements[name] = dict(rgbMAE=round(float(abs(before - after).mean()), 5),
                                  samePNG=f["sha256"] == g["sha256"], first=stats(before), second=stats(after))
    peak = max(measurements, key=lambda name: measurements[name]["rgbMAE"])
    print(json.dumps(dict(body=a["id"], renderers=renderers, cropXYWH=args.crop,
                          peak=peak, pairs=measurements), indent=2))
    if args.max_mae is not None and measurements[peak]["rgbMAE"] > args.max_mae:
        raise SystemExit(f"{peak}: RGB MAE {measurements[peak]['rgbMAE']} exceeds {args.max_mae}")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("first", type=Path)
    cli.add_argument("second", type=Path)
    cli.add_argument("--backends", action="store_true", help="compare renderers on one build")
    cli.add_argument("--crop", nargs=4, type=int, metavar=("X", "Y", "W", "H"), default=[115, 125, 1169, 546])
    cli.add_argument("--max-mae", type=float, help="fail if any mean absolute RGB error exceeds this value (0..255)")
    compare(cli.parse_args())
