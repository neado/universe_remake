"""Package real Explore captures; diagnostic missing-draw frames are never acceptance originals."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import hashlib,json,math,shutil,sys,subprocess as sp,numpy as np,importlib.util
C=Path(__file__).resolve().parents[3]; R=Path(sys.argv[1]).resolve(); E=C/'docs/celestial/arr-gas/evidence/fibers-57'
def load(p):return json.loads(Path(p).read_text())
def js(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def cp(p,t):
 t=E/t;t.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,t);return t
def ref(p):return dict(file=p.relative_to(E).as_posix(),sha256=sha(p))
new=R/'cap-source/arr-gas';old=R/'cap-old/arr-gas';dg=R/'diagnostic/arr-gas'
src='2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b'
base='7d226dbd0af30df4e2f8589aaeac608a4638f258d30f7d74ab76d270cacfe2ae'
prev='02eb1edbbfcaf66a0df816a7a6da269f8ee2fb3e2503d0dcd7411d18cb64ae41'
route='deep-approach:arr-gas'; prods={k:ref(cp(R/'source/dist'/k,'products/'+k)) for k in ['atlas-drift.html','explore/atlas-explore.html']}
build=hashlib.sha256(''.join(f"{k} {v['sha256']}\n" for k,v in prods.items()).encode()).hexdigest()
def clean(d):
 for f in d['frames']:
  for k in ['pathA','pathB','control']:f[k]=Path(f[k]).name
 return d
n,o=clean(load(new/'trial.json')),clean(load(old/'trial.json'))
assert n['errors']==o['errors']==[] and n['neighbor']=='arr-toxic'
mod=importlib.util.spec_from_file_location('measure',Path(__file__).with_name('measure-v2.py'));m=importlib.util.module_from_spec(mod);mod.loader.exec_module(m)
met=m.measure(new,True); assert all(v['restore']['MAE']==0 and v['MAE']>2 for v in met.values())
def im(p):return np.array(Image.open(p).convert('RGB'),dtype=np.int16)
def diff(p,q,roi):
 a,b=im(p),im(q);x,y,X,Y=roi;d=np.abs(a[y:Y,x:X]-b[y:Y,x:X]);return dict(roi=roi,MAE=round(float(d.mean()),4),maxChannel8=int((d.max(2)>=8).sum()),count=(X-x)*(Y-y))
def frame(p,title):return dict(**ref(p),caption=title,route=route,build=build,origin='game-capture',captureScope='viewport',viewport=[1320,820])
frames=[frame(cp(new/'arrival.png','frames/arrival.png'),'默认入场 · G 前的独立高层云和极冠')]
names={12:('远景','Far: unpinched polar cap'),35:('中景','Approach: storm shoulder'),62:('近掠','Close pass: filament gaps'),85:('下游','Departure: broken strands')}
rows=[];rows2=[];matches=[]
for i,(ph,(cn,en)) in enumerate(names.items()):
 pics=[]
 for suffix,t in [('a','T+0'),('b','T+36')]:
  f=cp(new/f'{ph}-{suffix}.png',f'frames/{ph}-{suffix}.png');frames.append(frame(f,f'{ph}% {cn} · {t}'));pics.append(f)
 rows.append([(pics[0],f'{ph}%  {en} | now'),(pics[1],f'{ph}%  {en} | 36 model hours')])
 oldp=cp(old/f'{ph}-a.png',f'comparison/{ph}-v2.png')
 rows2.append([(oldp,f'{ph}%  V2 | previous renderer'),(pics[0],f'{ph}%  V3 | {en}')])
 a=o['frames'][i]['before']['camera'];b=n['frames'][i]['before']['camera']
 matches.append(dict(phase=ph,v2=a,v3=b,posDelta=math.dist(a[:3],b[:3]),quaternionDelta=math.dist(a[3:7],b[3:7]),fovDelta=abs(a[7]-b[7]),imageChange=diff(oldp,pics[0],met[ph]['roiXYXY'])))
 # Keep restoration controls separate from the original scene set for exact audit.
 cp(new/f'{ph}-restored.png',f'controls/{ph}-restored.png')
def contact(name,title,sub,rows):
 out=Image.new('RGB',(1170,96+len(rows)*390),'#10202a');d=ImageDraw.Draw(out);font=lambda x:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',x)
 d.text((20,10),title,font=font(28),fill='#ffd39f');d.text((20,55),sub,font=font(17),fill='#e1f1f4')
 for i,row in enumerate(rows):
  for j,(pic,cap) in enumerate(row):
   x=15+j*580;y=93+390*i;im=Image.open(pic).convert('RGB');im.thumbnail((562,349),Image.Resampling.LANCZOS);out.paste(im,(x,y));d.text((x,y+350),cap,font=font(16),fill='#efe1cf')
 p=E/name;p.parent.mkdir(parents=True,exist_ok=True);out.save(p,quality=94,optimize=True);return p
sheet=contact('sheet.jpg','Arrakis | Latitude shear, detached upper veil','Actual Explore captures; same camera and exposure in each pair.',rows)
contact('comparison/old-new.jpg','Arrakis | V2 versus V3','Same host, route, exposure and observed camera. Left: V2. Right: V3.',rows2)
diag=[]
for v in load(dg/'draw.json'):
 ph,mode=v['ph'],v['mode'];key=f'{ph}-{mode}';x,y,X,Y=met[ph]['roiXYXY'];a=im(dg/f'{key}.png')[y:Y,x:X];b=im(dg/f'{key}-deck.png')[y:Y,x:X];c=im(dg/f'{key}-on.png')[y:Y,x:X];d=np.max(abs(a-b),axis=2)
 assert np.array_equal(a,c);assert v['draw']['counts'][1]>0 and v['draw']['counts'][0]>0
 diag.append(dict(**v,roi=[x,y,X,Y],area=d.size,unchanged=int((d==0).sum()),atLeast3=int((d>=3).sum()),atLeast8=int((d>=8).sum()),maxChannelMAE=float(d.mean()),restored=bool(np.array_equal(a,c))))
 if ph==62:
  cp(dg/f'{key}-deck.png',f'diagnostics/{key}-deck.png')
def flight(kind):
 root=R/('flight-'+kind)/'arr-gas';clip=load(root/'stream/timing.json');traj=load(root/'travel.json');status=load(root/'complete.json');assert not status['last']['active'] and not status['errors']
 lines=[]
 for i,z in enumerate(clip):
  lines.append("file '"+z['name']+"'")
  if i+1<len(clip):lines.append('duration %.6f'%max(.001,clip[i+1]['t']-z['t']))
  else:lines.append("file '"+z['name']+"'")
 (root/'stream/concat.txt').write_text('\n'.join(lines)+'\n');dest=E/('flight-'+kind+'.mp4')
 sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i','concat.txt','-fps_mode','vfr','-c:v','libx264','-threads','2','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],cwd=root/'stream',check=True)
 # Closed native G panel intentionally does not expose scrub phase. Use
 # 12%-79% of total measured 3D flight-path distance, NOT elapsed time or HUD phase.
 dist=np.concatenate(([0.],np.cumsum(np.linalg.norm(np.diff([s['pos'] for s in traj],axis=0),axis=1))));assert dist[-1]>20
 for z,d in zip(traj,dist):z['pathFraction']=float(d/dist[-1])
 js(E/(kind+'-travel.json'),traj);seg=[s['t'] for s in traj if .12<=s['pathFraction']<=.79];dt=np.diff(seg);assert len(dt)>20
 return dict(clip=ref(dest),frames=len(clip),duration=round(clip[-1]['t']-clip[0]['t'],2),trajSamples=len(traj),pathLength=float(dist[-1]),measuredIntervals=len(dt),naturalExit=status,medianMS=round(float(np.median(dt)),2),p95MS=round(float(np.percentile(dt,95)),2))
fn=flight('source');fo=flight('old')
js(E/'draw-diagnostic.json',diag);js(E/'old-trial.json',o)
import base64,re
polar={}
for key,cmt in [('V2',prev),('V3',src)]:
 buf=sp.check_output(['git','show',cmt+':src/celestial-observers/arr-gas/weather-map.mjs'],cwd=C)
 layers=np.frombuffer(base64.b64decode(re.search(b'fields="([^"]+)',buf)[1]),dtype=np.uint8).reshape((1024,2048,2))
 polar[key]={row:np.ptp(layers[row],axis=0).tolist() for row in [0,1,3,8,24,64,128,959,1023]}
change={}
for ph in [12,62,85]:
 x,y,X,Y=met[ph]['roiXYXY']
 def residual(mode):return abs(im(dg/f'{ph}-{mode}.png')[y:Y,x:X]-im(dg/f'{ph}-{mode}-deck.png')[y:Y,x:X]).max(2)
 a,b=residual('a'),residual('b');change[ph]=dict(count=a.size,highAtBoth=int(((a>=8)&(b>=8)).sum()),clearToHigh=int(((a==0)&(b>=8)).sum()),highToClear=int(((a>=8)&(b==0)).sum()))

report=dict(source=src,host=base,oldSource=prev,oldExplore=sha(R/'old-out/dist/explore/atlas-explore.html'),trial=n,matchingCamera=matches,operation=met,upperShellDiagnostic=diag,upperContributionChange=change,polarRange=polar,defaultNew=fn,defaultOld=fo)
js(E/'trial.json',report)
man=dict(schema='ATLAS-NATIVE-PROOF v1',id='arr-gas',sourceCommit=src,build=build,products=prods,routes={route:dict(kind='flight-scene',entry='Arrakis navigation selected arr-gas; both decks visible before G; G then opened comparison.',exit='Escape and visible return button each left actual dive; W moved ship after release.',reset='Closing G at +36 returned to 0, reopening showed 0.',neighbor='Selected adjacent arr-toxic, verified no arr-gas HUD; reentered arr-gas at 0.',focus='Compare control focused on G; both returns focused explore-canvas.',change=dict(channel='main-renderer',action='35% held camera, click real compare: signed 36 model hour differential advection of two physical decks.',before=f"T+0 equatorial displacement 0°, ROI Y {met[35]['meanYA']}",after=f"T+36 lower +45.72°, upper +43.1532°; ROI Y {met[35]['meanYB']}, RGB8 MAE {met[35]['MAE']}"),report=ref(E/'trial.json'))},frames=frames,sheet=ref(sheet))
# Write the manifest only once all optional diagnostics and original files agree.
take={}
for k in ['control','w']:
 v=load(R/('take-'+k)/'arr-gas/takeover.json');assert v['errors']==[] and v['intervals']==12
 assert v['key']==('w' if k=='w' else 'F16');take[k]=v
assert take['w']['displacement']>take['control']['displacement']+.1
js(E/'takeover.json',take)
report['matchedTakeover']=take;js(E/'trial.json',report)
lines=['# arr-gas · #57 近景云丝／远极回流返工','',
'**原生游戏实拍 · 制作方实测，待协调员同构建独立复跑与美术复评；未合入或发布。** 只登记 Explore 飞行主景 `deep-approach:arr-gas`。不是观测仪，不用按 G 就可见。Atlas 同时冻结，本目标没有单独的 Atlas 登记路线。','',
'[9 张原生实拍汇总](sheet.jpg) · [四组 V2/V3 同机位](comparison/old-new.jpg) · [近墙／极冠原像素局部](comparison/detail.jpg) · [默认无 G 全程](flight-source.mp4) / [V2 对照全程](flight-old.mp4) · [清单与逐图 SHA-256](native-proof.json) · [全部测量](trial.json)','',
'## 两处问题实际改在哪里','',
'同一宿主和玩家路线，不改相机、曝光或 HUD 来遮住问题。旧版暗壁亮点像针脚；新版的上层由弯曲的云丝组成，沿当地风切变变化长短、宽窄和透明度，中段可见下层随走向透出。旧版极冠大量经线汇为一个尖点；新版在球面投影的横向坐标中绘制几个偏心回流，再向中纬连续混合。远景现在仍可看到一个大的偏心旋涡和朝不同方向卷曲的支流，并非磨平整块极冠。','',
'模板是由目标自身的 `bake-weather.py` 离线生成的两通道示踪场，实际深度、光照和对照由 `native.mjs` 着色。下层球、1.012R 独立网格、薄云在低层造成的偏移阴影、行星环对球体的投影均保留。36 小时下赤道低层 +45.72°、高层 +43.1532°，不是同速搬动一张图；两层各自取样。真实游戏渲染分层验证在下，不以生成器图代替游戏画面。','',
'![同机位旧和新](comparison/old-new.jpg)','',
'## 玩家实际操作与原始证据','',
'[进入后、开 G 前的完整视口](frames/arrival.png)。在 Arrakis 正式导航点击 arr-gas 即进入。G 聚焦对照按钮；点击「切换未来推演」进 +36，再点一次回 0。四组均保存第三张恢复控制图，但它们、辅助诊断、局部放大和旧版不计入九张新版实拍。','',
'| 路线位置 | 实拍 T+0 / T+36 / 复位 | 使用相同像素区域 [左,上,右,下) | RGB8 MAE 操作 / 复位 | V2→V3 主景 MAE |',
'|---|---|---|---:|---:|']
for z in matches:
 ph=z['phase'];m0=met[ph];lines.append(f"| {ph}% | [0](frames/{ph}-a.png) / [+36](frames/{ph}-b.png) / [复位](controls/{ph}-restored.png) | {tuple(m0['roiXYXY'])} | {m0['MAE']:.4f} / {m0['restore']['MAE']:.0f} | {z['imageChange']['MAE']:.4f} |")
lines+=['',f"独立 V2/V3 两轮均用暂停世界时钟锁定绝对星体轨道，对照相机 3 个位置分量、4 个旋转分量及 FOV 的最大差分别为 {max(i['posDelta'] for i in matches):.7f} 游戏单位、{max(i['quaternionDelta'] for i in matches):.7f} 和 {max(i['fovDelta'] for i in matches):.7f}°；曝光、预设均未改。不同于该相位对照，下方完整巡飞未暂停世界或打开 G。FX/HUD 不计入主景 ROI。",'',
'四次从 +36 关 G，再开均回 0。Esc 和可见返回键分别还焦点给 `explore-canvas`，回到 arr-gas 默认 0；同星系 arr-toxic 没有 arr-gas 的路线、材质控件或对照面板。恢复后真实 W 改变飞船位置。独立重复：从相同 55%% 机位退出并等待 18 帧，用 12 个实际 rAF 间隔相比较，[非移动键 F16／W 的原始位移](takeover.json)分别为 %.4f / %.4f 游戏单位。'%(take['control']['displacement'],take['w']['displacement']),'',
'## 真实高云是否能露出底层？','',
'另起同构建的浏览器，用真实 shader 的 `highShell` uniform 区分上下层 draw call；在同机位仅跳过上层 draw，再恢复。下层和它已接受的模型阴影始终照常绘制。这个辅助诊断不计入原生证据；官方 9 张 PNG 未跳过绘制。零差表示跳过上层后输出通道没有变化（包含低于量化阈值的样本），不是声称逐像素测出光学厚度。','',
'| 相位/模式 | ROI 像素 | 去掉上层后 RGB 完全相同 | 至少一通道变化 ≥8 | 恢复后 |','|---|---:|---:|---:|---|']
for d in diag:lines.append(f"| {d['ph']}% / {d['mode'].upper()} | {d['area']} | {d['unchanged']} | {d['atLeast8']} | 相同 |")
cx=change[62];lines+=['',f"62% 同域对照从 0 到 +36：{cx['clearToHigh']} 个像素由完全无上层可见差变为 ≥8；{cx['highToClear']} 个反向变化。[draw 调用与实测](draw-diagnostic.json) · [62% 去上层诊断 A](diagnostics/62-a-deck.png) / [B](diagnostics/62-b-deck.png)。",'',
'极点最近一圈（2048 个经度采样）的低/高层代码值极差，V2 的 119/255（另一极 118/254）变为 V3 的 7/0；离极点 64 行仍有 97/214，不是全局去对比度。这是材质场读数，不是画面得分；[四组独立重建实拍](comparison/old-new.jpg)和[原像素裁切对照](comparison/detail.jpg)供人工判断。','',
'## 完整默认巡飞、帧时与边界','',
'新版和 V2 均是从选中前开录，选中正式目标后不按 G、不拖动、不跳进度，直到游戏自然退出。视频是实际主画面的 CDP 捕获按真实时间戳编码（为减录制负载下采样至宽 792）；上列 PNG 均为原生 1320×820、DPR=1 全视口。','',
'| 同机设置 | 视频时长 / 实抓帧 | 飞行路径长度（游戏单位） | 中段 rAF 中位数/P95（毫秒） |','|---|---:|---:|---:|']
for label,f in [('V2',fo),('V3',fn)]:lines.append(f"| {label} | {f['duration']}s / {f['frames']} | {f['pathLength']:.2f} | {f['medianMS']:.1f} / {f['p95MS']:.1f} |")
lines+=['','未开 G 时 HUD 不导出 scrub 相位。帧时取实际 3D 航程距离 12%–79%，不是按录制时长比例或把无效的 HUD 相位当真。两轮使用同一无头 Chromium + SwiftShader、1320×820、DPR=1、相同预设/录制负载；每版只有一轮，受主机调度影响，不能推断真机帧率。[新遥测](source-travel.json) / [旧遥测](old-travel.json)。','',
'## 冻结产品、复跑与协调员接线','',
f'- 开发宿主 `{base}`；目标源 `{src}`；对照目标源 `{prev}`；同宿主时 V2 Explore SHA-256 `{report["oldExplore"]}`。',f'- 冻结构建 `{build}`（双产品清单 SHA-256），两次从构建命令重新生成后的文件 SHA-256 相同。']
for k,v in prods.items():lines.append(f"- [{k}]({v['file']}) SHA-256 `{v['sha256']}`。")
lines+=['','在临时干净目录检出上述开发宿主，按其 lock 安装依赖，覆盖上述目标源的 `src/celestial-observers/arr-gas/`，从候选运行 `node tools/celestial-tests/arr-gas/wire-v3.mjs <临时宿主>` 生成精确宿主隔离接线，再在宿主运行 `node build-html.mjs && node tools/build-explore.mjs`。V2 同样操作，只替换其目标源。开发线正式接线由协调员处理：目标注册/defaultOnEntry、专属风暴轨迹、专属暂停重画与避免重复近景包，见哈希保护的 `wire-v3.mjs`。本候选未提交共享入口。','',
'目标测试 `node --test tools/celestial-tests/arr-gas/native.test.mjs`；正式 guard 以原 worker、槽 5 和 arr-gas 运行；`node tools/celestial-native-proof.mjs docs/celestial/arr-gas/evidence/fibers-57/native-proof.json` 比对冻结产物和逐张原图哈希。将冻结文件按相同目录置于临时宿主 dist/，用 `probe-v3.mjs <宿主> <空输出目录>` 走交互，设置 `ARR_GAS_DEFAULT=1` 重走无 G 连续飞行，`ARR_GAS_LAYER_DIAGNOSTIC=1` 单独重跑非验收拆层诊断，`ARR_GAS_TAKEOVER=control` 与 `w` 各独立运行。使用隔离的无头浏览器与 CJK 字体，勿接管前台。','',
'**科学边界与未测：** [NASA/JunoCam 木星增强色观测](https://science.nasa.gov/photojournal/nasas-juno-mission-captures-the-colorful-and-chaotic-clouds-of-jupiter/)只用作不规则云系形态的类比；arr-gas 虚构，颜色不是辐射定标，风、云高与 T+36 是游戏模型，不是对木星或真实系外天体的观测。未测硬件 GPU/手机、协调员组合构建或合并后游戏。']
(E/'README.md').write_text('\n'.join(lines)+'\n')
# Reference only: source crops with bounding boxes documented; not acceptance scenes.
out=Image.new('RGB',(970,650),'#10202a');d=ImageDraw.Draw(out);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',19)
for j,(label,pth) in enumerate([('V2',old),('V3',new)]):
 for i,(ph,roi,caption) in enumerate([(12,(382,38,682,264),'cap: x382 y38, 300x226'),(62,(415,215,857,505),'wall: x415 y215, 442x290')]):
  pic=Image.open(pth/f'{ph}-a.png').crop(roi).convert('RGB');x=15+j*480;y=42+i*295;out.paste(pic,(x,y));d.text((x,y-29),f'{label} / {ph}% {caption}',font=font,fill='#ecd8b1')
out.save(E/'comparison/detail.jpg',quality=95)

# Add three real native default screenshots at traveled distances; never reuse
# a resized screencast extraction. Discrete comparison originals remain separate.
defaults=R/'default-stills/arr-gas';d0=load(defaults/'stills.json');assert d0['errors']==[] and not d0['last']['active']
defaultShots=[]
for q in d0['info']:
 a=q['arc'];assert q['before']['active'] and q['after']['active'] and q['before']['arc']>=a
 f=cp(defaults/f'default-{a}.png',f'frames/default-{a}.png');frames.append(frame(f,f'默认无 G 实飞 · 航程 {a} 游戏单位 · 云层及风暴随镜头靠近'));defaultShots.append(f)
js(E/'default-stills.json',d0)
pstat=[]
for i in range(1,5):
 p=load(R/f'perf-{i}/arr-gas/frame-times.json');assert not p['errors'] and p['phase']==.62
 t=np.diff(p['records']);assert len(t)==32
 pstat.append(dict(build=('V2' if i in (1,4) else 'V3'),p50=float(np.median(t)),p95=float(np.percentile(t,95)),**p))
assert all(d['pose']==pstat[0]['pose'] for d in pstat)
js(E/'hold-perf.json',pstat);report['holdPerf']=pstat;report['defaultStills']=d0;js(E/'trial.json',report)
# Rebuild the single captioned contact sheet to also include the native default views.
rows.append([(new/'arrival.png','Initial arrival | production route, before opening G'),(defaultShots[0],'No G | default approach, 25 units')]);rows.append([(defaultShots[1],'No G | default approach, 96 units'),(defaultShots[2],'No G | default close pass, 169 units')])
sheet=contact('sheet.jpg','Arrakis | Real native default and two-deck comparison','Actual Explore viewports. First four rows: player comparisons. Bottom two: before opening G.',rows)
man['sheet']=ref(sheet);man['frames']=frames;man['routes'][route]['report']=ref(E/'trial.json');js(E/'native-proof.json',man)
p=E/'README.md';txt=p.read_text().replace('9 张原生实拍','12 张原生实拍').replace('九张新版实拍','十二张新版实拍').replace('官方 9 张 PNG','12 张交付 PNG')
txt=txt.replace('## 完整默认巡飞、帧时与边界','''## 默认玩家路线不打开 G 的三张全视口原图
另开独立原生会话，世界时钟和曝光保持默认，选中目标后不再按键，不开面板、不拖进度。在真实航程达到 [25 单位远景](frames/default-25.png)、[96 单位过渡](frames/default-96.png)、[169 单位近掠](frames/default-169.png) 时直接保存浏览器全视口 PNG。三张都不是从缩小的视频或对比面板反推；[取样前后位置、距离区间和自然退出](default-stills.json)。

## 完整默认巡飞、帧时与边界''')
compact=' / '.join(d['build']+': '+format(d['p50'],'.1f')+' ('+format(d['p95'],'.1f')+')' for d in pstat)
txt=txt.replace('## 冻结产品、复跑与协调员接线',f'附加局部帧时复核：62% 同机位、不调用录屏；每个流程单独新开真实游戏，预热 6 帧后 32 间隔；V2/V3/V3/V2 顺序的 P50（P95）毫秒：{compact}。[原始时间戳及八分量相机](hold-perf.json)。这与全程动态录像负载不同，均是共享机器 SwiftShader，不能互换或外推为真机结果。\n\n## 冻结产品、复跑与协调员接线')
txt=txt.replace('使用隔离的无头浏览器与 CJK 字体','独立设置 `ARR_GAS_DEFAULT_STILLS=1` 重跑默认全视口取样，`ARR_GAS_HOLD_PERF=1` 重跑录屏关闭的近景帧时。使用隔离的无头浏览器与 CJK 字体')
p.write_text(txt)

nd=take['control']['neighborDraws'];assert nd['targetDraws']>0 and nd['adjacentDraws']==0 and nd['returnedDraws']>0
p=E/'README.md';p.write_text(p.read_text().replace('同星系 arr-toxic 没有 arr-gas 的路线、材质控件或对照面板。',f"同星系 arr-toxic 没有 arr-gas 路线或控件。另独立按真实 shader 的 highShell、lead、weather 三个 uniform 匹配实际 draw call：每段连续 8 个原生帧间隔，arr-gas {nd['targetDraws']} 次 → arr-toxic {nd['adjacentDraws']} 次 → 返回 arr-gas {nd['returnedDraws']} 次，未拦截或改变该次渲染。"))
print(json.dumps(dict(build=build,products=prods,frames=len(frames),operation={k:round(v['MAE'],4) for k,v in met.items()},restore=[v['restore']['MAE'] for v in met.values()],W=take['w']['displacement'],control=take['control']['displacement'],neighborDraws=nd,manifest=sha(E/'native-proof.json')),ensure_ascii=False))
prefix=f"https://github.com/neado/universe_remake/blob/{src}/"
codeLinks=f"[风暴墙云丝的长度、厚度、稀疏遮罩]({prefix}tools/celestial-tests/arr-gas/bake-weather.py#L94-L125) · [多环流的球冠投影]({prefix}tools/celestial-tests/arr-gas/bake-weather.py#L126-L142) · [真实飞行 shader 分速采样、环影与高云透明绘制]({prefix}src/celestial-observers/arr-gas/native.mjs#L27-L52) · [实际几何挂载、清理与 T+36 切换]({prefix}src/celestial-observers/arr-gas/native.mjs#L62-L93) · [正式宿主隔离接线]({prefix}tools/celestial-tests/arr-gas/wire-v3.mjs) · [保留的三维护航相机]({prefix}src/celestial-observers/arr-gas/trajectory.mjs)。"
p=E/'README.md';p.write_text(p.read_text().replace('![同机位旧和新](comparison/old-new.jpg)',codeLinks+'\n\n![同机位旧和新](comparison/old-new.jpg)'))
p=E/'README.md';p.write_text(p.read_text().replace('独立重复：从相同 55% 机位退出并等待 18 帧',f"暂停于 55% 时按 Esc，先观察游戏退出标志，再等待实际 HUD 隐藏并断言焦点为画布，不能把标志翻转瞬间当界面复位完成（两轮含输入响应耗时 {take['control']['exitFocusMS']:.0f} / {take['w']['exitFocusMS']:.0f} ms，软件渲染）。独立重复：从相同 55% 机位退出并等待 18 帧"))
