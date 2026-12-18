"""Compare registered old and new 1280x800 captures, no image warping.
The old control reconstructs the old renderer on the same flight path.
"""
from pathlib import Path
import json,sys,hashlib,statistics
from PIL import Image,ImageDraw,ImageFont
import numpy as np
p=Path(sys.argv[1]);o=Path(sys.argv[2]);sub=p/'matched';sub.mkdir(exist_ok=True)
d=lambda q:hashlib.sha256(q.read_bytes()).hexdigest()
a=json.loads((p/'capture-log.json').read_text())['steps']
b=json.loads((o/'capture-log.json').read_text())['steps']
canvas=Image.new('RGB',(1032,1050),(10,17,25));dr=ImageDraw.Draw(canvas);font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',19,index=2)
dr.text((12,4),'左：原版地形（按新版航路重拍）　右：新版地形　｜　同机位、固定曝光、47° FOV',font=font,fill='#edd0a8')
rows=[]
for j,(k,title) in enumerate([('far','远景：谷口与星环'),('fork','中景：分叉与阶地'),('scree','近掠：阶壁与堆积锥')]):
 old=o/'frames'/f'{k}.png';new=p/'frames'/f'{k}.png';dest=sub/f'old-{k}.png';dest.write_bytes(old.read_bytes())
 delta=np.abs(np.array(a[k]['pose'])-np.array(b[k]['pose']));assert max(delta)<.0005,(k,delta)
 # Dedicated center-left crop excludes both HUDs; full images remain referenced.
 box=(430,300,810,560);t=[np.asarray(Image.open(x).convert('RGB').crop(box)).astype('int16') for x in [old,new]]
 diff=np.abs(t[1]-t[0]);rows.append(dict(name=k,phase=a[k]['phase'],oldPose=b[k]['pose'],newPose=a[k]['pose'],maxPoseDifference=float(max(delta)),oldFile=f'matched/old-{k}.png',newFile=f'frames/{k}.png',oldSha=d(old),newSha=d(new),xyxy=box,averageRGBDelta=round(float(diff.mean()),4)))
 y=42+334*j
 for i,q in enumerate([old,new]):
  im=Image.open(q).convert('RGB');im.thumbnail((506,300),Image.Resampling.LANCZOS);canvas.paste(im,(i*516+5,y))
 dr.text((11,y+299),f'{j+1} {title}；巡飞 {100*a[k]["phase"]:.0f}% ｜ 区域平均 Δ {diff.mean():.2f}/255',font=font,fill='#dddccc')
canvas.save(sub/'old-new.jpg',quality=93)
def perf(x):
 v=x['performanceMs'];return dict(rafSamples=len(v),medianRAF_ms=statistics.median(v),meanRAF_ms=statistics.mean(v),raw_ms=v)
res={'controls':'Original e2f25f22 terrain/shader implementation with default-close shim; identical candidate camera route, host preset, FOV/exposure, viewport and native renderer. Not old stock route or true-device GPU profiling.','regionUnits':'Unweighted per-channel RGB screen digital numbers, 0–255; fixed ROI excludes markup.','poses':rows,'performance':{'old':perf(b),'new':perf(a),'viewport':[1280,800],'renderer':'Chromium 138 ANGLE SwiftShader; static close camera, 18 consecutive RAF intervals; shared VM, not GPU frame time.'},'controlExploreSHA256':d(o/'products/explore/atlas-explore.html')}
(sub/'paired.json').write_text(json.dumps(res,ensure_ascii=False,indent=2)+'\n')
