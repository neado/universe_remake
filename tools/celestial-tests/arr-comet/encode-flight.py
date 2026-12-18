"""Encode actual viewport frames at captured times. No generated frames."""
import json,subprocess,tempfile,sys
from pathlib import Path
src=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve()
records=json.loads((src/'flight.json').read_text())['frameTimes'];assert len(records)>=5
paths=sorted((src/'flight').glob('*.jpg'));assert len(paths)==len(records)
assert all(a<=b for a,b in zip(records,records[1:]))
with tempfile.TemporaryDirectory() as tmp:
    index=Path(tmp)/'input.ffconcat'
    with index.open('w') as f:
        print('ffconcat version 1.0',file=f)
        for i,p in enumerate(paths):
            if "'" in str(p):raise ValueError("quote in path")
            print(f"file '{p}'",file=f)
            if i+1<len(records):print(f'duration {max(.001,records[i+1]-records[i]):.6f}',file=f)
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(index),'-fps_mode','vfr','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2','-c:v','libvpx-vp9','-crf','33','-b:v','0','-row-mt','1','-threads','2','-pix_fmt','yuv420p',str(out)],check=True)
