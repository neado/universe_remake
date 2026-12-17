# Horizon II · 原生观测仪复验（待协调员）

- 目标及登记路线：`ghalo-ii`，`atlas-orbit:ghalo-ii`。原生游戏观测仪，不是飞行主景。
- `atlas/development` 源码：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。基线 READY 为 `ATLAS-DOT-READY v2` / `OPEN`。
- 冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。Atlas/Explore 原件及双 SHA-256 见 `native-proof.json`。未改变原认领、原队列和历史记录。
- 首轮：10 张不同的原生全视口原图，88 条可信输入，0 个错误、0 个警告。表中的 ROI 源图均在 `frames/`；`checks/` 的附加路径证据不计入这组原图。
- 无独立技术复跑收据。
- **待验收**：正式协调员的同构建独立复跑、签核及槽位释放未确认。技术试跑使用 Linux ANGLE/SwiftShader，不是 Windows 硬件兼容性验证。

## 上机复跑

1. 首页 → 主图谱 → 航行搜索 ghalo-i → 4 近轨 → G 点选 ghalo-ii → 点击「Horizon II · 外环掠影 · 虚构」。
2. 固定 05 透镜档、1× 增益和标线，切换弯光示意；只比较背景吸积盘。。定性弯光 / LENSING → 平盘示意 / FLAT DISK；固定实测区 `[291, 237, 312, 292]`（原视口 1536 × 864 的 x、y、宽、高），RGB 平均绝对差 23.02427/255。原图：`frames/06-lens.png` 与 `frames/07-flat.png`。
3. Esc 回近轨；G 往返重开后点「返回近轨」；X 返回系统图，选中 ghalo-ii，抵近第一视角 · Horizon II。
4. 重开复位：G → ghalo-i → 开合相邻仪器 → G → ghalo-ii，重开后与初始完全一致：{"view":"alignment","lens":"true","mode":"定性弯光 / LENSING","gain":"1.0×","guide":"true","pass":"false","wide":"false"}。邻居：ghalo-i 近轨可见入口 ghalo-i；打开对应仪器「Horizon I · 本影与半影」，未遗留 ghalo-ii 对话框。 焦点：初开 BUTTON#.，重开 BUTTON#.，Esc 和返回按钮均将焦点归还 ghalo-ii 入口。

- 固定 05 透镜档、1.0× 增益及标线，只切换定性弯光／平盘。对照的是仪器内的背景吸积盘，是定性模拟，不是精确光线追踪或飞行主景。
- 通过玩家操作切回 A，固定 ROI 恢复为像素完全一致（RGB MAE 0），见 `checks/A-restored.png`。
- 科学范围：借鉴吸积盘可视化的定性弯光效果；卫星和系统为虚构，不能用于反推真实光度、尺度或质量。
- 接线和渲染源码（相对该冻结提交）：src/main.js:2653, src/celestial-observers/_coordinatorAtlas6/sync.mjs, src/celestial-observers/_coordinatorAtlas6/identity.mjs, src/celestial-observers/ghalo-ii/observer.mjs, src/celestial-observers/ghalo-ii/shader.mjs, src/celestial-observers/ghalo-ii/model.mjs, src/celestial-observers/_coordinatorAtlas6/sync.mjs。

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
node "$EVIDENCE/test/capture.cjs" reviewer-trial ghalo-ii
node "$EVIDENCE/test/pack.cjs" reviewer-trial
```
