"""Quantify in-disc color and spatial-scale differences for pure-program Mars panels."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SIZE = (1500, 940)
RADIUS = 220
Y_CENTER = 475


def load_rgb(path):
    try:
        with Image.open(path) as source:
            if source.size != SIZE:
                raise ValueError(f"{path}: expected {SIZE[0]}x{SIZE[1]}, got {source.width}x{source.height}")
            rgb = source.convert("RGB")
            array = np.asarray(rgb, dtype=np.float32)
    except (OSError, ValueError) as exc:
        raise ValueError(f"cannot read image {path}: {exc}") from exc
    if not np.isfinite(array).all() or float(array.std()) == 0.0:
        raise ValueError(f"empty or non-finite image: {path}")
    return array


def luminance(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def blur(gray, radius):
    image = Image.fromarray(np.clip(gray, 0, 255).astype(np.uint8), mode="L")
    return np.asarray(image.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32)


def rms(values):
    return float(np.sqrt(np.mean(np.square(values))))


def panel_metrics(b, c, mask):
    b_pixels, c_pixels = b[mask], c[mask]
    b_gray, c_gray = luminance(b), luminance(c)
    b_low, c_low = blur(b_gray, 24), blur(c_gray, 24)
    b_low_disc, c_low_disc = b_low[mask], c_low[mask]
    if b_low_disc.std() < 1e-8 or c_low_disc.std() < 1e-8:
        correlation = None
    else:
        correlation = float(np.corrcoef(b_low_disc, c_low_disc)[0, 1])

    scales = {}
    for label, radius in (("coarse", 24), ("medium", 8), ("fine", 2)):
        b_smooth, c_smooth = blur(b_gray, radius), blur(c_gray, radius)
        scales[label] = {
            "brightness_rms": {"B": rms(b_smooth[mask] - b_smooth[mask].mean()),
                               "C": rms(c_smooth[mask] - c_smooth[mask].mean())},
        }
    # Successive Gaussian differences provide band-limited detail energy.
    for label, outer, inner in (("band_2_8px", 8, 2), ("band_8_24px", 24, 8)):
        b_band = blur(b_gray, inner) - blur(b_gray, outer)
        c_band = blur(c_gray, inner) - blur(c_gray, outer)
        scales[label] = {"detail_rms": {"B": rms(b_band[mask]), "C": rms(c_band[mask])}}

    return {
        "rgb_mae_0_255": float(np.abs(b_pixels - c_pixels).mean()),
        "low_frequency_brightness_correlation": correlation,
        "scale_energy": scales,
        "interpretation": "spatial detail energy describes image texture and lighting, not terrain accuracy",
    }


def inspect(path):
    image = load_rgb(path)
    yy, xx = np.ogrid[:SIZE[1], :500]
    mask = (xx - 250) ** 2 + (yy - Y_CENTER) ** 2 < RADIUS ** 2
    panels = np.split(image, 3, axis=1)
    return panel_metrics(panels[1], panels[2], mask)


def main():
    if len(sys.argv) not in (2, 3):
        raise SystemExit("usage: python tools/mars-lab/compare-pure.py <proof-dir> [previous-proof-dir]")
    current = Path(sys.argv[1])
    if not current.is_dir():
        raise SystemExit(f"proof directory does not exist: {current}")
    files = sorted({current / "01-pure.png", *current.glob("pure-*.png")})
    files = [path for path in files if path.is_file()]
    if not files:
        raise SystemExit(f"no 01-pure.png or pure-*.png images in {current}")

    previous = Path(sys.argv[2]) if len(sys.argv) == 3 else None
    if previous is not None and not previous.is_dir():
        raise SystemExit(f"previous proof directory does not exist: {previous}")
    images = {}
    for path in files:
        name = path.name
        metrics = inspect(path)
        old_metrics = None
        if previous is not None:
            old_path = previous / name
            old_metrics = inspect(old_path) if old_path.is_file() else None
        images[name] = {"current": metrics, "previous": old_metrics}
    print(json.dumps({"images": images}, ensure_ascii=False, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
