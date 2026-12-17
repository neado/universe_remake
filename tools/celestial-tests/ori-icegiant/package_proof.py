from pathlib import Path
import json,sys,hashlib,shutil
from PIL import Image,ImageDraw,ImageFont
cap,ev,commit,boxes=Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],Path(sys.argv[4])
base='29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb'
route='deep-approach:ori-icegiant'; byphase={15:'巡飞全貌，暖白云珠横过北侧的暗蓝纬带',37:'临近云顶，跟踪亮斑相对行星边缘的位置',59:'行星夜侧，观察微弱云迹相对明亮星环的位置',82:'后段夜侧机位，暗侧云列与极光同框'}
def save(path,o):path.write_text(json.dumps(o,ensure_ascii=False,indent=2)+'\n')
def artifact(name):
 with (ev/name).open('rb') as f:h=hashlib.file_digest(f,"sha256").hexdigest()
 return dict(file=name,sha256=h)
(ev/'frames').mkdir(exist_ok=True);(ev/'controls').mkdir(exist_ok=True)
products={k:artifact('products/'+k) for k in ['atlas-drift.html','explore/atlas-explore.html']}
build=hashlib.sha256(''.join(k+' '+v['sha256']+'\n' for k,v in products.items()).encode()).hexdigest()
data=json.loads((cap/'trial.json').read_text())
pix=json.loads((ev/'pixel-deltas.json').read_text());phases=[r['phase'] for r in pix];assert phases==[f['phase'] for f in data['frames']]
frames=[];rows=[]; controls=[]
for f,m in zip(data['frames'],pix):
 ph=f['phase']
 for state in 'ab':
  name=f'{ph}-{state}.png'; dest='frames/'+name;shutil.copyfile(cap/name,ev/dest)
  caption=f'巡飞 {ph}% · '+byphase[ph]+'；'+('0 h 云迹原位' if state=='a' else '+16 h 两条云列相向漂移')
  frames.append(dict(**artifact(dest),route=route,build=build,origin='game-capture',captureScope='viewport',viewport=[1600,900],caption=caption))
 dest='controls/'+str(ph)+'-restored.png';shutil.copyfile(cap/(str(ph)+'-restored.png'),ev/dest);controls.append(artifact(dest))
 rows.append(f'|{ph}%|[基准](frames/{ph}-a.png) · [16 h](frames/{ph}-b.png) · [复位](controls/{ph}-restored.png)|{m["rect"]}|{m["effect"]["pixels_over_8"]}/{m["area"]}|{m["restored"]["pixels_over_8"]}|')
# A second frozen negative control at every pose is retained outside the qualifying frame set.
data.update(dict(sourceCommit=commit,developmentBase=base,build=build,products=products,measurement=pix,roiBoxes=artifact('roi-boxes.json'),controlFiles=controls,
 notes='A/B/A from player clicks in the same frozen game. Coordinates are native 1600×900 pixels [x0,y0,x1,y1), RGB max channel difference >8 of 255. HUD excluded. Epoch advances the fitted cloud-tracer model only; native ambient time, eye and mesh remain fixed.'))
save(ev/'route-report.json',data)
w,h=1252,4*391+112; thumb=(596,335)
out=Image.new('RGB',(w,h),'#071223');d=ImageDraw.Draw(out)
font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';title=ImageFont.truetype(font,34);body=ImageFont.truetype(font,18)
d.text((22,12),'古代星门：两条纬向云迹',font=title,fill='#ecddbd');d.text((24,66),'隔离接线 · 原生飞行主景实拍  /  同机位：左 0 h，右 +16 h  /  虚构天气模型',font=body,fill='#a8d6db')
for i,f in enumerate(frames):
 x=20+(i%2)*616;y=110+(i//2)*391
 with Image.open(ev/f['file']) as im:out.paste(im.convert('RGB').resize(thumb,Image.Resampling.LANCZOS),(x,y))
 d.text((x+1,y+340),f['caption'].split('；')[0].replace('，',' · '),font=body,fill='#e0edf0')
 d.text((x+1,y+364),('基准　0 h' if i%2==0 else '+16 h　北 +20°  /  南 −13.6°'),font=body,fill='#a8c7cc')
out.save(ev/'contact-sheet.jpg',quality=90)
rt=dict(kind='flight-scene',entry='进入 Explore ancient-gate，G 打开天体指南 → 深蓝带环冰巨星 → G 开启飞行主景，实际焦点在对照按钮。',
 exit='Esc 退出巡飞，原生 HUD 隐藏，归还飞船；实测按 '+data['manualKey'].upper()+' 后船位变化。',
 reset='四个机位各以 G 关闭、G 重开，实际 epoch 均复位 0 h。',neighbor='同星系邻近目标 '+data['neighbor']+' 已实际选中；本目标飞行工具隐藏且无活动路线。',focus='进入对照后 compare 获焦；G 收起和 Esc 接管后均验证 explore-canvas 获焦。',
 change={'action':'玩家定格后点击「切换实景对照」，改变原生行星球面着色器两组采样经度；同机位回切复位。','channel':'main-renderer','before':data['frames'][0]['before']['measured']['shearDeg'],'after':data['frames'][0]['after']['measured']['shearDeg']},report=artifact('route-report.json'))
save(ev/'native-proof.json',dict(schema='ATLAS-NATIVE-PROOF v1',id='ori-icegiant',sourceCommit=commit,build=build,products=products,routes={route:rt},frames=frames,sheet=artifact('contact-sheet.jpg')))
readme=f'''# 深蓝带环冰巨星 · 双纬云迹

**原生游戏实拍（隔离接线），不是组件截图。尚待协调员接入开发线并独立同构建重放。** 正式路线：`{route}`。进入古代星门 Explore，按 G，点「深蓝带环冰巨星」，再按 G；定格后点击「切换实景对照」。暖白北纬云珠与浅蓝南纬云列相对原云带漂移，不移动星环、相机或光源；飞行主景材质变化，不是仪表变化。八张不同的未裁剪 PNG 来自同一 1600×900 全游戏视口。四张 A→B→A 回切对照另列，不凑截图数。

![四个机位，左右为 0 和 16 h](contact-sheet.jpg)

|机位|全分辨率 PNG|同机位行星区域 [x0,y0,x1,y1)|A/B 差异像素 / 总像素|A/复位差异像素|
|---|---|---|---:|---:|
'''.strip()+'\n'+'\n'.join(rows)+f'''

差异阈值：RGB 最大通道差 >8（8 位）。矩形均不含按钮、HUD。每对的摄影机位置、四元数和 FOV 相同。模型读回：0 h 时两带偏移均 0°，+16 h 时北 +20° / 南 −13.6°，相对漂移 **33.6°**。这是游戏材料的参数，不是真实天体观测。所有可重算区域、数值、原图哈希和控制轨迹见 [原生清单](native-proof.json)、[完整日志](route-report.json) 和 [像素报告](pixel-deltas.json)。

**冻结来源。** 开发基线 `{base}`；目标代码 `4ad178747b5dd0c61cefd77f3873fc496d5b012290ac71abeffa0d701b86b684`；实际构建源 `{commit}`（[隔离接线提交 Git bundle](trial.bundle)）。[Atlas](products/atlas-drift.html) SHA-256 `{products['atlas-drift.html']['sha256']}`；[Explore](products/explore/atlas-explore.html) SHA-256 `{products['explore/atlas-explore.html']['sha256']}`。构建指纹 `{build}`。bundle 需已有目标代码提交；可在干净隔离副本 fetch 本文件中的 orion-local-trial 分支并按原构建脚本重建。

**复验。** `node tools/celestial-native-proof.mjs docs/celestial/ori-icegiant/evidence/native-proof.json`。用含 Playwright 的 ATLAS_BROWSER_DEPS 和独立 ATLAS_CHROMIUM 运行 `node tools/celestial-tests/ori-icegiant/replay.mjs docs/celestial/ori-icegiant/evidence/products 临时输出 ori-icegiant`，再用 `python tools/celestial-tests/ori-icegiant/measure.py 临时输出/ori-icegiant docs/celestial/ori-icegiant/evidence/roi-boxes.json`。浏览器测试不通过 JS 注入移动或修改游戏，仅使用实际按键、按钮和原生滑轨；状态接口只读。验证收起、重开复位、焦点、Esc 手动接管和相邻 {data['neighbor']} 不串线。系统默认的启动视角与原生场景初始时刻可能略有差异；复查同一轮对照及自己的同机位回切，不要求跨会话字节相同。

**未测或待办。** 没有申请原生观测仪范围。未测实机移动端、真机 GPU 性能、全局回归；共享接线及独立同构建复跑；不宣称这项功能已经合并开发线或 main。
'''
(ev/'README.md').write_text(readme)
