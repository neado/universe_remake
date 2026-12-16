"""Actual offline Explore guide and real camera/instancing readback; no mutation or fixture."""
from pathlib import Path
from hashlib import sha256
from math import dist
from PIL import Image, ImageStat
import os,json,argparse,base64,shutil
from playwright.sync_api import sync_playwright,expect
expect.set_options(timeout=95000)
p=argparse.ArgumentParser();p.add_argument('freeze',type=Path);p.add_argument('out',type=Path);p.add_argument('--pilot',action='store_true')
p.add_argument('--chromium',type=Path,default=Path(__file__).resolve().parents[4]/'qa/chromium/chromium');a=p.parse_args()
art,out,chrome=a.freeze.resolve(),a.out.resolve(),a.chromium.resolve()
assert not out.exists();out.mkdir(parents=True)
h=lambda x:sha256(x.read_bytes()).hexdigest()
products={x:h(art/x) for x in ('atlas-drift.html','atlas-explore.html')}
epoch=sha256(f"atlas-drift.html {products['atlas-drift.html']}\nexplore/atlas-explore.html {products['atlas-explore.html']}\n".encode()).hexdigest()
r={'id':'bh-outer-belt','route':'deep-approach:bh-outer-belt','products':products,'build':epoch,'native':{},'frames':[],
 'errors':[],'webgl_errors':[],'console_errors':[],'mode':'pilot' if a.pilot else 'formal'}
n=r['native'];P='[data-outer-shape=bh-outer-belt]'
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
 if k.startswith(('08-','09-','10-')):two(page)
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
 page.keyboard.press('g'); item=page.locator(f'[data-body-id={body}]')
 expect(item).to_be_visible()
 if body=='bh-outer-belt':assert '虚构' in item.inner_text()
 item.locator('strong').click()
 s=page.evaluate(status);assert s['active'] and s['body']==body,s
 return s
def ctl(page,k,mode=None):
 x=page.locator(f'{P} [data-os-{k}]' if mode is None else f'{P} [data-os-{k}={mode}]')
 expect(x).to_be_visible();x.press('Enter')
 if mode is not None:expect(x).to_have_attribute('aria-pressed','true')
 return x
def quiet(page,b):
 expect(page.locator(P)).to_have_attribute('data-quiet',str(not b).lower())
 ctl(page,'quiet');expect(page.locator(P)).to_have_attribute('data-quiet',str(b).lower())
def sample(page,key):
 two(page);q=page.evaluate('window.__ATLAS_EXPLORE__.getOuterShapeProbe()');assert q and q['body']=='bh-outer-belt' and q['rockVisible'],q
 assert q['xyzEye'][1]>q['outerY'][1] and q['xyzShip'][1]>q['outerY'][1],q
 assert q['nearestShipRockSurface']>12 and q['nearestEyeRockSurface']>12,q
 assert q['nearestForeignSolid']['clearance']>64,q
 if q['centerRaySlabIntersectionAt'] is not None and q['foreignSolidOnCenterRay']:
  assert q['centerRaySlabIntersectionAt']<q['foreignSolidOnCenterRay']['distance'],q
 assert q['stockCount']==380 and q['bounds']['width']>0
 note(key,q);return q
def exit_to_chase(page,system,focus=False):
 page.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive',timeout=95000)
 expect(page.locator(P)).to_have_count(0)
 s=page.evaluate(status)
 assert s['system']==system and s['cam']=='chase' and not s['body'],s
 if focus:expect(page.locator('#btn-colony')).to_be_focused()
 assert page.evaluate('window.__ATLAS_EXPLORE__.getOuterShapeProbe()') is None
 return s
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=str(chrome),env={**os.environ,'LD_LIBRARY_PATH':str(chrome.parent),'FONTCONFIG_PATH':'/etc/fonts'},
  args=['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 r['browser']=b.version
 try:
  page=b.new_page(viewport={'width':1080,'height':704},reduced_motion='reduce');bind(page)
  boot(page,'gargantua-bh');start=engage(page,'bh-outer-belt');note('actual_G_entry',start)
  page.wait_for_function("""q=>{const s=window.__ATLAS_EXPLORE__.getStatus(),p=s.pos;return s.wonderDiveActive&&s.wonderDiveBodyId==='bh-outer-belt'&&Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>23;}""".replace('return\n','return '),arg=start['pos'],timeout=140000)
  moved=page.evaluate(status);note('actual_native_displacement',dist([start['pos'][k] for k in 'xyz'],[moved['pos'][k] for k in 'xyz']))
  expect(page.locator(P)).to_be_visible()
  sample(page,'motion_geometric_readback')

  if not a.pilot:shot(page,'01-motion','外缘进场 · 真实连续巡礼','全视口 · 未暂停原生飞行')
  ctl(page,'view','broad');quiet(page,True);broad=sample(page,'broad')
  shot(page,'02-broad','大叶、亮颈和小叶 · 一整块碎岩','全视口 · 真实三维模型')
  quiet(page,False);ctl(page,'view','neck');quiet(page,True);neck=sample(page,'neck')
  shot(page,'03-neck','亮颈特写 · 连续起伏的接触部位','全视口 · 不是表面物质鉴定')
  quiet(page,False);ctl(page,'view','edge');quiet(page,True);edge=sample(page,'edge')
  shot(page,'04-edge','大叶侧景 · 在侧面看清厚度','全视口 · 改变机位，模型没有变形')
  quiet(page,False);ctl(page,'view','wide');quiet(page,True);wide=sample(page,'wide')
  shot(page,'05-wide','回望带面 · 双叶体周围的零散碎岩','全视口 · 距离与密度为游戏示意')
  quiet(page,False);ctl(page,'mode','oblique');quiet(page,True);oblique=sample(page,'oblique')
  shot(page,'06-oblique','机位固定 · 小叶移到前景','全视口 · 与双叶正景同一相机位置')
  quiet(page,False);ctl(page,'mode','end');quiet(page,True);end=sample(page,'end')
  shot(page,'07-end','机位固定 · 两叶的投影合拢','全视口 · 模型只旋转，不缩放')
  if not a.pilot:
   for frame in [broad,oblique,end]:
    assert frame['centerRaySlabIntersectionAt'] is not None
    assert dist(frame['xyzEye'],broad['xyzEye'])<.1
    assert frame['fov']==broad['fov']
   assert broad['bounds']['width']>.65 and broad['bounds']['width']>oblique['bounds']['width']>end['bounds']['width']
   assert end['bounds']['width']<.70*broad['bounds']['width']
   assert all(q['mode']==k for q,k in zip([broad,oblique,end],['open','oblique','end']))
   assert wide['inViewLocalWithin360']>24 and broad['renderedCentersInView']['v120']>0
   quiet(page,False);ctl(page,'mode','oblique')
   panel=page.locator(P);expect(panel.locator('output')).to_contain_text('固定机位')
   shot(page,'08-control','固定机位 · 转动同一块模型','全视口 · 通过原生键盘控件切换')
   ctl(page,'view','broad');panel.locator('summary').click()
   d=panel.locator('details[open]');expect(d).to_contain_text('不是实测');expect(d.locator('a')).to_have_count(3)
   shot(page,'09-basis','新视野号的发现 · 形貌类比与边界','全视口 · 不是暗物质或黑洞潮汐证据')
   panel.locator('summary').click();ctl(page,'reset')
   expect(panel).to_have_attribute('data-mode','open');expect(panel).to_have_attribute('data-view','wide')
   note('real_reset',True)
   ctl(page,'mode','end').focus();page.keyboard.press('Escape')
   note('actual_escape_focus_chase',exit_to_chase(page,'gargantua-bh',focus=True))
   item=page.locator('[data-body-id=bh-outer-belt]')
   kept=item.is_visible()
   if not kept:page.locator('#btn-colony').press('Enter')
   expect(item).to_be_visible();note('real_native_guide_after_escape','retained' if kept else 'focused launcher Enter')
   shot(page,'10-return','Esc 接管 · 原生导览可以再次进入','全视口 · 已恢复追尾与目录焦点')
   item.press('Enter');expect(panel).to_have_attribute('data-view','motion')
   expect(panel).to_have_attribute('data-mode','open');ctl(page,'exit')
   note('actual_explicit_takeover',exit_to_chase(page,'gargantua-bh'))
   neighbor=engage(page,'bh-belt');expect(page.locator(P)).to_have_count(0);two(page)
   assert page.evaluate('window.__ATLAS_EXPLORE__.getOuterShapeProbe()') is None
   page.keyboard.press('Escape');exit_to_chase(page,'gargantua-bh')
   note('actual_inner_belt_negative',neighbor);page.context.close()
   other=b.new_page(viewport={'width':820,'height':580},reduced_motion='reduce');bind(other)
   boot(other,'imperial-core');peer=engage(other,'imp-belt');expect(other.locator(P)).to_have_count(0)
   expect(other.locator('[data-belt-survey=imp-belt]')).to_be_visible()
   assert other.evaluate('window.__ATLAS_EXPLORE__.getOuterShapeProbe()') is None
   other.keyboard.press('Escape');exit_to_chase(other,'imperial-core')
   note('actual_imperial_belt_negative',peer);other.context.close()
  assert not(r['errors'] or r['webgl_errors'] or r['console_errors']),r
  assert all(h(art/k)==v for k,v in products.items());r['passed']=True
 except Exception as err:r['passed']=False;r['run_error']=str(err);raise
 finally:put();b.close()
