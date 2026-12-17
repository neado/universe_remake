# Sirius III · 原生观测仪复验（待协调员）

- 目标及登记路线：`sirius-3`，`atlas-orbit:sirius-3`。原生游戏观测仪，不是飞行主景。
- `atlas/development` 源码：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。基线 READY 为 `ATLAS-DOT-READY v2` / `OPEN`。
- 冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。Atlas/Explore 原件及双 SHA-256 见 `native-proof.json`。未改变原认领、原队列和历史记录。
- 首轮：10 张不同的原生全视口原图，67 条可信输入，0 个错误、0 个警告。表中的 ROI 源图均在 `frames/`；`checks/` 的附加路径证据不计入这组原图。
- 含独立技术复跑（`technical-replay/native-proof.json`、`independent-technical-result.json`）。它不是协调员签核。
- **待验收**：正式协调员的同构建独立复跑、签核及槽位释放未确认。技术试跑使用 Linux ANGLE/SwiftShader，不是 Windows 硬件兼容性验证。

## 上机复跑

1. 首页 → 主图谱 → 航行搜索 sirius-2 → 4 近轨 → G 点选 sirius-3 → 点击「Sirius III · 星芒与环影 · 虚构」。
2. 观测仪点击「穿越环面」。仅改变视角仰角，方位、倍率、预设及光源配置固定；测实际环带像素。。+17° → −17°；固定实测区 `[1020, 225, 320, 418]`（原视口 1536 × 864 的 x、y、宽、高），RGB 平均绝对差 41.85372/255。原图：`frames/01-crown.png` 与 `frames/03-ring-crossing.png`。
3. Esc 回近轨；G 往返重开后点「返回近轨」；X 返回系统图，选中 sirius-3，抵近第一视角 · Sirius III · 虚构宽环气巨星。
4. 重开复位：G → sirius-2 → 开合相邻仪器 → G → sirius-3，重开后与初始完全一致：{"view":"0","title":"冰尘之冠","angles":"方位  091°   /   仰角  +17°","zoom":"1.0×","orbit":"false"}。邻居：sirius-2 近轨可见入口 sirius-2；打开对应仪器「Sirius II · 风成峡谷 · 虚构」，未遗留 sirius-3 对话框。 焦点：初开 DIV#.stage，重开 DIV#.stage，Esc 和返回按钮均将焦点归还 sirius-3 入口。

- 科学范围：天狼星 A/B 为真实双星。本观测仪的天体、环带、尺度均为虚构；卡西尼土星环影为科学类比。
- 接线和渲染源码（相对该冻结提交）：src/main.js:2653, src/celestial-observers/_coordinatorAtlas6/sync.mjs, src/celestial-observers/_coordinatorAtlas6/identity.mjs, src/celestial-observers/sirius-3/index.mjs, src/celestial-observers/sirius-3/scene.mjs。

## 文件核验

在本目录执行以下命令。第一条是冻结源码中的原样校验脚本，第二条另核验原图、按键、退出、焦点及固定 ROI；两者都不能替代实机复跑。Python 附加校验需要 Pillow。

```sh
sha256sum -c SHA256SUMS
node tools/celestial-native-proof.mjs native-proof.json
python3 test/verify-frozen-receipt.py native-proof.json
```

`report.json` 已去除试跑进程编号和私有试跑标签，原报告 SHA-256 与改动说明见 `provenance.json`。PNG、汇总图、双游戏产物以及所有游戏操作与读值均保留。

独立技术复跑的原图、操作和度量均可单独核验：

```sh
node tools/celestial-native-proof.mjs technical-replay/native-proof.json
python3 test/verify-frozen-receipt.py technical-replay/native-proof.json
python3 test/verify-independent-replay.py
```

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
node "$EVIDENCE/test/capture.cjs" reviewer-trial sirius-3
node "$EVIDENCE/test/pack.cjs" reviewer-trial
```
