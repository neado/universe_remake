# Cygnus M2 · 原生观测仪复验（待协调员）

- 目标及登记路线：`cygd-ii`，`atlas-orbit:cygd-ii`。原生游戏观测仪，不是飞行主景。
- `atlas/development` 源码：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。基线 READY 为 `ATLAS-DOT-READY v2` / `OPEN`。
- 冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。Atlas/Explore 原件及双 SHA-256 见 `native-proof.json`。未改变原认领、原队列和历史记录。
- 首轮：9 张不同的原生全视口原图，79 条可信输入，0 个错误、0 个警告。表中的 ROI 源图均在 `frames/`；`checks/` 的附加路径证据不计入这组原图。
- 无独立技术复跑收据。
- **待验收**：正式协调员的同构建独立复跑、签核及槽位释放未确认。技术试跑使用 Linux ANGLE/SwiftShader，不是 Windows 硬件兼容性验证。

## 上机复跑

1. 首页 → 主图谱 → 航行搜索 cygc-i → 4 近轨 → G 点选 cygd-ii → 点击「Cygnus M2 · 外环掩星台 · 虚构」。
2. 34° 固定视场下，从密环切至狭缝，核对星点亮度与透过率。。17.6% → 98.1%；固定实测区 `[478, 231, 108, 62]`（原视口 1536 × 864 的 x、y、宽、高），RGB 平均绝对差 15.53146/255。原图：`frames/01-dense.png` 与 `frames/02-slit.png`。
3. Esc 回近轨；G 往返重开后点「返回近轨」；X 返回系统图，选中 cygd-ii，抵近第一视角 · Cygnus M2。
4. 重开复位：G → cygc-i → 开合相邻仪器 → G → cygd-ii，重开后与初始完全一致：{"kind":"环粒子衰减","transmit":"17.6%","depth":"0.971","radius":"1.48 R","percent":"25","mode":"light","angle":"34","clean":"false","wide":"false","play":"false"}。邻居：cygc-i 近轨可见入口 cygc-i；打开对应仪器「Swan I：同一颗月亮，两边都能看见它凌过吗？」，未遗留 cygd-ii 对话框。 焦点：初开 BUTTON#.，重开 BUTTON#.，Esc 和返回按钮均将焦点归还 cygd-ii 入口。

- 34° 同视场密环→狭缝；模拟透过率 17.6%→98.1%（+80.5 个百分点）、法向光深 0.971→0.011（−0.960）；不是实测天体数据。
- 通过玩家操作切回 A，固定 ROI 恢复为像素完全一致（RGB MAE 0），见 `checks/A-restored.png`。
- 科学范围：借鉴卡西尼恒星掩星的测光原理；卫星、环宽及透过率均为游戏模型，非实测。
- 接线和渲染源码（相对该冻结提交）：src/main.js:2653, src/celestial-observers/_coordinatorAtlas6/sync.mjs, src/celestial-observers/_coordinatorAtlas6/identity.mjs, src/celestial-observers/cygd-ii/index.mjs, src/celestial-observers/_coordinatorAtlas6/sync.mjs。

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
export ATLAS_TEST_PACKAGE="$EVIDENCE/test/package.json"
export ATLAS_OUTER_EXCLUSIVE='cloud-sampled:553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d'
(cd "$EVIDENCE/test" && npm ci)
cd "/path/to/exact-source-checkout"
test "$(git rev-parse HEAD)" = "$ATLAS_SOURCE_COMMIT" || exit 1
node "$EVIDENCE/test/capture.cjs" reviewer-trial cygd-ii
node "$EVIDENCE/test/pack.cjs" reviewer-trial
```
