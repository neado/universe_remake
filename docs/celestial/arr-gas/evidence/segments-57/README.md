# arr-gas · 风暴墙卷丝返工（#57）

**原生 Explore 飞行主景，制作方已实测；待协调员同冻结构建独立复飞、复评画质并接正式开发线。** 未合入、未部署、未释放原槽。不是 Atlas 仪器；Atlas 同时冻结，本目标没有额外 Atlas 登记路线。

[12 张原生全视口汇总](sheet.jpg) · [四组同机位 V3/V4](comparison/old-new.jpg) · [62% 风暴墙及 85% 右上余点的原像素对照](comparison/detail.jpg) · [不按 G 的默认飞行全程](flight-source.mp4) · [逐图构建/尺寸/哈希](native-proof.json) · [原始测量](trial.json)

## 从评审截图定位到真实渲染

[独立评审 V3 结论](https://github.com/neado/universe_remake/issues/57#issuecomment-7847035705)：功能通过，画质继续暂缓。实际查看 V3 无 G 录像 36–48 秒、62%/85% 固定全视口和 62% 停高云原图：连续厚白线主要来自漂浮的上层，85% 右上细带沿弧呈等距亮点。V4 没有换构图或降低全景亮度。

实际运行在 V3 相同的真实双网格着色器。同一球面坐标里只在局部风暴壁逆向取样：尺度不同的卷吸节点偏转云丝坐标，长云头拆成不等长段；部分尾丝偏移并接入底层，缺口露出下方较暗卷层，保留亮云头和投影。变动示踪 texel **91,037/2,097,152**，两极保持逐字节一致；环影、相机、实际高低层采样差速、进入和控制代码均未改。没有预渲染图层。
[实际示踪场生成器](https://github.com/neado/universe_remake/blob/838643feceef2b8fdb6a59d12c8138710422ab89afedaa734f7c2663a7391865/tools/celestial-tests/arr-gas/bake-weather.py) · [飞行高/低层采样、投影与真实几何](https://github.com/neado/universe_remake/blob/838643feceef2b8fdb6a59d12c8138710422ab89afedaa734f7c2663a7391865/src/celestial-observers/arr-gas/native.mjs) · [专属飞行路线](https://github.com/neado/universe_remake/blob/838643feceef2b8fdb6a59d12c8138710422ab89afedaa734f7c2663a7391865/src/celestial-observers/arr-gas/trajectory.mjs) · [宿主注册、暂停重绘和路线补丁](https://github.com/neado/universe_remake/blob/838643feceef2b8fdb6a59d12c8138710422ab89afedaa734f7c2663a7391865/tools/celestial-tests/arr-gas/wire-v3.mjs)

![同机位 62% 风暴墙、85% 右上局部画面](comparison/detail.jpg)

同宿主、同机位、同默认曝光的四组 V3/V4；绝对相机位置 3、四元数 4、视角 1 项共八项逐一相等。锁定的是对照世界时钟，玩家仍用真实 G、滑条及按钮取样。新版单轮的默认巡飞保持世界时钟，未改变航程。

实际 12% 北部极冠区域 (382, 38, 682, 264) 像素与 V3 的 RGB8 MAE 为 0.2615，248 / 67800 个像素至少一通道差 ≥8；这是包含背景的真实画面，不声称全幅逐字节相同。

## 玩家前后实测

正式 Arrakis 导航选中目标，默认显示新版云层；G 开启并聚焦比较按钮，实际点击切换 T+36，低层赤道 +45.72°、高层 +43.1532°；同次按钮回 T+0。没有把仪器读数算成主景。

| 固定相位 | 新版 T+0 / T+36 / 回切 | 相同截图 ROI [左,上,右,下) | RGB8 MAE / 回切 |
|---|---|---|---:|
| 12% | [0](frames/12-a.png) / [36](frames/12-b.png) / [回切](controls/12-restored.png) | (600, 320, 782, 450) | 28.6887 / 0 |
| 35% | [0](frames/35-a.png) / [36](frames/35-b.png) / [回切](controls/35-restored.png) | (590, 315, 841, 475) | 27.1540 / 0 |
| 62% | [0](frames/62-a.png) / [36](frames/62-b.png) / [回切](controls/62-restored.png) | (570, 310, 850, 473) | 24.2137 / 0 |
| 85% | [0](frames/85-a.png) / [36](frames/85-b.png) / [回切](controls/85-restored.png) | (553, 320, 817, 487) | 24.5660 / 0 |

另起隔离浏览器，在同一冻结构建上仅诊断性地拦截带 highShell 的实际绘制，上/下着色器照常编译，底层和接收的阴影不变。看真实上下层混合前后的像素，恢复绘制后像素相等。下列阈值 ≥25 是 RGB8 任一通道；「最大连贯亮块」按 8 邻域计算，不代替目视判断。[逐相位诊断原像素裁区](diagnostics)保留无损文件，及整张诊断捕获的原哈希。它们、复位、旧图和裁切均不计入 12 张。

| 区域 | 零差像素 V3 → V4 | 上云显著像素 V3 → V4 | 最大连贯亮块像素 V3 → V4 | V4 +36 后有无上云贡献变化 |
|---|---:|---:|---:|---|
| 62% (205, 118, 818, 325) | 48,327 → 87,798 | 50,924 → 19,427 | 14,014 → 10,105 | 清→云 11,519；云→清 27,471（阈值 8） |
| 85% (570, 66, 955, 203) | 17,615 → 44,308 | 21,016 → 2,001 | 10,562 → 556 | 清→云 8,122；云→清 3,903（阈值 8） |

Esc 和按钮分别退出，等待 HUD 隐藏后实际归焦 `explore-canvas`；从 +36 关 G 再开为 0，退出重进也回到 0。相邻隔离不只看按钮：实际 8 个原生帧间隔，arr-gas 专属着色器 draw 18 → arr-toxic 0 → 回 arr-gas 18。飞船运动：同 55% 位退出，在 HUD 实际隐藏并等待 18 帧之后比较 12 个实际 rAF 间隔，F16 控制位移 0.0000，W 位移 17.4578 游戏单位。

## 不开 G 的实际全程和性能

从点选前开始录制到自然退出（51.94 秒 / 148 个真实 CDP 抓帧）；没有手动切镜、按 G、暂停或拖动进度。额外完整默认航程在距离 [25](frames/default-25.png)、[96](frames/default-96.png)、[169](frames/default-169.png) 游戏单位，各直接拍一张 1320×820、DPR=1 原生 PNG，不从缩小录像取图。游戏汉字、G/T/Esc 拉丁字符在原图核看。V3 录像 [保留供节奏对照](../fibers-57/flight-source.mp4)，按航程或画面位置对齐，不用墙钟秒数假定系统帧时相等。

同机位 62%、无录制、预热 6 帧，每轮 32 个 rAF 间隔，V3/V4/V4/V3 的 p50（p95）毫秒：V3 349.9 (400.0) / V4 316.7 (333.4) / V4 333.3 (374.2) / V3 333.3 (416.6)。同台无头 Chromium 与 SwiftShader；共享机调度会波动，不能外推 Windows、独显、手机帧率。

## 冻结与独立重跑

- 正式开发宿主 `7d226dbd0af30df4e2f8589aaeac608a4638f258d30f7d74ab76d270cacfe2ae`；候选实际运行源码 `838643feceef2b8fdb6a59d12c8138710422ab89afedaa734f7c2663a7391865`；旧 V3 `2cfaa9dc06a988a216e384b812b7a414fb795b8c888a0d30f3a6c6d8a06f581b`。
- 两次冷构建产物逐文件 SHA-256 一致；冻结双产物清单 `2bb4d77d15f29503d9d72befafd908bfd1f917e2a5e59ac628f5b6e5d0ca4098`。
- [atlas-drift.html](products/atlas-drift.html) SHA-256 `12a3d2a7f7b58a77a0922abb55866035a8ffa83d60458d5ef752ed9aa847d986`。
- [explore/atlas-explore.html](products/explore/atlas-explore.html) SHA-256 `a2dc6b845e73b2a8bbe13089163aaf21afd51751eca4e13abeafcc2cb207a38c`。

在隔离干净目录检出上述宿主、锁定依赖，仅覆盖该源的 `src/celestial-observers/arr-gas/`；运行 `node tools/celestial-tests/arr-gas/wire-v3.mjs <宿主>`，然后宿主执行 `node build-html.mjs && node tools/build-explore.mjs`。V3 用上述旧源重建，或用先前冻结原样文件。以 `node tools/celestial-native-proof.mjs docs/celestial/arr-gas/evidence/segments-57/native-proof.json` 验文件，`node --test tools/celestial-tests/arr-gas/native.test.mjs` 验目标，原 guard 按原工号、槽 5 和 arr-gas 运行。相同 `probe-v3.mjs <宿主> <空输出>` 走玩家路径；各独立模式见[上轮复跑说明](../fibers-57/README.md)。只用槽自己的无头浏览器、字体、缓存及输出。

**协调员仍需：** 用同一冻结构建独立原生复跑、确认拆开的云段和 85% 余点、在正式共享线上核对原接线并做组合构建。未测 Windows/独显/移动真机，未合并后重建。

**科学边界：** [NASA/JunoCam 木星增强色观测](https://science.nasa.gov/photojournal/nasas-juno-mission-captures-the-colorful-and-chaotic-clouds-of-jupiter/)只取不规则气流形态作类比；arr-gas 与双层高度、36h 平流、照度模型是虚构模拟，RGB 不是光度测量。
