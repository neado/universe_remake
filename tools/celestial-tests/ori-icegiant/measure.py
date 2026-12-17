"""Recompute pixel deltas from original full viewport A/B and negative control PNGs."""
import json, argparse, hashlib
from pathlib import Path
import numpy as np
from PIL import Image
ap=argparse.ArgumentParser()
ap.add_argument("capture_dir",type=Path);ap.add_argument("boxes",type=Path)
args=ap.parse_args()
def stats(a,b):
 diff=np.abs(a.astype('int16')-b.astype('int16')).max(2)
 return {'pixels_over_8':int((diff>8).sum()),'max_8bit_delta':int(diff.max()),'mean_max_delta':round(float(diff.mean()),5)}
def proj(a): return hashlib.sha256(a.tobytes()).hexdigest()
results=[]
for phase,rect in json.loads(args.boxes.read_text()).items():
 imgs=[]
 for state in ('a','b','restored'):
  p=args.capture_dir/f'{phase}-{state}.png'
  with Image.open(p) as im:
   assert im.size==(1600,900) and im.format=='PNG';imgs.append(np.array(im.convert('RGB').crop(rect)))
 a,b,c=imgs
 effect,control=stats(a,b),stats(a,c)
 assert effect['pixels_over_8']>=60,(phase,effect)
 assert control['pixels_over_8']==0,(phase,control)
 results.append(dict(phase=int(phase),rect=rect,area=a.shape[0]*a.shape[1],effect=effect,restored=control,beforeRgbSha256=proj(a),afterRgbSha256=proj(b),restoredRgbSha256=proj(c)))
print(json.dumps(results,indent=2))
