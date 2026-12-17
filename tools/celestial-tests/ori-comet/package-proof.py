"""Package only actual native viewport originals. Run after replay.mjs, never replace failing tests."""
import sys,json,hashlib,shutil
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
root=Path(sys.argv[1]);raw=Path(sys.argv[2]);dst=Path(sys.argv[3]);commit=sys.argv[4]
x0,y0,x1,y1=map(int,sys.argv[5:9])
dst.mkdir(parents=True,exist_ok=True)
def h(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def item(p):return {'file':p.relative_to(dst).as_posix(),'sha256':h(p)}
r=json.loads((raw/'replay.json').read_text());v3='reenterDefault' in r;assert len(r['frames'])==(10 if v3 else 8)
products={}
for name in ['atlas-drift.html','explore/atlas-explore.html']:
 p=dst/'frozen'/name;p.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(root/name,p);products[name]=item(p)
assert r['productSha']==products['explore/atlas-explore.html']['sha256']
build=hashlib.sha256(''.join(f"{k} {v['sha256']}\n" for k,v in products.items()).encode()).hexdigest()
frames=[];(dst/'originals').mkdir(exist_ok=True)
for f in r['frames']:
 p=dst/'originals'/f['file'];shutil.copyfile(raw/f['file'],p)
 with Image.open(p) as im:sz=im.size
 assert sz==(1060,696)
 frames.append(dict(**item(p),viewport=list(sz),route=r['route'],build=build,origin='game-capture',captureScope='viewport',caption=f['caption']))
p=dst/'report';p.mkdir(exist_ok=True)
shutil.copyfile(raw/'replay.json',p/'replay.json');shutil.copyfile(raw/'control-restored.png',p/'control-restored.png')
def arr(a):return np.asarray(Image.open(a).convert('RGB'),dtype=np.int16)[y0:y1,x0:x1]
a,b,c=arr(raw/'03-narrow.png'),arr(raw/'04-wide.png'),arr(raw/'control-restored.png')
def diff(a,b):
 d=np.abs(a-b);t=d.max(axis=2); hi=t>8
 return {'pixels':int(t.size),'changedOver8':int(hi.sum()),'percentOver8':round(float(100*hi.mean()),3),'meanAbsRGB8bit':round(float(d.mean()),4),'p95MaxChannel':round(float(np.percentile(t,95)),2)}
def readmeta(s):return {k:s[k] for k in ('phase','camera','reading')}
metrics={'scope':'Native Explore main renderer, virtual coordinator wiring in isolated full build; not live development','pixelCoords':'x0,y0 inclusive; x1,y1 exclusive, from upper-left of uncropped 1060x696 PNG; excludes native HUD','fixedROI':[x0,y0,x1,y1],'A/B':diff(a,b),'A/A-restored':diff(a,c),'A':readmeta(r['matched']['before']),'B':readmeta(r['matched']['after']),'restored':readmeta(r['matched']['restored']),'gameplayEvidence':item(p/'replay.json'),'restoreControl':item(p/'control-restored.png')}
assert metrics['A']['camera']==metrics['B']['camera']==metrics['restored']['camera']
assert metrics['A/B']['changedOver8']>min(a.shape[:2]) and metrics['A/B']['changedOver8']>metrics['A/A-restored']['changedOver8']*1.35, 'Signal not separated from control noise; change ROI/lighting or rerun.'
(p/'measurements.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2)+'\n')
fontfile='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
fq=ImageFont.truetype(fontfile,18); ft=ImageFont.truetype(fontfile,30)
board=Image.new('RGB',(1200,73+((len(frames)+1)//2)*425),(9,16,25));draw=ImageDraw.Draw(board);draw.text((16,8),'星门掠空冰彗星 | 原生 Explore 飞行主景 · 隔离接线实测',font=ft,fill='#f5ebd6')
for i,f in enumerate(frames):
 im=Image.open(dst/f['file']).convert('RGB');im.thumbnail((580,381),Image.Resampling.LANCZOS);x=12+(i%2)*600;y=70+(i//2)*425;board.paste(im,(x,y));draw.text((x,y+384),f"{i+1:02d}  {f['caption']}",font=fq,fill='#dce7f0')
board.save(dst/'contact-sheet.jpg',quality=91)
manifest={'schema':'ATLAS-NATIVE-PROOF v1','id':'ori-comet','sourceCommit':commit,'build':build,'products':products,'routes':{r['route']:{'kind':'flight-scene','entry':'Explore 星门系统 → G 分类天体导览 → 点击星门掠空冰彗星名称（非跃迁小按钮），巡飞中按 G 开启原生场景效果。','exit':'点击返回飞行并接管，飞船实际 W 推进；重新入场后另测 Esc。两种路径均退出目标巡飞。','reset':'先切换展宽态，再关闭/重开以及切离邻体后重进，模式回到 24 m/s；比较键获得焦点。','neighbor':'在同系统打开展示 ori-belt，验证仍为邻体路线且无 ori-comet 读数。','focus':'启动后 compare 获得焦点，按钮退出与 Esc 接管后均为原游戏 CANVAS。','report':item(p/'measurements.json'),'change':{'channel':'main-renderer','action':'固定同一巡飞机位，点击切换实景对照，三维尘壳增宽；相同粒龄的几何顶点半径（压缩局部场景单位）。','before':metrics['A']['reading']['vertexRadius'],'after':metrics['B']['reading']['vertexRadius']}}},'frames':frames,'sheet':item(dst/'contact-sheet.jpg')}
if v3:
 route=manifest['routes'][r['route']];route.update(entry='Explore 星门系统 → G 分类天体导览 → 点击彗星名称。未再次按 G、对照未打开时，新版彗核和局部喷流已在原生飞行场景。',reset='42 m/s 关闭比较→24 m/s，主景保持挂载；重开和离开邻体后重新进入均复位。')
 for name in ['entry','closed','reenterDefault']:
  st=r[name];assert not st['comparisonOpen'] and st['reading']['mode']==0 and st['reading']['geometryMounted'] and st['reading']['stockCoreHidden']
 assert not r['closedPanelRouteExit']['reading'] and r['closedPanelRouteExit']['focus']=='CANVAS'
 assert r['neighbor']['id']=='ori-belt' and r['neighbor']['reading'] is None
 metrics['noSecondGDefault']={k:r[k] for k in ['entry','closed','reenterDefault','closedPanelRouteExit','neighbor']};metrics['movementAfterControlWorldUnits']=sum((j-i)**2 for i,j in zip(r['exit']['flight']['position'],r['moved']['flight']['position']))**.5
 (p/'measurements.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2)+'\n');route['report']=item(p/'measurements.json')
(dst/'native-proof.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(metrics['A/B']),json.dumps(metrics['A/A-restored']),build)

