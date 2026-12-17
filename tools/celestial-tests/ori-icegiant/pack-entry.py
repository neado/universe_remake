"""Package only actual complete native capture sessions. INPUT=private work path; OUTPUT=evidence/entry-v3."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
import json,sys,hashlib,math,shutil,subprocess
work,ev=map(Path,sys.argv[1:]); new,old=work/'cap-new',work/'cap-old'
def read(f):return json.loads(f.read_text())
def save(path,v):(ev/path).write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n')
def desc(rel):
 with (ev/rel).open('rb') as f:return {'file':rel,'sha256':hashlib.file_digest(f,'sha256').hexdigest()}
def cp(src,rel):
 p=ev/rel;p.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,p);return desc(rel)
def pix(f,box):
 with Image.open(f) as im:assert im.size==(1600,900) and im.format=='PNG';return np.asarray(im.convert('RGB').crop(box)).astype('int16')
def delta(a,b):
 d=abs(a-b);D=d.max(axis=2);return {'pixels':int(D.size),'over8':int((D>8).sum()),'meanAbsRGB':round(float(d.mean()),6)}
a=read(new/'session.json');b=read(old/'session.json');src=(work/'source').read_text().strip()
products={k:cp(work/'trial'/'dist'/k,'products/'+k) for k in a['productHashes']};assert all(a['productHashes'][k]==v['sha256'] for k,v in products.items())
route='deep-approach:ori-icegiant';frames=[]
def frame(n,cap):
 rel='frames/'+n+'.png';q=cp(new/(n+'.png'),rel);assert Image.open(ev/rel).size==(1600,900);frames.append({**q,'caption':cap,'viewport':[1600,900],'route':route,'build':a['build'],'origin':'game-capture','captureScope':'viewport'})
frame('cold','首次选中冰巨星 · 对照尚未打开')
for k,cap in [(15,'默认巡飞：近侧云层'),(45,'默认巡飞：云带与星环'),(75,'默认巡飞：掠光云丝'),(105,'默认巡飞：离开近掠弧段')]:frame(f'cold-{k}',cap)
for k,cap in [(8,'全盘风暴'),(15,'中距眼墙'),(25,'近掠云带'),(37,'侧光晨昏线')]:
 for t,h in [('a','0 h'),('b','+16 h')]:frame(f'{k}-{t}',f'{k}% {cap} · {h}')
frame('closed','G 关闭对照 · 基准 0 h 主景保留')
font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';large=ImageFont.truetype(font,25);small=ImageFont.truetype(font,17)
def sheet(items,rel,title):
 w,h=540,304;im=Image.new('RGB',(1120,60+((len(items)+1)//2)*345),'#0a151f');d=ImageDraw.Draw(im);d.text((14,10),title,font=large,fill='#f1dfaf')
 for i,(p,c) in enumerate(items):
  x=14+i%2*556;y=57+i//2*345
  with Image.open(p) as pic:im.paste(pic.convert('RGB').resize((w,h),Image.Resampling.LANCZOS),(x,y))
  d.text((x,y+h+3),c,font=small,fill='#d8ebed')
 im.save(ev/rel,quality=90)
sheet([(ev/f['file'],f['caption']) for f in frames],'contact-sheet.jpg','猎户冰巨星 · 默认进场原生巡飞 / 同一冻结构建')
cold={};fixed={};comp=[];roi=read(ev.parent/'art-v2'/'roi-boxes.json')
for i in [15,45,75,105]:
 o,n=b['pass'][i],a['pass'][i];ship=math.dist(o['position'],n['position']);pose=max(abs(x-y) for x,y in zip(o['cameraPose'],n['cameraPose'],strict=True));assert ship<1e-5 and pose<1e-5,(i,ship,pose)
 orig=cp(old/f'cold-{i}.png',f'comparison/old-cold-{i}.png');nfile=f'frames/cold-{i}.png';box=read(work/'cold-rois.json')[str(i)]
 cold[i]={'sample':i,'shipPositionDelta':ship,'cameraMaxDelta':pose,'positionQuaternionFOV':n['cameraPose'],'old':orig,'new':desc(nfile),'xyxy':box,'delta':delta(pix(ev/orig['file'],box),pix(ev/nfile,box))}
 comp.extend([(ev/orig['file'],f'{(i+1)/10:.1f}s · 旧默认主景'),(ev/nfile,f'{(i+1)/10:.1f}s · 新默认主景')])
sheet(comp,'comparison/default-entry-old-new.jpg','正常进场对照 · 新旧均未打开面板 / 同一巡飞机位')
for f in a['frames']:
 k=f['phase'];assert f['before']['camera']==f['after']['camera']==f['restored']['camera'];rest=cp(new/f'{k}-restored.png',f'controls/{k}-restored.png')
 fixed[k]={'camera':f['before']['camera'],'control':rest,'regions':{}}
 for lab,box in roi[str(k)].items():
  x,y,z=[pix(new/f'{k}-{tag}.png',box) for tag in ('a','b','restored')];ab,ba=delta(x,y),delta(x,z);assert ab['over8']>500 and ba['over8']==0
  fixed[k]['regions'][lab]={'xyxy':box,'ab':ab,'back':ba}
subprocess.run(['ffmpeg','-v','error','-y','-framerate','10','-i',str(new/'pass/%03d.jpg'),'-vcodec','libx264','-threads','2','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(ev/'flight.mp4')],check=True)
a.update(sourceCommit=src,base='4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303',oldBuild=b['build'],oldProducts=b['productHashes'],coldComparison=cold,fixedComparison=fixed,W=math.dist(a['manual0']['flight']['position'],a['manual1']['flight']['position']),continuous={'clip':desc('flight.mp4'),'nativeFrames':len(a['pass']),'seconds':len(a['pass'])/10,'flightDistance':sum(math.dist(x['position'],y['position']) for x,y in zip(a['pass'],a['pass'][1:])),'sampling':'100ms simulated time per native sequential frame. Not hardware FPS.'})
save('route-report.json',a)
rt={'kind':'flight-scene','entry':'Explore 古代星门 → G 打开天体指南 → 选择深蓝带环冰巨星。选中即安装风暴，不二次按 G。','exit':'Esc 结束并还原旧材质；W 实测移动。','reset':'G 收起 +16h，GPU 归零且材质 UUID 不变；重开为 0h。','focus':'对照打开 compare 得焦；G 关或 Esc 退出回游戏画布。','neighbor':'实选同系 ori-ice，此云壳和路线均不存在。','report':desc('route-report.json'),'change':{'channel':'main-renderer','action':'同机位点击 16h 风切变对照，实际球面及高云着色器相位改变，点回还原。','before':a['frames'][0]['before']['measured']['shearDeg'],'after':a['frames'][0]['after']['measured']['shearDeg']}}
save('native-proof.json',{'schema':'ATLAS-NATIVE-PROOF v1','id':'ori-icegiant','sourceCommit':src,'build':a['build'],'products':products,'routes':{route:rt},'frames':frames,'sheet':desc('contact-sheet.jpg')})

