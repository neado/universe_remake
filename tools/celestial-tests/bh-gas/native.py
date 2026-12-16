"""Actual offline Explore guide and real camera/GPU readback; no mutation or fixture."""
from pathlib import Path
from hashlib import sha256
from math import dist
from PIL import Image, ImageStat
import os,json,argparse,base64
from playwright.sync_api import sync_playwright,expect
expect.set_options(timeout=150000)
p=argparse.ArgumentParser();p.add_argument('freeze',type=Path);p.add_argument('out',type=Path)
p.add_argument('--chromium',type=Path,default=Path(__file__).resolve().parents[4]/'qa/chromium/chromium');a=p.parse_args()
art,out,chrome=a.freeze.resolve(),a.out.resolve(),a.chromium.resolve()
assert not out.exists();out.mkdir(parents=True)
h=lambda x:sha256(x.read_bytes()).hexdigest()
products={x:h(art/x) for x in ('atlas-drift.html','atlas-explore.html')}
epoch=sha256(f"atlas-drift.html {products['atlas-drift.html']}\nexplore/atlas-explore.html {products['atlas-explore.html']}\n".encode()).hexdigest()
r={'id':'bh-gas','route':'deep-approach:bh-gas','products':products,'build':epoch,'native':{},'frames':[],
 'errors':[],'webgl_errors':[],'console_errors':[],'mode':'formal'}
n=r['native'];P='[data-umbra-ring=bh-gas]'
def put(): (out/'capture-report.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n')
def note(k,v=True):n[k]=v;print('CHECK',k,v,flush=True);put()
def bind(page):
 page.on('pageerror',lambda e:r['errors'].append(str(e)))
 def log(m):
  if any(s in m.text for s in ('Shader Error','CONTEXT_LOST','GL_INVALID','VALIDATE_STATUS','GL_OUT_OF_MEMORY','WebGL: INVALID')):r['webgl_errors'].append(m.text)
  elif m.type=='error':r['console_errors'].append(m.text)
 page.on('console',log)
 page.route('https://**/*',lambda f:f.abort());page.route('http://**/*',lambda f:f.abort());page.set_default_timeout(95000)
def two(page): page.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
def shot(page,k,title,scope):
 two(page)
 if k!='02-motion':
  # Wait for a real moving foreground asteroid to pass. No camera or scene writes.
  obs=page.wait_for_function('''()=>{const q=window.__ATLAS_EXPLORE__.getUmbraRingProbe();return q&&q.nearSightline.length===0?q:false}''',timeout=225000).json_value()
  note(k+'_exposure',{'eye':obs['eye'],'nearSightline':obs['nearSightline'],'mode':obs['mode']})
 d=page.context.new_cdp_session(page)
 try: data=d.send('Page.captureScreenshot',{'format':'png','fromSurface':True,'captureBeyondViewport':False,'optimizeForSpeed':True})['data']
 finally:d.detach()
 f=out/f'{k}.png';f.write_bytes(base64.b64decode(data));digest=h(f)
 assert digest not in [x['sha256'] for x in r['frames']]
 with Image.open(f) as im:
  dim=list(im.size);assert dim==list(page.viewport_size.values())
  assert max(ImageStat.Stat(im.convert('RGB')).stddev)>4,(k,dim)
 r['frames'].append({'file':f.name,'caption':title,'scope':scope,'viewport':dim,'sha256':digest,'origin':'game-capture','capture_scope':'viewport'})
 print('FRAME',k,digest[:9],flush=True);put()
status="""()=>{const s=window.__ATLAS_EXPLORE__.getStatus();return {
 system:s.systemId,body:s.wonderDiveBodyId,active:s.wonderDiveActive,cam:s.cameraMode,pos:s.pos};}"""
def boot(page,sys):
 page.goto((art/'atlas-explore.html').as_uri()+f'?system={sys}&quality=perf',wait_until='load',timeout=155000)
 page.wait_for_function("window.__ATLAS_EXPLORE__&&document.querySelector('#atlas-boot-veil').classList.contains('is-done')",timeout=150000)
def engage(page,body):
 item=page.locator(f'[data-body-id={body}]')
 if not item.is_visible():page.keyboard.press('g')
 expect(item).to_be_visible()
 if body=='bh-gas':
  text=item.inner_text();assert '冰晶' not in text and '等离子' not in text,text
 item.locator('strong').click()
 s=page.evaluate(status);assert s['active'] and s['body']==body,s
 return s
def ctl(page,k,mode=None):
 x=page.locator(f'{P} [data-umbra-{k}]' if mode is None else f'{P} [data-umbra-{k}={mode}]')
 expect(x).to_be_visible();x.press('Enter')
 if mode is not None:expect(x).to_have_attribute('aria-pressed','true')
 return x
def quiet(page,b):
 expect(page.locator(P)).to_have_attribute('data-quiet',str(not b).lower())
 ctl(page,'quiet');expect(page.locator(P)).to_have_attribute('data-quiet',str(b).lower())
def exit_to_chase(page,system,focus=False):
 page.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive',timeout=150000)
 expect(page.locator(P)).to_have_count(0)
 s=page.evaluate(status)
 assert s['system']==system and s['cam']=='chase' and not s['body'],s
 if focus:expect(page.locator('#btn-colony')).to_be_focused()
 assert page.evaluate('window.__ATLAS_EXPLORE__.getUmbraRingProbe()') is None
 return s
# Record only actual linked uniforms. Never write GL state, scene state or controls.
trace="""(()=>{
 const entries=new Map();
 for(const Cls of [window.WebGL2RenderingContext,window.WebGLRenderingContext]){
  if(!Cls)continue;
  const proto=Cls.prototype,orig=proto.getUniformLocation;
  Object.defineProperty(proto,'getUniformLocation',{...Object.getOwnPropertyDescriptor(proto,'getUniformLocation'),value:function(pr,name){
   const loc=orig.call(this,pr,name);
   if(loc&&['umbraCast','umbraElevation','radius','modelViewMatrix','projectionMatrix'].includes(name)){
    if(!entries.has(pr))entries.set(pr,{gl:this,locs:{}});
    entries.get(pr).locs[name]=loc;
   }
   return loc;
  }});
 }
 Object.defineProperty(window,'readUmbraGPU',{value:function(){
  for(const [pr,{gl,locs}] of entries){
   if(!locs.umbraCast||!gl.isProgram(pr))continue;
   const read=k=>gl.getUniform(pr,locs[k]);
   const view=Array.from(read('modelViewMatrix'));
   if(Math.abs(Math.hypot(...view.slice(12,15))-88.4)>.5)continue;
   return {el:read('umbraElevation'),cast:read('umbraCast'),radius:read('radius'),view,proj:Array.from(read('projectionMatrix'))};
  }
  return null;
 }});
})();"""
def read(page,k):
 q=page.evaluate('window.__ATLAS_EXPLORE__.getUmbraRingProbe()')
 assert q['mode']==k and q['globeVisible'] and q['commonProfile'] and not q['stockOverlay'],q
 gpu=page.evaluate('window.readUmbraGPU()')
 assert gpu and abs(gpu['el']-q['sinElevation'])<1e-6 and gpu['cast']==q['cast'] and gpu['radius']==q['radius'],(q,gpu)
 return {**q,'linked':gpu}
def lum(path,pt):
 with Image.open(path) as im:
  x,y=round((1+pt[0])*im.width/2),round((1-pt[1])*im.height/2)
  assert 6<x<im.width-6 and 6<y<im.height-6
  return {'xy':[x,y],'median':ImageStat.Stat(im.convert('L').crop((x-4,y-4,x+5,y+5))).median[0]}
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=str(chrome),env={**os.environ,'LD_LIBRARY_PATH':str(chrome.parent),'FONTCONFIG_PATH':'/etc/fonts'},
  args=['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 r['browser']=b.version
 try:
  page=b.new_page(viewport={'width':992,'height':668},reduced_motion='reduce');bind(page)
  page.add_init_script(trace)
  boot(page,'gargantua-bh');start=engage(page,'bh-gas');note('actual_G_entry',start)
  page.wait_for_function("""q=>{const s=window.__ATLAS_EXPLORE__.getStatus(),p=s.pos;return s.wonderDiveActive&&s.wonderDiveBodyId==='bh-gas'&&Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>23;}""".replace('return\n','return '),arg=start['pos'],timeout=180000)
  moved=page.evaluate(status);note('actual_native_displacement',dist([start['pos'][k] for k in 'xyz'],[moved['pos'][k] for k in 'xyz']))
  expect(page.locator(P)).to_be_visible()
  panel=page.locator(P)
  shot(page,'02-motion','真实飞行 · 切换前的观测台','真实巡礼，保留观测控制界面')
  ctl(page,'view','wide');quiet(page,True)
  shot(page,'01-wide','暗金斜环 · 北侧照明','近处星环遮挡行星，远侧被行星遮住')
  quiet(page,False);ctl(page,'view','meridian')
  pairs={}
  for i,(k,caption,tip) in enumerate([
    ('north','北照 +22° · 南纬 20.5°','1.78 R 环带投影，中间亮缝对应低光深间隙'),
    ('equinox','近分点 +2° · 南纬 1.6°','收窄到赤道附近，非精确分点'),
    ('south','南照 −22° · 北纬 20.5°','同一环带投影移至另一半球'),
    ('clear','对照 · 北照 +22°，只去环影','仅去云顶环影，光照、机位和云纹不变')]):
   ctl(page,'mode',k)
   note(k+'_readout',panel.locator('output').inner_text())
   quiet(page,True)
   stem=f'{4+i:02}-{k}'
   shot(page,stem,caption,tip)
   q=read(page,k)
   q['shadow_sample']=lum(out/(stem+'.png'),q['projected'])
   q['opposite_sample']=lum(out/(stem+'.png'),q['mirror'])
   note(k+'_probe',q);pairs[k]=q
   quiet(page,False)
  for k,q in pairs.items():
   first=pairs['north']
   assert dist(first['eye'],q['eye'])<.001 and first['linked']['proj']==q['linked']['proj']
   assert dist(first['linked']['view'],q['linked']['view'])<.012
  assert 20<pairs['south']['latitudeDeg']<21 and -21<pairs['north']['latitudeDeg']< -20 and -2<pairs['equinox']['latitudeDeg']< -1
  for k in ('north','south'):
   assert pairs[k]['shadow_sample']['median']+20<pairs[k]['opposite_sample']['median']
  assert pairs['north']['shadow_sample']['median']+20<pairs['clear']['shadow_sample']['median']
  assert abs(pairs['north']['opposite_sample']['median']-pairs['clear']['opposite_sample']['median'])<8
  note('same_frame_comparison',True)
  ctl(page,'reset')
  expect(panel).to_have_attribute('data-mode','north');expect(panel).to_have_attribute('data-view','wide')
  note('reset',True)
  for v,stem,title,description in [
    ('umbra','03-umbra','另一重投影 · 行星遮住环面','暗扇面是星体在环上的投影，不是环缺失'),
    ('rake','08-rake','斜掠云顶 · 旋涡与缝隙','暖色云纹是虚构模型，不推测化学成分'),
    ('below','09-below','从南侧望向背光环','环面保留，侧向可见层层暗弧')]:
   ctl(page,'view',v);quiet(page,True);shot(page,stem,title,description);quiet(page,False)
  panel.locator('summary').press('Enter')
  d=panel.locator('details[open]');expect(d).to_contain_text('不代表黑洞照明');expect(d.locator('a')).to_have_count(3)
  note('science',d.inner_text());note('sources',d.locator('a').evaluate_all('a=>a.map(x=>x.href)'))
  panel.locator('summary').press('Enter')
  ctl(page,'mode','south');page.keyboard.press('Escape')
  note('escape_return',exit_to_chase(page,'gargantua-bh',focus=True))
  page.locator('#btn-colony').press('Enter')
  item=page.locator('[data-body-id=bh-gas]');expect(item).to_be_visible();item.press('Enter')
  expect(panel).to_have_attribute('data-view','motion');expect(panel).to_have_attribute('data-mode','north')
  note('reentry',page.evaluate(status))
  ctl(page,'quit');note('explicit_takeover',exit_to_chase(page,'gargantua-bh'))
  other=engage(page,'bh-ice');expect(page.locator(P)).to_have_count(0);two(page)
  assert page.evaluate('window.__ATLAS_EXPLORE__.getUmbraRingProbe()') is None
  page.keyboard.press('Escape');exit_to_chase(page,'gargantua-bh')
  note('exact_neighbor_absent',other)
  assert len(r['frames'])==9
  assert not(r['errors'] or r['webgl_errors'] or r['console_errors']),r
  assert all(h(art/k)==v for k,v in products.items());r['passed']=True
 except Exception as err:r['passed']=False;r['run_error']=str(err);raise
 finally:put();b.close()
