"""Encode every CDP compositor frame, in capture order, with its wall-clock interval."""
from pathlib import Path
import json,subprocess,sys
root,dest=Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve()
ts=json.loads((root/'movie-times.json').read_text());paths=sorted((root/'movie-frames').glob('*.jpg'))
assert len(ts)==len(paths)>12 and all(b>a for a,b in zip(ts,ts[1:])), 'missing, duplicate or disordered native capture frames'
txt=['ffconcat version 1.0']
for i,p in enumerate(paths):
 txt.append(f"file '{p}'")
 if i+1<len(ts):txt.append(f'duration {ts[i+1]-ts[i]:.7f}')
(root/'real-time.ffconcat').write_text('\n'.join(txt)+'\n');dest.parent.mkdir(exist_ok=True,parents=True)
subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','warning','-y','-safe','0','-f','concat','-i',str(root/'real-time.ffconcat'),'-fps_mode','vfr','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],check=True)
print(json.dumps({'elapsedWallSeconds':round(ts[-1]-ts[0],3),'compositorFrames':len(ts),'sequence':'all native compositor frames, no cuts','minGapSeconds':min(b-a for a,b in zip(ts,ts[1:])),'maxGapSeconds':max(b-a for a,b in zip(ts,ts[1:]))},indent=2))
