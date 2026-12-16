#!/usr/bin/env python3
"""Playwright rehearsal. Read gameplay state only; all actions use real UI/events."""
import argparse
from pathlib import Path
from time import monotonic
import hashlib,json
from playwright.sync_api import sync_playwright
arg = argparse.ArgumentParser()
arg.add_argument('html', type=Path)
arg.add_argument('out', type=Path)
arg.add_argument('--take', action='store_true')
arg.add_argument('--reduce', action='store_true')
arg.add_argument('--esc', action='store_true')
arg.add_argument('--click', action='store_true')
arg.add_argument('--width', type=int, default=432)
arg.add_argument('--height', type=int, default=768)
arg.add_argument('--dest', default='vela-pulsar')
arg.add_argument('--chromium', default='/usr/bin/chromium')
args = arg.parse_args()
out=args.out;out.mkdir(parents=True, exist_ok=True)
errors=[];blocked=[];warnings=[];t0=monotonic()
def note(tag,**d):
 row = dict(tag=tag,s=round(monotonic()-t0,2),**d)
 print(json.dumps(row,ensure_ascii=False),flush=True)
 with (out/'events.jsonl').open('a') as f:print(json.dumps(row,ensure_ascii=False),file=f)
def state(p): return p.evaluate('''()=>{const s=window.__ATLAS_EXPLORE__.getStatus();const q=window.__ATLAS_EXPLORE__.getParallaxProbe();return {system:s.systemId,phase:s.warpState,camera:s.cameraMode,quality:s.qualityMode,opening:s.openingActive,x:q.ship.x,y:q.ship.y,depth:q.depth,fov:q.fov,visible:q.shipVisible}}''')
def snap(p,label):
 a=state(p);p.screenshot(path=str(out/(label+'.png')),timeout=90000);note(label,before=a,after=state(p))
def flush(p):
 frames=p.evaluate('window.__flightSamples')
 (out/'frames.json').write_text(json.dumps(frames, ensure_ascii=False))
 return frames
with sync_playwright() as api:
 opts=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--disable-gpu-program-cache']
 b=api.chromium.launch(executable_path=args.chromium,headless=True,args=opts)
 c=b.new_context(locale='zh-CN',viewport={'width':args.width,'height':args.height},device_scale_factor=1,reduced_motion='reduce' if args.reduce else 'no-preference')
 c.route('https://**/*',lambda r:(blocked.append(r.request.url),r.abort()))
 c.route('http://**/*',lambda r:(blocked.append(r.request.url),r.abort()))
 p=c.new_page(); p.set_default_timeout(140000)
 p.on('pageerror',lambda e:(errors.append(str(e)),note('pageerror',error=str(e))))
 p.on('console',lambda e: warnings.append(e.text[:300]) if e.type in ('warning','error') else None)
 url=args.html.resolve().as_uri()+('?take=vela' if args.take else '')
 note('boot',sha256=hashlib.sha256(args.html.read_bytes()).hexdigest(),url=url,browser=b.version,opts=opts)
 try:
  p.goto(url,wait_until='domcontentloaded',timeout=165000)
  note('domReady')
  p.locator('#atlas-boot-veil.is-done').wait_for(state='attached',timeout=240000)
  info=p.evaluate('''()=>{const g=document.getElementById('explore-canvas').getContext('webgl2'); const e=g.getExtension('WEBGL_debug_renderer_info');return {gpu:g.getParameter(e.UNMASKED_RENDERER_WEBGL),aspect:[innerWidth,innerHeight],motion:matchMedia('(prefers-reduced-motion: reduce)').matches}}''')
  note('loaded',info=info,game=state(p))
  assert state(p)['system']=='imperial-core'
  if state(p)['opening']: p.keyboard.press('Escape')
  p.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().openingActive')
  p.keyboard.press('1')
  p.wait_for_function('window.__ATLAS_EXPLORE__.getStatus().cameraMode==="chase"')
  if args.click:p.locator('#btn-starmap').click()
  else:p.keyboard.press('Shift+m')
  dest=p.locator(f'.sys-card[data-sys-id="{args.dest}"]')
  dest.wait_for()
  note('menu',card=dest.inner_text(),game=state(p))
  p.evaluate('''()=>{window.__flightSamples=[];const api=window.__ATLAS_EXPLORE__;
  function sample(){const s=api.getStatus(),q=api.getParallaxProbe();
   window.__flightSamples.push({ms:Math.round(performance.now()),system:s.systemId,phase:s.warpState,camera:s.cameraMode,depth:q.depth,x:q.ship.x,y:q.ship.y,fov:q.fov,visible:q.shipVisible});
   if(window.__flightSamples.length<6000)requestAnimationFrame(sample)
  }requestAnimationFrame(sample)}''')
  dest.click()
  p.keyboard.press('u')
  note('selected',game=state(p))
  for phase in ['streaking','exit']:
   p.wait_for_function('s=>window.__ATLAS_EXPLORE__.getStatus().warpState===s',arg=phase,timeout=220000)
   note(phase,game=state(p))
   flush(p)
  p.wait_for_function('''dst=>{const s=window.__ATLAS_EXPLORE__.getStatus();return s.systemId===dst&&s.warpState==='idle'&&s.cameraMode==='system'}''',arg=args.dest,timeout=220000)
  note('arrival',game=state(p))
  if args.esc:
   p.keyboard.press('Escape')
   p.wait_for_function('window.__ATLAS_EXPLORE__.getStatus().cameraMode==="chase"')
   p.wait_for_timeout(2450)
   assert state(p)['camera']=='chase'
   note('chase persists',game=state(p))
  else:
   snap(p,'hold')
   p.wait_for_function('!window.__ATLAS_EXPLORE__.getParallaxProbe().shipVisible',timeout=200000)
   note('overview',game=state(p))
   p.wait_for_function('window.__ATLAS_EXPLORE__.getParallaxProbe().depth>3500',timeout=180000)
   snap(p,'overview')
   p.keyboard.press('Escape')
   p.wait_for_function('window.__ATLAS_EXPLORE__.getStatus().cameraMode==="chase"')
   note('escaped',game=state(p))
  trace=flush(p)
  stages=[]
  for i,f in enumerate(trace):
   k=(f['phase'],f['system'],f['camera'])
   if not stages or stages[-1]['k']!=k:stages.append(dict(k=k,start=f['ms']-trace[0]['ms'],n=1))
   else:stages[-1]['n']+=1
  landed=[r for r in trace if r['system']==args.dest and r['camera']=='system' and r['phase']=='idle']
  hold=next((f['ms']-landed[0]['ms'] for f in landed if abs(f['depth']-landed[0]['depth'])>1e-5 or abs(f['fov']-landed[0]['fov'])>1e-5),None)
  note('summary',stages=stages,holdMs=hold,errors=errors,blocked=len(blocked),warnings=warnings[:3])
  assert not errors
  if not args.esc:
   if args.take and args.dest=='vela-pulsar' and not args.reduce: assert hold is not None and hold>=1900,hold
   else:assert hold is not None and landed[1]['ms']-landed[0]['ms']==hold
 except Exception:
  try:flush(p);snap(p,'unexpected')
  except Exception:pass
  raise
 finally:b.close()
