"""Measure paired PNGs in unannotated scene-only rectangles, including A→A repeat."""
import argparse,json,hashlib
from pathlib import Path
import numpy as np
from PIL import Image
cli=argparse.ArgumentParser();cli.add_argument('raw',type=Path);cli.add_argument('boxes',type=Path,help='JSON: phase→[left,top,right,bottom]');args=cli.parse_args()
boxes=json.loads(args.boxes.read_text());out={}
for phase,box in boxes.items():
 def rgb(s):
  with Image.open(args.raw/f'{phase}-{s}.png') as im:
   assert im.size==(1600,900)
   return np.asarray(im.convert('RGB').crop(box),dtype=np.int32)
 a,b,c=map(rgb,('a','b','restored'))
 lum=lambda x: (x@np.array([.2126,.7152,.0722])).mean()
 pix=lambda u,v:np.max(np.abs(u-v),axis=-1)
 delta=pix(a,b);control=pix(a,c)
 assert (delta>10).sum()>=60,(phase,'effect did not resolve')
 assert (control>8).sum()==0,(phase,'unrelated motion in rectangle',int((control>8).sum()))
 out[phase]={'roi':box,'pixels':int(delta.size),'over10':int((delta>10).sum()),'maxDelta':int(delta.max()),'restoredOver8':int((control>8).sum()),'restoredMax':int(control.max()),'beforeLuma':round(float(lum(a)),5),'afterLuma':round(float(lum(b)),5),'differenceLuma':round(float(lum(b)-lum(a)),5),'beforeRGB':[round(i,4) for i in a.mean(axis=(0,1))],'afterRGB':[round(i,4) for i in b.mean(axis=(0,1))]}
print(json.dumps(out,indent=2))
