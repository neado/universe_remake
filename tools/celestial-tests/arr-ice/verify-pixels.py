"""Independently recompute pixel deltas from submitted raw A/B viewports and
supplemental A-after-B crop controls (which are NOT counted towards 8 frames).
Usage: python verify-pixels.py docs/celestial/arr-ice/evidence/native
"""
import hashlib,io,json,sys,zipfile
from pathlib import Path
from PIL import Image
import numpy as np
p=Path(sys.argv[1])
report=json.loads((p/'trial.json').read_text())
zipbytes=(p/report['restoreControls']['file']).read_bytes()
assert hashlib.sha256(zipbytes).hexdigest()==report['restoreControls']['sha256']
with zipfile.ZipFile(io.BytesIO(zipbytes)) as z:
    for ph,m in report['measurements'].items():
        def raw(k):
            im=Image.open(p/f'{int(ph):02d}-{k}.png').convert('RGB')
            assert im.size==(1280,800)
            return np.asarray(im.crop(m['roi'])).astype(np.float64)
        a,b=raw('a'),raw('b')
        c=np.asarray(Image.open(io.BytesIO(z.read(f'{int(ph):02d}-restored-roi.png'))).convert('RGB')).astype(np.float64)
        assert a.shape==b.shape==c.shape
        for v,k in ((a,'exposedRgbSHA256'),(b,'frostRgbSHA256')):
            assert hashlib.sha256(v.astype(np.uint8).tobytes()).hexdigest()==m[k],(ph,k)
        y=lambda v:float(np.mean(v@np.array([.2126,.7152,.0722])))
        ab=np.abs(a-b);ac=np.abs(a-c)
        for key,val in [('exposedY',y(a)),('coveredY',y(b)),('deltaY',y(b)-y(a)),('rgbMae',ab.mean()),('restoredMae',ac.mean()),('pixelDeltaOver8',(ab.max(axis=2)>8).sum()),('maxRestored',ac.max())]:
            assert abs(float(val)-m[key])<=0.000051,(ph,key,val,m[key])
        print(f"{ph}%: ΔY={m['deltaY']}, RGB MAE={m['rgbMae']}, restore MAE={m['restoredMae']}")
