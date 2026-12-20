"""Recompute all fixed-view measures from the delivered, full native PNGs.
Usage: python verify-images.py PATH/TO/evidence/native  (Pillow, numpy).
The repository's authoritative native-proof verifier additionally needs both HTMLs.
"""
from pathlib import Path
import json, sys
import numpy as np
from PIL import Image
root = Path(sys.argv[1])
rows = json.loads((root / 'measurement.json').read_text())['rows']
trial = json.loads((root / 'route.json').read_text())
old = json.loads((root / 'stock-cameras.json').read_text())
for row, frame, stock in zip(rows, trial['frames'], old, strict=True):
    roi = row['roi']; phase = row['phase']
    assert phase == frame['phase'] == stock['phase']
    assert stock['camera'] == row['matchedEightValues'] == frame['before']['camera'] == frame['after']['camera'] == frame['restore']['camera']
    imgs = []
    for item in row['originals']:
        with Image.open(root / item['file']) as image:
            assert image.size == (1280, 720)
            imgs.append(np.array(image.convert('RGB').crop(roi),dtype=np.int16))
    for ia, ib, key in [(0,1,'openVsClosed'),(0,2,'openVsRestored'),(3,0,'stockVsOpen')]:
        d = np.abs(imgs[ia]-imgs[ib]); m = row[key]
        assert int(d.max()) == m['max'] and int((d.max(axis=2)>12).sum()) == m['changedOver12']
        assert float(imgs[ia].mean()) == m['meanA'] and float(imgs[ib].mean()) == m['meanB']
    print(f'{phase}%: same 8 camera values; {row["openVsClosed"]["changedOver12"]} changing pixels; restore max {row["openVsRestored"]["max"]}')
