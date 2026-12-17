"""Recompute material changes from original 1320×820 game viewports.
pixel rectangles are left/top inclusive, right/bottom exclusive; RGB8 data.
Optional second directory contains logged, unsubmitted A-restored controls.
"""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

BOXES = {12: (600,300,900,505), 35: (1000,340,1220,520),
         62: (1040,300,1255,405), 85: (940,540,1180,725)}

def sample(file, roi):
    with Image.open(file) as im:
        assert im.size == (1320,820) and im.format == 'PNG'
        frame = np.asarray(im.convert('RGB').crop(roi))
    return frame

def digest(arr):
    return hashlib.sha256(arr.tobytes()).hexdigest()

def metrics(a, b):
    diff = np.abs(b.astype('int16') - a.astype('int16'))
    wt = [0.2126, 0.7152, 0.0722]
    return {
        'pixels': int(diff.shape[0]*diff.shape[1]),
        'pixelsMaxChannelAtLeast12': int(np.count_nonzero(diff.max(axis=2) >= 12)),
        'rgbMAE': round(float(diff.mean()),6),
        'meanLumaA':round(float((a @ wt).mean()),6),
        'meanLumaB':round(float((b @ wt).mean()),6),
        'roiRgbSHA256A':digest(a),'roiRgbSHA256B':digest(b)
    }

def measure(raw, controls=None):
    result={}
    for phase,roi in BOXES.items():
        a=sample(raw/f'{phase}-a.png',roi)
        b=sample(raw/f'{phase}-b.png',roi)
        pair={'roiXYXY':roi, **metrics(a,b)}
        if controls:
            control=controls/f'{phase}-restored.png'
            c=sample(control,roi)
            pair['restoreControl']={'fullPngSHA256':hashlib.sha256(control.read_bytes()).hexdigest(), **metrics(a,c)}
        result[str(phase)]=pair
    return result

if __name__ == '__main__':
    print(json.dumps(measure(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv)>2 else None),indent=2))
