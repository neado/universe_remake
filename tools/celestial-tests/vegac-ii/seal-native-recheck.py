import argparse,hashlib,json,shutil,pathlib
import numpy as np
from PIL import Image,ImageDraw,ImageFont
cli=argparse.ArgumentParser()
cli.add_argument('id')
cli.add_argument('proof',type=pathlib.Path)
cli.add_argument('--dist',type=pathlib.Path,default=pathlib.Path('dist'))
args=cli.parse_args()
proof=args.proof
raw_report=proof/'replay.json'
r=json.loads(raw_report.read_text())
assert r['id']==args.id
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def artifact(p):return {"file":p.relative_to(proof).as_posix(),"sha256":sha(p)}
keys=['atlas-drift.html','explore/atlas-explore.html']
products={}
for key in keys:
 p=proof/'products'/key
 p.parent.mkdir(parents=True,exist_ok=True)
 if (args.dist/key).exists():shutil.copyfile(args.dist/key,p)
 products[key]=artifact(p)
build=hashlib.sha256("".join(k+" "+v["sha256"]+"\n" for k,v in products.items()).encode()).hexdigest()
rect=tuple(r['fixed'])
def rgb(name,box=rect):
 with Image.open(proof/name) as im:
  return np.array(im.convert("RGB").crop(box),dtype=np.int16)
a=rgb(r['before'])
b=rgb(r['after'])
undo=rgb(r['undo'])
i=rgb(r['initialRef'])
reopened=rgb(r['reopened'])
change=np.abs(a-b)
pixels=change.shape[0]*change.shape[1]
metric=lambda x:int((np.max(np.abs(x),axis=2)>8).sum())
real=metric(change)
back=metric(a-undo)
again=metric(i-reopened)
assert real>50,(args.id,real,'no significant native effect in test region')
assert back<=max(10,real*0.01) and again<=max(10,real*0.01),(args.id,back,again,'state may not have restored renderer')
r['measurement']={
 "roi":{"xyxyScreenPx":rect,"cropUsedForMeasurementOnly":True},
 "pixelMetric":"任一 RGB 通道绝对变化 > 8/255",
 "beforeToAfterChangedPixels":real,"totalPixels":pixels,
 "meanAbsoluteRGBDifference":float(np.mean(change)),
 "undoVsBeforeChangedPixels":back,"reopenedVsDefaultChangedPixels":again,
 "beforeFullViewport":r['before'],"afterFullViewport":r['after'],
 "controlFramesExcludedFromContactSheet":True}
raw_report.write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n')
route='atlas-orbit:'+args.id
frames=[]
seen=[]
for f in r['frames']:
  p=proof/f['file']
  with Image.open(p) as im:
   # Check a broad view field, not status labels or focus rings, for duplicates.
   snap=np.array(im.convert('RGB').crop((270,220,1170,670)).resize((180,90)),dtype=np.int16)
  if frames and any(metric(snap-x)<12 for x in seen):continue
  seen.append(snap)
  frames.append({**artifact(p),'caption':f['caption'],'route':route,'build':build,'origin':'game-capture','captureScope':'viewport','viewport':r['viewport']})
assert 8<=len(frames)<=16,(args.id,'8–16 distinct captures required',len(frames))
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',18,index=2)
sheet=Image.new("RGB",(1512,((len(frames)+2)//3)*339),(11,17,28));draw=ImageDraw.Draw(sheet)
for number,f in enumerate(frames,1):
 img=Image.open(proof/f['file']).convert('RGB')
 img.thumbnail((484,297),Image.Resampling.LANCZOS)
 x=(number-1)%3*504+9;y=(number-1)//3*339+8
 sheet.paste(img,(x,y));draw.text((x,y+300),f"{number:02d}  {f['caption'][:30]}",font=font,fill=(230,235,244))
sheet.save(proof/'sheet.png')
record={"schema":"ATLAS-NATIVE-PROOF v1","id":args.id,"sourceCommit":r['sourceCommit'],"build":build,"products":products,"routes":{route:{"kind":"native-instrument",**{key:r[key] for key in ['entry','exit','reset','focus','neighbor']},"report":artifact(raw_report),"change":{"action":r['action'],"channel":"instrument-renderer","before":f"操作前原图是比较基线；撤销该操作后相对基线变化 {back}/{pixels} 像素","after":f"操作后相对基线变化 {real}/{pixels} 像素（任一 RGB 通道绝对变化 > 8）"}}},"frames":frames,"sheet":artifact(proof/'sheet.png')}
(proof/'native-proof.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
print(args.id, 'passed visual delta:',real,'of',pixels,'undo',back,'reopened',again,'distinct frames',len(frames))
