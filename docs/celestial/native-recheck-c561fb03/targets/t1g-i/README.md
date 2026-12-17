# Glacies · 原生观测仪复验（待协调员）

- 目标及登记路线：`t1g-i`，`atlas-orbit:t1g-i`。原生游戏观测仪，不是飞行主景。
- `atlas/development` 源码：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。基线 READY 为 `ATLAS-DOT-READY v2` / `OPEN`。
- 冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。Atlas/Explore 原件及双 SHA-256 见 `native-proof.json`。未改变原认领、原队列和历史记录。
- 首轮：9 张不同的原生全视口原图，57 条可信输入，0 个错误、0 个警告。表中的 ROI 源图均在 `frames/`；`checks/` 的附加路径证据不计入这组原图。
- **首轮已实测的效果**：在「冰脊初照」固定坐标、倍率和光向，切换「可见光」→「假色地势」，读值切换为「相对高差」，同一区域 RGB 平均绝对差为 30.83832/255。
- **独立技术复跑补齐裂谷低掠**：同一冻结构建的原生观测仪，固定在 26°S、12°W、1.00× 及可见光通道，仅把「模拟光向」从 −77° 调到 +77°。谷底固定区域 `[640, 480, 400, 170]` 的 RGB 平均绝对差为 29.78401/255；57,528 / 68,000 像素至少一色道变化达 8/255。按 R 恢复，原区域像素完全一致（MAE 0）。原图见 `technical-replay/frames/03-skim-before.png`、`technical-replay/frames/04-skim-after.png` 和 `technical-replay/checks/skim-return.png`。另复跑首轮可见光→相对高差结果一致。
- 独立技术复跑：10 张不同的全视口原图、82 条可信输入、无错误或警告。仍不是协调员签核。
- **待验收**：正式协调员的同构建独立复跑、签核及槽位释放未确认。技术试跑使用 Linux ANGLE/SwiftShader，不是 Windows 硬件兼容性验证。

## 上机复跑

1. 首页 → 主图谱 → 航行搜索 t1e-i → 4 近轨 → G 点选 t1g-i → 点击「Glacies · 裂隙观测 · 虚构」。
2. 冰脊初照：点「假色地势」。光向、坐标和倍率不变，核对传感器读值和同一区域地势。。轨道成像 · 艺术模拟 → 轨道成像 · 相对高差；固定实测区 `[695, 295, 320, 230]`（原视口 1536 × 864 的 x、y、宽、高），RGB 平均绝对差 30.83832/255。原图：`frames/01-visible.png` 与 `frames/02-relief.png`。
3. Esc 回近轨；G 往返重开后点「返回近轨」；X 返回系统图，选中 t1g-i，抵近第一视角 · Glacies〔虚构〕。
4. 重开复位：G → t1e-i → 开合相邻仪器 → G → t1g-i，重开后与初始完全一致：{"view":"0","title":"冰脊初照","pose":"7°N   5°W   /   1.00×","light":"69°","sensor":"轨道成像 · 艺术模拟","mode":"visible"}。邻居：t1e-i 近轨可见入口 t1e-i；打开对应仪器「Eos · 盆地观测 · 虚构」，未遗留 t1g-i 对话框。 焦点：初开 CANVAS#.，重开 CANVAS#.，Esc 和返回按钮均将焦点归还 t1g-i 入口。

- 科学范围：TRAPPIST-1 g 为已知行星。Glacies 为虚构冰月，冰脊形貌借鉴木卫二；通道为模拟可见光和相对高差，并非实测。
- 接线和渲染源码（相对该冻结提交）：src/main.js:2653, src/celestial-observers/_coordinatorAtlas6/sync.mjs, src/celestial-observers/_coordinatorAtlas6/identity.mjs, src/celestial-observers/t1g-i/atlas-bridge.mjs, src/celestial-observers/t1g-i/glacies.mjs, src/celestial-observers/t1g-i/optics.mjs。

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
node "$EVIDENCE/test/capture.cjs" reviewer-trial t1g-i
node "$EVIDENCE/test/pack.cjs" reviewer-trial
```

独立技术复跑验文件与像素（不替代正式验收）：

```sh
node tools/celestial-native-proof.mjs technical-replay/native-proof.json
python3 test/verify-frozen-receipt.py technical-replay/native-proof.json
python3 test/verify-independent-metrics.py .
```
