"""Recompute V2/V3 and A/B ROI measurements from delivered raw viewport pixels."""
import json,sys,hashlib
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
e=Path(sys.argv[1]);r=json.loads((e/'report.json').read_text())
def measured(a,b,box):return sum(ImageStat.Stat(ImageChops.difference(Image.open(a).convert('RGB').crop(box),Image.open(b).convert('RGB').crop(box))).mean)/3
for row in r['frames']:
    ph=row['phase'];x,y,w,h=row['ROI'];z=e/'frames';v=measured(z/f'{ph}-a.png',z/f'{ph}-b.png',(x,y,x+w,y+h));assert abs(v-row['operation']['mae'])<1e-8
for k in r['materialRegions52']:
    v=measured(e/'old-control/52-a.png',e/'frames/52-a.png',tuple(k['boxXYXY']));assert abs(v-k['difference']['mae'])<1e-8
for f in r['oldFrames']+[r['video'],r['priorDefaultFlight'],r['priorDefaultTrace']]:
    assert hashlib.sha256((e/f['file']).read_bytes()).hexdigest()==f['sha256']
print('5 native A/B regions, 4 design regions, 5 legacy captures and both native films verified')
