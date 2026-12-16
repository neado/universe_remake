"""Offline QA/capture of the actual Hēphaistos standalone Explore guide, not a component."""
import argparse,base64,hashlib,json,math,os
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright,expect
cli=argparse.ArgumentParser()
cli.add_argument('freeze',type=Path)
cli.add_argument('output',type=Path)
cli.add_argument('--chromium',type=Path,default=Path(__file__).resolve().parents[4]/'qa/chromium/chromium')
cli.add_argument('--pilot',action='store_true')
a=cli.parse_args()
qa=a.freeze.resolve(); out=a.output.resolve();chrom=a.chromium.resolve()
assert not out.exists();out.mkdir(parents=True)
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
products={x:h(qa/x) for x in ('atlas-drift.html','atlas-explore.html')}
build=hashlib.sha256(f"atlas-drift.html {products['atlas-drift.html']}\nexplore/atlas-explore.html {products['atlas-explore.html']}\n".encode()).hexdigest()
R=dict(id='imp-inner-lava',route='deep-approach:imp-inner-lava',products=products,build=build,raw=[],native={},errors=[],webgl_errors=[],console_errors=[])
N=R['native']; shell='[data-hephaistos=imp-inner-lava]'
def save():(out/'capture-report.json').write_text(json.dumps(R,ensure_ascii=False,indent=2)+'\n')
def note(k,v=True):N[k]=v;print(k,v,flush=True);save()
def bind(p):
 p.on('pageerror',lambda e:R['errors'].append(str(e)))
 def log(m):
  if any(k in m.text for k in ('Shader Error','GL_INVALID','CONTEXT_LOST','VALIDATE_STATUS','GL_OUT_OF_MEMORY','WebGL: INVALID')):
   R['webgl_errors'].append(m.text)
  elif m.type=='error':R['console_errors'].append(m.text)
 p.on('console',log)
 p.route('https://**/*',lambda r:r.abort());p.route('http://**/*',lambda r:r.abort())
 p.set_default_timeout(85000)
def two(p):p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
def image(p,file,cap,kind):
 two(p)
 c=p.context.new_cdp_session(p)
 try:data=c.send('Page.captureScreenshot',{'format':'png','fromSurface':True,'captureBeyondViewport':False,'optimizeForSpeed':True})['data']
 finally:c.detach()
 path=out/(file+'.png');path.write_bytes(base64.b64decode(data))
 with Image.open(path) as im:
  dims=list(im.size); assert dims==list(p.viewport_size.values())
  assert max(ImageStat.Stat(im.convert('RGB')).stddev)>4,dims
 row={'file':path.name,'caption':cap,'scope':kind,'origin':'game-capture','capture_scope':'viewport','sha256':h(path),'viewport':dims}
 assert row['sha256'] not in [x['sha256'] for x in R['raw']]
 R['raw'].append(row);print('FRAME',path.name,row['sha256'][:8],flush=True);save()
 return path
status="""()=>{const s=window.__ATLAS_EXPLORE__.getStatus();
 return {id:s.wonderDiveBodyId,active:s.wonderDiveActive,system:s.systemId,pos:s.pos,camera:s.cameraMode};}"""
def boot(p,system):
 p.goto((qa/'atlas-explore.html').as_uri()+f'?system={system}',wait_until='load',timeout=150000)
 p.wait_for_function("window.__ATLAS_EXPLORE__ && document.querySelector('#atlas-boot-veil').classList.contains('is-done')",timeout=150000)
 p.evaluate('window.__ATLAS_EXPLORE__.setQuality("perf")')
def engage(p,body):
 p.keyboard.press('g')
 item=p.locator(f'[data-body-id="{body}"]')
 expect(item.locator('strong')).to_be_visible(timeout=75000)
 attrs=item.inner_text()
 if body=='imp-inner-lava':
  assert '赫菲斯托斯' in attrs and '虚构' in attrs,attrs
 item.press('Enter')
 current=p.evaluate(status);assert current['id']==body and current['active'],current
 return current
def control(p,name,value=None):
 x=p.locator(f'{shell} [data-hep-{name}]' if value is None else f'{shell} [data-hep-{name}={value}]')
 expect(x).to_be_visible();x.press('Enter')
 if value is not None:expect(x).to_have_attribute('aria-pressed','true')
 return x
def quiet(p,on):
 expect(p.locator(shell)).to_have_attribute('data-quiet',str(not on).lower())
 control(p,'quiet');expect(p.locator(shell)).to_have_attribute('data-quiet',str(on).lower())
def pixel_pair(a,b):
 with Image.open(a) as x,Image.open(b) as y:
  reg=(x.width//6,x.height//6,x.width*5//6,x.height*5//6)
  diff=ImageChops.difference(x.convert('RGB').crop(reg),y.convert('RGB').crop(reg))
  red=diff.split()[0].histogram()
  return {'mean_rgb_delta':round(sum(ImageStat.Stat(diff).mean)/3,4),
   'pixels_r_delta_at_least_20':sum(red[20:]),'sample_pixels':sum(red)}
def leave(p,system,focus=False):
 p.wait_for_function('!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive')
 expect(p.locator(shell)).to_have_count(0)
 q=p.evaluate(status);assert q['system']==system and q['camera']=='chase' and not q['id'],q
 if focus:expect(p.locator('#btn-colony')).to_be_focused(timeout=15000)
 return q
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=str(chrom),env={**os.environ,'LD_LIBRARY_PATH':str(chrom.parent),'FONTCONFIG_PATH':'/etc/fonts'},
  args=['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 R['browser']=b.version
 try:
  p=b.new_page(viewport={'width':1060,'height':710},reduced_motion='reduce',device_scale_factor=1);bind(p)
  boot(p,'imperial-core');first=engage(p,'imp-inner-lava')
  assert first['system']=='imperial-core' and first['camera']=='cruise',first
  note('real_guide_entry',first)
  p.wait_for_function("""a=>{const s=window.__ATLAS_EXPLORE__.getStatus(),q=s.pos;
    return s.wonderDiveBodyId==='imp-inner-lava'&&s.wonderDiveActive&&Math.hypot(q.x-a.x,q.y-a.y,q.z-a.z)>6}""",arg=first['pos'],timeout=120000)
  move=p.evaluate(status)
  note('native_approach_displacement',math.dist([first['pos'][x] for x in 'xyz'],[move['pos'][x] for x in 'xyz']))
  if not a.pilot:image(p,'05-motion','实际连续飞行 · 星舰接近熔岩行星','全视口 · 原生飞行未暂停')
  control(p,'view','wide');quiet(p,True)
  image(p,'01-wide','全景 · 暗色熔岩流瓣与零星裂口','全视口 · 实机宽景')
  quiet(p,False);control(p,'view','field');quiet(p,True)
  natural=image(p,'02-field','流前缘近察 · 旧地层与新流瓣交错','全视口 · 实机近景')
  quiet(p,False);control(p,'layer','reflected');quiet(p,True)
  reflect=image(p,'06-reflected','同机位仅反照 · 无发光也能辨认流缘','全视口 · 已关闭示意自发光')
  delta=pixel_pair(natural,reflect);note('actual_reflected_vs_combined_pixel_delta',delta)
  assert delta['pixels_r_delta_at_least_20']>100 and delta['mean_rgb_delta']<13,delta
  quiet(p,False);control(p,'layer','natural');control(p,'view','rake');quiet(p,True)
  image(p,'03-rake','沿晨昏线掠过 · 同一熔岩场和起伏地表','全视口 · 实机斜光')
  quiet(p,False);control(p,'view','lip');quiet(p,True)
  image(p,'04-lip','从另一侧接近 · 流肩与侧翼支流','全视口 · 实机侧视')
  if not a.pilot:
   quiet(p,False);control(p,'view','field');control(p,'layer','crust')
   image(p,'07-crust','增加假设覆壳 · 裂口减少，暗流瓣不动','全视口 · 真实控制，非冷却计时')
   control(p,'layer','glow')
   image(p,'08-exposure','仅暴露区 · 热裂口位置示意','全视口 · 非红外测温')
   panel=p.locator(shell)
   panel.locator('summary').click()
   inf=panel.locator('details[open]');expect(inf).to_contain_text('不是木卫一')
   expect(inf).to_contain_text('非实拍或红外测温');expect(inf.locator('a')).to_have_count(3)
   image(p,'09-sources','实测类比 · Galileo 的 Io 与 USGS 的流壳','全视口 · 来源和限制')
   panel.locator('summary').click()
   control(p,'reset');expect(panel).to_have_attribute('data-view','wide');expect(panel).to_have_attribute('data-layer','natural')
   note('actual_controls_reset','wide + natural');control(p,'play');expect(panel).to_have_attribute('data-view','motion')
   panel.locator('[data-hep-layer=natural]').focus()
   p.keyboard.press('Escape');q=leave(p,'imperial-core',focus=True);note('actual_escape_chase_and_focus',q)
   p.keyboard.press('g');item=p.locator('[data-body-id=imp-inner-lava]')
   expect(item).to_be_visible()
   image(p,'10-return','Esc 接管 · G 重开帝国核心原生目录','全视口 · 实际返回和重开')
   item.press('Enter');expect(panel).to_have_attribute('data-layer','natural');expect(panel).to_have_attribute('data-view','motion')
   control(p,'exit');note('actual_explicit_takeover_chase',leave(p,'imperial-core'))
   p.context.close()
   phone=b.new_page(viewport={'width':414,'height':844},has_touch=True,reduced_motion='reduce',device_scale_factor=1);bind(phone)
   boot(phone,'imperial-core')
   # Keyboard opens the real guide; near/wide/scope then use actual touch.
   engage(phone,'imp-inner-lava')
   phone.locator(shell+' [data-hep-view=wide]').tap();expect(phone.locator(shell)).to_have_attribute('data-view','wide')
   phone.locator(shell+' [data-hep-quiet]').tap()
   image(phone,'11-portrait','竖屏全景 · 游戏内触控取景','全视口 · 模拟触屏尺寸')
   phone.locator(shell+' [data-hep-quiet]').tap();phone.locator(shell+' [data-hep-exit]').tap();leave(phone,'imperial-core')
   note('portrait_simulated_touch',True);phone.context.close()
   side=b.new_page(viewport={'width':840,'height':620},reduced_motion='reduce',device_scale_factor=1);bind(side)
   boot(side,'carina-pillars');other=engage(side,'car-lava');assert other['system']=='carina-pillars'
   expect(side.locator(shell)).to_have_count(0);two(side);expect(side.locator(shell)).to_have_count(0)
   side.keyboard.press('Escape');leave(side,'carina-pillars')
   note('negative_carina_lava',other);side.context.close()
  assert not(R['errors'] or R['webgl_errors'] or R['console_errors']),R
  for f,v in products.items():assert h(qa/f)==v
  R['passed']=True
 except Exception as exc:
  R['run_error']=str(exc);R['passed']=False;raise
 finally:
  save();b.close()
