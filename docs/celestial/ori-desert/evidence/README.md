# 古沙遗迹内星 · 雅丹地貌对照

**真实原生游戏飞行主景；隔离接线构建已实测，待协调员接线及独立复跑。** 不是组件渲染、预览页或原生仪表盘。未改动队列、账本、开发线或 main。此候选单独检出时不含共享入口，不能冒称已在开发版上线。

[全视口汇总图](contact-sheet.jpg) · [逐帧 SHA / native-proof.json](native-proof.json) · [可复查的操作与读数](replay-report.json)

### 怎么看

在冻结 Explore 的入口 URL 后加 `?system=ancient-gate`。按 **G → 天体导览 → 古沙遗迹内星（点名称，不是右侧“跃迁”）→ 开始实景观测 [G] → 巡飞机位滑块 → 切换实景对照**。默认覆盖沙海，切换后露出较深色的岩床和顺风长脊。表面不是两张贴图：既有的 THREE `planetBody` 网格替换了位置、重算法线和分层材质，照明取原恒星方向。退出恢复宿主原网格/材质。“驾驶穿行·沙海潮汐”和快速跃迁是游戏已有的其他操作，不冒称本候选更改它们。

**定格 22% 的同一区域：** 模型覆沙厚度 2.30430% R → 0.18434% R（Δ -2.11996 个百分点）。坐标 (580,287) 至 (1060,650) 所围矩形（右、下边界排除），174,240 像素均在地貌内；不含 HUD、天空、前景飞船。平均绝对通道差 **45.19/255**；超过 8 的像素占 **83.6%**。同模式重复拍摄 0.011/255，切回 0.011/255。[覆盖](frames/03-cover-forward.png) / [露岩](frames/04-rock-forward.png)。两帧相机位置、四元数、视场、巡飞进度完全一致。无操作及切回控制帧另存 controls/，不计入交图数。

**路线与边界：** 目录进入，G 打开、按钮关闭、切换、滑块、G 重开、按钮/ESC 退出，恢复模式、回到追尾、焦点返回原生 canvas 均有事件后读数。退出后 W 手动飞行位置差 0.62 个场景单位。同系统 ori-moon 负例未挂古沙主景。这里只承诺登记的 `deep-approach:ori-desert`，不把虚构的数字当实测天体数据。不含手机真机、全局性能、全游戏回归或其他路线的升级；开发线重新接入后的复验未完成。

### 观测 / 机制推演 / 游戏虚构

**已观测**：[NASA / HiRISE 的火星层状雅丹](https://science.nasa.gov/resource/layered-yardangs-3-d/)及[雅丹与风向实例](https://science.nasa.gov/photojournal/yardangs-natures-weathervanes/)展示了地层出露和风蚀长脊。这是地貌类比，并非该游戏行星的照片。**推演**：顺一主方向延伸但有间断的高地；在同一基岩上改变覆盖层，可露出地层界线。**虚构/夸张**：天体、地形、全球色泽、沙层厚度/半径、参数、剩余 8% 覆沙和垂向比例均为说明模型，不是古气候或侵蚀时标拟合。没有使用参考照片作贴图或证据。

### 冻结与协调员重放

- 开发基准 `29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb`；目标源码 `8549a892b2bc4cc2e91c60a4912240c0184e783ce7e2c8e7c48f5cb030434f2c`。
- 试接源码 `956dbfee741e0af9514fdf3014c24dd757d4468f1914d9606ccd5bc104bcd3d0`，仅在目标源码上应用共享宿主的两行登记。[补丁](native-six-flight.patch) / [精确源码提交 Git bundle](trial-source.bundle)。只在独立本地 worktree 用 `git fetch <本目录>/trial-source.bundle HEAD`、`git switch --detach FETCH_HEAD`，无需也不应覆盖开发线。
- 冻结构建 ID `1ef3a38f4249c3eec473efdfab180bbbbb9c93941c2a7c0ffcac9988ede245c7`。Atlas：`5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1`；Explore：`d625b95f9bf05e149408077880e5e43e2876302f2689b3f98741f378a6a11e20`。文件在本目录 products/；在试接源码用 `node build-html.mjs`、`node tools/build-explore.mjs` 重建。运行前校验 SHA，先重放这里的原件，再验集成版本。
- 目标模型 `node --test tools/celestial-tests/ori-desert/terrain.test.mjs`。用 Playwright、Chromium 138.0.7204.0、独立缓存、字体和无头浏览器。设置 `CHROMIUM` 指向可执行文件；`node tools/celestial-tests/ori-desert/replay.mjs docs/celestial/ori-desert/evidence/products/explore/atlas-explore.html /独立输出目录`。共享机器同时完整游戏最多两台。验证 `node tools/celestial-native-proof.mjs docs/celestial/ori-desert/evidence/native-proof.json`。
- 技术指标可直接复算：`python tools/celestial-tests/ori-desert/measure.py docs/celestial/ori-desert/evidence/frames/03-cover-forward.png docs/celestial/ori-desert/evidence/frames/04-rock-forward.png docs/celestial/ori-desert/evidence/controls/noise.png docs/celestial/ori-desert/evidence/controls/undo.png 580 287 1060 650`（在仓库根目录运行，需要 Pillow 与 NumPy）。

### 原生游戏实拍 · 1120 × 720

1. [G：古沙遗迹内星所在的猎户座目录](frames/01-guide.png)
2. [由条目进入古沙遗迹：原生巡飞、观测未打开](frames/02-tour-entry.png)
3. [22% 机位 · 沙层覆盖的风蚀脊](frames/03-cover-forward.png)
4. [22% 同机位 · 剥去沙层后的暗色岩床](frames/04-rock-forward.png)
5. [49% 机位 · 斜掠视角的覆沙地形](frames/05-cover-limb.png)
6. [49% 同机位 · 露出的层状岩脊](frames/06-rock-limb.png)
7. [77% 机位 · 巡飞后段的古沙岩层](frames/07-rock-departure.png)
8. [关闭实景并接管：手动 W 飞行](frames/08-resumed-flight.png)
9. [邻近天体对照：霜晶伴行卫星无本目标对照](frames/09-neighbor.png)
