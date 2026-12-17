"""Analyze matched native viewports; uncropped PNGs are the evidence, rectangles the measurement only."""
import sys, json, hashlib
from pathlib import Path
from PIL import Image
import numpy as np
old,new,rects=map(Path,sys.argv[1:])
a,b=[json.loads((d/'session.json').read_text()) for d in (old,new)]
roi=json.loads(rects.read_text()); byphase={f['phase']:f for f in a['frames']}
def load(p,box):
 with Image.open(p) as im:
  assert im.size==(1600,900) and im.format=='PNG'
  return np.asarray(im.convert('RGB').crop(box)).astype('int16')
def stats(i,j):
 d=np.abs(i-j).max(axis=2);return {'pixelsOver8':int((d>8).sum()),'pixels':int(d.size),'peak8bit':int(d.max()),'meanMaxRGB':round(float(d.mean()),5)}
out={}
for f in b['frames']:
 ph=f['phase'];match=byphase[ph];assert f['before']['camera']==f['after']['camera']==f['restored']['camera']
 # Camera pose array is the position, rotation quaternion and fov read by the native game.
 same=match['before']['camera']==f['before']['camera'];assert same,(ph,match['before']['camera'],f['before']['camera'])
 out[ph]={'camera':f['before']['camera'],'model':{'before':f['before']['measured'],'after':f['after']['measured']},'regions':{}}
 for label,box in roi[str(ph)].items():
  prev,zero,h16,restored=[load(d/(str(ph)+'-'+tag+'.png'),box) for d,tag in [(old,'a'),(new,'a'),(new,'b'),(new,'restored')]]
  delta=stats(zero,h16);control=stats(zero,restored);assert delta['pixelsOver8']>60;assert control['pixelsOver8']==0
  out[ph]['regions'][label]={'xyxy':box,'oldNew0h':stats(prev,zero),'new0h16h':delta,'reset0h':control,
  'rgbByteOrder':'row-major RGB 8 bit','regionSha256':{key:hashlib.sha256(arr.astype('uint8').tobytes()).hexdigest() for key,arr in [('old',prev),('new',zero),('t16',h16),('reset',restored)]}}
print(json.dumps(out,ensure_ascii=False,indent=2))
