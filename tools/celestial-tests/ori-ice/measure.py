"""Measure full-screen captures in the rectangular world region documented for each view."""
import sys,json,hashlib
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(sys.argv[1])
boxes={8:(680,305,940,488),32:(1000,50,1200,195),59:(1130,415,1490,700),86:(1050,460,1420,700)}
result={}
for phase,box in boxes.items():
 def read(k):
  with Image.open(root/f'{phase}-{k}.png') as im:
   assert im.size==(1600,900)
   return np.array(im.convert('RGB').crop(box),dtype='int16')
 a,b,c=[read(k) for k in ('a','b','restored')]
 def delta(x,y):return np.abs(x-y).max(2)
 def luma(m):return m@np.array([.2126,.7152,.0722])
 ab,ac=delta(a,b),delta(a,c)
 la,lb=luma(a),luma(b)
 record={'xyxyExclusive':box,'pixels':int(ab.size),'maxChannelDeltaAbove12':int((ab>12).sum()),'brightnessDecreasedOver12':int((lb-la< -12).sum()),'beforeMeanY':round(float(la.mean()),4),'afterMeanY':round(float(lb.mean()),4),'restoredMaxError':int(ac.max()),'restoredOver12':int((ac>12).sum()),'packedROIsha256':hashlib.sha256(a.astype('uint8').tobytes()).hexdigest(),'openedROIsha256':hashlib.sha256(b.astype('uint8').tobytes()).hexdigest()}
 result[str(phase)]=record
print(json.dumps(result,indent=2))
assert all(v['maxChannelDeltaAbove12']>150 and v['restoredOver12']==0 for v in result.values()), 'weak exposure or confounded control'
