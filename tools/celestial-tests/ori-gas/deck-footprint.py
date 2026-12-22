"""Offline coefficient regression, not scene/visual validation.
    python .../bake-deck.py --legacy --output /tmp/ori-v1.mjs
    python .../deck-footprint.py /tmp/ori-v1.mjs
The legacy file may instead be read from the V1 git commit.
"""
import base64, hashlib, io, json, runpy, sys
from pathlib import Path
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[3]
src=root/'src/celestial-observers/ori-gas'
def unpack(blob):
    return np.asarray(Image.open(io.BytesIO(base64.b64decode(blob.split(b'base64,')[1].split(b"'")[0]))))
old=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(old).hexdigest()=='93827980f1f28fee403b88a8a7649790e91fee5a11c3ab5fdeb059efefbb549a'
v1,v2=unpack(old),unpack((src/'coefficients.mjs').read_bytes())
ns=runpy.run_path(str(src/'bake-deck.py')); W,H=ns['W'],ns['H']
assert v1.shape==v2.shape==(1024,2048,3)
iy,ix=np.ogrid[:H,:W]; angx=(ix+.5)*2*np.pi/W-np.pi;angy=np.pi/2-(iy+.5)*np.pi/H
affected=ns['core_weight'](angx,angy)>0.
active_blocks=affected.reshape(H//8,8,W//8,8).any(axis=(1,3))
allow=np.repeat(np.repeat(active_blocks,8,axis=0),8,axis=1)
assert np.array_equal(v1[~allow],v2[~allow])
# Broad source window centred on independently registered 36%-view upper eyewall.
# Its 7x7 integration grid is deliberately different from the 4x4 bake.
j,i=np.where((angx>-.14)&(angx<.16)&(angy>.41)&(angy<.53))
j,i=j[::2],i[::2]; x=(i+.5)*2*np.pi/W-np.pi;y=np.pi/2-(j+.5)*np.pi/H
expect=np.zeros((len(x),3))
for dy in (np.arange(7)+.5)/7-.5:
    for dx in (np.arange(7)+.5)/7-.5:
        expect+=np.asarray(ns['fields'](x+dx*2*np.pi/W,y+dy*np.pi/H)).T*255/49
report={'outsideModifiedBlocksTexels':int((~allow).sum()),'changedTexels':int(np.any(v1!=v2,axis=-1).sum()),'windowSamples':len(i)}
for k,kname in [(1,'rolledDepth'),(2,'cirrus')]:
    a=v1[j,i,k].astype(float);b=v2[j,i,k].astype(float)
    e1,e2=[float(np.percentile(abs(z-expect[:,k]),95)) for z in [a,b]]
    c1,c2=[float(np.ptp(np.percentile(z,[5,95]))) for z in [a,b]]
    report[kname]={'p95AbsoluteCoefficientErrorVs7x7':[e1,e2],'p95MinusP05':[c1,c2]}
    assert e2<.8*e1, report
    assert c2>.86*c1, report
print(json.dumps(report))

