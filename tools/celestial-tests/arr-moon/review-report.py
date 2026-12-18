"""Summarize the two exclusive benchmark sessions without mistaking held RAF pace for rendering FPS."""
from pathlib import Path
from PIL import Image
import sys,json,math,statistics as st
import numpy as np
r=Path(sys.argv[1]).resolve()
def load(f):return json.loads(f.read_text())
def stats(x):
 v=sorted(x);return {'n':len(v),'p50':round(v[math.ceil(.50*len(v))-1],1),'p95':round(v[math.ceil(.95*len(v))-1],1),'max':round(v[-1],1),'over100':sum(y>100 for y in v),'over250':sum(y>250 for y in v)}
def see(f):
 a=np.asarray(Image.open(f).convert('RGB'),dtype=np.float32);w,h=a.shape[1],a.shape[0];a=a[int(h*.27):int(h*.78),int(w*.21):int(w*.76)];y=a@np.array([.2126,.7152,.0722]);return {'worldMeanY':round(float(y.mean()),3),'worldLumaAbove20Fraction':round(float((y>20).mean()),4)}
results={}
for name,bench in [('old','bench-old'),('new','bench-final')]:
 run=load(r/bench/'timings.json');gl=load(r/('gl-'+name)/'gl.json');cpu=load(r/('cpu-'+name+'.json'))['rounds'];rows=run['runs'];assert len(rows)==4
 results[name]={'sessions':[(a['cycle'],a['temp'])for a in rows],'entryToTwoRafMs':[round(a['entry2RafMs'],1)for a in rows],'gToTwoRafMs':[round(a['g2RafMs'],1)for a in rows],
 'closedNormal':stats(sum([a['flightClosed']['ms'] for a in rows],[])),'openNormal':stats(sum([a['flightMeasured']['ms'] for a in rows],[])),'heldCallbackSpacing':stats(sum([a['fixed']['ms'] for a in rows],[])),'switchToTwoRafMs':stats(sum([a['switch2RafMs']for a in rows],[])),
 'normalPerRun':[stats(a['flightMeasured']['ms']) for a in rows],'fixedPerRun':[stats(a['fixed']['ms']) for a in rows],'entryCPUOnlyColdWarmMedianMs':[cpu[0]['mountMs'],round(st.median(q['mountMs']for q in cpu[1:]),3)],'glAPIInputWindows':gl['windows'],'glRenderer':gl['entry']['render'],'outputChecked':{i:see(r/('gl-'+name)/(i+'.png'))for i in ['entry','comparison']},'errorAndFocus':{'js':run['errors'],'glLosses':[a['webglLoss'] for a in rows],'glErrors':[gl[k]['webglError']for k in ['entry','rendering','exit']],'returnedFocus':[a['focus']for a in rows]}}
f=r/'game/docs/celestial/arr-moon/evidence/terraces-r2/performance/summary.json';f.parent.mkdir(parents=True,exist_ok=True);f.write_text(json.dumps({'conditions':'1280×800, DPR 1, same two locks, Chromium SwiftShader; phase 13% fixed. Normal flight samples are short wall-clock windows, not identical counts. Two browser boots with two entries per boot. First old closed mode shows stock; new closed mode already mounts the upgraded moon. Held RAF spacing includes intentional unchanged-frame reuse and is not render FPS. WebGL API counters are host-inclusive, not GPU timer queries. Black check is sampled outside HUD, not proof no transient drop occurred.',**results},ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:{j:v[j]for j in ['openNormal','heldCallbackSpacing','switchToTwoRafMs','entryCPUOnlyColdWarmMedianMs']}for k,v in results.items()},indent=2))
