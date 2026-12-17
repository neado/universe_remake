# 沙暴巨星｜原生飞行截图索引

**类型：飞行主景材质。** 下图是在临时接好正式路线的完整生产 Explore 中实拍的，不是组件、独立预览或仪器。当前候选只含私有目录；开发线接线及协调员同构建独立复跑仍待完成。

![四个相机位置、两个云层时刻](contact-sheet.jpg)

**可观察的改变：** 在同机位点「切换实景对照」，程序在原球面材质中对同一云图按纬度平流。游戏读值从 0 跳到模拟 36 小时，赤道位移由 0° 到 +45.72°、北纬 30° 由 0° 到 -29.306°。下表的 RGB 差不是仪表文字，来自主景星球区域。T+36 的云形也是游戏模型，不是 NASA 观测。

| 巡飞机位及关注点 | 1320×820 原始全视口 PNG | 测区 x0,y0,x1,y1 | RGB MAE /255 | 通道差≥12 的像素数 | 切回 T0 的 RGB MAE |
|---|---|---|---:|---:|---:|
| 12% · 行星全盘云带 | [T+0](frames/12-a.png) / [T+36](frames/12-b.png) | 600,300,900,505 | 38.615 | 41,835 / 61,500 | 0.0000 |
| 35% · 受光云带边缘 | [T+0](frames/35-a.png) / [T+36](frames/35-b.png) | 1000,340,1220,520 | 59.793 | 31,831 / 39,600 | 0.0000 |
| 62% · 环平面上方的背光云层 | [T+0](frames/62-a.png) / [T+36](frames/62-b.png) | 1040,300,1255,405 | 8.327 | 8,092 / 22,575 | 0.0000 |
| 85% · 背光侧近距云带 | [T+0](frames/85-a.png) / [T+36](frames/85-b.png) | 940,540,1180,725 | 17.779 | 24,061 / 44,400 | 0.0000 |

每格 A→B→A 同一机位、姿态、视角、受光和游戏时刻；遥测的八个相机分量（位置、四元数、FOV）精确匹配至六位小数。手动比较仅改变模型 epoch。测区右/下边界不含，避开 HUD/按键/启动态。MAE 为 RGB8 各通道绝对差的均值，不能当成物理辐亮度。恢复图仅作阴性对照，未用来凑满图数。原始操作遥测、每个恢复帧的完整 PNG 及 ROI 摘要、读数、像素计数、焦点和飞船坐标见[实测记录](trial.json)；所有逐图 SHA、路线与冻结标识见[原生清单](native-proof.json)。

## 真实玩家操作

1. 打开冻结 **Explore** 的 `?system=arrakis-dune` 正式星系入口（不是 body/phase 测试入口）；G 开航行目的地，点击沙暴巨星，确认活跃巡飞，再 G 打开飞行对照。焦点落在比较键，未出现独立仪器。
2. 点巡飞机位滑块、用方向键微调到 12、35、62、85%；点比较得到 B，再点切回 A。在每组结束 G 关、G 重开，四次回到 0 h 默认、解除机位暂停。巡飞连续两个位置样本相距 11.89022 游戏单位。
3. Esc 脱离巡飞、HUD 隐藏并还焦点到 `explore-canvas`；随后按 W 键，飞船走出 3.89012 游戏单位（含解除过渡期间；按键期间另检测位移 >0.1）。G 选同星系邻居 `arr-toxic` 后，当前 ID 切换，沙暴巨星的路线为空，控件隐藏。浏览器 138.0.7204.0，DPR 1，未报页面或非本地资源控制台错误。
4. 本候选的登记路线只有 `deep-approach:arr-gas`；Atlas 产品随包冻结，未声称在 Atlas 模式测到本效果。没有桌面前台接管、实机 GPU 性能或移动端触屏测试。协调员须独立实玩；本文件和第一层验签不替代其验收。

## 冻结与复核

- 开发基线：`29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb`
- 私有运行源码：`18ae8caf242c22505b22ce31b4660425b4b43a927ac026756eb7919f8f5c5e2f` + [精确临时共享接线补丁](../coordinator-wiring.patch)。补丁与 `wire-local.mjs` 输出等价。
- 构建 ID：`2a2721311c2c378ba79e194d3b4e022caa55d56af97423d7ee8af1ffbeb8d66d`
- [Atlas 产品](products/atlas-drift.html)：`5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1`
- [Explore 产品](products/explore/atlas-explore.html)：`7004fea764f67cc177dd6ec3f563dc7e4e5c8318851c68ef62d62a5fbaa8d925`

在含证据的候选 checkout 中：

```sh
node --test tools/celestial-tests/arr-gas/native.test.mjs
python3 tools/celestial-tests/arr-gas/measure.py docs/celestial/arr-gas/evidence/frames
node tools/celestial-native-proof.mjs docs/celestial/arr-gas/evidence/native-proof.json
```

独立复跑优先使用**提交内相同产品**，不要重新构建后假设版本相同。在个人临时目录创建 `dist/` 并将 `evidence/products` 内容按原相对路径复制进去，运行 `node tools/celestial-tests/arr-gas/probe.mjs <临时目录> <独立输出目录>`。需要 Playwright（可用 `ATLAS_BROWSER_DEPS` 指向安装目录）、可运行的 Chromium（可用 `ARR_GAS_BROWSER` 指定）、中英字体和隔离缓存；本次使用独立无头 SwiftShader。在共享机器上走协调员浏览器并发门禁。直接用浏览器从该目录打开同一文件也可手工重复上面的动作。

若需从源码重建，取上述源码在一次性 checkout 运行 `npm ci`，在该副本且仅该副本运行 `node tools/celestial-tests/arr-gas/wire-local.mjs .`，随后 `node build-html.mjs && node tools/build-explore.mjs`。计算两个产物 SHA 并与本页核对；不要直接在开发线应用。两处共享文件接线后 SHA-256 分别为 `9b023e2cf7404d547aa12ae2b86ea9a64b9bdb20a1e9ed2a84f56be6d89e97d1`（native-six-flight.js）及 `73ab211d2eb7b7c2392ee3e9a892a0af58193e39e1acd56ae24afdd2a20bbde3`（explore-scene.js）。

**画面与字体核查：** 查看了八幅原图的汇总和原分辨率 HUD：中文「云迹平流推演」「切换实景对照」「返回飞行并接管」、英文 G/Esc、数值与角度符号均有实际字形。62% 和 85% 背光较暗，主景测区仍与环前景及 HUD 分开；弱变化如实按原图量化。
