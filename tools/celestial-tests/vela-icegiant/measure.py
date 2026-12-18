from pathlib import Path
import json,sys,hashlib
import numpy as np
from PIL import Image
base=Path(sys.argv[1]); boxfile=Path(sys.argv[2]); boxes=json.loads(boxfile.read_text());records={}
for p,box in boxes.items():
 def roi(k):
  with Image.open(base/f'{p}-{k}.png') as im:
   assert im.size==(1600,900);return np.array(im.convert('RGB').crop(tuple(box)),dtype='int16')
 a,b,c=[roi(x) for x in ['a','b','restored']]
 d=np.max(np.abs(a-b),axis=2);r=np.max(np.abs(a-c),axis=2);l=np.array([.2126,.7152,.0722])
 records[p]={'xyxyExclusive':box,'pixels':d.size,'maxChannelDeltaAbove12':int((d>12).sum()),'meanLumaA':round(float(np.mean(a@l)),4),'meanLumaB':round(float(np.mean(b@l)),4),'maxRestore':int(r.max()),'restoreAbove12':int((r>12).sum())}
print(json.dumps(records,indent=2))
assert all(r['maxChannelDeltaAbove12']>=100 and r['restoreAbove12']==0 for r in records.values())
