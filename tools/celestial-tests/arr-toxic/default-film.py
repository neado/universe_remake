"""Pair actual no-G canvas footage by each native route's body-relative camera path.
No generated / interpolated frames. Times approximate within capture cadence,
anchored to recording start; exact phase checks are in held full-viewport PNGs.
"""
from pathlib import Path
import json,numpy as np,subprocess,sys,io,shutil
from PIL import Image,ImageDraw,ImageFont
new,old=map(Path,sys.argv[1:3])
p=new/'controls/v2-own-route';p.mkdir(parents=True,exist_ok=True)
for f in ['continuous-flight.webm','continuous.json']:shutil.copyfile(old/f,p/f)
axis=np.array([.64,.195,.743]);axis=axis/np.linalg.norm(axis)
N=np.array([0,1,0])
def predict(t,new):
 e=t*t*(3-2*t);bow=np.sin(np.pi*t)**2
 a=(-.45+.80*e+.74*bow) if new else (-.48+.91*e)
 ray=axis*np.cos(a)+np.cross(N,axis)*np.sin(a)+N*(N@axis)*(1-np.cos(a))
 ray+=N*((.07+.16*bow+.08*np.cos(2.7*t)) if new else (.045+.09*np.cos(2.7*t)))
 return ray/np.linalg.norm(ray)*(4.34-(1.85 if new else 1.98)*np.sin(np.pi*t)**1.65)
w,h=470,310;sheet=Image.new('RGB',(w*2,(h+40)*3),'#131920');dr=ImageDraw.Draw(sheet);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
rows=[]
for j,d in enumerate([old,new]):
 v=d/'continuous-flight.webm';record=json.loads((d/'continuous.json').read_text());log=record['samples']
 times=np.array([float(f) for f in subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries','frame=best_effort_timestamp_time','-of','csv=p=0',str(v)]).decode().splitlines() if f.strip()])
 grid=np.array([predict(t/1000,j) for t in range(1001)]);dat=[]
 for sm in log:
  if not sm.get('observation'):continue
  rot=sm['observation'];cam=np.array(rot['localCameraInRadii']);dd=np.linalg.norm(grid-cam,axis=1);k=int(np.argmin(dd));dat.append((sm['ms']/1000,k/1000,float(dd[k]),rot['eyeIncidenceDeg']))
 for i,trg in enumerate([.28,.53,.76]):
  t,u,err,ang=min(dat,key=lambda x:abs(x[1]-trg));idx=int(np.argmin(abs(times-t)));assert err<.006 and abs(u-trg)<.009
  cmd=['ffmpeg','-loglevel','error','-threads','1','-i',str(v),'-vf','select=eq(n\\,%d)'%idx,'-frames:v','1','-threads','1','-vcodec','png','-f','image2pipe','pipe:1']
  im=Image.open(io.BytesIO(subprocess.check_output(cmd))).convert('RGB');im.thumbnail((w,h));x=j*w;y=i*(h+40);sheet.paste(im,(x,y));dr.text((x+5,y+h+2),'V%d uninterrupted default | %.1f%% | %.1f deg'%(j+2,100*u,ang),font=font,fill='white')
  rows.append({'version':j+2,'targetPhase':trg,'nearestRoutePhase':u,'cameraFitDistanceInRadii':err,'eyeAngleDeg':ang,'actualRecordedFrameIndex':idx,'framePresentationSec':times[idx],'telemetrySec':t,'frameOffsetSec':times[idx]-t})
sheet.save(new/'default-flyby-comparison.jpg',quality=92);(new/'default-flyby-comparison.json').write_text(json.dumps({'method':'Nearest recorded native video frame, not interpolated. Phase fitted from measured camera in body radii to its corresponding V2/V3 route. Frame-to-telemetry time uncertainty limited by recorder sampling and its start latency; see offsets. Exact comparisons use held PNGs.','rows':rows},indent=2)+'\n')
