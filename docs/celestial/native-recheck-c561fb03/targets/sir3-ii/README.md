# Canis II · 原生观测仪复验（待协调员）

- 目标及登记路线：`sir3-ii`，`atlas-orbit:sir3-ii`。原生游戏观测仪，不是飞行主景。
- `atlas/development` 源码：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。基线 READY 为 `ATLAS-DOT-READY v2` / `OPEN`。
- 冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。Atlas/Explore 原件及双 SHA-256 见 `native-proof.json`。未改变原认领、原队列和历史记录。
- 首轮：11 张不同的原生全视口原图，67 条可信输入，0 个错误、0 个警告。表中的 ROI 源图均在 `frames/`；`checks/` 的附加路径证据不计入这组原图。
- 独立技术复跑：12 张不同的全视口原图、73 条可信输入、无错误或警告。仍不是协调员签核。
- **观测仪同机位光照复跑**：逆照 +81°→掠光 −81°；经纬、倍率、取景偏移与滚转不变，ROI `[670, 300, 276, 248]` 的 RGB MAE 41.65928/255，逆向恢复 MAE 0。首轮高程伪色切换也复跑一致。
- **高程剖面复跑**：切线 50%→85%，相对起伏 5.36% R→4.42% R；改变的是曲线绘制而非仅文字。50%→15%→85%→50% 记录了 201 节点路径及四张对应全视口画面；回到 50% 后像素与曲线均完全复位。不是主景或实测天体数据。
- **待验收**：正式协调员的同构建独立复跑、签核及槽位释放未确认。技术试跑使用 Linux ANGLE/SwiftShader，不是 Windows 硬件兼容性验证。

## 上机复跑

1. 首页 → 主图谱 → 航行搜索 sir3-i → 4 近轨 → G 点选 sir3-ii → 点击「Canis II · 冰脊扫描 · 虚构」。
2. 全貌：点击「高程」。经纬、光向和视半径不变，核对反射光与高程伪色通道。。SIR3-II / 模拟反射光 · -3° 9° → SIR3-II / 高程伪色 · -3° 9°；固定实测区 `[670, 300, 276, 248]`（原视口 1536 × 864 的 x、y、宽、高），RGB 平均绝对差 48.81429/255。原图：`frames/02-disk.png` 与 `frames/03-disk-relief.png`。
3. Esc 回近轨；G 往返重开后点「返回近轨」；X 返回系统图，选中 sir3-ii，抵近第一视角 · Canis II。
4. 重开复位：G → sir3-i → 开合相邻仪器 → G → sir3-ii，重开后与初始完全一致：{"position":"SIR3-II / 模拟反射光 · -47° 20°","view":"arrival","mode":"false","scan":"false","lon":"-47°","lat":"20°","sun":"82°","range":"1.61×"}。邻居：sir3-i 近轨可见入口 sir3-i；打开对应仪器「Canis I · 冰盆地 · 虚构」，未遗留 sir3-ii 对话框。 焦点：初开 BUTTON#.，重开 BUTTON#.，Esc 和返回按钮均将焦点归还 sir3-ii 入口。

- 剖面线移位：50% / 相对起伏 5.36% R → 85% / 相对起伏 4.42% R。
- 科学范围：天狼星 A/B 为实测双星；卡西尼土卫四断崖提供形态类比，Canis II、光向及高程均属虚构。
- 接线和渲染源码（相对该冻结提交）：src/main.js:2653, src/celestial-observers/_coordinatorAtlas6/sync.mjs, src/celestial-observers/_coordinatorAtlas6/identity.mjs, src/celestial-observers/sir3-ii/index.mjs, src/celestial-observers/sir3-ii/model.mjs, src/celestial-observers/sir3-ii/shader.mjs。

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
node "$EVIDENCE/test/capture.cjs" reviewer-trial sir3-ii
node "$EVIDENCE/test/pack.cjs" reviewer-trial
```

独立技术复跑验文件与像素（不替代正式验收）：

```sh
node tools/celestial-native-proof.mjs technical-replay/native-proof.json
python3 test/verify-frozen-receipt.py technical-replay/native-proof.json
python3 test/verify-independent-metrics.py .
```
