"""Emit every received compositor frame, preserve delivery order and actual wall time.
A producer timestamp can arrive slightly out of order. Keep metadata verbatim.
If needed use the wall-clock write time of EVERY original received frame instead
of inventing an interpolation, sorting imagery, or removing the nonmonotone pair.
"""
from pathlib import Path
import hashlib,json,subprocess,sys
root,movie,timing=map(lambda s:Path(s).resolve(),sys.argv[1:4])
raw=json.loads((root/'movie-times.json').read_text())
frames=sorted((root/'movie-frames').glob('*.jpg'))
assert len(raw)==len(frames)>12
assert all(f.name==f'{i:06d}.jpg' for i,f in enumerate(frames))
writes=[f.stat().st_mtime_ns/1e9 for f in frames]
nonmono=[i for i in range(1,len(raw)) if raw[i]<=raw[i-1]]
actual=writes if nonmono else raw
# Container PTS must increase. For simultaneous (same stat mtime) arrivals,
# reserve one millisecond for the next received frame, then return to wall time.
# Keep original timestamps/bytes and disclose exactly which frames were adjusted.
base=actual[0]; ticks=[round((x-base)*1000) for x in actual]; originalTicks=ticks[:]; tied=[]
for i in range(1,len(ticks)):
 if ticks[i]<=ticks[i-1]:tied.append(i);ticks[i]=ticks[i-1]+1
assert ticks[-1]==originalTicks[-1], 'must preserve total rounded wall duration'
actual=[t/1000 for t in ticks]

lines=['ffconcat version 1.0']
for i,f in enumerate(frames):
 lines.extend([f"file '{f}'",'option framerate 1000'])
 if i<len(frames)-1:lines.append(f'duration {actual[i+1]-actual[i]:.8f}')
seq=root/'capture.ffconcat';seq.write_text('\n'.join(lines)+'\n')
subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error','-safe','0','-f','concat','-i',str(seq),'-fps_mode','vfr','-enc_time_base','1/1000','-threads','2','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',str(movie)],check=True)
r=subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-count_frames','-show_entries','stream=nb_read_frames,duration','-of','json',str(movie)],text=True)
stream=json.loads(r)['streams'][0];assert int(stream['nb_read_frames'])==len(frames)
timing.write_text(json.dumps(dict(compositorTimes=raw,frameWriteWallTimes=writes,nonMonotoneRawIndices=nonmono,timing='raw-source-frame-wall-write' if nonmono else 'raw-compositor-time',checksumEachOriginalJpeg=[hashlib.sha256(f.read_bytes()).hexdigest() for f in frames],rawSeconds=raw[-1]-raw[0],writeSeconds=writes[-1]-writes[0],originalRoundedTicks=originalTicks,presentationTicks=ticks,tieAdjustedFrames=tied,encoded=stream),indent=2)+'\n')
print(stream,len(frames),'nonMonotoneRawIndices',nonmono)

