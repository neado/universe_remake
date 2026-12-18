# 远轨冰原结晶星｜错列短冰脊与遮挡：#57 二次画质返工

**原生 Explore 飞行主景，制作方候选，等协调员独立重放。** [此次复验意见](https://github.com/neado/universe_remake/issues/57#issuecomment-7833830740) · [保留的上一版](../rework-57/README.md) · [最初证据](../native/README.md)。

[12 张原生全视口图及图注汇总](contact-sheet.jpg) · [旧连续沟/新短脊：四档同机位对照](comparison/old-new.jpg) · [同机位地标标注：脊面、旧沟和局部霜扇](anatomy.jpg) · [选定天体后完全不按键的飞越实录](flight/flight.mp4) · [逐图哈希及冻结清单](native-proof.json)。

原锁未改。玩家在阿拉基斯星图选择「远轨冰原结晶星」即可飞过新地表；G 只开观测控件。保留原有真实顶点霜层、法线重算、复位及飞行接管。此前形态不合格的是横贯天体的等深粗沟，不是按钮或整球贴图。现在每段年轻冰脊各有起止：隆起在尖端降回冰原；破碎的迎光面与长背坡不对称、彼此错开；较老的斜沟在短脊下面中断。被霜覆盖的沟底/扇面是有限域，非整颗星统一变色。

### 默认巡飞实景

[刚进入、未开 G](default-entry.png)；[default-draw-39.png](default-draw-39.png) · [default-draw-66.png](default-draw-66.png) · [default-draw-88.png](default-draw-88.png)。这是同一不中断的游戏过程中的原生 PNG；三张采样之间没有操作。开头的独立入场图来自同一冻结构建的另一趟旅程。

未打开 G 的完整录屏 57.0 秒 / 135 个合成帧。最后一个玩家操作是星图选取目标，其后未暂停或拖动，直到自然退出。[逐帧位置/绘制/开关状态](flight/sequence.json)；[三张原生抓图采样时的读数](flight/ordinary.json)。

### 相同机位、相同局部的玩家操作

相机由正式控件定格，曝光 1.0。每档以裸露 A → 点击对照得到填霜 B → 再点击复原 A。以下是原图 RGB 平均绝对差（0–255），不是物理光度。基线对照为相同宿主、相同新巡飞机位只更换 v2 渲染器；地表相对机位/朝向/FOV 相同，跨两次游戏公转导致绝对世界位略异。新版 A/B/A 三次绝对相机一致。[原始数值](trial.json) · [两版机位和差值](comparison.json)。

|巡飞机位|上一版同机位|本版真实 A / B|亮度 A → B|RGB MAE、复原 MAE|旧/新外观 MAE|
|---|---|---|---:|---:|---:|
|8%|[旧](comparison/08-legacy.png)|[A](08-a.png) / [B](08-b.png)|172.27 → 186.26|14.316 / 0.000|23.436|
|32%|[旧](comparison/32-legacy.png)|[A](32-a.png) / [B](32-b.png)|158.64 → 182.63|24.361 / 0.000|33.314|
|59%|[旧](comparison/59-legacy.png)|[A](59-a.png) / [B](59-b.png)|143.47 → 182.24|39.717 / 0.000|27.053|
|86%|[旧](comparison/86-legacy.png)|[A](86-a.png) / [B](86-b.png)|149.60 → 167.72|18.840 / 0.000|32.075|

测量区为 [560, 330, 872, 490]，每张 49920 个像素（右、下边界不含）。代表顶点 45700 半径从 14.121361 升到 14.453906。不是对屏幕加滤镜。[可复算的复原裁区](restore-controls.zip) 没有混入原图计数。

### 真地形遮挡、完整操作及限制

86% 机位，取实际绘制的主网格三角形做独立深度核验；344 个远脊网格顶点在另一条近脊之后，示例位于画面 [667, 65]，前后点间距 6.13344 游戏单位。普通冰原和旧沟唇全部包在 1.021R 的保守球壳内；只计整条视线都越过该球壳的样本。59% 定格亦有跨脊遮挡；70%、78% 另沿相同航线做几何采样。定格 HUD 实测视场为 40°，不是航线请求的 45°。[原始网格及遮挡样本](relief.json)。这是网格检验，不算原生截图或独立验收。未模拟多次散射或完整的投影阴影。

G 打开时比较键获焦；四档均从填霜关闭/重开复位。Esc 和「返回飞行」均把焦点还给 explore-canvas。同星系 arr-desert 不显示专属 HUD，返回本目标恢复裸露。实际按 W 接管，退出记录到松键，位移 2.929 游戏单位。零页面错误。中英文字形由原始截图和浏览器字体记录核对。

在同一台无头 SwiftShader、1280×800、相同 high 画质，滑条 8% 放开到 86%，录像另跑。该观测受 CPU 噪声影响，不代表桌面或手机 GPU 实机性能：

|版本|帧样本|秒|中位帧时 ms|p95 ms|观察 FPS|
|---|---:|---:|---:|---:|---:|
|连续旧沟|105|44.00|416.65|500.0|2.364|
|错列短脊|105|40.08|383.3|466.6|2.595|

### 同构建独立复验

- 开发宿主：`2a57622e44af4f0651d9b9985ea1ce34b2e61c95b7277794539fa43895d2b566`；目标源码：`917e9cf8baabd832f0fa64d150b9d22d1e2323cd2f237c1bf41791dab45060b7`；冻结构建：`aec8529048a81346fe3620b8a68add05006e4c9ca9df888c33f132d522b07546`。
- Atlas：`371a9308e61925110f52750d16d6de0165fd919f2f64d4c64272ec325f82e7a6`；Explore：`340c4962aa341f136e1102754e9bb95e9dba6ab19050d474cd851b17d86c3583`。
- [冻结 Atlas](frozen/atlas-drift.html) / [冻结 Explore](frozen/explore/atlas-explore.html)。下载实际 HTML 后运行，不把 GitHub 源码预览当游戏。独立空目录冷构建与两份冻结产物逐字节核对。
- [限定目标的接线/构建脚本](../../../../../tools/celestial-tests/arr-ice/overlap-build.sh)；协调员需将该目标接入正式入口并在同一冻结构建重放，开发线及 main 未改。
- 回放：运行 `node tools/celestial-tests/arr-ice/rework-replay.mjs <含dist的冻结构建> <私有输出>`；默认全程另跑 `default-overlap-film.mjs`（同参数），只在选择后记录，不按 G。离线复核：`node tools/celestial-native-proof.mjs docs/celestial/arr-ice/evidence/overlap-57/native-proof.json`；`verify-pixels.py` 可用原始 A/B 图和另附复原区重算四档；`overlap-relief.mjs` 核对几何深度。
- 形态参考：[NASA/JPL 木卫二交错冰脊影像](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/)。本虚构天体的地质单元、相对年龄、霜扇和尺度是艺术模型，非实测形貌。未测真实硬件 GPU 或移动端；不能据此声称协调员已通过或已合并。
