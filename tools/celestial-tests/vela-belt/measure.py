"""Compare a fixed viewport rectangle, excluding ship, HUD and central star."""
from pathlib import Path
import sys, json
from PIL import Image
import numpy as np
path=Path(sys.argv[1]); box=(175,280,630,570); out={}
for phase in (8,32,59,86):
    def pixels(s):
        im=Image.open(path/f'{phase}-{s}.png')
        assert im.size==(1600,900)
        return np.asarray(im.convert('RGB').crop(box)).astype(np.int16)
    a,b,c=map(pixels,['a','b','restored'])
    delta=lambda x,y:np.max(np.abs(x-y),axis=2)
    effect,control=delta(a,b),delta(a,c)
    rec={'roiXYXY':box,'pixels':int(effect.size),'pixelsOver12':int((effect>12).sum()),
         'restorePixelsOver12':int((control>12).sum()),'maxRestoredChannelDelta':int(control.max()),
         'meanRGBH':a.mean(axis=(0,1)).round(3).tolist(),'meanRGBO':b.mean(axis=(0,1)).round(3).tolist()}
    # Geometry-specific marker: centroid of bright warm/red emission vs bright cool emission.
    warm=(a[:,:,0]>90)&(a[:,:,0]>a[:,:,1]*1.28)&(a[:,:,0]>a[:,:,2]*1.50)
    cool=(b[:,:,1]>90)&(b[:,:,1]>b[:,:,0]*1.30)&(b[:,:,2]>b[:,:,0]*1.42)
    def center(mask):
        y,x=np.where(mask)
        return [round(float(x.mean()+box[0]),2),round(float(y.mean()+box[1]),2)] if len(x) else None
    rec.update(warmCount=int(warm.sum()),coolCount=int(cool.sum()),warmCentroid=center(warm),coolCentroid=center(cool))
    assert rec['pixelsOver12']>100 and rec['restorePixelsOver12']==0,(phase,rec)
    out[str(phase)]=rec
print(json.dumps(out,indent=2))
