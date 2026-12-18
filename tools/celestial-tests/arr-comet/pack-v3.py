from pathlib import Path
import json,hashlib,statistics,shutil,subprocess,math,sys
from PIL import Image,ImageDraw,ImageFont,ImageChops,ImageStat
from collections import Counter
R=Path(sys.argv[1]).resolve();P=Path.cwd();E=P/'docs/celestial/arr-comet/evidence/vents-57'
E.mkdir(parents=True,exist_ok=True)
N=R/'out/new/arr-comet';O=R/'out/legacy/arr-comet'
def read(f):return json.loads(f.read_text())
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def art(f):return {'file':f,'sha256':sha(E/f)}
def dump(f,v):(E/f).write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n')
def cp(p,name):q=E/name;q.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,q);return art(name)
def dims(f):
 with Image.open(f) as im:return list(im.size)
def mn(v):return sum(ImageStat.Stat(v).mean)/3
def sumabs(p,q,box):
 a=Image.open(p).convert('RGB').crop(box);b=Image.open(q).convert('RGB').crop(box);d=ImageChops.difference(a,b)
 peak=ImageChops.lighter(ImageChops.lighter(*d.split()[:2]),d.split()[2])
 return {'meanA':mn(a),'meanB':mn(b),'mae':mn(d),'changedAt8':sum(peak.histogram()[8:]),'total':a.width*a.height}
def stats(xs):return {'n':len(xs),'p50_ms':statistics.median(xs),'p95_ms':sorted(xs)[int(.95*(len(xs)-1))]}
src=sys.argv[2]
route='deep-approach:arr-comet'
base='07e7a9cb1eaa8832cb37e6a942a28f68db2360afb0d38184bab283ea14be98c5'
products={k:cp(R/'new/dist'/k,'products/'+k) for k in ['atlas-drift.html','explore/atlas-explore.html']};build=hashlib.sha256(''.join(f'{k} {v["sha256"]}\n' for k,v in products.items()).encode()).hexdigest()
df=read(N/'frames.json');old=read(O/'frames.json');trajectory=read(R/'out/flight/arr-comet/flight.json');life=read(R/'out/lifecycle.json');esc=read(N/'esc.json')
frames=[];oldset=[];regions=[];poses=[];x,y,w,h=(400,190,190,308)
for name,cap in [('default-entry','Default approach with no G comparison panel')]+[(f'{p}-{mode}',f'{p}% of native flyby: '+('A compact torn fan' if mode=='a' else 'B lifted and diluted fronts')) for p in (10,31,52,72,88) for mode in 'ab']:
 f=name+'.png';a=cp(N/f,'frames/'+f);frames.append({**a,'route':route,'build':build,'origin':'game-capture','captureScope':'viewport','caption':cap,'viewport':dims(N/f)})
for j,p in enumerate((10,31,52,72,88)):
 a=cp(O/f'{p}-a.png',f'old-control/{p}-a.png');b=old['frames'][j]['before']['camera'];c=df['frames'][j]['before']['camera'];diff=[round(v-u,7) for u,v in zip(b,c)]
 assert diff==[0]*8, ('unmatched camera',p,diff)
 poses.append({'legacyToNewRGB':sumabs(O/f'{p}-a.png',N/f'{p}-a.png',(x,y,x+w,y+h)),'phase':p,'oldCamera':b,'newCamera':c,'worldDeltaXYZQuaternionFov':diff})
 oldset.append({**a,'viewport':[1200,760],'phase':p,'controlProductSha':sha(R/'old/dist/explore/atlas-explore.html')})
for row in df['frames']:
 p=row['phase'];box=(x,y,x+w,y+h);pair=sumabs(N/f'{p}-a.png',N/f'{p}-b.png',box);restore=sumabs(N/f'{p}-a.png',N/f'{p}-restored.png',box)
 regions.append({'phase':p,'ROI':[x,y,w,h],'operation':pair,'restore':restore,'a':row['before'],'b':row['after'],'back':row['restored']})
assert all(r['operation']['mae']>r['restore']['mae']+.1 for r in regions)
def font(s):return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',s,index=2)
def sheet(name,items,cols,title):
 W=420;H=300;im=Image.new('RGB',(cols*W+20,75+math.ceil(len(items)/cols)*H),(12,19,27));d=ImageDraw.Draw(im);d.text((12,12),title,font=font(23),fill='#e8daba')
 for i,(p,cap) in enumerate(items):
  x=10+i%cols*W;y=69+i//cols*H;s=Image.open(p).convert('RGB');s.thumbnail((W-10,255),Image.Resampling.LANCZOS);im.paste(s,(x,y));d.text((x,y+256),cap,font=font(16),fill='#c3d9df')
 im.save(E/name,optimize=True)
sheet('contact-sheet.png',[(N/f'{p}-{m}.png',f'{p}% · '+('初期局部喷发 A' if m=='a' else '晚期外展减淡 B')) for p in (10,31,52,72,88) for m in 'ab'],2,'沙海冰彗星：沿彗核巡飞 | 同一实景机位 A / B')
sheet('old-new.png',[(d/f'{p}-a.png',f'{p}% · '+label) for p in (10,31,52,72,88) for d,label in [(O,'V2 · 原双锥与等宽纹'),(N,'V3 · 核面喷口与双尾')]],2,'同曝光、同路线五档美术对照  |  左旧  右新')
for f,dest in [(O/'frames.json','old-control/camera-perf.json'),(N/'frames.json','readouts.json')]:cp(f,dest)
clip=cp(R/'flight.webm','flight.webm');flight=trajectory['traj'];perf={'oldHeld':stats(old['perf']),'newHeld':stats(df['perf']),'newContinuousWhileRecording':stats([t['dt'] for t in flight[1:]]),'method':'29 consecutive rAF deltas at held 10% phase, same camera/1200×760/perf/SwiftShader. Not GPU timers or hardware benchmarks. Clip capture overhead included only in separate continuous trace.'}
report={'source':src,'build':build,'dev':base,'defaultEntry':df['defaultFrame'],'frames':regions,'alignedComparison':poses,'oldFrames':oldset,'legacyControlProduct':oldset[0]['controlProductSha'],'trajectory':trajectory,'performance':perf,'video':clip,'lifecycle':life,'escapeExit':esc,'nativeEntry':df['entry'],'glyphs':df['fonts'],'errors':df['errors']}
# Do not count restored frames as distinct screenshot scenes. Keep their actual
# measured region bytes as auxiliary evidence; raw native originals remain intact.
rest=[]
for ph in (10,31,52,72,88):
    n=f'{ph}-restored.png';imt=Image.open(N/n).convert('RGB').crop((x,y,x+w,y+h))
    name=f'restore-roi/{ph}-restored.png';path=E/name;path.parent.mkdir(parents=True,exist_ok=True);imt.save(path)
    orig=Image.open(N/f'{ph}-a.png').convert('RGB').crop((x,y,x+w,y+h));assert imt.tobytes()==orig.tobytes()
    rest.append({**art(name),'xywh':[x,y,w,h],'phase':ph,'restoredFullViewportRawSHA256':sha(N/n),'AandRestoreRGBBytesSHA256':hashlib.sha256(imt.tobytes()).hexdigest()})
report['restoredPatches']=rest
report['priorDefaultFlight']=cp(R/'oldflight.webm','old-control/default.webm')
report['priorDefaultTrace']=cp(R/'out/oldflight/arr-comet/flight.json','old-control/default.json')
# Actual rectangular patches on 1200 x 760 raw V2/V3 screenshots. No interface elements.
report['materialRegions52']=[{'name':n,'boxXYXY':box,'difference':sumabs(O/'52-a.png',N/'52-a.png',box)} for n,box in [
 ('nucleus interior',(638,362,699,403)),('source to inner front',(544,310,631,398)),
 ('inner tail structure',(315,133,478,231)),('distal separated tails',(207,65,348,160))]]
cp(R/'out/draw/arr-comet/draw.json','vent-geometry.json')
dump('report.json',report)
near=regions[2];dt=near['operation']
manifest={'schema':'ATLAS-NATIVE-PROOF v1','id':'arr-comet','sourceCommit':src,'build':build,'products':products,'routes':{route:{'kind':'flight-scene','entry':'Arrakis G guide > 沙海掠空冰彗星: default A is mounted before observation. G opens comparison.','exit':'Esc and the in-game exit button returned to the flight canvas.','focus':'G close restored launch-button focus, reopen focussed compare; both exits returned focus to explore-canvas.','reset':'B then G close restores default A while the effect stays mounted; G reopen reports A again.','neighbor':'G guide to arr-gas returned no comet route/state, returning to arr-comet yields default A.','movement':'Active flyby moved across the nucleus and pilot W accelerated after exit (see trace).','change':{'channel':'main-renderer','action':'Compare on real held flight: actual physical vertex positions scale outwards and dust opacity falls.','before':f"52% A: scale 11.825; ROI {dt['meanA']:.3f}",'after':f"52% B: scale 20.339; ROI {dt['meanB']:.3f}; RGB MAE {dt['mae']:.3f}"},'report':art('report.json')}},'frames':frames,'sheet':art('contact-sheet.png')}
dump('native-proof.json',manifest)
print(json.dumps({'build':build,'source':src,'products':products,'perf':perf,'poses':poses,'ROIs':[r['operation'] for r in regions],'video':clip,'default':df['defaultFrame'],'W':life['manualHeld']['vector']['velocity']},indent=2))
