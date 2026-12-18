"""Encode the uninterrupted CDP compositor observations in presentation order.
No interpolation, audio, cuts, logos, fabricated intermediate frames or playback
speed-up. An ffconcat timeline preserves the recorded real timestamps.
"""
from pathlib import Path
import hashlib,json,sys,subprocess
e=Path(sys.argv[1]).resolve();rec=json.loads((e/'cold-flight-log.json').read_text());stamps=rec['stamps']
assert len(stamps)>9 and all(y>=x for x,y in zip(stamps,stamps[1:]));assert rec['steps']['coldEntry']['readout']['drawnMode']==0 and rec['steps']['coldEnd']['dive']==False,'incomplete natural route'
f=e/'film-tmp';idx=f/'list.ffconcat';rows=['ffconcat version 1.0']
for i,t in enumerate(stamps):
 frame=f/f'{i:05}.jpg';assert frame.is_file();rows+=["file '"+frame.name+"'",'option framerate 1000']
 if i+1<len(stamps):rows+=['duration %.6f'%max(.001,stamps[i+1]-t)]
idx.write_text('\n'.join(rows)+'\n')
p=e/'cold-flight.mp4'
subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','concat','-safe','0','-i',str(idx),'-fps_mode','vfr','-c:v','libx264','-bf','0','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(p)],check=True)
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=width,height,nb_frames,duration','-of','json',str(p)]))
(e/'flight.json').write_text(json.dumps({'origin':'Chromium compositor; original in-game viewport, automatic ordinary arrival; no second G. No cuts/interpolation. VFR from original timestamps, not device FPS.','file':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'captureSession':rec['steps'],'stamps':stamps,'firstToLastSeconds':stamps[-1]-stamps[0],'encoded':probe},indent=2,ensure_ascii=False)+'\n')
print(len(stamps),'original captures',round(stamps[-1]-stamps[0],3),'s',probe)
