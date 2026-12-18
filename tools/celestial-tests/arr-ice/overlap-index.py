"""Finish the native-only manifest and viewer-facing index using measured data.
Usage: overlap-index.py evidence_path film_dir relief_json
"""
import sys,json,math,shutil,hashlib,subprocess
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
out,film,relief=map(Path,sys.argv[1:]);read=lambda x:json.loads(x.read_text())
def save(p,o):p.write_text(json.dumps(o,ensure_ascii=False,indent=2)+'\n')
def ref(p):return {'file':p.relative_to(out).as_posix(),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
m=read(out/'native-proof.json');r=read(out/'trial.json');c=read(out/'comparison.json');seq=read(out/'flight/sequence.json');t=r['trial'];q=r['measurements']
shutil.copy(relief,out/'relief.json');shutil.copy(film/'ordinary.json',out/'flight/ordinary.json')
route=next(iter(m['routes']));base={k:m['frames'][0][k] for k in ['route','build','origin','captureScope','viewport']}
for row in read(film/'ordinary.json'):
 f=out/row['file'];shutil.copy(film/row['file'],f);assert Image.open(f).size==(1280,800)
 m['frames'].append({**ref(f),**base,'caption':f"正常连续巡飞 · draw ≥{row['readout']['draws']}，未开 G，裸露短脊和视角随真实飞船移动"})
assert len(m['frames'])==len(set(x['sha256'] for x in m['frames']))==12
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',18,index=2)
sheet=Image.new('RGB',(1254,64+4*294),'#121e24');dr=ImageDraw.Draw(sheet);dr.text((12,15),'远轨冰原 · 原生 Explore 全视口，飞行主景｜未开 G 的默认巡飞、四档裸露/填霜，以及连续飞越',font=font,fill='white')
for i,f in enumerate(m['frames']):
 x=i%3*418;y=64+i//3*294;im=Image.open(out/f['file']).convert('RGB');sheet.paste(im.resize((416,260),Image.Resampling.LANCZOS),(x,y))
 label=f['file']+'  · '+('默认裸露 / 连续巡飞' if 'default' in f['file'] else ('裸露 · 迎光脊面' if '-a.' in f['file'] else '浅霜对照 · 沟底抬升'))
 dr.text((x+7,y+261),label,font=font,fill='#ddf5ff')
sheet.save(out/'contact-sheet.jpg',quality=91);m['sheet']=ref(out/'contact-sheet.jpg')
subprocess.run([sys.executable,str(Path(__file__).with_name('overlap-anatomy.py')),str(out)],check=True)
r['anatomySheet']=ref(out/'anatomy.jpg');r['meshDepth']=ref(out/'relief.json');r['defaultTourSampling']=ref(out/'flight/ordinary.json');save(out/'trial.json',r);m['routes'][route]['report']=ref(out/'trial.json');save(out/'native-proof.json',m)
ds=lambda a,b: math.dist(t[a]['flight']['position'],t[b]['flight']['position'])
ss=read(out/'relief.json')['stats'];near=ss[-1];nf=c['continuousFlight'];source=m['sourceCommit'];fn=out/'README.md'
ln=['# 远轨冰原结晶星｜错列短冰脊与遮挡：#57 二次画质返工','',
'**原生 Explore 飞行主景，制作方候选，等协调员独立重放。** [此次复验意见](https://github.com/neado/universe_remake/issues/57#issuecomment-7833830740) · [保留的上一版](../rework-57/README.md) · [最初证据](../native/README.md)。',
'','[12 张原生全视口图及图注汇总](contact-sheet.jpg) · [旧连续沟/新短脊：四档同机位对照](comparison/old-new.jpg) · [同机位地标标注：脊面、旧沟和局部霜扇](anatomy.jpg) · [选定天体后完全不按键的飞越实录](flight/flight.mp4) · [逐图哈希及冻结清单](native-proof.json)。',
'','原锁未改。玩家在阿拉基斯星图选择「远轨冰原结晶星」即可飞过新地表；G 只开观测控件。保留原有真实顶点霜层、法线重算、复位及飞行接管。此前形态不合格的是横贯天体的等深粗沟，不是按钮或整球贴图。现在每段年轻冰脊各有起止：隆起在尖端降回冰原；破碎的迎光面与长背坡不对称、彼此错开；较老的斜沟在短脊下面中断。被霜覆盖的沟底/扇面是有限域，非整颗星统一变色。',
'','### 默认巡飞实景','']
ln+=['[刚进入、未开 G](default-entry.png)；'+' · '.join('['+z['file']+']('+z['file']+')' for z in read(film/'ordinary.json'))+'。这是同一不中断的游戏过程中的原生 PNG；三张采样之间没有操作。开头的独立入场图来自同一冻结构建的另一趟旅程。']
ln+=['',f"未打开 G 的完整录屏 {nf['durationSeconds']:.1f} 秒 / {nf['frames']} 个合成帧。最后一个玩家操作是星图选取目标，其后未暂停或拖动，直到自然退出。[逐帧位置/绘制/开关状态](flight/sequence.json)；[三张原生抓图采样时的读数](flight/ordinary.json)。",
'','### 相同机位、相同局部的玩家操作','',
'相机由正式控件定格，曝光 1.0。每档以裸露 A → 点击对照得到填霜 B → 再点击复原 A。以下是原图 RGB 平均绝对差（0–255），不是物理光度。基线对照为相同宿主、相同新巡飞机位只更换 v2 渲染器；地表相对机位/朝向/FOV 相同，跨两次游戏公转导致绝对世界位略异。新版 A/B/A 三次绝对相机一致。[原始数值](trial.json) · [两版机位和差值](comparison.json)。','',
'|巡飞机位|上一版同机位|本版真实 A / B|亮度 A → B|RGB MAE、复原 MAE|旧/新外观 MAE|','|---|---|---|---:|---:|---:|']
for p in c['oldNew']:
 n=p['phase'];z=q[str(n)];ln.append(f"|{n}%|[旧](comparison/{n:02}-legacy.png)|[A]({n:02}-a.png) / [B]({n:02}-b.png)|{z['exposedY']:.2f} → {z['coveredY']:.2f}|{z['rgbMae']:.3f} / {z['restoredMae']:.3f}|{p['rgbMAE']:.3f}|")
fr=t['frames'][0];first=fr['before']['measured'];after=fr['after']['measured']
ln+=['',f"测量区为 {q['8']['roi']}，每张 {q['8']['area']} 个像素（右、下边界不含）。代表顶点 {first['sampleVertex']} 半径从 {first['sampleRadius']:.6f} 升到 {after['sampleRadius']:.6f}。不是对屏幕加滤镜。[可复算的复原裁区](restore-controls.zip) 没有混入原图计数。",
'', '### 真地形遮挡、完整操作及限制','',
f"86% 机位，取实际绘制的主网格三角形做独立深度核验；{near['distinctRaftToRaft']} 个远脊网格顶点在另一条近脊之后，示例位于画面 {near['example']['pixel']}，前后点间距 {near['example']['gap']} 游戏单位。普通冰原和旧沟唇全部包在 1.021R 的保守球壳内；只计整条视线都越过该球壳的样本。59% 定格亦有跨脊遮挡；70%、78% 另沿相同航线做几何采样。定格 HUD 实测视场为 40°，不是航线请求的 45°。[原始网格及遮挡样本](relief.json)。这是网格检验，不算原生截图或独立验收。未模拟多次散射或完整的投影阴影。",
'',f"G 打开时比较键获焦；四档均从填霜关闭/重开复位。Esc 和「返回飞行」均把焦点还给 explore-canvas。同星系 {t['neighbor']} 不显示专属 HUD，返回本目标恢复裸露。实际按 {t['manualKey'].upper()} 接管，退出记录到松键，位移 {ds('manual0','manual1'):.3f} 游戏单位。零页面错误。中英文字形由原始截图和浏览器字体记录核对。",
'','在同一台无头 SwiftShader、1280×800、相同 high 画质，滑条 8% 放开到 86%，录像另跑。该观测受 CPU 噪声影响，不代表桌面或手机 GPU 实机性能：','',
'|版本|帧样本|秒|中位帧时 ms|p95 ms|观察 FPS|','|---|---:|---:|---:|---:|---:|']
for k,v in [('连续旧沟',c['oldTiming']),('错列短脊',c['newTiming'])]:ln.append(f"|{k}|{v['samples']}|{v['timeSeconds']:.2f}|{v['medianFrameMs']}|{v['p95FrameMs']}|{v['observedFPS']}|")
ln+=['','### 同构建独立复验','',f"- 开发宿主：`{c['devBase']}`；目标源码：`{source}`；冻结构建：`{m['build']}`。",f"- Atlas：`{m['products']['atlas-drift.html']['sha256']}`；Explore：`{m['products']['explore/atlas-explore.html']['sha256']}`。",
'- [冻结 Atlas](frozen/atlas-drift.html) / [冻结 Explore](frozen/explore/atlas-explore.html)。下载实际 HTML 后运行，不把 GitHub 源码预览当游戏。独立空目录冷构建与两份冻结产物逐字节核对。','- [限定目标的接线/构建脚本](../../../../../tools/celestial-tests/arr-ice/overlap-build.sh)；协调员需将该目标接入正式入口并在同一冻结构建重放，开发线及 main 未改。',
'- 回放：运行 `node tools/celestial-tests/arr-ice/rework-replay.mjs <含dist的冻结构建> <私有输出>`；默认全程另跑 `default-overlap-film.mjs`（同参数），只在选择后记录，不按 G。离线复核：`node tools/celestial-native-proof.mjs docs/celestial/arr-ice/evidence/overlap-57/native-proof.json`；`verify-pixels.py` 可用原始 A/B 图和另附复原区重算四档；`overlap-relief.mjs` 核对几何深度。',
'- 形态参考：[NASA/JPL 木卫二交错冰脊影像](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/)。本虚构天体的地质单元、相对年龄、霜扇和尺度是艺术模型，非实测形貌。未测真实硬件 GPU 或移动端；不能据此声称协调员已通过或已合并。']
fn.write_text('\n'.join(ln)+'\n')
