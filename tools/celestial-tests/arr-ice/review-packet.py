"""Complete a packed 8-frame operation set with independent old/new common-camera comparisons
and a continuous player-driven screencast. No synthesized evidence or retouching.
Usage: python review-packet.py evidence_dir oldcapture newcapture film_dir old_build_dir new_unrecorded_timing_capture
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,sys,shutil,hashlib,math,statistics,subprocess
import numpy as np
out,old,new,film,oldbuild,performance=map(Path,sys.argv[1:])
def load(p):return json.loads(p.read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def dump(file,obj):file.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
def ref(p):return dict(file=p.relative_to(out).as_posix(),sha256=sha(p))
m=load(out/'native-proof.json');report=load(out/'trial.json');tr=report['trial'];baseline=load(old/'baseline.json')
C=out/'comparison';C.mkdir(exist_ok=True);F=out/'flight';F.mkdir(exist_ok=True)
normal=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',17,index=2)
sheet=Image.new('RGB',(1000,4*352+82),'#121e24');d=ImageDraw.Draw(sheet)
d.text((12,9),'旧 / 新 · 原生 Explore 同机位裸露地表 | 左：旧球面网 / 右：主断裂与错断双脊',font=normal,fill='white')
d.text((12,38),'相同相机、曝光、画质和巡飞时间点。仅此对照使用双构建；操作证据均在新版冻结构建。',font=normal,fill='#c1ccd0')
pairs=[];baseviews={v['phase']:v['fixed'] for v in baseline['views']}
poses=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('survey-registry.mjs'))],text=True))
for i,frame in enumerate(tr['frames']):
 ph=frame['phase'];oc=baseviews[ph]['camera'];nc=frame['before']['camera'];err=max(abs(a-b) for a,b in zip(oc[3:],nc[3:]))
 assert err<=1e-5 and frame['before']['phase']==baseviews[ph]['phase'],(ph,oc,nc)
 local=poses[str(ph)];q=np.asarray(oc[3:7]);# live camera -Z axis, compare prescribed survey bearing independently.
 x,y,z,w=q;forward=np.array([-2*(x*z+y*w),-2*(y*z-x*w),-(1-2*(x*x+y*y))]);forward/=np.linalg.norm(forward)
 assert np.dot(forward,local['lookDirection'])>1-1e-8
 drift=float(np.linalg.norm(np.array(oc[:3])-nc[:3]));
 op=C/f'{ph:02d}-legacy.png';shutil.copy(old/f'{ph}-a.png',op);npng=out/f'{ph:02d}-a.png';roi=report['measurements'][str(ph)]['roi']
 A,B=[np.array(Image.open(f).convert('RGB').crop(roi),dtype=float) for f in [op,npng]]
 for j,p in enumerate([op,npng]):
  im=Image.open(p).convert('RGB');assert im.size==(1280,800)
  x=500*j;y=82+352*i
  sheet.paste(im.resize((500,312),Image.Resampling.LANCZOS),(x,y))
  d.text((x+10,y+314),f'{ph}% '+('旧网格/等距条纹' if j==0 else '新断裂/局部低谷，保持同机位'),font=normal,fill='#d8e5e7')
 pairs.append(dict(phase=ph,old=ref(op),revised=ref(npng),viewport=[1280,800],oldCamera=oc,newCamera=nc,matchedBodyRelativePoseFromSharedTrajectory=local,worldCameraDistanceDelta=drift,orientationAndFovMaxDelta=err,exposure=1.0,roi=roi,rgbMAE=float(np.abs(A-B).mean())))
sheet.save(C/'old-new.jpg',quality=91)
for f in ['sequence.json','flight.mp4']:shutil.copy(film/f,F/f)
shutil.copy(new/'default-entry.png',out/'default-entry.png')
for folder,stem in [(old,'old'),(performance,'new')]:shutil.copy(folder/'flight-track.json',F/f'{stem}-track.json')
def stats(k):
 r=load(F/(k+'-track.json'));a=np.asarray(r['rows'],dtype=float);dt=np.diff(a[:,0]);steps=np.linalg.norm(np.diff(a[:,2:5],axis=0),axis=1)
 assert np.min(np.diff(a[:,1]))>=0 and np.ptp(a[:,1])>.72
 return dict(preset=r['preset'],samples=len(a),startPhase=a[0,1],endPhase=a[-1,1],timeSeconds=dt.sum()/1000,medianFrameMs=round(float(np.median(dt)),2),p95FrameMs=round(float(np.percentile(dt,95)),2),observedFPS=round(1000./np.mean(dt),3),pathUnits=round(steps.sum(),4),maxStepUnits=round(steps.max(),4),raw=ref(F/(k+'-track.json')))
legacy,revised=stats('old'),stats('new');assert legacy['preset']==revised['preset']
seq=load(F/'sequence.json')
fn=out/'comparison.json'
dump(fn,dict(legacySource='4d76194e780638417d24f89450a3d2c64052af69cb68995ba34694a6ffd3caf4',sourceCommit=m['sourceCommit'],devBase='f56f4c9ea2e4ed24efc65b20301e4bd3273e0c70f4c3a0f94a9d8304749a6d47',purpose='Side-by-side renders of the old and revised geology on the same camera path and exposure. Legacy comparison is rebuilt on the common host; the historical unmodified freeze remains in ../native.',legacyBuild={f:sha(oldbuild/'dist'/f) for f in ['atlas-drift.html','explore/atlas-explore.html']},newProducts=m['products'],newBuild=m['build'],oldNew=pairs,comparisonSheet=ref(C/'old-new.jpg'),oldTiming=legacy,newTiming=revised,continuousFlight=dict(frames=len(seq['rows']),durationSeconds=seq['rows'][-1]['t']-seq['rows'][0]['t'],clip=ref(F/'flight.mp4'),frameLog=ref(F/'sequence.json'))))
report['artReview']=ref(fn);dump(out/'trial.json',report)
route=next(iter(m['routes']));mr=m['routes'][route]
mr['entry']='Explore 星图选择远轨冰原后，默认即挂载新巡飞地形；无需 G。G 仅打开对照控件。';mr['neighbor']='arr-desert 没有本目标专属 HUD；再经星图返回 arr-ice，默认裸露。';mr['focus']='实景观测打开聚焦比较键；Esc 或返回飞行按钮均使 explore-canvas 恢复焦点。';mr['report']=ref(out/'trial.json')
m['frames']=[f for f in m['frames'] if f['file']!='default-entry.png']
m['frames'].insert(0,dict(**ref(out/'default-entry.png'),origin='game-capture',captureScope='viewport',viewport=[1280,800],route=route,build=m['build'],caption='正常星图进场，未按 G 已绘制新默认裸露断裂地表'))
dump(out/'native-proof.json',m)
print('Old/new cameras and ROIs:',[(v['phase'],v['orientationAndFovMaxDelta'],v['rgbMAE']) for v in pairs]);print('Performance:',legacy,revised)
