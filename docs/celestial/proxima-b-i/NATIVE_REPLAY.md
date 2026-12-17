# Cen-Moon I · 原生近轨复验

**交付范围：飞行主景，非独立观测窗。** 在开发线的正式近轨中重放 `atlas-orbit:proxima-b-i`。沿用 `src/main.js` 的系内跃迁、`src/scene.js` 的主网格和 `_coordinator73/sync.js` 的日照、反照率、母星反光与转向按钮，不另起画布或飞行控制器。没有新领单、队列变更或默认合并操作。

## 画面变化

- 仍用同一份 1,536 × 768 球面高程与反照率贴图。近处按纹素间距计算东西、南北斜率，按纬度校正东西向距离，极点衰减；屏幕导数只决定采样足迹，不再以每组片元的高度差直接当作坡度。凹处的局部遮蔽由相邻四个采样估算。掠日仍对同一高程场作 17 步地平线测试。
- 反照率模式直接显示构造的矿物底色，不带主光、阴影或反射照明。模拟母星反光只作用于受光面和暗区中朝向母星的地形。原有反光方向和入射强度上限 0.035 保留；以有限角宽近似光源越过地平线，单独给暗部反射通道最多三档显示增益，避免游戏的 ACES 色调映射压掉信号。没有把整个背景提亮。
- 天体、尺寸、地形、光源宽度与亮度均属虚构或成像示意。NASA 的[月面撞击坑](https://science.nasa.gov/moon/lunar-craters/)和[月相与地照](https://science.nasa.gov/moon/moon-phases/)仅是类比，不是对这颗卫星的发现或测量。地形类比与建模细节另见 [VISUAL_REDO.md](VISUAL_REDO.md)。

## 重放

1. 在冻结的 `atlas-drift.html#galaxy` 按 G，选择半人马座；抵达后再按 G，选择 Proxima b 下的 Cen-Moon I。检查声明和两个来源链接。初始为入场朝向、立体日照、反光关、油门和速度 0。
2. 静止状态下用 U 隐藏与恢复 HUD，比较正面立体日照、掠日长影、打开母星反光和关闭反光后的反照率。第 02/03 张为同机位的日照对照，第 03/04 张为同机位的母星反光对照；两组均在实际飞行主景内，未用控件文字变化替代像素变化。按东、西、北、南和背面检查地形连续性。V 切换追尾镜头后切回。
3. 在反光按钮获焦时按 Enter 两次，验证真实状态切换。按住 Shift+W 直至 HUD 速度达到 12。X 返回目录，核对 Proxima b 与 Cen-Moon I 同时选中。G 重进后，检查焦点、日照、反光及飞行默认状态；再 X 退出，G 前往同星系 Proxima d，确认专用面板和按钮不存在。
4. 从待测源码提交构建两份原生 HTML。取干净的独立输出目录，提供 Node、Playwright Core、Sharp、WebGL2 Chromium 与中文字体，运行：

```sh
node tools/celestial-tests/proxima-b-i/native-shadow-check.mjs
node tools/celestial-tests/proxima-b-i/native.cjs dist "$(git rev-parse HEAD)" "$NEW_PROOF_DIR" "$CHROMIUM"
node tools/celestial-native-proof.mjs "$NEW_PROOF_DIR/native-proof.json"
```

输出中 `frames/` 是 12 张同构建、未裁切的原生视口 PNG，`checks/` 仅含返回、重开与负对照，`trial.json` 记录焦点、飞行读数、两个固定区域的原始 RGB 摘要及变化幅度。`products/` 保存本轮测试副本，`contact-sheet.png` 只作索引。请检查两组实际变化，特别是母星反光的暗面响应；哈希或结构检查通过不等于协调员已复验。软件光栅化结果不代表物理 GPU 帧率。
