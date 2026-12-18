# 沙海掠空冰彗星：画质返工，原生飞行主景实拍

**制作方候选，待协调员独立画质/功能复评。** 正式开发线尚未接入本目标，无合并、发布或放槽。沿用原槽 7；[首轮证据](../README.md)未改。新版是 Three.js 原生几何，不使用图像贴屏重现对照。[默认进入，未按 G](frames/default-entry.png)；[五组原生操作对照图](contact-sheet.png)；[旧 / 新三段同机位汇总图](old-new.png)；[连续原生飞行 WebM](flight.webm)；[逐图 SHA-256](native-proof.json)；[实测原表：位姿、焦点、速度、性能](report.json)。

### 一眼看差别

旧版的两个球壳包住彗核；原有路线过近，52% 后主要看到黄色雾壁。[旧证据 52% A](../frames/52-a.png)。新版两个前锋只占一侧，每层四段开口尘带；不封背面，密度沿各段羽化。淡色外锋和赭色内锋深度不同，延伸到核旁的细颗粒穿过双尾。默认及近景能同时读出核和前锋；B 晚期近掠时最外侧尘弧的一部分延伸出画面，彗核和两层主体仍可读。没有降低全局画质或换一张背景。

| 飞行阶段 | 同机位、同曝光旧 A → 新 A | 无 HUD 区 RGB MAE/255 |
|---|---|---:|
| 10% 远景 | [旧](old-control/10-a.png) / [新](frames/10-a.png) | 17.595 |
| 31% 中景 | [旧](old-control/31-a.png) / [新](frames/31-a.png) | 33.500 |
| 52% 近景 | [旧](old-control/52-a.png) / [新](frames/52-a.png) | 51.027 |

为了分开「改设计」与「只换镜头」，旧对照在**相同最新宿主、同一条新版轨迹**运行旧提交 `7538aa13` 的真实着色器（只补宿主要求的 reset 适配）。这不是把旧图裁切、也不是新构建的验收图。三个位置分别核对 native 的 XYZ、旋转四元数、FOV，三个八元组新旧逐分量相同；实际 FOV 40°，渲染器曝光 1.0，1200×760、perf 预设。为了定格比较关闭公转时间推进，不冻结原生巡飞和玩家操作；动态背景小物体不作为新旧几何测量依据。[旧控制图原始位姿及性能](old-control/camera-perf.json)。

### 实际操作对照

进入 `deep-approach:arr-comet` 即装入默认 A；G 仅打开对照，玩家可按定格、拖动进度后点切换。实际外锋尺度 11.825 → 20.339 游戏单位，几何与颗粒展开；外锋柱密度因子 1.210000 → 0.409005。单位为构造模型，不是实测天文半径。每组 A/B 和 A 复原的相机八元组相同；统一取原图左上起算 ROI (400, 190, 190, 308)。平均 RGB 为显示编码量，不是辐射通量。[恢复时独立重拍的原区域 SHA](reset-roi-hashes.json)。

| 阶段 | 全视口原图 | ROI 平均 RGB A→B | MAE | ≥8 像素（任一通道） | 恢复 MAE |
|---|---|---:|---:|---:|---:|
| 10% | [A](frames/10-a.png) / [B](frames/10-b.png) | 54.894 → 58.081 | 29.595 | 34,170/58,520 | 0.000 |
| 31% | [A](frames/31-a.png) / [B](frames/31-b.png) | 60.530 → 48.183 | 20.866 | 25,920/58,520 | 0.000 |
| 52% | [A](frames/52-a.png) / [B](frames/52-b.png) | 44.869 → 36.241 | 16.700 | 19,768/58,520 | 0.000 |
| 72% | [A](frames/72-a.png) / [B](frames/72-b.png) | 8.671 → 8.819 | 8.983 | 10,273/58,520 | 0.000 |
| 88% | [A](frames/88-a.png) / [B](frames/88-b.png) | 12.840 → 14.314 | 5.313 | 6,591/58,520 | 0.000 |

G 从 B 关闭恢复 A 且默认主景保留，重开焦点回对照按钮。Esc 与屏幕返回键分开测试，均回到飞行画布。去相邻 arr-gas 不残留尘锋状态，回到彗星为 A。连续飞行从 4.75% 至 87.25% 记录 111 次航向/船位采样，船位端点相距 76.590 游戏单位，视频 36 个按捕获时刻编码的独立画面，实际约 43.8 秒；这是软件渲染真实采样，不补帧。退出后等待飞行稳定，按住 W 时速度 0 → 18.304。画面可见中文和拉丁字符；实际字体和零 page/shader error 见报告。不把制作方复验当协调员签收。

### 同预设性能与边界

离屏 Chromium + SwiftShader，两版各在 10% 相同机位取 29 个连续 rAF 间隔。旧 p50/p95 399.9/483.3 ms；新 399.9/499.9 ms。中位数基本不变，尾部约慢 16.6 ms；这是小样本整帧间隔，不能据此声称性能提升、桌面 GPU 帧率或手机流畅度。新版连续录像期间 p50/p95 416.7/516.7 ms，包含采集成本；未测手机触控、硬件 GPU 或其他预设。17P/Holmes 是参考观测，沙海冰彗、尘锋方向和时相尺度均为虚构/推演，[参见科学边界](../../README.md)。

### 冻结构建与独立复跑

- 开发宿主 `f56f4c9ea2e4ed24efc65b20301e4bd3273e0c70f4c3a0f94a9d8304749a6d47`；返工源码 `c9d787390ba10dca1958620f058e4dffe527fc5985c3223eb11b26ca630b5c72`；构建 `1891701ac18afc6fdadf53d875aadca0f663c5591ff55e7cdde8d07c56ad56c7`。
- [Atlas](products/atlas-drift.html) SHA-256 `9a2ee433727c85827a4875fa0baa0cd29639fd4b4be6f368c726c84dfd75418e`。
- [Explore](products/explore/atlas-explore.html) SHA-256 `4229cd76f34bb3facd3d3f2aa773fd40482c07d5f9453708d0bf3f581398d424`。
- 旧几何同镜头控制 Explore SHA-256 `d4cb25ebb868d6642086ce8f33e40bbccfd028ff91af965aec440b8fe6cade1d`。它只生成比较图，未混入新版的 11 张验收 PNG。
- [精确协调员补丁](coordinator.patch)：在最新宿主增加本目标注册（defaultOnEntry）和目标镜头分派，两个共享文件由协调员接线。候选不直接改共享文件。只需任选补丁或 `wire-v2.mjs`，不可叠用。
- 已验证原版 guard、目标模型/相机测试和原版 native-proof；尚待协调员同哈希独立复跑、美术及原生两栏签收、正式接线与合后验收，不能代签。Atlas 兄弟产物冻结，但此目标唯一登记路线属于 Explore。

在候选源码根目录（Node 24、Three 0.160.1、esbuild 0.24.2）准备依赖并冷构建，或直接使用上面的冻结产品。回放使用单独的 Playwright、Chromium 138.0.2、字体、临时目录以及固定游戏并发锁。
```sh
e=docs/celestial/arr-comet/evidence/visual-v2
t=tools/celestial-tests/arr-comet
bash "$t/freeze-v2.sh" "$RUN/current" current
bash "$t/freeze-v2.sh" "$RUN/legacy" legacy-matched
node --test "$t/"*.test.mjs
node tools/celestial-native-proof.mjs "$e/native-proof.json"
# ATLAS_BROWSER_DEPS / ATLAS_CHROME_BIN 指向隔离的浏览器依赖和可执行文件。
node "$t/visual-replay.mjs" "$RUN/current" "$RUN/captures" new
node "$t/visual-replay.mjs" "$RUN/legacy" "$RUN/control" legacy
node "$t/lifecycle-v2.mjs" "$RUN/current/dist/explore/atlas-explore.html" "$RUN/lifecycle.json"
python "$t/encode-flight.py" "$RUN/captures/arr-comet" "$RUN/flight.webm"
```
