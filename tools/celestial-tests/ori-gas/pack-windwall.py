"""Process real native game captures, never synthesize the frames. Run from the slot recovery directory."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import hashlib,json,shutil,sys,subprocess,numpy as np,statistics as st
ROOT=Path(sys.argv[1]).resolve();EV=Path(sys.argv[2]).resolve();source=sys.argv[3] if len(sys.argv)>3 else '93fde24fff848a184ec9996ae05b8d154a0e636990436fbef608dd695633f48c'
raw=ROOT/'captures';ctrl=ROOT/'strict-control';EV.mkdir(exist_ok=True,parents=True)
def mkdir(name):x=EV/name;x.mkdir(exist_ok=True,parents=True);return x
def load(f):return json.loads(Path(f).read_text())
def save(f,data):Path(f).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def hashf(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def meta(p):return {'file':str(p.relative_to(EV)),'sha256':hashf(p)}
r=load(raw/'replay.json');old=load(ctrl/'replay.json');assert r.get('finished') and old.get('finished')
frames=mkdir('frames');matches=mkdir('matched');perf=mkdir('performance')
captions={'01-default-no-g':'默认进场｜未打开 G，原生云带已在球体上','02-day-side':'巡飞｜日侧半球和环前缘','03-follow-front':'追迹｜沿同一云界接近','04-wall-approach':'日侧回望｜掠过暗眼墙后从另一侧拉远','05-fixed-far':'固定远景｜同主景，目标和环为独立几何','06-fixed-medium':'固定中景｜明暗剪切带与断续高云','07-fixed-close':'固定近景 A｜0 h，深色涡心与纬向分界','08-fixed-t12':'固定近景 B｜12 h，南北云迹逆向','09-fixed-t36':'固定近景 C｜36 h，剪切累积','11-egress':'回飞｜离开前沿后的行星与环'}
for key in captions:shutil.copyfile(raw/(key+'.png'),frames/(key+'.png'))
for key in ['05-fixed-far','06-fixed-medium','07-fixed-close']:shutil.copyfile(ctrl/(key+'.png'),matches/('old-'+key+'.png'))
# A-return is retained separately; do not count a deliberately repeated view.
shutil.copyfile(raw/'10-fixed-return.png',matches/'return-A.png')
fontp='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
def grid(items,dest,cols,w):
 rows=(len(items)+cols-1)//cols;h=w*800//1280;pad=9;foot=34
 sheet=Image.new('RGB',(cols*(w+pad)+pad,rows*(h+foot+pad)+pad),(8,17,27));dr=ImageDraw.Draw(sheet);font=ImageFont.truetype(fontp,17,index=2)
 for i,(p,c) in enumerate(items):
  x=pad+(i%cols)*(w+pad);y=pad+(i//cols)*(h+foot+pad)
  with Image.open(p) as im:sheet.paste(im.convert('RGB').resize((w,h),Image.Resampling.LANCZOS),(x,y))
  dr.text((x,y+h+3),c,font=font,fill=(219,233,239))
 sheet.save(dest,quality=90,subsampling=0)
grid([(frames/(k+'.png'),v) for k,v in captions.items()],EV/'overview.jpg',2,540)
pairs=[];alignment={}
for k,i in [('05-fixed-far','远景'),('06-fixed-medium','中景'),('07-fixed-close','近景')]:
 a=old['reports'][k]['pose'];b=r['reports'][k]['pose'];alignment[k]={'old':a,'new':b,'maxAbs':max(abs(x-y) for x,y in zip(a,b))};pairs.extend([(matches/('old-'+k+'.png'),'旧材质 · '+i+'（相同新航迹）'),(frames/(k+'.png'),'新版 · '+i+'（相同机位与曝光）')])
assert all(v['maxAbs']<=.000001 for v in alignment.values()),'absolute camera matching failed';grid(pairs,matches/'matched.jpg',2,590);save(matches/'camera.json',alignment)
for f in [raw/'replay.json',ctrl/'replay.json']:
 shutil.copyfile(f,EV/('replay.json' if f.parent==raw else 'matched/control-replay.json'))
for data in ['oldrun','newrun']:
 d=mkdir('performance/'+data);shutil.copyfile(ROOT/data/'perf.json',d/'timeline.json')
 for f in (ROOT/data).glob('*.jpg'):shutil.copyfile(f,d/f.name)
A=frames/'07-fixed-close.png';B=frames/'08-fixed-t12.png';C=frames/'09-fixed-t36.png';AA=matches/'return-A.png'
def roi(p,box):return np.asarray(Image.open(p).convert('RGB').crop(tuple(box)),dtype='float32')
def difference(a,b):
 d=np.abs(a-b);return dict(meanRGB8=float(d.mean()),above8=int((d.max(2)>8).sum()),n=int(d.shape[0]*d.shape[1]),before=a.mean((0,1)).tolist(),after=b.mean((0,1)).tolist())
boxes=load(ROOT/'rois.json');rec={}
for name,box in boxes.items():rec[name]={'xyxy':box,'T12':difference(roi(A,box),roi(B,box)),'T36':difference(roi(A,box),roi(C,box)),'return':difference(roi(A,box),roi(AA,box))}
save(EV/'measured.json',rec)
# Keep true browser screencast video presentation times, not input-smoothed or sped up; never skip saved frames.
clip=raw/'flight-frames';times=load(clip/'timeline.json');assert len(times)>10
cat=['ffconcat version 1.0'];tb=[]
for i,t in enumerate(times):
 cat.append("file '"+str((clip/t['file']).resolve())+"'")
 if i+1<len(times):
  dur=times[i+1]['t']-t['t'];assert dur>=0;cat.append('duration '+str(max(.001,dur)));tb.append(dur)
lst=ROOT/'clip.ffconcat';lst.write_text('\n'.join(cat)+'\n');subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(lst),'-fps_mode','vfr','-c:v','libx264','-crf','23','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart',str(EV/'no-g-flight.mp4')],check=True)
save(EV/'no-g-timestamps.json',{'originalFrames':times,'spanSeconds':times[-1]['t']-times[0]['t'],'capture':'CDP full viewport screencast JPEG, native arrival through approach; no clip cuts or interpolated frames. 25Hz input timestamp-rounding at final mp4 only.'})
products={n:meta(EV/'products'/n) for n in ['atlas-drift.html','explore/atlas-explore.html']};build=hashlib.sha256(''.join(k+' '+v['sha256']+'\n' for k,v in products.items()).encode()).hexdigest();rt='deep-approach:ori-gas'
main=rec['cloud-face']['T12'];delta=r['takeover']['displacement']
manifest={'schema':'ATLAS-NATIVE-PROOF v1','id':'ori-gas','sourceCommit':source,'build':build,'products':products,'routes':{rt:{'kind':'flight-scene','entry':'Explore → ancient-gate → 天体导览 → 星门守望气态巨星。未打开 G 时在正式 Three.js 场景渲染云体；G 仅打开测风操作。','exit':f'点击返回飞行恢复 CANVAS；W 实测移动 {delta:.4f} 世界单位；重新进入后 Esc 退出。','reset':'关闭观测保留本体云层并回到 0 h。重开 G 后焦点为 compare；离开后重进也从 0 h 开始。','neighbor':'从目录切到 ori-icegiant，路由与实际渲染读值均属于它自己的系统，不继承本目标的风场。','focus':'开始实景观测 → compare；关闭返回 launch；返回飞行或 Esc 还原 CANVAS。','change':{'channel':'main-renderer','action':'同机位点比较，云层两向纬度平流 0 → 12 → 36 → 0 h。环影和相机不读取历元。','before':'0 h: 0° / 0°','after':f'12 h: +20.54° / −19.07°; ROI {main["above8"]}/{main["n"]} pixels >8; mean Δ {main["meanRGB8"]:.3f}/255'},'report':meta(EV/'replay.json')}},'frames':[{**meta(frames/(k+'.png')),'caption':v,'origin':'game-capture','captureScope':'viewport','build':build,'route':rt,'viewport':[1280,800]} for k,v in captions.items()],'sheet':meta(EV/'overview.jpg')}
save(EV/'native-proof.json',manifest)
print(json.dumps({'matched':{k:v['maxAbs'] for k,v in alignment.items()},'roi':{k:[v['T12']['meanRGB8'],v['return']['meanRGB8']] for k,v in rec.items()},'clipSeconds':sum(tb),'count':len(times),'build':build,'w':delta}))
