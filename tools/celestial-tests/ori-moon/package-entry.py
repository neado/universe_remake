"""Derive quantitative native proof from the completed raw image + movie runs, no image retouching."""
from pathlib import Path
import sys,json,hashlib,math
import numpy as np
from PIL import Image,ImageDraw,ImageFont
e=Path(sys.argv[1]);source=sys.argv[2];root=e.parent/'visual-v2'
def rd(p):return json.loads(p.read_text())
def h(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def ar(p):return {'file':p,'sha256':h(e/p)}
def put(p,obj):(e/p).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
r=rd(e/'capture-report.json');v=rd(e/'video-report.json');c=r['checks'];assert r['ok'] and v['ok'] and r['build']==v['build']
assert not(r['glErrors'] or r['pageErrors'] or v['glErrors'] or v['pageErrors'])
v.pop('frames',None);put('video-report.json',v);v=v['checks']['continuousFlythrough'];assert not v['secondG'] and not v['holdActivated'] and h(e/'flythrough.mp4')==v['sha256']
assert len(r['frames'])==13 and len(set(x['sha256'] for x in r['frames']))==13
for i in r['frames']:assert i['sha256']==h(e/i['file']) and i['build']==r['build'] and Image.open(e/i['file']).size==(1120,704)
files=['06-basin-east.png','07-basin-west.png','07b-east-return.png'];aa=[np.asarray(Image.open(e/f).convert('RGB'),dtype=float)@[.2126,.7152,.0722] for f in files]
def roi(box):
 x,y,X,Y=box;a,b,d=(i[y:Y,x:X] for i in aa)
 return dict(xyxy=box,pixels=int(a.size),east=float(a.mean()),west=float(b.mean()),eastReturn=float(d.mean()),mae=float(abs(b-a).mean()),resetMae=float(abs(d-a).mean()))
boxes=list(map(roi,[[448,310,474,384],[369,310,395,384],[7,58,72,95],[340,295,715,423]]));i,j,k,wide=boxes;assert i['east']-i['west']>20 and j['west']-j['east']>50 and k['mae']<3 and i['resetMae']<2
q=c['fixedComparison'];assert q['cameraBefore']==q['cameraAfter'] and q['before']['opticalCamera']['pose']==q['after']['opticalCamera']['pose']
fresh,closed,reentered=(c[z] for z in ['coldDefaultNoSecondG','closeRetainsMesh','newRouteFreshMesh'])
assert all(z['mesh'] and z['mode']==0 and z['opticalCamera'] is None and z['driverFov']==44 for z in (fresh,closed,reentered))
assert fresh['geometryId']==closed['geometryId']!=reentered['geometryId'] and closed['materialId']==fresh['materialId'];assert c['unfreezeReturnsToDriver']['driverFov']==44 and c['unfreezeReturnsToDriver']['opticalCamera'] is None
put('measurements.json',{'units':'8-bit sRGB display-code luminance Y=.2126R+.7152G+.0722B (not physical radiance). Half-open ROI on original 1120x704; no registration or edited samples.','fixedA_B_A':[ar(f) for f in files],'roiInnerOuterSkyWide':boxes,'build':r['build'],'sourceCommit':source,'route':r['route'],'interactions':c})
font=lambda n:ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',n,index=2)
def sheet(f,title,sub,imgs,ncol):
 w,H,gap=322,202,12;im=Image.new('RGB',(28+ncol*w+(ncol-1)*gap,92+250*math.ceil(len(imgs)/ncol)),(15,22,30));d=ImageDraw.Draw(im)
 d.text((14,6),title,font=font(27),fill='#efeada');d.text((14,48),sub,font=font(14),fill='#9cbfcb')
 for ix,(p,lab) in enumerate(imgs):
  x=14+ix%ncol*(w+gap);y=82+ix//ncol*250;im.paste(Image.open(p).convert('RGB').resize((w,H),Image.Resampling.LANCZOS),(x,y));d.text((x,y+H),lab,font=font(15),fill='#eeeada')
 im.save(e/f,quality=91)
labels=['原生导览','正常进场 / 未再按 G','东灯 10% · 全貌','东灯 28% · 断壁','东灯 50% · 中央峰','39% · 东灯','39% · 西灯','39% · 回东灯','解除定格 / 回驾驶相机','西灯 62% · 远壁','东灯 77% · 远侧','G 关面板仍是盆地','退出接管 / W 实移']
sheet('native-contact.jpg','霜晶伴行卫星 · 默认飞越盆地','十三张同构建全视口原图缩略；原始 PNG 均另存，未修饰。',[(e/f['file'],lab) for f,lab in zip(r['frames'],labels,strict=True)],3)
sheet('entry-contact.jpg','同一步操作：点选霜晶伴行卫星','上排：上轮 / 本轮，均未再按 G；航线不同，不作配准差值。下排：本轮解除定格 / 关闭面板。',[(root/'02-approach.png','上轮：只选目标时是原模型'),(e/'02-approach.png','本轮：只选目标已显盆地'),(e/'07c-driving.png','解除 39° 定格，回正常驾驶相机'),(e/'09b-closed.png','G 关面板：东灯及地形保留')],2)
old=rd(root/'comparison/capture-report.json');pairs=[]
for n in ['03-entrance.png','04-mid.png','05-close.png']:
 u,w=[next(z for z in rr['frames'] if z['file']==n)['state'] for rr in (old,r)];a,b=u['optics'],w['optics']; assert (a['phase'],a['rangeR'])==(b['phase'],b['rangeR'])
 def center(cam):
  t=np.array(cam['center'])-cam['pose'][:3];axis=-np.array(cam['pose'][3:6]);q=cam['pose'][6];return t+2*np.cross(axis,np.cross(axis,t)+q*t)
 err=float(np.linalg.norm(center(a)-center(b)));assert err<.001 and a['pose'][-1]==b['pose'][-1]==39 and u['lamp']==w['lamp']
 pairs.append({'file':n,'historical':f'../visual-v2/comparison/{n}','oldSHA256':h(root/'comparison'/n),'newSHA256':h(e/n),'oldOptics':a,'newOptics':b,'oldBuild':old['build'],'newBuild':r['build'],'centerDifferenceWorldUnits':err})
put('comparison.json',pairs)
sheet('comparison-contact.jpg','三个定格机位 · 历史原图 / 本轮原图','每行左旧右新，目标相对机位、曝光、距离和分辨率相同。历史帧不计入新验收。',[(p,lab) for t in pairs for p,lab in [(root/'comparison'/t['file'],f"最早版 · {t['oldOptics']['phase']*100:.0f}%"),(e/t['file'],f"本轮 · {t['newOptics']['phase']*100:.0f}%")]],2)
route={'kind':'flight-scene','entry':'Explore 远古星门，G 打开导览，点选霜晶伴行卫星；未二次按 G 即装配盆地与东灯。','exit':'按钮和 Escape 退出，回原星系追尾相机；W 实移。','reset':'定格解除即回驾驶相机；G 关板复位东灯而不卸载网格，G 重开及完整离开重进也复位。','focus':'启动与重开时 compare 接焦点；关闭回原按钮，接管后回 canvas。','neighbor':'进入同系统 ori-ice 不出现月球对照与目标路线，再进月球时获得全新网格。','change':{'channel':'main-renderer','action':'真实 39% 定格，同一原生坑壁内坡，从东灯切到西灯，测 8 位亮度','before':i['east'],'after':i['west']},'report':ar('measurements.json')}
products={k:ar('frozen/'+k) for k in r['products']};assert all(a['sha256']==r['products'][k] for k,a in products.items())
put('native-proof.json',dict(schema='ATLAS-NATIVE-PROOF v1',id='ori-moon',sourceCommit=source,build=r['build'],products=products,routes={r['route']:route},frames=[{k:v for k,v in f.items() if k!='state'} for f in r['frames']],sheet=ar('native-contact.jpg')))
xyz=v['shipPositions'];travel=sum(math.dist(list(a.values()),list(b.values())) for a,b in zip(xyz,xyz[1:]))
(e/'README.md').write_text(f'''# 霜晶伴行卫星：只选目标就进入盆地主景

**隔离开发构建的原生飞行主景，待协调员独立复跑，未合入开发线。** 冻结基线 `4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`；保留原槽、原候选和旧证据。

- **入口：**Explore → 远古星门 → G 打开导览 → 点选霜晶伴行卫星。无需再次按 G，盆地、断层台阶、中央峰和 19° 默认东灯已在驾驶视角的真实星体上。[首次入场实拍](02-approach.png) · [上轮和本轮入场对照](entry-contact.jpg) · [关闭面板后的实拍](09b-closed.png)。
- **连续实飞：**[全视口单段录像](flythrough.mp4)记录正常巡航，{v['durationSeconds']:.2f} 秒 / {v['frames']} 个真实合成器帧，进度 {v['phaseSamples'][0]*100:.1f}% → {v['phaseSamples'][-1]*100:.1f}%，飞船世界坐标折线实移约 {travel:.2f} 游戏单位（读回步长 0.1，含公转）。没有二次 G、定格、跳进度、插帧或剪接。软件 WebGL，不代表用户真机 FPS。[逐帧时间与轨迹](video-report.json)。SHA-256 `{v['sha256']}`。
- **操作与回退：**G 仅开对照。39° 光学定格东→西→东，同一内坡显示码 **{i['east']:.2f} → {i['west']:.2f} → {i['eastReturn']:.2f}**，回切平均绝对残差 {i['resetMae']:.4f}，外坡 {j['east']:.2f}→{j['west']:.2f}，天空对照差 {k['mae']:.4f}。解除定格即回 44° 的正常驾驶相机。G 关闭复位东灯，原网格与材质 UUID 不变；重开、退出、回驾驶焦点、W 实移 {c['movementAfterTakeover']['distance']:.2f} 单位、母星 ori-ice 不串线且再次进入获新网格。[A](06-basin-east.png)／[B](07-basin-west.png)／[回 A](07b-east-return.png) · [测量口径/数据](measurements.json)。
- [本轮十三张原生全视口汇总](native-contact.jpg)、[逐张 SHA 与双产物清单](native-proof.json)、[三组同机位历史／本轮对照](comparison-contact.jpg)、[目标系机位参数](comparison.json)、[实际操作与焦点](capture-report.json)。入场前后因正常巡飞路线不同，仅作入口演示，不用其相减当渲染指标。录屏/截图中文和英文均已目视核对；未测移动真机、全游戏性能与正式合入后的组合回归。
- [隔离源码 bundle](trial-source.bundle)：在带完整开发历史的克隆中用 `git fetch ./trial-source.bundle refs/heads/moon-entry-v3-trial`，检出 `{source}`，执行 `node build-html.mjs`、`node tools/build-explore.mjs`。[Atlas](frozen/atlas-drift.html) SHA-256 `{products['atlas-drift.html']['sha256']}`；[Explore](frozen/explore/atlas-explore.html) `{products['explore/atlas-explore.html']['sha256']}`；组合 `{r['build']}`。
- **仅协调员接线：**[共享宿主差分](integration.patch)中 native-six-flight 用共享第五项 opt-in `defaultOnEntry: true`，精确路由挂载一次，并传 flightScene；关板恢复默认、退出才卸载。cinematic-dives 对本月接目标目录中的 basinPass，随移动月球驱动真实飞船和正常相机；仅正式定格时 render 钩子借光学机位绘这一帧并恢复，不接管普通驾驶。不要依次覆盖其他条目的共用宿主，候选并未更改共享入口或验收队列。
- 复跑：`node --test tools/celestial-tests/ori-moon/native.test.mjs`；`python tools/celestial-tests/ori-moon/capture-entry.py <本目录/frozen> <私有输出> --chromium <独立浏览器>`，另开私有输出以 `--movie` 录制无二次 G 的近掠；本地需 Playwright、NumPy、Pillow、ffmpeg、独立无头浏览器及有效 CJK 字体。最后跑 `node tools/celestial-native-proof.mjs docs/celestial/ori-moon/evidence/entry-v3/native-proof.json` 和原版 guard。
- 月球撞击盆地、台阶和中央峰借鉴 [NASA 月球撞击坑](https://science.nasa.gov/moon/lunar-craters/)的形态，本游戏天体、坑形、表面薄霜及照明均为推演／虚构，不是真实月面观测。
''')
