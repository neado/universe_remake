# 远轨冰原结晶星 · 原生 Explore 飞行实拍

这 8 张 1280×800 PNG 是原生游戏全视口原件，不是组件、模拟图或参考图。4 组均在同机位、同朝向、同缩放拍摄，左右列分别为裸露双脊、玩家点击「切换实景对照」后的浅霜填沟。以下只证明**隔离接线的冻结正式构建**：开发线尚待协调员统一登记目标、在相同构建独立实玩和合入后远端重建复验。

[带图注的汇总图](contact-sheet.jpg) · [逐帧清单和 SHA-256](native-proof.json) · [实测日志、机位及飞行向量](trial.json) · [另存复位对照区；不计入八帧](restore-controls.zip)。

|巡飞机位|裸露双脊|浅霜填沟|同一冰面 ROI：左上、右下（不含右下）|平均显示亮度 A → B（/255）|RGB 平均绝对差 A/B；A/复位|变化像素（最大通道差 >8）|
|---|---|---|---|---:|---:|---:|
|8%|[原图 A](08-a.png)|[原图 B](08-b.png)|`[540, 130, 910, 435]`|172.4123 → 201.4044|29.201；0.0|110899 / 112850|
|32%|[原图 A](32-a.png)|[原图 B](32-b.png)|`[830, 8, 1240, 65]`|119.7187 → 185.6167|65.2313；0.0|23211 / 23370|
|59%|[原图 A](59-a.png)|[原图 B](59-b.png)|`[760, 270, 1170, 515]`|58.5937 → 77.9185|19.1229；0.0|100441 / 100450|
|86%|[原图 A](86-a.png)|[原图 B](86-b.png)|`[920, 410, 1230, 680]`|66.456 → 88.0393|21.3309；0.0|83697 / 83700|

ROI 在原图内，排除控件、飞船和界面文字；编码显示亮度为 0.2126R + 0.7152G + 0.0722B，不是物理光度。以 A→B→A 排除非操作动画；复位对照区不是额外的原图数。比较顶点 21962（网格共 34945 点），谷底半径随按钮由 14.083764 → 14.252417 游戏单位；霜层材质 uniform 为 0 → 1，见实际网格 onAfterRender 回调中的 drawnMode 和 draws。顶点/法线缓冲及方程见[源码](../../../../../src/celestial-observers/arr-ice/native.mjs)和[项目说明、科学边界与接线位置](../../README.md)。

### 玩家路线与边界

- 登记路线：`deep-approach:arr-ice`（Explore 飞行主景，不是观测仪）。打开冻结 Explore 并指定 `?system=arrakis-dune`，按 G 打开星图，点击「远轨冰原结晶星」，进入巡飞，按 G 打开实景观测。各机位用公开滑条定位，鼠标点击切换效果；遥测仅记录，不用于直接改变游戏。
- 打开焦点为 `compare`。每组操作后在相同相机变换下恢复裸露霜谷，再按 G 关闭/重开；重开默认模式为 0。
- 恢复巡飞后实测位移 3.2181 游戏单位。按 Esc 返还控制、焦点为 `explore-canvas`；按 `W` 实测从退出记录到收键位移 5.7342 单位。相邻目标 `arr-desert` 的目标 HUD 保持隐藏。目标试跑无脚本/渲染错误；未将 Atlas 里无此登记的近轨仪器计入。
- 浏览器 138.0.7204.0；页面实际输出使用 DejaVu Math TeX Gyre (Fontations), Noto Sans CJK SC (Fontations)。中英文由游戏本身渲染，汇总图图注不替代原件。

### 相同构建复核

- 开发基准：`29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb`；源码：`92629d9f89c1c2de38816d70a8b3e234e8b4020bb293e081df5eb3e2eebdaefa`。
- 构建：`f93a5b5717dc8bf63743fdc3a7ff0e192546041cd07c869ce5ae02938cb46392`（按 Atlas、Explore 的固定顺序计算）。
- [冻结 Atlas](frozen/atlas-drift.html)：`5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1`
- [冻结 Explore](frozen/explore/atlas-explore.html)：`382ef041c6520edb1ea9e0c5ee6e5d7f8fe83e7f1b893837e8c2d9b63ddcd1d5`
- 运行 `node tools/celestial-native-proof.mjs docs/celestial/arr-ice/evidence/native/native-proof.json` 复算清单与文件哈希；再运行 `python tools/celestial-tests/arr-ice/verify-pixels.py docs/celestial/arr-ice/evidence/native`（Pillow、NumPy）复核原始 ROI、复位和差值。
- 独立实玩：在空临时目录内创建 `dist/`，把证据中 `frozen/` 两项按原相对位置放入 `dist/`，使用独立的 Chromium 138、用户目录与启用 Noto CJK 的 Fontconfig，在浏览器限流锁内运行 `ARR_ICE_CHROMIUM=<chromium> node tools/celestial-tests/arr-ice/replay.mjs <临时目录> <独立输出>`。依赖 Node、Playwright、可用 WebGL。不用目标 ID 的调试跳转，不调用游戏 API 驱动效果。
