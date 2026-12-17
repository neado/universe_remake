"""A -> B -> A. Use only fixed HUD-free full-viewport rectangles. Run on probe output."""
import hashlib,json,sys
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(sys.argv[1]); regions=dict.fromkeys([8,32,59,86],(150,270,1480,735))
res={}
for phase in [8,32,59,86]:
    roi=regions[phase];src={}
    for mode in ['a','b','restored']:
        with Image.open(root/f'{phase}-{mode}.png') as im:
            assert im.size==(1600,900)
            src[mode]=np.asarray(im.convert('RGB').crop(roi),dtype='int32')
    a,b,c=[src[n] for n in ['a','b','restored']]
    def delta(x,y):
        m=np.abs(x-y).max(2)
        return {'over12':int((m>12).sum()),'peak':int(m.max()),'meanPeak':round(float(m.mean()),5)}
    def lumin(x): return round(float(np.mean(x@np.array([.2126,.7152,.0722]))),5)
    res[str(phase)]={'roiLTRB':roi,'pixels':int(a.shape[0]*a.shape[1]),'AmeanY':lumin(a),'BmeanY':lumin(b),'treatment':delta(a,b),'restore':delta(a,c),
                     'Asha256RGB8':hashlib.sha256(a.astype('uint8').tobytes()).hexdigest(),'restoreSha256RGB8':hashlib.sha256(c.astype('uint8').tobytes()).hexdigest()}
    assert res[str(phase)]['treatment']['over12']>60,(phase,res)
    assert res[str(phase)]['restore']['over12']==0,(phase,res)
print(json.dumps(res,indent=2))
