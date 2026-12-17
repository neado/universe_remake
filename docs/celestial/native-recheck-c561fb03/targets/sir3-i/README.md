# Canis I · 原生观测仪复验（待协调员）

- 目标及登记路线：`sir3-i`，`atlas-orbit:sir3-i`。原生游戏观测仪，不是飞行主景。
- `atlas/development` 源码：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。基线 READY 为 `ATLAS-DOT-READY v2` / `OPEN`。
- 冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。Atlas/Explore 原件及双 SHA-256 见 `native-proof.json`。未改变原认领、原队列和历史记录。
- 首轮：9 张不同的原生全视口原图，65 条可信输入，0 个错误、0 个警告。表中的 ROI 源图均在 `frames/`；`checks/` 的附加路径证据不计入这组原图。
- 独立技术复跑：10 张不同的全视口原图、63 条可信输入、无错误或警告。仍不是协调员签核。
- **观测仪等高线复跑**：「蓝环升起」固定视轴与倍率，反射光→等高线，冰脊 ROI `[650, 468, 360, 175]` 的 RGB MAE 33.11852/255；「冰面高差」同机位反向切换等高线→反射光，盆地 ROI `[680, 320, 295, 240]` 差 54.00341/255。两次切回均为 MAE 0。复验对象是观测仪内的同区地形着色，不是飞行主景。
- **待验收**：正式协调员的同构建独立复跑、签核及槽位释放未确认。技术试跑使用 Linux ANGLE/SwiftShader，不是 Windows 硬件兼容性验证。

## 上机复跑

1. 首页 → 主图谱 → 航行搜索 sir3-ii → 4 近轨 → G 点选 sir3-i → 点击「Canis I · 冰盆地 · 虚构」。
2. 点击「进入近轨观测」，在蓝环升起机位点「等高线」；核对按钮按下状态、图例、画布读值和同一地形的高差着色。。反射光 → 等高线；固定实测区 `[650, 468, 360, 175]`（原视口 1536 × 864 的 x、y、宽、高），RGB 平均绝对差 33.11852/255。原图：`frames/01-normal.png` 与 `frames/02-isolines.png`。
3. Esc 回近轨；G 往返重开后点「返回近轨」；X 返回系统图，选中 sir3-i，抵近第一视角 · Canis I。
4. 重开复位：G → sir3-ii → 开合相邻仪器 → G → sir3-i，重开后与初始完全一致：{"title":"蓝环升起","view":"0","angle":"视轴　010° E　56° S","zoom":"1.00 倍","mode":"反射光","label":"蓝环升起，虚构冰月视图。拖动旋转，按 H 切换净图。"}。邻居：sir3-ii 近轨可见入口 sir3-ii；打开对应仪器「Canis II · 冰脊扫描 · 虚构」，未遗留 sir3-i 对话框。 焦点：初开 BUTTON#.start，重开 BUTTON#.start，Esc 和返回按钮均将焦点归还 sir3-i 入口。

- 科学范围：虚构卫星；冰盆地形貌基于土星冰卫星的科学类比。等高线为模拟模型高差，并非实测高程。
- 接线和渲染源码（相对该冻结提交）：src/main.js:2653, src/celestial-observers/_coordinatorAtlas6/sync.mjs, src/celestial-observers/_coordinatorAtlas6/identity.mjs, src/celestial-observers/sir3-i/observer.js, src/celestial-observers/sir3-i/render.js。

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
node "$EVIDENCE/test/capture.cjs" reviewer-trial sir3-i
node "$EVIDENCE/test/pack.cjs" reviewer-trial
```

独立技术复跑验文件与像素（不替代正式验收）：

```sh
node tools/celestial-native-proof.mjs technical-replay/native-proof.json
python3 test/verify-frozen-receipt.py technical-replay/native-proof.json
python3 test/verify-independent-metrics.py .
```
