"""Summarize two real native flights on the same host and survey trajectory.
Run AFTER package-proof.py. Never count legacy frames or a montage as a new game frame.
compare-v2.py NEW_CAPTURE OLD_CAPTURE NEW_EVIDENCE CONTROL_EXPLORE_HTML
"""
import json,sys,shutil,hashlib,subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
n,o,e,control=map(Path,sys.argv[1:5])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def copy(file,rel):
 p=e/rel;p.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(file,p);return {'file':rel,'sha256':sha(p)}
def readjson(p):return json.loads(p.read_text())
rec=readjson(e/'native-proof.json');tr=readjson(e/'trial.json');prev=readjson(o/'trial.json');frames=tr['frames']
def camera(f):return np.array(f['before']['camera'])
def stats(a):
 a=np.asarray(a).astype(float);hot=((a[:,:,0]>135)&(a[:,:,0]>1.65*a[:,:,1])&(a[:,:,1]>1.25*a[:,:,2]))
 return {'meanRGB':a.mean(axis=(0,1)).tolist(),'incandescentFraction':float(np.mean(hot))}
sheet=Image.new('RGB',(1150,1120),'#0c101c');draw=ImageDraw.Draw(sheet)
font=lambda sz:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',sz)
draw.text((12,9),'VELA   /   BASALT  RIFT',font=font(26),fill='#f9d8bd')
draw.text((12,51),'Left: legacy material replay    |    Right: revised native renderer    |    same survey, fresh flow, fixed exposure',font=font(17),fill='white')
pairs=[]
for ix,(f,old) in enumerate(zip(frames[:3],prev['frames'][:3])):
 phase=f['phase'];assert phase==old['phase']
 aa=Image.open(o/old['pathA']).convert('RGB');bb=Image.open(n/f['pathA']).convert('RGB');assert aa.size==bb.size==(1200,760)
 base=copy(o/old['pathA'],f'legacy-control/{phase:02}.png')
 x,y,w,h=tr['measurements'][ix]['roiXYWH']; box=x,y,x+w,y+h
 oldC,newC=camera(old),camera(f);quat=float(abs(np.dot(oldC[3:7],newC[3:7])));assert abs(quat-1)<.0007 and oldC[7]==newC[7]
 pairs.append({'phase':phase,'legacy':base,'rework':tr['measurements'][ix]['fresh'],'legacyCamera':oldC.tolist(),'reworkCamera':newC.tolist(),'worldCenterTranslationUnits':float(np.linalg.norm(oldC[:3]-newC[:3])),'absOrientationDot':quat,'roiXYWH':[x,y,w,h],'legacyROI':stats(aa.crop(box)),'reworkROI':stats(bb.crop(box))})
 for col,im in enumerate([aa,bb]):
  thumb=im.resize((510,323),Image.Resampling.LANCZOS);sheet.paste(thumb,(33+570*col,89+ix*340))
 draw.text((38,90+ix*340),f'{phase}%  LEGACY',font=font(14),fill='#ffe8c4');draw.text((610,90+ix*340),f'{phase}%  REWORK',font=font(14),fill='#ffe8c4')
sheet.save(e/'legacy-new.jpg',quality=91)
default=copy(n/'normal-entry.png','frames/default-entry.png')
rec['frames'].append({**default,'caption':'Normal catalog approach before G; default rift already mounted and drawn','route':'deep-approach:vela-lava','build':rec['build'],'origin':'game-capture','captureScope':'viewport','viewport':[1200,760]})
report={'replayBase':'f56f4c9ea2e4ed24efc65b20301e4bd3273e0c70f4c3a0f94a9d8304749a6d47','legacySource':'8d25b8d6caf1b4dc84d23734bbf989105a195788af42c6643c5561d6f7d00bb7','newBuild':rec['build'],'controlExploreSHA256':sha(control),'legacyBaselineNote':'Old material on identical current survey path; not the old published frozen product. The orbiting center may translate between runs; same body-relative pose, star/exposure settings and field of view.','comparison':pairs,'oldPerf':prev['perf'],'newPerf':tr['perf'],'oldTrace':copy(o/'trial.json','legacy-control/trial.json'),'newFlight':copy(n/'continuous.webm','continuous.webm'),'sheet':{'file':'legacy-new.jpg','sha256':sha(e/'legacy-new.jpg')}}
def encoded(clip):
 proc=subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_frames','-show_entries','frame=best_effort_timestamp_time','-of','json',str(clip)],capture_output=True,check=True)
 ts=[float(f['best_effort_timestamp_time']) for f in json.loads(proc.stdout)['frames']];dt=np.diff(ts);assert len(ts)>30
 return {'frames':len(ts),'intervalMedianMS':float(np.median(dt)*1000),'intervalP95MS':float(np.quantile(dt,.95)*1000),'fps':(len(ts)-1)/(ts[-1]-ts[0]),'elapsedSec':ts[-1]-ts[0]}
report['comparablePerformance']={'method':'Same 1200x760 software renderer and VP8 canvas.captureStream(12), same 5→84% production fly-by. Decoded frame delivery, not GPU-only render time or hardware FPS.','old':encoded(o/'continuous.webm'),'new':encoded(n/'continuous.webm')}
report['legacyClip']=copy(o/'continuous.webm','legacy-control/continuous.webm')
(e/'revision.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');(e/'native-proof.json').write_text(json.dumps(rec,ensure_ascii=False,indent=2)+'\n')
