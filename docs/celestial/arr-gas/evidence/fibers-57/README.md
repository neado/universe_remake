# arr-gas · #57 近景云丝／远极回流返工

**原生游戏实拍 · 制作方实测，待协调员同构建独立复跑与美术复评；未合入或发布。** 只登记 Explore 飞行主景 `deep-approach:arr-gas`。不是观测仪，不用按 G 就可见。Atlas 同时冻结，本目标没有单独的 Atlas 登记路线。

[12 张原生实拍汇总](sheet.jpg) · [四组 V2/V3 同机位](comparison/old-new.jpg) · [近墙／极冠原像素局部](comparison/detail.jpg) · [默认无 G 全程](flight-source.mp4) / [V2 对照全程](flight-old.mp4) · [清单与逐图 SHA-256](native-proof.json) · [全部测量](trial.json)

## 两处问题实际改在哪里

同一宿主和玩家路线，不改相机、曝光或 HUD 来遮住问题。旧版暗壁亮点像针脚；新版的上层由弯曲的云丝组成，沿当地风切变变化长短、宽窄和透明度，中段可见下层随走向透出。旧版极冠大量经线汇为一个尖点；新版在球面投影的横向坐标中绘制几个偏心回流，再向中纬连续混合。远景现在仍可看到一个大的偏心旋涡和朝不同方向卷曲的支流，并非磨平整块极冠。

模板是由目标自身的 `bake-weather.py` 离线生成的两通道示踪场，实际深度、光照和对照由 `native.mjs` 着色。下层球、1.012R 独立网格、薄云在低层造成的偏移阴影、行星环对球体的投影均保留。36 小时下赤道低层 +45.72°、高层 +43.1532°，不是同速搬动一张图；两层各自取样。真实游戏渲染分层验证在下，不以生成器图代替游戏画面。

[风暴墙云丝的长度、厚度、稀疏遮罩](https://github.com/neado/universe_remake/blob/2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b/tools/celestial-tests/arr-gas/bake-weather.py#L94-L125) · [多环流的球冠投影](https://github.com/neado/universe_remake/blob/2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b/tools/celestial-tests/arr-gas/bake-weather.py#L126-L142) · [真实飞行 shader 分速采样、环影与高云透明绘制](https://github.com/neado/universe_remake/blob/2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b/src/celestial-observers/arr-gas/native.mjs#L27-L52) · [实际几何挂载、清理与 T+36 切换](https://github.com/neado/universe_remake/blob/2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b/src/celestial-observers/arr-gas/native.mjs#L62-L93) · [正式宿主隔离接线](https://github.com/neado/universe_remake/blob/2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b/tools/celestial-tests/arr-gas/wire-v3.mjs) · [保留的三维护航相机](https://github.com/neado/universe_remake/blob/2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b/src/celestial-observers/arr-gas/trajectory.mjs)。

![同机位旧和新](comparison/old-new.jpg)

## 玩家实际操作与原始证据

[进入后、开 G 前的完整视口](frames/arrival.png)。在 Arrakis 正式导航点击 arr-gas 即进入。G 聚焦对照按钮；点击「切换未来推演」进 +36，再点一次回 0。四组均保存第三张恢复控制图，但它们、辅助诊断、局部放大和旧版不计入十二张新版实拍。

| 路线位置 | 实拍 T+0 / T+36 / 复位 | 使用相同像素区域 [左,上,右,下) | RGB8 MAE 操作 / 复位 | V2→V3 主景 MAE |
|---|---|---|---:|---:|
| 12% | [0](frames/12-a.png) / [+36](frames/12-b.png) / [复位](controls/12-restored.png) | (600, 320, 782, 450) | 32.6600 / 0 | 28.4371 |
| 35% | [0](frames/35-a.png) / [+36](frames/35-b.png) / [复位](controls/35-restored.png) | (590, 315, 841, 475) | 31.7295 / 0 | 35.4535 |
| 62% | [0](frames/62-a.png) / [+36](frames/62-b.png) / [复位](controls/62-restored.png) | (570, 310, 850, 473) | 28.5461 / 0 | 36.0003 |
| 85% | [0](frames/85-a.png) / [+36](frames/85-b.png) / [复位](controls/85-restored.png) | (553, 320, 817, 487) | 25.2232 / 0 | 35.6588 |

独立 V2/V3 两轮均用暂停世界时钟锁定绝对星体轨道，对照相机 3 个位置分量、4 个旋转分量及 FOV 的最大差分别为 0.0000000 游戏单位、0.0000000 和 0.0000000°；曝光、预设均未改。不同于该相位对照，下方完整巡飞未暂停世界或打开 G。FX/HUD 不计入主景 ROI。

四次从 +36 关 G，再开均回 0。Esc 和可见返回键分别还焦点给 `explore-canvas`，回到 arr-gas 默认 0；同星系 arr-toxic 没有 arr-gas 路线或控件。另独立按真实 shader 的 highShell、lead、weather 三个 uniform 匹配实际 draw call：每段连续 8 个原生帧间隔，arr-gas 18 次 → arr-toxic 0 次 → 返回 arr-gas 18 次，未拦截或改变该次渲染。恢复后真实 W 改变飞船位置。暂停于 55% 时按 Esc，先观察游戏退出标志，再等待实际 HUD 隐藏并断言焦点为画布，不能把标志翻转瞬间当界面复位完成（两轮含输入响应耗时 1008 / 1038 ms，软件渲染）。独立重复：从相同 55% 机位退出并等待 18 帧，用 12 个实际 rAF 间隔相比较，[非移动键 F16／W 的原始位移](takeover.json)分别为 0.0000 / 17.7327 游戏单位。

## 真实高云是否能露出底层？

另起同构建的浏览器，用真实 shader 的 `highShell` uniform 区分上下层 draw call；在同机位仅跳过上层 draw，再恢复。下层和它已接受的模型阴影始终照常绘制。这个辅助诊断不计入原生证据；12 张交付 PNG 未跳过绘制。零差表示跳过上层后输出通道没有变化（包含低于量化阈值的样本），不是声称逐像素测出光学厚度。

| 相位/模式 | ROI 像素 | 去掉上层后 RGB 完全相同 | 至少一通道变化 ≥8 | 恢复后 |
|---|---:|---:|---:|---|
| 12% / A | 23660 | 12825 | 9567 | 相同 |
| 12% / B | 23660 | 13190 | 8894 | 相同 |
| 62% / A | 45640 | 30655 | 13137 | 相同 |
| 62% / B | 45640 | 31502 | 12376 | 相同 |
| 85% / A | 44088 | 35519 | 6825 | 相同 |
| 85% / B | 44088 | 35651 | 7509 | 相同 |

62% 同域对照从 0 到 +36：6752 个像素由完全无上层可见差变为 ≥8；7251 个反向变化。[draw 调用与实测](draw-diagnostic.json) · [62% 去上层诊断 A](diagnostics/62-a-deck.png) / [B](diagnostics/62-b-deck.png)。

极点最近一圈（2048 个经度采样）的低/高层代码值极差，V2 的 119/255（另一极 118/254）变为 V3 的 7/0；离极点 64 行仍有 97/214，不是全局去对比度。这是材质场读数，不是画面得分；[四组独立重建实拍](comparison/old-new.jpg)和[原像素裁切对照](comparison/detail.jpg)供人工判断。

## 默认玩家路线不打开 G 的三张全视口原图
另开独立原生会话，世界时钟和曝光保持默认，选中目标后不再按键，不开面板、不拖进度。在真实航程达到 [25 单位远景](frames/default-25.png)、[96 单位过渡](frames/default-96.png)、[169 单位近掠](frames/default-169.png) 时直接保存浏览器全视口 PNG。三张都不是从缩小的视频或对比面板反推；[取样前后位置、距离区间和自然退出](default-stills.json)。

## 完整默认巡飞、帧时与边界

新版和 V2 均是从选中前开录，选中正式目标后不按 G、不拖动、不跳进度，直到游戏自然退出。视频是实际主画面的 CDP 捕获按真实时间戳编码（为减录制负载下采样至宽 792）；上列 PNG 均为原生 1320×820、DPR=1 全视口。

| 同机设置 | 视频时长 / 实抓帧 | 飞行路径长度（游戏单位） | 中段 rAF 中位数/P95（毫秒） |
|---|---:|---:|---:|
| V2 | 62.69s / 148 | 244.27 | 416.7 / 483.4 |
| V3 | 67.58s / 148 | 244.36 | 449.9 / 570.0 |

未开 G 时 HUD 不导出 scrub 相位。帧时取实际 3D 航程距离 12%–79%，不是按录制时长比例或把无效的 HUD 相位当真。两轮使用同一无头 Chromium + SwiftShader、1320×820、DPR=1、相同预设/录制负载；每版只有一轮，受主机调度影响，不能推断真机帧率。[新遥测](source-travel.json) / [旧遥测](old-travel.json)。

附加局部帧时复核：62% 同机位、不调用录屏；每个流程单独新开真实游戏，预热 6 帧后 32 间隔；V2/V3/V3/V2 顺序的 P50（P95）毫秒：V2: 400.1 (449.9) / V3: 416.7 (450.1) / V3: 383.3 (433.3) / V2: 416.6 (457.6)。[原始时间戳及八分量相机](hold-perf.json)。这与全程动态录像负载不同，均是共享机器 SwiftShader，不能互换或外推为真机结果。

## 冻结产品、复跑与协调员接线

- 开发宿主 `7d226dbd0af30df4e2f8589aaeac608a4638f258d30f7d74ab76d270cacfe2ae`；目标源 `2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b`；对照目标源 `02eb1edbbfcaf66a0df816a7a6da269f8ee2fb3e2503d0dcd7411d18cb64ae41`；同宿主时 V2 Explore SHA-256 `501f9674a57a479ad8ea7ca7a7e495172e6ebe0b41b1ba01af832481cb4e6710`。
- 冻结构建 `bf33f3454987ea2a35dc9cd99b0cd66bd1433f3ccf2bd84fab0d3cd62194af25`（双产品清单 SHA-256），两次从构建命令重新生成后的文件 SHA-256 相同。
- [atlas-drift.html](products/atlas-drift.html) SHA-256 `12a3d2a7f7b58a77a0922abb55866035a8ffa83d60458d5ef752ed9aa847d986`。
- [explore/atlas-explore.html](products/explore/atlas-explore.html) SHA-256 `de2442dca7217f25ab58d3627140d8d2fd3fb87d3807f526025c0e7342699a46`。

在临时干净目录检出上述开发宿主，按其 lock 安装依赖，覆盖上述目标源的 `src/celestial-observers/arr-gas/`，从候选运行 `node tools/celestial-tests/arr-gas/wire-v3.mjs <临时宿主>` 生成精确宿主隔离接线，再在宿主运行 `node build-html.mjs && node tools/build-explore.mjs`。V2 同样操作，只替换其目标源。开发线正式接线由协调员处理：目标注册/defaultOnEntry、专属风暴轨迹、专属暂停重画与避免重复近景包，见哈希保护的 `wire-v3.mjs`。本候选未提交共享入口。

目标测试 `node --test tools/celestial-tests/arr-gas/native.test.mjs`；正式 guard 以原 worker、槽 5 和 arr-gas 运行；`node tools/celestial-native-proof.mjs docs/celestial/arr-gas/evidence/fibers-57/native-proof.json` 比对冻结产物和逐张原图哈希。将冻结文件按相同目录置于临时宿主 dist/，用 `probe-v3.mjs <宿主> <空输出目录>` 走交互，设置 `ARR_GAS_DEFAULT=1` 重走无 G 连续飞行，`ARR_GAS_LAYER_DIAGNOSTIC=1` 单独重跑非验收拆层诊断，`ARR_GAS_TAKEOVER=control` 与 `w` 各独立运行。独立设置 `ARR_GAS_DEFAULT_STILLS=1` 重跑默认全视口取样，`ARR_GAS_HOLD_PERF=1` 重跑录屏关闭的近景帧时。使用隔离的无头浏览器与 CJK 字体，勿接管前台。

**科学边界与未测：** [NASA/JunoCam 木星增强色观测](https://science.nasa.gov/photojournal/nasas-juno-mission-captures-the-colorful-and-chaotic-clouds-of-jupiter/)只用作不规则云系形态的类比；arr-gas 虚构，颜色不是辐射定标，风、云高与 T+36 是游戏模型，不是对木星或真实系外天体的观测。未测硬件 GPU/手机、协调员组合构建或合并后游戏。
