# Eos · 原生观测仪复验（待协调员）

- 目标及登记路线：`t1e-i`，`atlas-orbit:t1e-i`。原生游戏观测仪，不是飞行主景。
- `atlas/development` 源码：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。基线 READY 为 `ATLAS-DOT-READY v2` / `OPEN`。
- 冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。Atlas/Explore 原件及双 SHA-256 见 `native-proof.json`。未改变原认领、原队列和历史记录。
- 首轮：9 张不同的原生全视口原图，63 条可信输入，0 个错误、0 个警告。表中的 ROI 源图均在 `frames/`；`checks/` 的附加路径证据不计入这组原图。
- 独立技术复跑：10 张不同的全视口原图、76 条可信输入、无错误或警告。仍不是协调员签核。
- **观测仪光照复跑**：固定经度 13°、倍率 1.30×，模拟光向 −73°→+145°，同一盆地 ROI `[770, 295, 280, 234]` 平均像素差 95.07760/255；重置视角后 MAE 0。原图见 `technical-replay/frames/01-image.png`、`technical-replay/frames/02-light.png` 和 `technical-replay/checks/reverse.png`。
- **轨道试算复跑**：试算半径 34%→65%，游戏读值 29,376→56,159 km、16.7→44.2 小时（+26,783 km、+27.5 小时）；标记中心移动 81.907 px。重开试算后原标记区像素完整恢复（MAE 0）。这是虚构轨道试算，不是天体实测或飞行主景改变。
- **待验收**：正式协调员的同构建独立复跑、签核及槽位释放未确认。技术试跑使用 Linux ANGLE/SwiftShader，不是 Windows 硬件兼容性验证。

## 上机复跑

1. 首页 → 主图谱 → 航行搜索 t1g-i → 4 近轨 → G 点选 t1e-i → 点击「Eos · 盆地观测 · 虚构」。
2. 目视：点击光向滑杆，按 End；保持经度与倍率，比较相同星面的光向读数与阴影。。-73° → 145°；固定实测区 `[770, 295, 280, 234]`（原视口 1536 × 864 的 x、y、宽、高），RGB 平均绝对差 95.07760/255。原图：`frames/01-image.png` 与 `frames/02-light.png`。
3. Esc 回近轨；G 往返重开后点「返回近轨」；X 返回系统图，选中 t1e-i，抵近第一视角 · Eos〔虚构〕。
4. 重开复位：G → t1g-i → 开合相邻仪器 → G → t1e-i，重开后与初始完全一致：{"view":"image","title":"晨昏双环","engine":"mesh","longitude":"13°","zoom":"1.30×","light":"-73°","percent":"34%"}。邻居：t1g-i 近轨可见入口 t1g-i；打开对应仪器「Glacies · 裂隙观测 · 虚构」，未遗留 t1e-i 对话框。 焦点：初开 CANVAS#.，重开 CANVAS#.，Esc 和返回按钮均将焦点归还 t1e-i 入口。

- 轨道模型真实操作，显示值：29,376 km · 16.7 h · 参考外缘以内 → 56,159 km · 44.2 h · 超出参考外缘（虚构卫星试算）。
- 科学范围：TRAPPIST-1 e 为已知行星。Eos 与表面均属虚构，希尔半径内的轨道试算为假设模型，不表示卫星实测数据。
- 接线和渲染源码（相对该冻结提交）：src/main.js:2653, src/celestial-observers/_coordinatorAtlas6/sync.mjs, src/celestial-observers/_coordinatorAtlas6/identity.mjs, src/celestial-observers/t1e-i/atlas-bridge.mjs, src/celestial-observers/t1e-i/index.mjs, src/celestial-observers/t1e-i/scene.mjs。

## 文件核验

在本目录执行以下命令。第一条是冻结源码中的原样校验脚本，第二条另核验原图、按键、退出、焦点及固定 ROI；两者都不能替代实机复跑。Python 附加校验需要 Pillow。

```sh
sha256sum -c SHA256SUMS
node tools/celestial-native-proof.mjs native-proof.json
python3 test/verify-frozen-receipt.py native-proof.json
```

`report.json` 已去除试跑进程编号和私有试跑标签，原报告 SHA-256 与改动说明见 `provenance.json`。PNG、汇总图、双游戏产物以及所有游戏操作与读值均保留。

## 可选自动回归（产生新证据，不覆盖本交接件）

只从本目标的 `test/` 取测试，使用 Node.js 20.9+，指定配套版本 Chromium/Chrome。下面是 Linux shell 示例。从该源码提交的干净仓库工作树中执行回归步骤，使用附带产物而不是重建它们。在游戏渲染进程已经退出后方可开始另一试跑。

```sh
# 当前目录为这个目标的证据目录；第二个变量替换成你选择的 Chromium 绝对路径。
EVIDENCE="$(pwd)"
export ATLAS_BROWSER="/path/to/chromium"
export ATLAS_PRODUCTS="$EVIDENCE"
export ATLAS_SOURCE_RECEIPT="$EVIDENCE/test/source-receipt.json"
export ATLAS_SOURCE_COMMIT='c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b'
export ATLAS_NATIVE_GPU='exclusive:553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d'
(cd "$EVIDENCE/test" && npm ci)
cd "/path/to/exact-source-checkout"
test "$(git rev-parse HEAD)" = "$ATLAS_SOURCE_COMMIT" || exit 1
node "$EVIDENCE/test/capture.cjs" reviewer-trial t1e-i
node "$EVIDENCE/test/pack.cjs" reviewer-trial
```

独立技术复跑验文件与像素（不替代正式验收）：

```sh
node tools/celestial-native-proof.mjs technical-replay/native-proof.json
python3 test/verify-frozen-receipt.py technical-replay/native-proof.json
python3 test/verify-independent-metrics.py .
```
