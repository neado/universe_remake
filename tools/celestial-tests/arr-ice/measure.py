"""Analyze 4 fixed camera A/B/A sets on specified rectangular ice-surface ROIs.
Reads the original 1280x800 viewport pixels; never alters any originals.
Usage: python measure.py PATH_TO_REPLAY ROI.json OUTPUT.json
ROI.json maps phase number strings to [left,top,right,bottom] (exclusive).
"""
import hashlib,json,sys
from pathlib import Path
from PIL import Image
import numpy as np
folder,boxes,out=Path(sys.argv[1]),json.loads(Path(sys.argv[2]).read_text()),Path(sys.argv[3])
result={}
for phase,box in boxes.items():
    def pixels(k):
        im=Image.open(folder/f'{phase}-{k}.png')
        assert im.size==(1280,800)
        l,t,r,b=box;assert 0<=l<r<=1280 and 0<=t<b<=800
        return np.asarray(im.convert('RGB').crop(box),dtype=np.float64)
    a,b,c=[pixels(x) for x in ('a','b','restored')]
    def y(x):return float(np.mean(x@np.array([.2126,.7152,.0722])))
    ab=np.abs(a-b);ac=np.abs(a-c)
    res=dict(roi=box,area=int(a.shape[0]*a.shape[1]),exposedY=round(y(a),4),
        coveredY=round(y(b),4),deltaY=round(y(b)-y(a),4),rgbMae=round(float(np.mean(ab)),4),
        restoredMae=round(float(np.mean(ac)),4),pixelDeltaOver8=int((ab.max(axis=2)>8).sum()),
        maxRestored=int(np.max(ac)), exposedRgbSHA256=hashlib.sha256(a.astype(np.uint8).tobytes()).hexdigest(),
        frostRgbSHA256=hashlib.sha256(b.astype(np.uint8).tobytes()).hexdigest())
    assert res['rgbMae']>2 and res['rgbMae']>5*res['restoredMae'] and res['pixelDeltaOver8']>=60,(phase,res)
    result[phase]=res
out.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
