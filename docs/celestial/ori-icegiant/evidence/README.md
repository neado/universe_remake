# 深蓝带环冰巨星 · 双纬云迹

**原生游戏实拍（隔离接线），不是组件截图。尚待协调员接入开发线并独立同构建重放。** 正式路线：`deep-approach:ori-icegiant`。进入古代星门 Explore，按 G，点「深蓝带环冰巨星」，再按 G；定格后点击「切换实景对照」。暖白北纬云珠与浅蓝南纬云列相对原云带漂移，不移动星环、相机或光源；飞行主景材质变化，不是仪表变化。八张不同的未裁剪 PNG 来自同一 1600×900 全游戏视口。四张 A→B→A 回切对照另列，不凑截图数。

![四个机位，左右为 0 和 16 h](contact-sheet.jpg)

|机位|全分辨率 PNG|同机位行星区域 [x0,y0,x1,y1)|A/B 差异像素 / 总像素|A/复位差异像素|
|---|---|---|---:|---:|
|15%|[基准](frames/15-a.png) · [16 h](frames/15-b.png) · [复位](controls/15-restored.png)|[839, 104, 1226, 373]|21569/104103|0|
|37%|[基准](frames/37-a.png) · [16 h](frames/37-b.png) · [复位](controls/37-restored.png)|[1075, 204, 1240, 375]|13524/28215|0|
|59%|[基准](frames/59-a.png) · [16 h](frames/59-b.png) · [复位](controls/59-restored.png)|[1140, 530, 1550, 858]|15522/134480|0|
|82%|[基准](frames/82-a.png) · [16 h](frames/82-b.png) · [复位](controls/82-restored.png)|[1185, 650, 1530, 860]|15939/72450|0|

差异阈值：RGB 最大通道差 >8（8 位）。矩形均不含按钮、HUD。每对的摄影机位置、四元数和 FOV 相同。模型读回：0 h 时两带偏移均 0°，+16 h 时北 +20° / 南 −13.6°，相对漂移 **33.6°**。这是游戏材料的参数，不是真实天体观测。所有可重算区域、数值、原图哈希和控制轨迹见 [原生清单](native-proof.json)、[完整日志](route-report.json) 和 [像素报告](pixel-deltas.json)。

**冻结来源。** 开发基线 `29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb`；目标代码 `4ad178747b5dd0c61cefd77f3873fc496d5b012290ac71abeffa0d701b86b684`；实际构建源 `5a17af0988ae27b007867ece21803dab2754a0e5754d150af36f68f99f921627`（[隔离接线提交 Git bundle](trial.bundle)）。[Atlas](products/atlas-drift.html) SHA-256 `5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1`；[Explore](products/explore/atlas-explore.html) SHA-256 `51767c1b3fbeec9851abbb07992445d5d91e125bd1f18ec3364790075fe7db1f`。构建指纹 `5db26fc31e0d0306447d4b436c101b4b855e2a18928c990359891c0484481c73`。bundle 需已有目标代码提交；可在干净隔离副本 fetch 本文件中的 orion-local-trial 分支并按原构建脚本重建。

**复验。** `node tools/celestial-native-proof.mjs docs/celestial/ori-icegiant/evidence/native-proof.json`。用含 Playwright 的 ATLAS_BROWSER_DEPS 和独立 ATLAS_CHROMIUM 运行 `node tools/celestial-tests/ori-icegiant/replay.mjs docs/celestial/ori-icegiant/evidence/products 临时输出 ori-icegiant`，再用 `python tools/celestial-tests/ori-icegiant/measure.py 临时输出/ori-icegiant docs/celestial/ori-icegiant/evidence/roi-boxes.json`。浏览器测试不通过 JS 注入移动或修改游戏，仅使用实际按键、按钮和原生滑轨；状态接口只读。验证收起、重开复位、焦点、Esc 手动接管和相邻 ori-ice 不串线。系统默认的启动视角与原生场景初始时刻可能略有差异；复查同一轮对照及自己的同机位回切，不要求跨会话字节相同。

**未测或待办。** 没有申请原生观测仪范围。未测实机移动端、真机 GPU 性能、全局回归；共享接线及独立同构建复跑；不宣称这项功能已经合并开发线或 main。

运行时记录：巡飞两帧位移 3.791 游戏长度单位；退出后 W 接管阶段船位累计变化 2.718 游戏单位（包括退出过渡，不作恒速估计）。逐帧核读「虚构云迹、北纬、南纬、相对漂移、返回飞行并接管」、拉丁 h / G / Esc 和 ± ° 字形，无方框缺字。
