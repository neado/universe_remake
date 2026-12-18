"""Reproducible native proof assembly; run AFTER replay and visual review.
Usage: python3 assemble-proof.py EVIDENCE left top right bottom
Coordinates are viewport CSS pixels in the fixed 1280x800 capture (DPR 1).
"""
from pathlib import Path
import json,hashlib,sys,textwrap
from PIL import Image,ImageDraw,ImageFont
import statistics
import numpy as np
d=Path(sys.argv[1]).resolve()
box=tuple(map(int,sys.argv[2:]));assert len(box)==4 and 0<=box[0]<box[2]<=1280 and 0<=box[1]<box[3]<=800
dig=lambda b:hashlib.sha256(b).hexdigest()
def artifact(file):
 return {'file':file,'sha256':dig((d/file).read_bytes())}
def dump(name,thing):(d/name).write_text(json.dumps(thing,ensure_ascii=False,indent=2)+'\n')
log=json.loads((d/'capture-log.json').read_text());s=log['steps'];assert not log['issues']; assert s['neighborIce']['body']=='arr-ice' and (s['neighborIce'].get('readout') or {}).get('id')!='arr-desert' and s['neighbor']['readout']['id']=='arr-lava'
products={k:artifact('products/'+k) for k in ['atlas-drift.html','explore/atlas-explore.html']}
b=dig(''.join(f'{k} {v["sha256"]}\n' for k,v in products.items()).encode())
source=(d/'trial-source.txt').read_text().strip()
cap=log['frames'];assert len(cap)>=8
assert s['optical']['pose']==s['contours']['pose']==s['opticalReturn']['pose'] and s['optical']['phase']==s['contours']['phase']
assert s['optical']['readout']['drawnMode']==0 and s['contours']['readout']['drawnMode']==1 and s['opticalReturn']['readout']['drawnMode']==0
def arr(p):return np.asarray(Image.open(d/p).convert('RGB').crop(box)).astype('int16')
A=arr('frames/03-canyon.png');B=arr('frames/04-contours.png');A2=arr('control-return.png')
def compare(a,v):
 diff=np.abs(a-v)
 return {'meanAbsoluteChannelChangeDN':round(float(diff.mean()),4),'fractionWithAnyChannelAbove12DN':round(float((diff.max(axis=2)>12).mean()),5),'maxChangeDN':int(diff.max())}
def point(a):return [round(float(n),4) for n in a.mean(axis=(0,1))]
ab,aa=compare(A,B),compare(A,A2)
assert ab['meanAbsoluteChannelChangeDN']>max(4,aa['meanAbsoluteChannelChangeDN']*3),'No robust main-scene change'
r='deep-approach:arr-desert'
report={'route':r,'trialSourceCommit':source,'products':products,'build':b,'mode':'flight-scene','playerActions':'G guide → arr-desert name (terrain auto-mounted) → G compare controls → scrub 52% → optical / Compare / Compare. No test API sets any game state.','sameCamera':[s[x]['pose'] for x in ['optical','contours','opticalReturn']],'phase':[s[x]['phase'] for x in ['optical','contours','opticalReturn']],'region':{'xyxyHalfOpen':box,'pixelCount':(box[2]-box[0])*(box[3]-box[1]),'units':'8-bit screenshot RGB digital numbers (DN); not physical radiance. Unweighted arithmetic channel means; no scaling or filtering.'},'rawFiles':['frames/03-canyon.png','frames/04-contours.png','control-return.png'],'returnControlSHA256':artifact('control-return.png')['sha256'],'terrainMeanRGB':{'optical':point(A),'contours':point(B),'opticalReturn':point(A2)},'pairedChange':ab,'repeatabilityOpticalToOptical':aa,'drawCallsAndGeometry':{k:s[k]['readout'] for k in ['optical','contours','opticalReturn']},'movementGameUnits':float(np.linalg.norm(np.array(s['afterFlight']['position'])-s['takeover']['position'])),'rawTelemetry':artifact('capture-log.json')}
report['routeVariant']='Normal first arrival, default terrain before second G; neighbor verified separately, not counted in the gallery.'
report['pairedChange']['pixelsAnyChannelAbove12DN']=int((np.abs(A-B).max(axis=2)>12).sum())
dump('measured.json',report)
font_path='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
ft=lambda s:ImageFont.truetype(font_path,s,index=2)
w,h=460,330; canvas=Image.new('RGB',(w*3,h*((len(cap)+2)//3)+114),(9,18,28));dr=ImageDraw.Draw(canvas)
dr.text((20,12),'阿拉基斯大峡谷星  ｜  飞行主景实拍',font=ft(32),fill='#eecaa0')
dr.text((20,65),'同构建 · 完整游戏视口 · 峡谷沟底、坡折与崩积扇 ｜ 同机位天然色与 500 m 测高 · 其余为路线与隔离检查',font=ft(20),fill='#adc7cd')
frames=[]
for j,f in enumerate(cap):
 im=Image.open(d/f['file']);assert im.format=='PNG' and im.size==(1280,800)
 idx=j%3;row=j//3;x=idx*w;y=114+row*h;im.thumbnail((w-12,260),Image.Resampling.LANCZOS);canvas.paste(im,(x+6,y))
 caption=f['caption'];rows=[caption[k:k+24] for k in range(0,len(caption),24)]
 dr.text((x+8,y+261),f'{j+1:02}  {rows[0]}',font=ft(16),fill='#f2e9ce')
 if len(rows)>1:dr.text((x+8,y+286),''.join(rows[1:]),font=ft(15),fill='#bed0da')
 frames.append({**artifact(f['file']),'caption':caption,'route':r,'build':b,'origin':'game-capture','captureScope':'viewport','viewport':[1280,800]})
canvas.save(d/'sheet.jpg','JPEG',quality=93,subsampling=0)
dump('native-proof.json',{'schema':'ATLAS-NATIVE-PROOF v1','id':'arr-desert','sourceCommit':source,'build':b,'products':products,'routes':{r:{'kind':'flight-scene','entry':'Explore → arrakis-dune → G 导览 → 点击目标名称即在主景看到峡谷；G 打开测高对照。','exit':'退出按钮和 Escape 均结束巡飞、回到飞行；按 W 后船的位置确实改变。','reset':'G 关闭对照保留天然色地形；G 重开回到天然色，机位解除定格。退出后重新进入仍为天然色。','neighbor':'实测 arr-ice 普通巡飞，不显示 arr-desert；同星系 arr-lava 的热主景也不串线。','focus':'名称进入后焦点在游戏画布；打开后在切换实景对照；返回飞行后回到画布。','change':{'action':'在巡飞进度 52% 固定机位点击「切换实景对照」；区域 RGB 平均值（8-bit DN）及回切对照见报告。','channel':'main-renderer','before':str(point(A)),'after':str(point(B))},'report':artifact('measured.json')}},'frames':frames,'sheet':artifact('sheet.jpg')})
print('Build',b,'same-region A/B',ab,'A/A',aa,'moved',report['movementGameUnits'])
