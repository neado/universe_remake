"""Measure one fixed, HUD-free rectangle per phase on original game viewports.
Usage: python measure-r2.py /path/to/raw/bin-comet boxes.json output.json"""
import json,sys
from pathlib import Path
import numpy as np
from PIL import Image
root,boxes,out=Path(sys.argv[1]),json.loads(Path(sys.argv[2]).read_text()),Path(sys.argv[3])
res={}
for phase,box in boxes.items():
 A,B,C=[np.array(Image.open(root/f'{phase}-{s}.png').convert("RGB").crop(tuple(box)),dtype=np.int16) for s in ['a','b','restored']]
 lum=lambda a:round(float(np.mean(a@np.array([.2126,.7152,.0722]))),3)
 delta=np.max(np.abs(A-B),axis=-1);ctrl=np.max(np.abs(A-C),axis=-1)
 res[phase]=dict(box=box,pixels=delta.size,meanDual=lum(A),meanBlue=lum(B),changedOver8=int((delta>8).sum()),changedOver12=int((delta>12).sum()),restoreOver8=int((ctrl>8).sum()),restoreMax=int(ctrl.max()))
out.write_text(json.dumps(res,indent=2)+'\n')
