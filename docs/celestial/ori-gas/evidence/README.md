# 星门守望气态巨星 / Ori-gas：云带测风
**原生游戏实拍：飞行主景。隔离试接已实测，开发线待协调员接线、同构建独立复跑。** 不是组件截图或观测仪。只登记了 `deep-approach:ori-gas`。在原始 Explore 的同一颗可飞近球体上替换实际着色器；保留冰环、镜头、飞船和原生指引。操作改变整颗行星云层的纵向轮廓，不是调色、视角或者 UI 切图。

![有图注的九张原生全视口实拍](contact-sheet.jpg)

## 玩家复现
打开下载的 [冻结 Explore](products/explore/atlas-explore.html) 并以 `?system=ancient-gate` 进入。点击「天体导览」→「星门守望气态巨星」→「开始实景观测」。点击「定格机位」并用「巡飞机位」滑块框定目标；点击「切换实景对照」轮换 0、12、36 模型小时。G 关闭/重开；「返回飞行并接管」或 Esc 离开。UI 仅显示模型读数，云面实绘在主场景。天体与本实验的参数均为虚构。

## 实测，而非看图推断
- 03/04/05 固定机位、视角、FOV、冻结光照与无关动画，8 个相机参数完全一致。星面 ROI 左上 (840,310)，右下不含 (1150,630)，**99,200 个像素**；不含浮层、飞船或环。操作前后的 RGB8 三通道均值分别为 [111.787722, 150.28502, 171.51253] 与 [104.819899, 144.914274, 167.621643]。
- 0→12 h 平均绝对差 **42.728/255**，89.51% 像素至少一个通道变化超过 8；0→36 h 为 **52.496/255**，94.10%。按三次回到 T+0 的[校准原图](frames/calibration-return.png)差 **0.000/255**，不算作九个观察场景之一。
- 模型参数不同于像素测量：12 h 时北纬 18° 漂移 +20.54°，南纬 28° 漂移 −19.07°；36 h 为 +61.63°、-57.22°。这是着色器流场公式的输出，不是用截图反推的风速。
- 关闭/重新打开及退出/重走路线均复位；邻居 ori-icegiant 不显示此效果。观测内焦点在对照按钮，关闭回入口，退出回画布。离开巡飞并按 W 的实际位移为 **47.4826** 游戏世界单位。逐步读回见[原始路线报告](telemetry.json)。

## 原图索引
每张均为游戏的完整 1180 × 760 视口。构建和逐图 SHA-256 记录于[原生证据清单](native-proof.json)。
- [01-approach · 原生导览抵近：尚未开启测风，冰环与原星体材质](frames/01-approach.png)
- [02-first-sweep · T+0 h：巡飞初段，原生环与新的云面同在视野](frames/02-first-sweep.png)
- [03-fix-t0 · 同机位 A · T+0 h：记录云面基准](frames/03-fix-t0.png)
- [04-fix-t12 · 同机位 B · T+12 h：反向急流重新拉伸云纹](frames/04-fix-t12.png)
- [05-fix-t36 · 同机位 C · T+36 h：比较累计漂移与涡列](frames/05-fix-t36.png)
- [06-crossing · T+0 h：切换独立环带近掠机位，观察前后层次](frames/06-crossing.png)
- [07-far-side · T+12 h：远侧巡飞机位，追踪纬向云带](frames/07-far-side.png)
- [08-egress · T+36 h：离场机位，从远方重看涡列和环](frames/08-egress.png)
- [09-free-flight · 退出专属巡飞，玩家按 W 后在普通飞行中接管](frames/09-free-flight.png)

## 构建、接线与复核
- 可玩开发基线 `29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb`，原锁 `dff46a6d389b67f981f399a9da5113962c23765f08218f4ec3837667cb3719bf` 未改。目标源码 `7f793c67264c066dad02fa01c88320f4e1ab15d88a706e9d8ded45f0650c2bd4`，基于它的单父隔离试接源码 `12e3ffffcf55af99d4ad452560d88d9f89aac760a25b2ee2e6556efee3e0e818`。
- 冻结构建 `6070c029f83a159295050cad67fee33841713007334947a065c0049ba0c22875`。Atlas SHA-256：`5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1`；Explore SHA-256：`a11ce5ee88ac9975fc6838d2fe89f47bd7ebd770c2e33a0bf3f4f8479f74fc77`；[Atlas 产物](products/atlas-drift.html)。Atlas 是配套构建；本目标唯一路线走 Explore，不声称额外 Atlas 路线覆盖。
- 协调员只需将目标源文件与[两行注册补丁](coordinator.patch)合并到登记用的 Explore 注册表，不改渲染器公共行为。候选分支没有改共享路径。[git 增量 bundle](trial.bundle) 包含确切试接提交，在持有目标源码的 checkout 运行 `git fetch docs/celestial/ori-gas/evidence/trial.bundle HEAD`，随后 `git worktree add --detach ../ori-gas-replay FETCH_HEAD`。可在该隔离树执行 `npm ci && node build-html.mjs && node tools/build-explore.mjs` 复建。独立复跑优先直接使用清单列出的已冻结产物。
- 在候选分支运行 `node --test tools/celestial-tests/ori-gas/model.test.mjs`， `node tools/celestial-native-proof.mjs docs/celestial/ori-gas/evidence/native-proof.json`。安装 Playwright 和 Chromium，在允许的独立游戏浏览器槽内执行 `CHROMIUM=/absolute/path/to/chromium node tools/celestial-tests/ori-gas/native.mjs docs/celestial/ori-gas/evidence/products/explore/atlas-explore.html /tmp/your-private-new-run`；再执行 `python tools/celestial-tests/ori-gas/pixel-delta.py /tmp/your-private-new-run`（Pillow 与 NumPy）。
- 本次采用 Chromium 138.0.7204.0、软件 WebGL，中文/拉丁文字按实际截图检查。原版 proof 只校验文件结构和摘要，不替代人工独立复跑。**未测**：正式开发线合入后的全局回归、真实移动设备、硬件 GPU 性能、其他星系。未发布到 main，没有自行合并或释放锁。

## 科学边界
NASA/JPL 的 [Tracking Clouds on Jupiter](https://www.jpl.nasa.gov/images/pia24235-tracking-clouds-on-jupiter/) 是通过多时刻图像观察真实木星云结构的科学参照。这颗游戏中的巨星不是木星；双色涡列、经度、环的几何、经向流速曲线及选定历元均为教学模型。纬度 θ（度）和时间 t（小时）下的经度偏移为 1.8 t × cos(π(θ−18)/46) × cos(πθ/180) 度。着色器在球体本地坐标反向追踪到初始云图，而不是拿 NASA 资料照片当贴图；不声称实测了该虚构星球的风速、天气或化学成分。
