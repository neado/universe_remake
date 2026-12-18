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
dr.text((12,4),'左：已复评 V2（按 V3 航路重拍）　右：V3 峡谷　｜　同机位、固定曝光、实测 FOV',font=font,fill='#edd0a8')
rows=[]
for j,(k,title) in enumerate([('far','远景：谷口与星环'),('fork','中景：峡谷壁的侵蚀缺口'),('scree','近掠：沟底与两壁、层台与崩积扇')]):
 old=o/'frames'/f'old-{k}.png';new=o/'frames'/f'{k}.png';dest=sub/f'old-{k}.png';dest.write_bytes(old.read_bytes());(sub/f'new-{k}.png').write_bytes(new.read_bytes())
 delta=np.abs(np.array(b['old-'+k]['pose'])-np.array(b[k]['pose']));assert max(delta)==0 and b[k]['pose']==b['return-'+k]['pose'],(k,delta)
 # Dedicated center-left crop excludes both HUDs; full images remain referenced.
 box=(430,300,810,560);t=[np.asarray(Image.open(x).convert('RGB').crop(box)).astype('int16') for x in [old,new]]
 diff=np.abs(t[1]-t[0]);rows.append(dict(name=k,phase=a[k]['phase'],oldPose=b['old-'+k]['pose'],newPose=b[k]['pose'],maxPoseDifference=float(max(delta)),oldFile=f'matched/old-{k}.png',newFile=f'matched/new-{k}.png',oldSha=d(old),newSha=d(new),xyxy=box,averageRGBDelta=round(float(diff.mean()),4)))
 y=42+334*j
 for i,q in enumerate([old,new]):
  im=Image.open(q).convert('RGB');im.thumbnail((506,300),Image.Resampling.LANCZOS);canvas.paste(im,(i*516+5,y))
 dr.text((11,y+299),f'{j+1} {title}；巡飞 {100*a[k]["phase"]:.0f}% ｜ 区域平均 Δ {diff.mean():.2f}/255',font=font,fill='#dddccc')
canvas.save(sub/'old-new.jpg',quality=93)
def perf(v):
 return dict(rafSamples=len(v),medianRAF_ms=statistics.median(v),meanRAF_ms=statistics.mean(v),raw_ms=v)
res={'controls':'Supplemental real-game run: player compare button swaps previous art-v2 23d4a5e2 and art-v3 production terrain/shader implementations at the same instant in a held native scene. Exactly identical camera XYZ/quaternion, FOV, light and target object transform; only the compared extent of the target changes. This comparison-only build is not counted in the production acceptance gallery. Not old stock route or true-device GPU profiling.','regionUnits':'Unweighted per-channel RGB screen digital numbers, 0–255; fixed ROI excludes markup.','poses':rows,'performance':{'old':perf(b['oldPerformanceMs']),'new':perf(b['newPerformanceMs']),'viewport':[1280,800],'renderer':'Chromium 138 ANGLE SwiftShader; static close camera, 18 consecutive RAF intervals; shared VM, not GPU frame time.'},'controlExploreSHA256':d(o/'products/explore/atlas-explore.html')}
(sub/'paired.json').write_text(json.dumps(res,ensure_ascii=False,indent=2)+'\n')
