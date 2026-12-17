"""Read actual full game viewport PNGs; never reconstruct or alter them."""
from PIL import Image
import numpy as np,json,sys
from pathlib import Path
root=Path(sys.argv[1]);box=[840,310,1150,630]
def read(name):return np.asarray(Image.open(root/(name+'.png')).convert('RGB').crop(box),dtype=np.float64)
base=read('03-fix-t0')
def cmp(name):
 a=read(name);d=np.abs(a-base)
 return dict(meanBeforeRGB=base.mean((0,1)).round(6).tolist(),meanAfterRGB=a.mean((0,1)).round(6).tolist(),
   maeRGB8=round(float(d.mean()),6),changedPercentMaxChannelGT8=round(100*float((d.max(2)>8).mean()),5),pixelCount=int(d.shape[0]*d.shape[1]))
print(json.dumps(dict(roi=box,origin='top-left, right/bottom exclusive; cloud deck only, no reticle, ship, ring or HUD',
 comparisons={n:cmp(n) for n in ['04-fix-t12','05-fix-t36','calibration-return']}),indent=2))

