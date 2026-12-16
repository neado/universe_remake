"""Actual offline Explore guide and real camera/instancing readback; no mutation or fixture."""
from pathlib import Path
from hashlib import sha256
from math import dist
from PIL import Image, ImageStat
import os,json,argparse,base64,shutil
from playwright.sync_api import sync_playwright,expect
expect.set_options(timeout=95000)
p=argparse.ArgumentParser();p.add_argument('freeze',type=Path);p.add_argument('out',type=Path);p.add_argument('--pilot',action='store_true')
p.add_argument('--reuse-pilot',type=Path);p.add_argument('--chromium',type=Path,default=Path(__file__).resolve().parents[4]/'qa/chromium/chromium');a=p.parse_args()
art,out,chrome=a.freeze.resolve(),a.out.resolve(),a.chromium.resolve()
assert not out.exists();out.mkdir(parents=True)
h=lambda x:sha256(x.read_bytes()).hexdigest()
products={x:h(art/x) for x in ('atlas-drift.html','atlas-explore.html')}
epoch=sha256(f"atlas-drift.html {products['atlas-drift.html']}\nexplore/atlas-explore.html {products['atlas-explore.html']}\n".encode()).hexdigest()
r={'id':'imp-belt','route':'deep-approach:imp-belt','products':products,'build':epoch,'native':{},'frames':[],
 'errors':[],'webgl_errors':[],'console_errors':[],'mode':'pilot' if a.pilot else 'formal'}
n=r['native'];P='[data-belt-survey=imp-belt]'
reused=set()
if a.reuse_pilot:
 assert not a.pilot
 pilot=a.reuse_pilot.resolve(); prior=json.loads((pilot/'capture-report.json').read_text())
 assert prior['products']==r['products'] and prior['build']==r['build'] and prior['mode']=='pilot' and prior['passed']
 assert not (prior['errors'] or prior['webgl_errors'] or prior['console_errors'])
 assert sorted(f['file'] for f in prior['frames'])==['01-wide.png','02-flank.png','03-edge.png','04-face.png']
 for f in prior['frames']:
  src=pilot/f['file'];assert h(src)==f['sha256'] and f['capture_scope']=='viewport'
  dst=out/src.name;shutil.copy2(src,dst);assert h(dst)==f['sha256'];r['frames'].append(f);reused.add(dst.stem)
 r['same_product_original_art_run']={'file':str(pilot/'capture-report.json'),'sha256':h(pilot/'capture-report.json'),'raw_frame_count':len(reused)}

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
 if k in reused:return
 two(page);d=page.context.new_cdp_session(page)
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
 page.keyboard.press('g'); item=page.locator(f'[data-body-id={body}]')
 expect(item).to_be_visible()
 if body=='imp-belt':assert '虚构' in item.inner_text()
 item.locator('strong').click()
 s=page.evaluate(status);assert s['active'] and s['body']==body,s
 return s
def ctl(page,k,mode=None):
 x=page.locator(f'{P} [data-belt-{k}]' if mode is None else f'{P} [data-belt-{k}={mode}]')
 expect(x).to_be_visible();x.press('Enter')
 if mode is not None:expect(x).to_have_attribute('aria-pressed','true')
 return x
def quiet(page,b):
 expect(page.locator(P)).to_have_attribute('data-quiet',str(not b).lower())
 ctl(page,'quiet');expect(page.locator(P)).to_have_attribute('data-quiet',str(b).lower())
def sample(page,key):
 two(page);q=page.evaluate('window.__ATLAS_EXPLORE__.getImperialBeltSurveyProbe()');assert q and q['body']=='imp-belt' and q['rockVisible'],q
 assert q['xyzEye'][1]>q['outerY'][1] and q['xyzShip'][1]>q['outerY'][1],q
 assert q['nearestShipRockSurface']>12 and q['nearestEyeRockSurface']>12,q
 assert q['nearestForeignSolid']['clearance']>64,q
 if q['centerRaySlabIntersectionAt'] is not None and q['foreignSolidOnCenterRay']:
  assert q['centerRaySlabIntersectionAt']<q['foreignSolidOnCenterRay']['distance'],q
 note(key,q);return q
def exit_to_chase(page,system,focus=False):
 page.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive',timeout=95000)
 expect(page.locator(P)).to_have_count(0)
 s=page.evaluate(status)
 assert s['system']==system and s['cam']=='chase' and not s['body'],s
 if focus:expect(page.locator('#btn-colony')).to_be_focused()
 assert page.evaluate('window.__ATLAS_EXPLORE__.getImperialBeltSurveyProbe()') is None
 return s
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=str(chrome),env={**os.environ,'LD_LIBRARY_PATH':str(chrome.parent),'FONTCONFIG_PATH':'/etc/fonts'},
  args=['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 r['browser']=b.version
 try:
  page=b.new_page(viewport={'width':986,'height':668},reduced_motion='reduce');bind(page)
  boot(page,'imperial-core');start=engage(page,'imp-belt');note('actual_G_entry',start)
  page.wait_for_function("""q=>{const s=window.__ATLAS_EXPLORE__.getStatus(),p=s.pos;return s.wonderDiveActive&&s.wonderDiveBodyId==='imp-belt'&&Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>23;}""".replace('return\n','return '),arg=start['pos'],timeout=140000)
  moved=page.evaluate(status);note('actual_native_displacement',dist([start['pos'][k] for k in 'xyz'],[moved['pos'][k] for k in 'xyz']))
  expect(page.locator(P)).to_be_visible()
  sample(page,'motion_geometric_readback')
  if not a.pilot:shot(page,'05-motion','真实连续进场 · 以碎岩视差确认运动','全视口 · 未暂停原生飞行')
  ctl(page,'view','wide');wide=sample(page,'wide');quiet(page,True)
  shot(page,'01-wide','斜俯宽景 · 碎岩沿同一带面层叠','全视口 · 观测 UI 已收起')
  quiet(page,False);ctl(page,'view','flank');flank=sample(page,'flank');quiet(page,True)
  shot(page,'02-flank','近岩侧掠 · 折面与小碎块分层','全视口 · 同一实体岩场')
  quiet(page,False);ctl(page,'view','edge');edge=sample(page,'edge');quiet(page,True)
  shot(page,'03-edge','沿带观察 · 以低角度看薄层堆叠','全视口 · 飞船不穿越模型岩层')
  quiet(page,False);ctl(page,'view','face');face=sample(page,'face');quiet(page,True)
  shot(page,'04-face','俯视分离 · 同一区域，投影不一样','全视口 · 不外推距离或密度')
  assert edge['viewAngle']<22 and face['viewAngle']>65 and edge['centerRaySlabIntersectionAt'] is not None and face['centerRaySlabIntersectionAt'] is not None,(edge,face)
  assert flank['renderedCentersInView']['v120']>=3,(flank,face)
  if not a.pilot:
   quiet(page,False);ctl(page,'mode','coarse');filtered=sample(page,'coarse_same_face')
   assert face['inViewSmallWithin360']>filtered['inViewSmallWithin360']==0
   assert abs(face['viewAngle']-filtered['viewAngle'])<1.0,(face,filtered)
   assert abs(face['inViewCoarseWithin360']-filtered['inViewCoarseWithin360'])<=1,(face,filtered)
   quiet(page,True)
   shot(page,'06-filter','同一俯视位 · 临时隐藏较小碎岩','全视口 · 仅比较可见尺寸阈值')
   quiet(page,False);ctl(page,'mode','all');ctl(page,'view','edge')
   expect(page.locator(P+' output')).to_contain_text('模型带面')
   shot(page,'07-readout','带面夹角读数 · 只用于本虚构场景','全视口 · 原生操作与读数')
   ctl(page,'view','flank');panel=page.locator(P);panel.locator('summary').click()
   d=panel.locator('details[open]');expect(d).to_contain_text('不能用来反算距离');expect(d.locator('a')).to_have_count(3)
   shot(page,'08-basis','Dawn 实测类比 · 主带间隔与灶神星撞击','全视口 · 真实来源与模型边界')
   panel.locator('summary').click();ctl(page,'reset')
   expect(panel).to_have_attribute('data-mode','all');expect(panel).to_have_attribute('data-view','wide')
   note('real_reset',True)
   panel.locator('[data-belt-mode=all]').focus();page.keyboard.press('Escape')
   note('actual_escape_focus_chase',exit_to_chase(page,'imperial-core',focus=True))
   item=page.locator('[data-body-id=imp-belt]')
   kept=item.is_visible()
   if not kept:page.locator('#btn-colony').press('Enter')
   expect(item).to_be_visible();note('real_native_guide_after_escape','retained' if kept else 'focused launcher Enter')
   shot(page,'09-return','Esc 接管 · 原生导览可再次进入','全视口 · 实际恢复追尾与目录')
   item.press('Enter');expect(panel).to_have_attribute('data-view','motion')
   expect(panel).to_have_attribute('data-mode','all');ctl(page,'exit')
   note('actual_explicit_takeover',exit_to_chase(page,'imperial-core'))
   page.context.close()
   other=b.new_page(viewport={'width':820,'height':580},reduced_motion='reduce');bind(other)
   boot(other,'carina-pillars');neighbor=engage(other,'car-belt');expect(other.locator(P)).to_have_count(0);two(other)
   assert other.evaluate('window.__ATLAS_EXPLORE__.getImperialBeltSurveyProbe()') is None
   other.keyboard.press('Escape');exit_to_chase(other,'carina-pillars')
   note('actual_carina_belt_negative',neighbor);other.context.close()
  assert not(r['errors'] or r['webgl_errors'] or r['console_errors']),r
  assert all(h(art/k)==v for k,v in products.items());r['passed']=True
 except Exception as err:r['passed']=False;r['run_error']=str(err);raise
 finally:put();b.close()
