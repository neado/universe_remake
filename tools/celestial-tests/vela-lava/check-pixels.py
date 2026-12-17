"""Recompute the committed per-ROI measurements without a game or network. Pillow + numpy."""
import hashlib,json,sys
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(sys.argv[1]); trial=json.loads((root/'trial.json').read_text())
for m in trial['measurements']:
 x,y,w,h=m['roiXYWH']; box=x,y,x+w,y+h
 def image_record(key):
  r=m[key]; p=root/r['file'];assert hashlib.sha256(p.read_bytes()).hexdigest()==r['sha256']
  im=Image.open(p);assert im.size==(1200,760)
  return np.asarray(im.convert('RGB').crop(box),dtype=float)
 a=image_record('fresh'); b=image_record('quenched'); c=image_record('restoredControl')
 d=np.abs(a-b); coef=np.array([.2126,.7152,.0722]); results=dict(mae=d.mean(),restoreMAE=np.abs(a-c).mean(),yFresh=(a@coef).mean(),yQuenched=(b@coef).mean(),pixelsChangedAtLeast8=(d.max(axis=2)>=8).sum(),pixels=w*h)
 assert all(abs(v-m[k])<1e-6 for k,v in results.items()),(m['phase'],results)
 print(f"{m['phase']:02}% {w}×{h}: mean luma {results['yFresh']:.4f} → {results['yQuenched']:.4f} | RGB MAE {results['mae']:.4f} | restored {results['restoreMAE']:.4f}; changed {results['pixelsChangedAtLeast8']}/{w*h}")
