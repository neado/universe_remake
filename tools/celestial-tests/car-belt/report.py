"""Audit unmoved full viewport originals; emit quantitative ROI data and a separate contact sheet."""
from hashlib import sha256
import json
import os
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = Path(sys.argv[1])
inputs = json.load(sys.stdin)
frames, box = inputs["frames"], inputs["canvas"]
assert len(frames) == 12
# All samples are fully inside the transparent section of the veil, above the
# stereo reticles. No game UI, legend, controls or highlights touch this area.
l, t, w, h = (box[k] for k in ("x", "y", "width", "height"))
roi = [round(l+w*.25), round(t+h*.28), round(l+w*.75), round(t+h*.39)]

def read(frame):
    path = root / frame["file"]
    assert sha256(path.read_bytes()).hexdigest() == frame["sha256"]
    with Image.open(path) as image:
        assert image.format == "PNG" and list(image.size) == frame["viewport"]
        return image.convert("RGB")

def sample(frame):
    return np.asarray(read(frame).crop(roi), dtype=np.int16)

def digest(array):
    return sha256(array.astype("uint8").tobytes()).hexdigest()

def delta(a, b):
    d = np.abs(a-b)
    changed = int((d.max(axis=2)>8).sum())
    assert changed > d.shape[0]*d.shape[1]*.03
    return {"meanAbsRGB":float(d.mean()), "changedPixelsMaxRGBOver8":changed}

a, b, diff = [sample(f) for f in frames[2:5]]
expected = np.abs(a-b)
residual = np.abs(diff-expected)
correlation = float(np.corrcoef(diff.ravel(), expected.ravel())[0, 1])
# The screenshot is downstream of the browser compositor, including color
# conversion and rounding. Do not assert exact canvas arithmetic on PNGs.
# Require close agreement relative to the strength of the measured signal,
# and the same per-channel spatial pattern (not just a different mean).
relative_mae = float(residual.mean()/max(1, expected.mean()))
assert correlation >= .97 and relative_mae <= .15, (correlation, relative_mae)
result = {
    "regionXYXYExclusive":roi, "pixels":int(diff.shape[0]*diff.shape[1]),
    "hashFormat":"row-major uint8 RGB", "before":digest(b), "after":digest(diff),
    "frames":["03 A", "04 B", "05 difference at B"],
    "leftToRight":delta(a,b), "rightToDiff":delta(b,diff),
    "expectedAbsDiffMean":float(expected.mean()), "observedDiffMean":float(diff.mean()),
    "absDiffResidualMean":float(residual.mean()), "absDiffResidualMax":int(residual.max()),
    "absDiffResidualP99":float(np.quantile(residual,.99)),
    "absDiffRelativeMeanError":relative_mae, "absDiffSpatialRGBCorrelation":correlation
}
font_path = os.environ.get("ATLAS_CJK_FONT","/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc")
font = lambda size: ImageFont.truetype(font_path,size,index=int(os.environ.get("ATLAS_CJK_FACE","2")))
sheet = Image.new("RGB",(2016,2024),"#07111c")
draw = ImageDraw.Draw(sheet)
draw.text((24,10),"船底座主小行星带   /   原生观测仪  ·  游戏内全视口",font=font(34),fill="#bef3ec")
draw.text((24,67),"EXPLORE    /    deep-approach:car-belt    /    BUILD    "+inputs["build"],font=font(19),fill="#a9bccb")
for i, frame in enumerate(frames):
    x, y = 24+(i%3)*664, 115+(i//3)*475
    sheet.paste(read(frame).resize((640,425),Image.Resampling.LANCZOS),(x,y))
    draw.text((x,y+429),f"{i+1:02d}   "+frame["caption"],font=font(21),fill="#eaf4f7")
sheet.save(root / "sheet.png")
print(json.dumps(result))
