# 霜晶伴行卫星：只选目标就进入盆地主景

**隔离开发构建的原生飞行主景，待协调员独立复跑，未合入开发线。** 冻结基线 `4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`；保留原槽、原候选和旧证据。

- **入口：**Explore → 远古星门 → G 打开导览 → 点选霜晶伴行卫星。无需再次按 G，盆地、断层台阶、中央峰和 19° 默认东灯已在驾驶视角的真实星体上。[首次入场实拍](02-approach.png) · [上轮和本轮入场对照](entry-contact.jpg) · [关闭面板后的实拍](09b-closed.png)。
- **连续实飞：**[全视口单段录像](flythrough.mp4)记录正常巡航，54.90 秒 / 109 个真实合成器帧，进度 6.9% → 92.4%，飞船世界坐标折线实移约 142.76 游戏单位（读回步长 0.1，含公转）。没有二次 G、定格、跳进度、插帧或剪接。软件 WebGL，不代表用户真机 FPS。[逐帧时间与轨迹](video-report.json)。SHA-256 `5ee25b8fbeb29030e82179acec06cfe8db0743086fdd24ef1f57d81828c42aef`。
- **操作与回退：**G 仅开对照。39° 光学定格东→西→东，同一内坡显示码 **48.11 → 8.36 → 48.11**，回切平均绝对残差 0.0000，外坡 14.73→96.10，天空对照差 0.0000。解除定格即回 44° 的正常驾驶相机。G 关闭复位东灯，原网格与材质 UUID 不变；重开、退出、回驾驶焦点、W 实移 7.05 单位、母星 ori-ice 不串线且再次进入获新网格。[A](06-basin-east.png)／[B](07-basin-west.png)／[回 A](07b-east-return.png) · [测量口径/数据](measurements.json)。
- [本轮十三张原生全视口汇总](native-contact.jpg)、[逐张 SHA 与双产物清单](native-proof.json)、[三组同机位历史／本轮对照](comparison-contact.jpg)、[目标系机位参数](comparison.json)、[实际操作与焦点](capture-report.json)。入场前后因正常巡飞路线不同，仅作入口演示，不用其相减当渲染指标。录屏/截图中文和英文均已目视核对；未测移动真机、全游戏性能与正式合入后的组合回归。
- [隔离源码 bundle](trial-source.bundle)：在带完整开发历史的克隆中用 `git fetch ./trial-source.bundle refs/heads/moon-entry-v3-trial`，检出 `eb6d4c271dd66977036499c5be7eed4c61eb83500765ae09fd9e9341ea201c55`，执行 `node build-html.mjs`、`node tools/build-explore.mjs`。[Atlas](frozen/atlas-drift.html) SHA-256 `09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`；[Explore](frozen/explore/atlas-explore.html) `a714932587ff9fd0cf853beb19ebf83b56c7923c8894dc04b8e521cf49ddd879`；组合 `a3e5a8b966d7f5c2873594fa7bbde2fac4013670189f55759d57f6ecfdf13a75`。
- **仅协调员接线：**[共享宿主差分](integration.patch)中 native-six-flight 用共享第五项 opt-in `defaultOnEntry: true`，精确路由挂载一次，并传 flightScene；关板恢复默认、退出才卸载。cinematic-dives 对本月接目标目录中的 basinPass，随移动月球驱动真实飞船和正常相机；仅正式定格时 render 钩子借光学机位绘这一帧并恢复，不接管普通驾驶。不要依次覆盖其他条目的共用宿主，候选并未更改共享入口或验收队列。
- 复跑：`node --test tools/celestial-tests/ori-moon/native.test.mjs`；`python tools/celestial-tests/ori-moon/capture-entry.py <本目录/frozen> <私有输出> --chromium <独立浏览器>`，另开私有输出以 `--movie` 录制无二次 G 的近掠；本地需 Playwright、NumPy、Pillow、ffmpeg、独立无头浏览器及有效 CJK 字体。最后跑 `node tools/celestial-native-proof.mjs docs/celestial/ori-moon/evidence/entry-v3/native-proof.json` 和原版 guard。
- 月球撞击盆地、台阶和中央峰借鉴 [NASA 月球撞击坑](https://science.nasa.gov/moon/lunar-craters/)的形态，本游戏天体、坑形、表面薄霜及照明均为推演／虚构，不是真实月面观测。
