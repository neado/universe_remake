"""Median noise check and paired pixel metric; inputs are original full game frames."""
import json,sys
from pathlib import Path
import numpy as np
from PIL import Image
def measure(files,roi):
    x0,y0,x1,y1=roi
    def read(f):
        pixels=np.array(Image.open(f).convert("RGB"),dtype=np.float64)
        assert 0<=x0<x1<=pixels.shape[1] and 0<=y0<y1<=pixels.shape[0]
        return pixels[y0:y1,x0:x1]
    a,b,n,u=map(read,files)
    delta=np.abs(b-a); diff=lambda x,y:round(float(np.abs(x-y).mean()),5)
    return dict(roiXYXYExclusive=roi,pixels=(x1-x0)*(y1-y0),
      metric="Mean absolute 8-bit sRGB channel change, original full-viewport PNGs; background-noise and round-trip use the same mask.",
      meanRGBBefore=a.mean(axis=(0,1)).round(4).tolist(),meanRGBAfter=b.mean(axis=(0,1)).round(4).tolist(),
      meanAbsoluteChange=diff(a,b),noOpNoise=diff(a,n),roundTripResidual=diff(a,u),
      changedPixelFractionAbove8=round(float(np.any(delta>8,axis=2).mean()),6))
if __name__=="__main__":
    if len(sys.argv)!=9: raise SystemExit('measure.py before.png after.png noise.png undo.png X0 Y0 X1 Y1')
    print(json.dumps(measure(sys.argv[1:5],list(map(int,sys.argv[5:9]))),indent=2))
