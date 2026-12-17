"""Independently recompute all in-game ROI measurements from shipped PNGs.
Usage: python3 tools/celestial-tests/arr-belt/verify-pixels.py docs/celestial/arr-belt/evidence/native-v1
"""
import hashlib,json,sys
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(sys.argv[1]);manifest=json.loads((root/'native-proof.json').read_text())
pairdata=json.loads((root/'paired-pixels.json').read_text()); trial=json.loads((root/'trial.json').read_text())
by_file={f['file']:f for f in manifest['frames']+pairdata['controls']}
def close(a,b): assert abs(a-b)<1e-6,(a,b)
for rec,telemetry in zip(pairdata['pairs'],trial['frames'],strict=True):
    x,y,w,h=rec['roi_xywh']; imgs=[]
    for key in ['raw_before','raw_after','raw_restored']:
        f=by_file[rec[key]];p=root/f['file']
        assert hashlib.sha256(p.read_bytes()).hexdigest()==f['sha256']
        assert f['build']==manifest['build'] and f['route']=='deep-approach:arr-belt'
        with Image.open(p) as im:
            assert list(im.size)==f['viewport'] and im.format=='PNG'
            imgs.append(np.asarray(im.convert('RGB').crop((x,y,x+w,y+h)),dtype=np.int16))
    a,b,c=imgs; d=np.abs(a-b);r=np.abs(a-c); wt=np.array([.2126,.7152,.0722])
    close(rec['rind_mean_Y_code'],float((a@wt).mean()));close(rec['section_mean_Y_code'],float((b@wt).mean()));close(rec['Y_difference'],float(((b-a)@wt).mean()))
    close(rec['RGB_MAE'],float(d.mean()));assert rec['pixels_channel_delta_ge12']==int((d.max(axis=2)>=12).sum())
    close(rec['restored_RGB_MAE'],float(r.mean()));assert rec['restored_max_channel_difference']==int(r.max())
    assert telemetry['phase']==rec['phase']
    for k in ['before','after','restore']:assert rec['held_camera']==telemetry[k]['camera']
    assert rec['visible_cap_counts']==[telemetry[k]['measured']['exposedFaces'] for k in ['before','after','restore']]==[0,10,0]
    print(f"{rec['phase']:2}%: {rec['pixels_channel_delta_ge12']}/{w*h} pixels; RGB MAE {d.mean():.6f}; restored {r.mean():.6f}")
