"""Verify both actual render difference and same-setting negative control.
Run against the folder produced by probe.mjs. Requires Pillow and NumPy."""
import argparse, json, hashlib
from pathlib import Path
import numpy as np
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('capture_dir',type=Path);args=p.parse_args()
# Fixed 1600×900 full-viewport PNG coordinates (left, top, right, bottom,
# exclusive). Different approach phases place the same physical annuli at
# different coordinates. HUD panels are outside each rectangle.
boxes={8:[140,455,480,666],32:[835,620,1095,820],59:[904,484,1060,824],86:[714,466,1032,773]}
out={}
for phase,box in boxes.items():
    def load(s):
        file=args.capture_dir/f'{phase}-{s}.png'
        with Image.open(file) as im:
            assert im.size==(1600,900);return np.asarray(im.convert('RGB').crop(box),dtype=np.int32)
    a,b,c=[load(s) for s in ['a','b','restored']]
    def stats(x,y):
        v=np.max(np.abs(x-y),axis=-1)
        return {'pixelsOver12':int((v>12).sum()),'meanMaxChannelDelta':round(float(v.mean()),5),'maxDelta':int(v.max())}
    def luma(x):return x@np.array([.2126,.7152,.0722])
    la,lb=luma(a),luma(b)
    out[phase]={'roi':box,'pixels':int(a.size//3),'beforeMeanLuma':round(float(la.mean()),5),'afterMeanLuma':round(float(lb.mean()),5),
       'lumaDelta':round(float((lb-la).mean()),5),'lumaIncreasedOver12':int((lb-la>12).sum()),'lumaDecreasedOver12':int((lb-la< -12).sum()),
       'effect':stats(a,b),'restoration':stats(a,c),'beforeRawROIsha256':hashlib.sha256(a.astype(np.uint8).tobytes()).hexdigest(),
       'restoredRawROIsha256':hashlib.sha256(c.astype(np.uint8).tobytes()).hexdigest()}
    assert out[phase]['effect']['pixelsOver12']>=60,(phase,'unconvincing optical-depth contrast')
    assert out[phase]['restoration']['pixelsOver12']==0,(phase,'temporal contam in fixed ROI',out[phase])
# A second fixed box on the *bright globe*, not the black sky: separately
# test extinction of background light rather than just a brighter ring.
phase=8;box=[704,301,794,361]
a,b,c=[load(s) for s in ['a','b','restored']]
la,lb=luma(a),luma(b)
out['frontOfGlobe']={'roi':box,'pixels':int(a.size//3),'beforeMeanLuma':round(float(la.mean()),5),
 'afterMeanLuma':round(float(lb.mean()),5),'lumaDelta':round(float((lb-la).mean()),5),
 'lumaDecreasedOver8':int((lb-la< -8).sum()),'effect':stats(a,b),'restoration':stats(a,c)}
assert out['frontOfGlobe']['lumaDecreasedOver8']>100 and out['frontOfGlobe']['restoration']['pixelsOver12']==0
print(json.dumps(out,indent=2))
