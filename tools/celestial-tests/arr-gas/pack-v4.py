"""V4 packaging from real no-G and interactive Explore captures only."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import base64,hashlib,importlib.util,json,math,re,shutil,subprocess as sp,sys
import numpy as np
from scipy.ndimage import label
C=Path(__file__).resolve().parents[3];R=Path(sys.argv[1]).resolve();src=sys.argv[2]
D=C/'docs/celestial/arr-gas/evidence';V=D/'fibers-57';E=D/'segments-57'
base='7d226dbd0af30df4e2f8589aaeac608a4638f258d30f7d74ab76d270cacfe2ae'
prev='2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b'
route='deep-approach:arr-gas'
def load(p):return json.loads(p.read_text())
def js(p,v):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def ref(p):return dict(file=p.relative_to(E).as_posix(),sha256=sha(p))
def cp(p,t):
 t=E/t;t.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,t);return t
def folder(t):return R/t/'arr-gas'
def im(p,box=None):
 with Image.open(p) as x:
  x=x.convert('RGB');return np.array(x.crop(box) if box else x,dtype=np.int16)
def png(p,title):return dict(**ref(p),caption=title,route=route,build=build,origin='game-capture',captureScope='viewport',viewport=[1320,820])
def contact(name,title,sub,rows):
 out=Image.new('RGB',(1170,96+len(rows)*390),'#10202a');d=ImageDraw.Draw(out);font=lambda x:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',x)
 d.text((20,10),title,font=font(27),fill='#ffd39f');d.text((20,55),sub,font=font(17),fill='#e1f1f4')
 for i,row in enumerate(rows):
  for j,(pic,cap) in enumerate(row):
   x=15+j*580;y=93+390*i;m=Image.open(pic).convert('RGB');m.thumbnail((562,349),Image.Resampling.LANCZOS);out.paste(m,(x,y));d.text((x,y+351),cap,font=font(16),fill='#efe1cf')
 p=E/name;p.parent.mkdir(parents=True,exist_ok=True);out.save(p,quality=94,optimize=True);return p
n=folder('cap-source');d=folder('default-stills');t=load(n/'trial.json');old=load(V/'trial.json')['trial'];assert t['errors']==[] and t['manualKey']=='w'
prods={k:ref(cp(R/'source/dist'/k,'products/'+k)) for k in ['atlas-drift.html','explore/atlas-explore.html']}
cold={k.removeprefix('dist/'):h for h,k in (z.split() for z in (R/'hash1').read_text().splitlines())}
v3_proof=load(V/'native-proof.json')
for k,v in prods.items():
 assert v['sha256']==cold[k]
 assert sha(R/'old-out/dist'/k)==v3_proof['products'][k]['sha256']
build=hashlib.sha256(''.join(f"{k} {v['sha256']}\n" for k,v in prods.items()).encode()).hexdigest()
for v in t['frames']:
 for k in ('pathA','pathB','control'):v[k]=Path(v[k]).name
info=load(d/'stills.json');assert info['errors']==[] and not info['last']['active']
msp=importlib.util.spec_from_file_location('measure',Path(__file__).with_name('measure-v2.py'));m=importlib.util.module_from_spec(msp);msp.loader.exec_module(m)
m0=m.measure(n,True);assert all(v['restore']['MAE']==0 and v['MAE']>2 for v in m0.values())
arr=cp(n/'arrival.png','frames/arrival.png');frames=[png(arr,'默认进入 · G 前的独立高云和极冠')];rows=[];vs=[];pc={};camera={}
names={12:'Far / retained offset polar eddies',35:'Middle / separated cloud banks',62:'Close / torn layers and clear slots',85:'Departure / upper-right arc'}
for i,(ph,k) in enumerate(names.items()):
 sub=[cp(n/f'{ph}-{flag}.png',f'frames/{ph}-{flag}.png') for flag in ['a','b']]
 frames.extend(png(z,f'{ph}% {k} · {flag}') for z,flag in zip(sub,['T+0','T+36']))
 rows.append([(sub[0],f'{ph}% {k} | T+0'),(sub[1],f'{ph}% {k} | T+36')])
 oldp=V/f'frames/{ph}-a.png';vs.append([(oldp,f'{ph}% V3 | before localized fix'),(sub[0],f'{ph}% V4 | {k}')])
 a,b=old['frames'][i]['before']['camera'],t['frames'][i]['before']['camera'];assert a==b,(ph,a,b);camera[ph]=a
 cp(n/f'{ph}-restored.png',f'controls/{ph}-restored.png')
 roi=m0[ph]['roiXYXY'];pc[ph]=dict(roi=roi,MAE=float(abs(im(oldp,roi)-im(sub[0],roi)).mean()))
defaults=[]
for z in info['info']:
 a=z['arc'];f=cp(d/f'default-{a}.png',f'frames/default-{a}.png');defaults.append((f,f'Default / {a} game units | no G, no stop'));frames.append(png(f,f'默认 G 未开启 / 航程 {a} 游戏单位'))
rows.extend([[(arr,'Entry before G'),defaults[0]],defaults[1:]])
sheet=contact('sheet.jpg','Arrakis | Real game viewports','Top four rows: controls. Bottom two rows: ordinary flight, no G.',rows)
compare=contact('comparison/old-new.jpg','Arrakis | Matched real cameras','Same exposure, shader lighting and position. V3 left, updated V4 right.',vs)
# Fixed predeclared ROIs: bright wall diagonal and upper-right short-dash band.
# Pixel residual isolates the mounted high mesh without suppressing lower clouds or shadows.
boxes={62:(205,118,818,325),85:(570,66,955,203)}
measure={}
cap=(382,38,682,264)
polarPixels=abs(im(V/'frames/12-a.png',cap)-im(n/'12-a.png',cap))
polarViewport=dict(roi=cap,MAE=float(polarPixels.mean()),count=polarPixels.shape[0]*polarPixels.shape[1],atLeast8=int((polarPixels.max(2)>=8).sum()))
detail=Image.new('RGB',(1280,523),'#10202a');draw=ImageDraw.Draw(detail);font=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
draw.text((15,9),'Actual Explore before / after | original pixel crop, same camera',font=font(22),fill='#f9d5a4')
for i,(ph,roi) in enumerate(boxes.items()):
 render={}
 for j,(ver,dir) in enumerate([('V3',folder('diagnostic-old')),('V4',folder('diagnostic'))]):
  dat=load(dir/'draw.json');entry=[v for v in dat if v['ph']==ph and v['mode']=='a'][0]
  assert entry['camera']==camera[ph] and all(c>0 for c in entry['draw']['counts'])
  q={m:{tag:im(dir/f'{ph}-{m}{suffix}.png',roi) for tag,suffix in [('all',''),('deck','-deck'),('restored','-on')]} for m in ['a','b']}
  for k in q.values():assert np.array_equal(k['all'],k['restored'])
  a,b=(abs(q[m]['all']-q[m]['deck']).max(2) for m in ['a','b'])
  # Connected region is a reproducible renderer-local metric, not an art verdict.
  labeled,K=label(a>=25,np.ones((3,3)));sz=np.bincount(labeled.ravel())[1:]
  render[ver]=dict(total=a.size,componentsAt25=int((sz>=8).sum()),largest25=int(sz.max()),p95=float(np.percentile(a,95)),clear=int((a==0).sum()),strong=int((a>=25).sum()),clearToHigh=int(((a==0)&(b>=8)).sum()),highToClear=int(((a>=8)&(b==0)).sum()))
  for mode in ['a','b']:
   for key,suffix in [('on',''),('deck','-deck'),('restore','-on')]:
    source=dir/f'{ph}-{mode}{suffix}.png'
    # Publish diagnostics as exact lossless ROI pixels. This avoids admitting
    # a draw-suppressed view as a production full-viewport PNG.
    target=E/f'diagnostics/{ver.lower()}-{ph}-{mode}-{key}-roi.png'
    target.parent.mkdir(parents=True,exist_ok=True)
    Image.fromarray(im(source,roi).astype(np.uint8)).save(target)
    render[ver].setdefault('files',{})[f'{mode}-{key}']=dict(**ref(target),captureOrigin='diagnostic-only',bounds=roi,originalViewport=[1320,820],originalSHA256=sha(source))
  piece=Image.fromarray(q['a']['all'].astype('uint8'));x=14+628*j;y=75+245*i
  detail.paste(piece,(x,y));draw.text((x,y-25),f'{ver} | {ph}% {roi}',font=font(18),fill='#ece1c6')
 measure[ph]=dict(roi=roi,render=render)
detail.save(E/'comparison/detail.jpg',quality=94)
# Do not re-encode any PNG. The movie is auxiliary real CDP screencast, not evidence PNGs.
o=folder('flight-source');clip=load(o/'stream/timing.json');travel=load(o/'travel.json');last=load(o/'complete.json');assert not last['errors'] and not last['last']['active']
lines=[]
for i,z in enumerate(clip):
 lines.append("file '"+z['name']+"'")
 if i+1<len(clip):lines.append('duration %.6f'%max(.001,clip[i+1]['t']-z['t']))
 else:lines.append("file '"+z['name']+"'")
(o/'stream/concat.txt').write_text('\n'.join(lines)+'\n');movie=E/'flight-source.mp4'
sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i','concat.txt','-fps_mode','vfr','-c:v','libx264','-threads','2','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(movie)],cwd=o/'stream',check=True)
duration=clip[-1]['t']-clip[0]['t'];assert len(clip)>90 and duration>30
take={k:load(folder('take-'+k)/'takeover.json') for k in ['control','w']};assert take['w']['displacement']>take['control']['displacement']+.1
nd=take['control']['neighborDraws'];assert nd['targetDraws']>0 and nd['adjacentDraws']==0 and nd['returnedDraws']>0
perf=[]
for i in range(1,5):
 p=load(folder(f'perf-{i}')/'frame-times.json');dt=np.diff(p['records']);assert len(dt)==32 and p['pose']==camera[62] and not p['errors'];perf.append(dict(version=('V3' if i in (1,4) else 'V4'),p50=float(np.median(dt)),p95=float(np.percentile(dt,95)),trace=p))
tex=[]
for x in (prev,src):
 s=sp.check_output(['git','show',x+':src/celestial-observers/arr-gas/weather-map.mjs'],cwd=C);tex.append(np.frombuffer(base64.b64decode(re.search(b'fields="([^"]+)',s)[1]),dtype=np.uint8).reshape((1024,2048,2)))
loc=(tex[0]!=tex[1]).any(2);yy,xx=np.nonzero(loc);bounds=[int(xx.min()),int(yy.min()),int(xx.max()),int(yy.max())]
assert np.array_equal(tex[0][:400],tex[1][:400]) and np.array_equal(tex[0][800:],tex[1][800:])
field=dict(changed=int(loc.sum()),total=loc.size,bounds=bounds,polarExact=True,vergeToClear=int(((tex[0][:,:,1]>=96)&(tex[1][:,:,1]<=21)).sum()))
report=dict(source=src,oldSource=prev,oldFrozen=v3_proof["build"],coldHashes=cold,host=base,matchingCamera=camera,oldToNew=pc,trial=t,control=m0,draw=measure,polarViewport=polarViewport,layerField=field,defaultFlight=dict(clip=ref(movie),seconds=duration,frames=len(clip),last=last),defaultStills=info,takeover=take,heldFrameTime=perf)
js(E/'flight-travel.json',travel);js(E/'trial.json',report)
man=dict(schema='ATLAS-NATIVE-PROOF v1',id='arr-gas',sourceCommit=src,build=build,products=prods,routes={route:dict(kind='flight-scene',entry='Arrakis navigation selects and flies into arr-gas; default upper and lower cloud layers render without G.',exit='Escape and visible return leave dive; W takes over with measured ship travel.',reset='Close G while +36, reopen at 0. Escape/re-entry remounts default mode.',neighbor='Tracked actual shader draws on arr-gas -> arr-toxic -> arr-gas.',focus='G focuses comparison; after Escape or visible exit, focus returns to the Explore canvas.',change=dict(channel='main-renderer',action='Click native comparison button at held 62% and return to T0.',before=f"T+0, RGB luminance proxy {m0[62]['meanYA']}",after=f"T+36, lower +45.72°, upper +43.1532°; RGB8 MAE {m0[62]['MAE']}"),report=ref(E/'trial.json'))},frames=frames,sheet=ref(sheet))
js(E/'native-proof.json',man)
print(json.dumps(dict(build=build,products=prods,source=src,operation={k:v['MAE'] for k,v in m0.items()},field=field,performance=[(z['version'],z['p50'],z['p95']) for z in perf],W=take['w']['displacement'],video=report['defaultFlight'],manifest=sha(E/'native-proof.json')),ensure_ascii=False))

lines=['# arr-gas · 风暴墙卷丝返工（#57）','',
'**原生 Explore 飞行主景，制作方已实测；待协调员同冻结构建独立复飞、复评画质并接正式开发线。** 未合入、未部署、未释放原槽。不是 Atlas 仪器；Atlas 同时冻结，本目标没有额外 Atlas 登记路线。','',
'[12 张原生全视口汇总](sheet.jpg) · [四组同机位 V3/V4](comparison/old-new.jpg) · [62% 风暴墙及 85% 右上余点的原像素对照](comparison/detail.jpg) · [不按 G 的默认飞行全程](flight-source.mp4) · [逐图构建/尺寸/哈希](native-proof.json) · [原始测量](trial.json)','',
'## 从评审截图定位到真实渲染','',
'[独立评审 V3 结论](https://github.com/neado/universe_remake/issues/57#issuecomment-7847035705)：功能通过，画质继续暂缓。实际查看 V3 无 G 录像 36–48 秒、62%/85% 固定全视口和 62% 停高云原图：连续厚白线主要来自漂浮的上层，85% 右上细带沿弧呈等距亮点。V4 没有换构图或降低全景亮度。','',
f"实际运行在 V3 相同的真实双网格着色器。同一球面坐标里只在局部风暴壁逆向取样：尺度不同的卷吸节点偏转云丝坐标，长云头拆成不等长段；部分尾丝偏移并接入底层，缺口露出下方较暗卷层，保留亮云头和投影。变动示踪 texel **{field['changed']:,}/{field['total']:,}**，两极保持逐字节一致；环影、相机、实际高低层采样差速、进入和控制代码均未改。没有预渲染图层。",
f"[实际示踪场生成器](https://github.com/neado/universe_remake/blob/{src}/tools/celestial-tests/arr-gas/bake-weather.py) · [飞行高/低层采样、投影与真实几何](https://github.com/neado/universe_remake/blob/{src}/src/celestial-observers/arr-gas/native.mjs) · [专属飞行路线](https://github.com/neado/universe_remake/blob/{src}/src/celestial-observers/arr-gas/trajectory.mjs) · [宿主注册、暂停重绘和路线补丁](https://github.com/neado/universe_remake/blob/{src}/tools/celestial-tests/arr-gas/wire-v3.mjs)",'',
'![同机位 62% 风暴墙、85% 右上局部画面](comparison/detail.jpg)','',
'同宿主、同机位、同默认曝光的四组 V3/V4；绝对相机位置 3、四元数 4、视角 1 项共八项逐一相等。锁定的是对照世界时钟，玩家仍用真实 G、滑条及按钮取样。新版单轮的默认巡飞保持世界时钟，未改变航程。','',f"实际 12% 北部极冠区域 {cap} 像素与 V3 的 RGB8 MAE 为 {polarViewport['MAE']:.4f}，{polarViewport['atLeast8']} / {polarViewport['count']} 个像素至少一通道差 ≥8；这是包含背景的真实画面，不声称全幅逐字节相同。",'',
'## 玩家前后实测','',
'正式 Arrakis 导航选中目标，默认显示新版云层；G 开启并聚焦比较按钮，实际点击切换 T+36，低层赤道 +45.72°、高层 +43.1532°；同次按钮回 T+0。没有把仪器读数算成主景。','',
'| 固定相位 | 新版 T+0 / T+36 / 回切 | 相同截图 ROI [左,上,右,下) | RGB8 MAE / 回切 |',
'|---|---|---|---:|']
for k,v in m0.items():
 lines.append(f"| {k}% | [0](frames/{k}-a.png) / [36](frames/{k}-b.png) / [回切](controls/{k}-restored.png) | {tuple(v['roiXYXY'])} | {v['MAE']:.4f} / {v['restore']['MAE']:.0f} |")
lines+=['',
 '另起隔离浏览器，在同一冻结构建上仅诊断性地拦截带 highShell 的实际绘制，上/下着色器照常编译，底层和接收的阴影不变。看真实上下层混合前后的像素，恢复绘制后像素相等。下列阈值 ≥25 是 RGB8 任一通道；「最大连贯亮块」按 8 邻域计算，不代替目视判断。[逐相位诊断原像素裁区](diagnostics)保留无损文件，及整张诊断捕获的原哈希。它们、复位、旧图和裁切均不计入 12 张。','',
 '| 区域 | 零差像素 V3 → V4 | 上云显著像素 V3 → V4 | 最大连贯亮块像素 V3 → V4 | V4 +36 后有无上云贡献变化 |',
 '|---|---:|---:|---:|---|']
for k,v in measure.items():
 a,b=[v['render'][q] for q in ['V3','V4']]
 lines.append(f"| {k}% {tuple(v['roi'])} | {a['clear']:,} → {b['clear']:,} | {a['strong']:,} → {b['strong']:,} | {a['largest25']:,} → {b['largest25']:,} | 清→云 {b['clearToHigh']:,}；云→清 {b['highToClear']:,}（阈值 8） |")
lines+=['',
 f"Esc 和按钮分别退出，等待 HUD 隐藏后实际归焦 `explore-canvas`；从 +36 关 G 再开为 0，退出重进也回到 0。相邻隔离不只看按钮：实际 8 个原生帧间隔，arr-gas 专属着色器 draw {nd['targetDraws']} → arr-toxic {nd['adjacentDraws']} → 回 arr-gas {nd['returnedDraws']}。飞船运动：同 55% 位退出，在 HUD 实际隐藏并等待 18 帧之后比较 12 个实际 rAF 间隔，F16 控制位移 {take['control']['displacement']:.4f}，W 位移 {take['w']['displacement']:.4f} 游戏单位。",'',
 '## 不开 G 的实际全程和性能','',
 f"从点选前开始录制到自然退出（{duration:.2f} 秒 / {len(clip)} 个真实 CDP 抓帧）；没有手动切镜、按 G、暂停或拖动进度。额外完整默认航程在距离 [25](frames/default-25.png)、[96](frames/default-96.png)、[169](frames/default-169.png) 游戏单位，各直接拍一张 1320×820、DPR=1 原生 PNG，不从缩小录像取图。游戏汉字、G/T/Esc 拉丁字符在原图核看。V3 录像 [保留供节奏对照](../fibers-57/flight-source.mp4)，按航程或画面位置对齐，不用墙钟秒数假定系统帧时相等。",'',
 '同机位 62%、无录制、预热 6 帧，每轮 32 个 rAF 间隔，V3/V4/V4/V3 的 p50（p95）毫秒：'+' / '.join(f"{q['version']} {q['p50']:.1f} ({q['p95']:.1f})" for q in perf)+'。同台无头 Chromium 与 SwiftShader；共享机调度会波动，不能外推 Windows、独显、手机帧率。','',
 '## 冻结与独立重跑','',
 f'- 正式开发宿主 `{base}`；候选实际运行源码 `{src}`；旧 V3 `{prev}`。',f'- 两次冷构建产物逐文件 SHA-256 一致；冻结双产物清单 `{build}`。']
for k,v in prods.items():lines.append(f"- [{k}]({v['file']}) SHA-256 `{v['sha256']}`。")
lines+=['',
 '在隔离干净目录检出上述宿主、锁定依赖，仅覆盖该源的 `src/celestial-observers/arr-gas/`；运行 `node tools/celestial-tests/arr-gas/wire-v3.mjs <宿主>`，然后宿主执行 `node build-html.mjs && node tools/build-explore.mjs`。V3 用上述旧源重建，或用先前冻结原样文件。以 `node tools/celestial-native-proof.mjs docs/celestial/arr-gas/evidence/segments-57/native-proof.json` 验文件，`node --test tools/celestial-tests/arr-gas/native.test.mjs` 验目标，原 guard 按原工号、槽 5 和 arr-gas 运行。相同 `probe-v3.mjs <宿主> <空输出>` 走玩家路径；各独立模式见[上轮复跑说明](../fibers-57/README.md)。只用槽自己的无头浏览器、字体、缓存及输出。','',
 '**协调员仍需：** 用同一冻结构建独立原生复跑、确认拆开的云段和 85% 余点、在正式共享线上核对原接线并做组合构建。未测 Windows/独显/移动真机，未合并后重建。','',
 '**科学边界：** [NASA/JunoCam 木星增强色观测](https://science.nasa.gov/photojournal/nasas-juno-mission-captures-the-colorful-and-chaotic-clouds-of-jupiter/)只取不规则气流形态作类比；arr-gas 与双层高度、36h 平流、照度模型是虚构模拟，RGB 不是光度测量。']
(E/'README.md').write_text('\n'.join(lines)+'\n')
