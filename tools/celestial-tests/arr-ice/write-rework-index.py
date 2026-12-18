"""Generate the human review index from the actual frozen proof packages."""
from pathlib import Path
import json,sys,math
p=Path(sys.argv[1])
read=lambda f:json.loads((p/f).read_text())
m=read('native-proof.json');r=read('trial.json');c=read('comparison.json');t=r['trial'];v=r['measurements'];pairs=c['oldNew']
def dist(a,b):return math.dist(t[a]['flight']['position'],t[b]['flight']['position'])
text=f"""# 远轨冰原结晶星 · 原生飞行画质返工（#57）

**制作方隔离接线候选，不是协调员验收。** [评审要求](https://github.com/neado/universe_remake/issues/57#issuecomment-7815583012)｜[旧交付原图](../native/README.md)。旧图中等距大弧像球面缝线，三段取景把冰面挤到边角，细纹均匀。本次改变的是飞行中的实际地形、材质和巡飞，不是截图调色。

**先看图：** [正常进场，未按 G](default-entry.png) · [四段同机位同曝光旧/新对照](comparison/old-new.jpg) · [新版裸露/填霜八张图注汇总](contact-sheet.jpg) · [连续原生巡飞录像（实际回放时长）](flight/flight.mp4) · [逐张全视口尺寸、哈希、路线和构建](native-proof.json)。

[原始旧新机位、差值和性能对照](comparison.json)；[实际操作、网格读数、字体与回程](trial.json)；[逐帧时刻和船位](flight/sequence.json)。

- 新版全部九张计数原件均来自同一冻结 Explore 的 1280×800 真实视口。没有使用参考图、独立组件或裁切当作验收图。录像另附，不计入原件数量。
- **旧/新外观对照**在相同开发主机、相同路线与相机上重新拍摄旧材质：旧渲染源码 `4d76194e`，使用新版固定巡飞机位和兼容的默认复位，仅用于隔离材质/地形变量。公平对照不是旧未改构建的原图；旧构建和旧机位仍在前版目录。对照用两份不同的 Explore，未混入新版证据清单。现场用相同画质、曝光 1.0。旧/新「同机位」指相对于移动天体：两份程序用同一 survey 函数和相同的半径、巡飞相位计算相机偏移；实测朝向四元数及 FOV 逐项吻合。独立运行的行星公转时刻不完全相同，所以绝对世界位置不相等（每组原始值和差距写入 comparison.json）；没有通过平移图片消去这一差别。每组新版操作 A/B/A 自身则是绝对世界相机完全不动。
- 中心断裂和汇合点进入画面主体，主带穿过旧短脊使其间断、错开；留白冰原、低处霜层与坡面明暗清楚区分。沟底抬高由真实顶点数据驱动，地形法线重算；能看到背光侧壁，不用全局发光模拟起伏。
- 形态参考 [NASA 木卫二交错脊与断裂](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/)。本天体/沉积/层序及比例为虚构设计，不把画面亮度当成物理光度或真实冰层物性。

### 实测：相同区域，点击「切换实景对照」

四个机位均取 [560,330,872,490)（49,920 个地表像素，避开 HUD 与飞船），先 A→B，再 B→A 复位。亮度为编码 RGB 的 0.2126R + 0.7152G + 0.0722B，单位 0–255。实际机位/朝向/FOV 读取值在四组 A/B/A 中相同；旧/新对照分别记录相机八分量，无手工移图或放大。

|机位|旧版裸露|新版裸露 / 填霜|平均亮度 A→B|RGB MAE A/B；复位|旧新地形 RGB MAE|
|---|---|---|---:|---:|---:|
"""
for comp in pairs:
 q=comp['phase'];x=v[str(q)];text+=f"|{q}%|[旧]({comp['old']['file']})|[A]({q:02d}-a.png) / [B]({q:02d}-b.png)|{x['exposedY']}→{x['coveredY']}|{x['rgbMae']}；{x['restoredMae']}|{comp['rgbMAE']:.3f}|\n"
F=t['frames'][0];A=F['before']['measured'];B=F['after']['measured'];o=c['oldTiming'];n=c['newTiming'];film=c['continuousFlight']
text+=f"""
裸露→填霜：顶点 {A['sampleVertex']} 半径 {A['sampleRadius']}→{B['sampleRadius']} 游戏单位；`drawnMode` 从 0→1，复位回 0。网格 {A['vertexCount']} 顶点，两种形态与法线可逆。[额外复位 ROI](restore-controls.zip) 不计入原图数量。

### 实际玩家路径及手感边界

原生 Explore → 阿拉基斯星系 → 天体导览 → 远轨冰原结晶星。默认地形在打开 G 之前已被真实绘制，见首帧。G 打开后比较键获焦；拖巡飞滑块或用方向键定位，点击比较键切换。每档从填霜状态关闭 G 再开，恢复裸露地形。Esc 退出和「返回飞行并接管」均使 `explore-canvas` 重新获焦。同系统在导览选 `{t['neighbor']}` 不挂载本目标；再用可见「天体导览」返回本目标，重新以模式 0 挂载。

连续飞行的无编辑视口录像 {film['frames']} 个捕获帧，{film['durationSeconds']:.1f} 秒，时间戳另存；帧率受无头 SwiftShader 影响，不作桌面/手机真机性能保证。原生巡飞恢复后船位移 {dist('flight0','flight1'):.4f} 游戏单位；退出后玩家实际按 {t['manualKey'].upper()}，从退出记录到松键位移 {dist('manual0','manual1'):.4f} 单位。零页面错误。HUD 实际使用 CJK 字形，详见 trial.json。

### 同预设性能与不确定性

相同 1280×800、Chromium {t['browser']}、SwiftShader、`{o['preset']}` 预设，不调低渲染档。取相同的可见滑条 8% 放开至不低于 86%，无录屏的逐帧 requestAnimationFrame 采样，与录像另跑；下列为共享 CPU 机的观察值而非硬件 GPU benchmark。单轮存在负载噪声，不能保证用户电脑帧率。

|渲染|采样帧|区间秒|中位帧时 ms|P95 ms|观测 FPS|
|---|---:|---:|---:|---:|---:|
|旧地形|{o['samples']}|{o['timeSeconds']:.2f}|{o['medianFrameMs']}|{o['p95FrameMs']}|{o['observedFPS']}|
|新地形|{n['samples']}|{n['timeSeconds']:.2f}|{n['medianFrameMs']}|{n['p95FrameMs']}|{n['observedFPS']}|

### 同构建重放

开发基准 `{c['devBase']}`；新版游戏源码 `{m['sourceCommit']}`；构建 `{m['build']}`。仅在 `deep-approach:arr-ice` 隔离接线。开发线接入、协调员同构建独立复跑及合入后最新开发线重建未完成。
"""
for name,z in m['products'].items():text+=f"- [{name}]({z['file']})：`{z['sha256']}`\n"
text+="""
用 [rework-build.sh](../../../../../tools/celestial-tests/arr-ice/rework-build.sh) 在空目录从指定开发提交叠加此槽源码并编译（第二参数 old 生成同机位旧材质对照）；本候选未直接改共享宿主。运行 `node --test tools/celestial-tests/arr-ice/native.test.mjs`、`node tools/celestial-native-proof.mjs docs/celestial/arr-ice/evidence/rework-57/native-proof.json`、`python tools/celestial-tests/arr-ice/verify-pixels.py docs/celestial/arr-ice/evidence/rework-57`。打开同一冻结游戏独立实玩并按 [rework-replay.mjs](../../../../../tools/celestial-tests/arr-ice/rework-replay.mjs) 复测；CDP 只读采集实际状态，交互均用正式按钮/按键。未宣称手机真机验收、开发线已接入或画质已获协调员通过。
"""
(p/'README.md').write_text(text)
