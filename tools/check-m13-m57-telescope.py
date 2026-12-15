"""Compare a matching pair of native telescope frame sets. Requires NumPy and Pillow.
See docs/M13_M57_TELESCOPE.md for camera and capture conditions.
"""
import argparse
import json
from math import radians, tan
from pathlib import Path

import numpy as np
from PIL import Image


def frame(folder, name):
    with Image.open(folder / f"layer-obs-{name}-15.png") as image:
        if image.size != (1200, 820):
            raise ValueError(f"{image.filename}: expected 1200 x 820")
        return np.asarray(image.convert("RGBA"))


def sample(folder, name, size):
    # Project half the plane width at a 15 degree vertical field of view.
    rgb = frame(folder, name)[:, :, :3]
    radius = size * 820 / (4 * 22000 * tan(radians(7.5)))
    y, x = np.mgrid[:820, :1200]
    return (rgb @ [0.2126, 0.7152, 0.0722],
            (x + 0.5 - 600) / radius, (y + 0.5 - 410) / radius)


def cluster(folder):
    light, x, y = sample(folder, "m13", 3192)
    r = np.hypot(x, y)
    peaks = (r > 0.16) & (r < 0.78) & (light > 45)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            if dx or dy:
                peaks &= light > np.roll(light, (dy, dx), axis=(0, 1))
    # Unit phasors reinforce one another if peaks sit on a regular grid.
    if not peaks.any():
        raise ValueError("No resolved stars in the M13 annulus")
    coords = np.array([x[peaks], y[peaks]])
    lock = {f: np.abs(np.exp(2j * np.pi * f * coords).mean(axis=1)).round(4).tolist()
            for f in (42, 85, 86, 87)}
    return dict(peaks=int(peaks.sum()), lock=lock,
                core=round(float(np.median(light[r < 0.10])), 2))


def ring(folder):
    light, x, y = sample(folder, "m57", 3120)
    center = np.hypot(x, y) < 0.12
    band = np.abs(np.hypot(1.05 * x, 1.28 * y) - 0.44) < 0.005
    peak = light[center].max()
    half = center & (light > 0.5 * peak)
    return dict(peak=round(float(peak), 2), width=int(half[410].sum()),
                area=int(half.sum()), ring_sd=round(float(light[band].std()), 2),
                ring_median=round(float(np.median(light[band])), 2))


def check(before, after):
    controls = ("m31", "m104", "3c273", "m16", "m51", "cartwheel",
                "m87", "cena", "m33", "lmc", "m1", "stephan")
    for name in controls:
        if not np.array_equal(frame(before, name), frame(after, name)):
            raise ValueError(f"Unrelated sky layer changed: {name}")
    old = dict(m13=cluster(before), m57=ring(before))
    new = dict(m13=cluster(after), m57=ring(after))
    print(json.dumps(dict(before=old, after=new, unchanged=list(controls)), indent=2))
    stars, gas = new["m13"], new["m57"]
    if stars["peaks"] < 500 or stars["core"] < 150 or max(stars["lock"][86]) >= 0.18:
        raise ValueError("M13: insufficient stars, faint core or residual grid")
    if gas["peak"] < 160 or not 1 <= gas["width"] <= 10 or gas["area"] > 90:
        raise ValueError("M57: check central star size and contrast")
    if gas["ring_sd"] < 8 or gas["ring_median"] < 100:
        raise ValueError("M57: weak or featureless shell")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    args = parser.parse_args()
    check(args.before, args.after)
