"""Assemble supplemental evidence only after official, default and A/B captures.
Usage: python finish-v3.py EVIDENCE PREVIOUS_CONTROL_OUTPUT COLD_OUTPUT
"""
from pathlib import Path
import json,sys,hashlib,shutil,subprocess,statistics
from PIL import Image,ImageDraw,ImageFont
d,o,c=map(lambda p:Path(p).resolve(),sys.argv[1:4])
j=lambda p:json.loads(p.read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def wr(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
proof=j(d/'native-proof.json');ms=j(d/'measured.json');live=j(d/'capture-log.json')['steps']
assert live['neighborIce']['body']=='arr-ice' and live['neighbor']['body']=='arr-lava'
assert live['neighborIce']['readout'] is None and live['neighbor']['readout']['id']=='arr-lava'
paired=j(d/'matched/paired.json');assert len(paired['poses'])==3 and not j(o/'capture-log.json')['issues']
shutil.copyfile(o/'capture-log.json',d/'matched/session.json')
flight=j(d/'flight.json');st=flight['captureSession']
assert not st['coldEnd']['dive'] and st['coldEnd']['focus']=='explore-canvas' and st['coldEnd']['readout'] is None and st['coldEntry']['readout']['drawnMode']==0
for f in j(c/'cold-flight-log.json')['frames']:
 pp=Path(f['file']);assert pp.parent==Path('frames');shutil.copyfile(c/pp,d/pp)
font=lambda n:ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',n,index=2)
stamps=flight['stamps'];times=[x-stamps[0] for x in stamps];strip=Image.new('RGB',(1260,1010),(17,20,23));dr=ImageDraw.Draw(strip)
dr.text((20,12),'阿拉基斯大峡谷 ｜ 正常入场后不再操作',font=font(28),fill='#f2dcba')
dr.text((20,58),'连续原生巡飞  ·  按合成器真实时间取样  ·  图注明确区别于定格测高操作',font=font(19),fill='#b8c7c7')
sel=[]
for k,pct in enumerate([.20,.44,.62,.80]):
 t=times[-1]*pct;i=min(range(len(times)),key=lambda i:abs(times[i]-t));src=c/'film-tmp'/f'{i:05}.jpg'
 im=Image.open(src).convert('RGB');im.thumbnail((614,395),Image.Resampling.LANCZOS);x=10+(k%2)*625;y=110+(k//2)*445;strip.paste(im,(x,y));dr.text((x,y+395),f'{times[i]:.1f} 秒｜默认天然色，无第二次 G',font=font(19),fill='#e7d6ba');sel.append({'frame':i,'timeSeconds':round(times[i],3),'rawCompositorJpegSHA256':sha(src)})
strip.save(d/'default-flight-strip.jpg',quality=93);wr(d/'default-flight-strip.json',{'origin':'Four labeled reduced copies of original continuous compositor frames. Supplemental, never counted as native PNGs.','videoSHA256':sha(d/'cold-flight.mp4'),'samples':sel})
aux=[d/'control-return.png',d/'neighbor.png',d/'neighbor-ice.png',*sorted((d/'frames').glob('cold-*.png')),d/'default-flight-strip.jpg',d/'cold-flight.mp4',d/'matched/old-new.jpg',d/'matched-v2-control.patch',d/'integration.patch',d/'source.bundle']
wr(d/'supplemental-hashes.json',[{'file':str(p.relative_to(d)), 'sha256':sha(p)} for p in aux])
pr=j(d/'model-cross-sections.json');profile=pr['profiles'][-1];perf=paired['performance'];fix=paired['poses']
md=f"""# arr-desert · 阿拉基斯大峡谷近掠 V3

**原生飞行主景，制作方实测；独立画质复评待协调员。** 本版只在隔离试接的完整游戏里验证。未推开发线或 main，不改队列或原认领；[上一版证据](../art-v2/README.md)和[协调员复评](https://github.com/neado/universe_remake/issues/57#issuecomment-7832585023)全部保留。

[三处 V2/V3 同机位](matched/old-new.jpg) · [四帧连续路线取样](default-flight-strip.jpg) · [完整默认巡飞 MP4](cold-flight.mp4) · [十张正式全视口图注](sheet.jpg) · [逐图路线、构建、尺寸与 SHA-256](native-proof.json)

## 为何之前只像一面坡，这次实际改了什么

旧相机追踪固定的赤道框，但地形跟下一级球体自转；抵近时谷底容易偏出画面。旧主网格在峡区的经纬步长约为 0.0196/0.0179 rad，若干台阶坡折只有约一格，高差被顶点法线抹平。本版从真实自转球体变换出发斜穿峡口、瞄准沟底。416×228 的**同一张闭合球面**把网格预算移向峡区（中心经纬约 0.0071/0.0057 rad，共 95,493 顶点），不重叠铺假地形。穿过软岩的冲沟打断相邻硬层脊线；三维层台、变宽的崩积扇、分叉谷和沟底均是可测的顶点高差。水平面与侵蚀切面使用不同的岩层露头、岩缝和风化粗糙度，近处岩屑缩小、沉入对应的地形三角形。阴影有两部分：沿物理恒星方向从地形高程取样的 8 距离地平线，以及按每块落石的位置、尺度和太阳方向投在地形上的短接触阴影。不是光追，也没有贴入外部影像。

[模型剖面](model-cross-sections.json)单列为**源码几何诊断，不是原生像素证明**：在 73% 镜头的瞄准横断面，取中心两侧 ±0.20 rad 的样点，左侧最高 {profile['southWallMaxKm']:.2f} km、中心谷底 {profile['centralFloorKm']:.2f} km、右侧最高 {profile['northWallMaxKm']:.2f} km（虚构高程，31 倍显示夸张）。[NASA 航拍峡谷对照](https://science.nasa.gov/resource/grand-canyons-of-earth-and-mars/)只作形态类比；阿拉基斯的地质、灯光结果和等高线均非天文观测。

## 玩家实测与冻结身份

- 源开发基线：`89036fcbe1287395f5b59ea7dabc79109275122c960807d393eb37254de6c379`。隔离试接源码：`{proof['sourceCommit']}`；双产物在同源码另一次构建中逐字节相同。
- Atlas SHA-256：`{proof['products']['atlas-drift.html']['sha256']}`。Explore SHA-256：`{proof['products']['explore/atlas-explore.html']['sha256']}`。十张原图来自此双产物身份 `{proof['build']}`，均为 1280×800 / DPR 1 的游戏全视口。
- 阿拉基斯星域 → G 导览 → 行星/卫星 → 点击「阿拉基斯大峡谷星」。无需第二次 G，默认主景已挂载。另一次独立冷启动自普通导览开始、不干预镜头、不调色，真实持续 {flight['firstToLastSeconds']:.2f} 秒 / {len(stamps)} 个合成器原帧直到自然退出，回到飞行、画布焦点恢复且地形卸载。[真实时戳与首尾状态](flight.json)；录像无插帧、无变速，软件渲染低帧率不代表真机表现。
- 从玩家按 G 的对照面板把进度停在 52%。[天然色 A](frames/03-canyon.png) → [天然色地形的 500 m 测高材质 B](frames/04-contours.png) → [回切 A′](control-return.png)，八项相机数据均相同。排除 HUD 的 (650,340)–(890,580)（右下不含）中，A/B 的 57,600 个像素里 {ms['pairedChange']['pixelsAnyChannelAbove12DN']:,} 个最大通道差 >12；通道平均绝对差 {ms['pairedChange']['meanAbsoluteChannelChangeDN']:.3f}/255。此冻结机位 A/A′ 残差 {ms['repeatabilityOpticalToOptical']['meanAbsoluteChannelChangeDN']:.4f}/255，不代表自然运动中每帧都像素精确恢复。[测量原始值](measured.json)。
- 关 G 保留天然色主景，重开解除停机、对照按钮重新获得焦点。按钮返回自由飞行，画布接收到 W 后位移 {ms['movementGameUnits']:.4f} 游戏单位。再入场、Esc 退出，路线与效果清空。实测[相邻冰原](neighbor-ice.png)无峡谷入口或读值，[相邻熔岩星](neighbor.png)启用自己的热主景。[完整捕获日志](capture-log.json)。
- 只在**附加 QA 构建**临时切换原生按钮：同一暂停场景换入 V2 `23d4a5e2` 的原始位移网格/着色器与 V3，V2 保留旧高程模型，二者沿相同 V3 停机位比较；并非硬把旧巡飞和新巡飞的不同帧叠一起。三组远/中/近的相机 XYZ、四元数、FOV 所有分量差均为 0（六位小数）；相同固定 ROI 中平均绝对差依次 {', '.join(str(x['averageRGBDelta']) for x in fix)}/255。[全视口源图和机位](matched/paired.json) / [附加 QA 会话](matched/session.json)。这些图片不计入十张正式原图。
- 近掠 18 个连续 RAF 间隔的中位数，在同一 QA 会话、S​​wiftShader **静态定格**下 V2 {perf['old']['medianRAF_ms']:.1f} ms、V3 {perf['new']['medianRAF_ms']:.1f} ms；样本、缓存和宿主负载限制见原始序列。不是 Windows 显卡测试或全局性能结论。

## 独立复验和接线

[冻结源码包](source.bundle)基于上述 `89036fcb`；先在独立的 SHA-256 非浅检出中执行 `git fetch /绝对路径/source.bundle refs/heads/freeze-canyon7-v3`，检出上面**隔离试接源码 SHA**，按锁文件装依赖，再运行 `node build-html.mjs && node tools/build-explore.mjs` 核对哈希。[接线补丁](integration.patch)只需协调员在三个共享文件登记 `defaultOnEntry`、镜头取样和相机上方向/跟随；没有直接修改共享分支。

1. `node --test tools/celestial-tests/arr-desert/topography.test.mjs`。六项验证模型、两支谷的分水坡、闭合网格采样与实例接触阴影、路线、显隐及释放。
2. 为正式版、冷启动、比较版**各建独立可写输出目录**，各自放对应的 `products/explore/atlas-explore.html`。依次运行 `node tools/celestial-tests/arr-desert/replay-v3.cjs OUT CHROMIUM`；在另一目录追加 `--cold`，自然结束后 `python tools/celestial-tests/arr-desert/encode-flight.py COLD`。比较版以正式冻结试接源码应用 [matched-v2-control.patch](matched-v2-control.patch) 并重建 Explore（SHA-256 `{paired['controlExploreSHA256']}`），独立目录追加 `--old`。不要覆盖仓库原件或修改游戏时间。
3. 证据目录保留源码标识和双产物；运行 `assemble-v3.py OUT 650 340 890 580`、`compare-v3.py OUT QA`、`finish-v3.py OUT QA COLD`（均在上述测试目录）。执行 `node tools/celestial-native-proof.mjs docs/celestial/arr-desert/evidence/art-v3/native-proof.json` 和原版 guard。proof 只核对文件/结构，不替代独立真实路线复跑或画质签收。
4. [补充文件哈希](supplemental-hashes.json)列出返回帧、两个邻居、独立冷启过程取样、影片、对照板、补丁与源码包。近掠地形和落石仍是离散程序网格，局部阴影可见有限步距；未测 Windows 真机、手机、所有预设或全游戏回归。**制作方交接，不代表协调员已独立验收，不代表新版已入开发线。**
"""
(d/'README.md').write_text(md.replace('S​​wiftShader','SwiftShader'))
