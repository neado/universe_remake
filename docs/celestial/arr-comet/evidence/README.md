# 沙海掠空冰彗星：同机位原生游戏实拍

**候选：飞行主景，不是仪器。** 基线仅有通用彗核、彗发与双尾，未实现本单的尘爆前锋。候选制作了两圈三维尘壳及 7,200 枚颗粒，并在隔离的正式 Explore 产品中接通真实路线 `deep-approach:arr-comet`。旧核、双尾保留。单目标分支不改共享表；**待协调员接线、用本冻结构建独立复跑，未合入或发布。**

[带框并标注的汇总图](contact-sheet.png) · [原始逐帧哈希与冻结产物索引](native-proof.json) · [完整实测：相机、材质、焦点与飞船速度](trial.json) · [ROI 差值](pixel-deltas.json)

| 定格机位 | 两张原图（1200×760） | ROI x,y,w,h | 区内 RGB 均值 A→B | A/B MAE | A/恢复 A MAE |
|---|---|---|---:|---:|---:|
| 26% 入场远观 | [26-A](frames/26-a.png) / [26-B](frames/26-b.png) | 445,242,102,99 | 107.412 → 94.032 | 30.326 | 0.048 |
| 39% 近距正面 | [39-A](frames/39-a.png) / [39-B](frames/39-b.png) | 175,228,170,96 | 122.716 → 87.549 | 35.437 | 0.249 |
| 52% 掠过内壁 | [52-A](frames/52-a.png) / [52-B](frames/52-b.png) | 115,155,105,120 | 131.313 → 28.723 | 102.591 | 0.000 |
| 65% 穿越扩展尘壳 | [65-A](frames/65-a.png) / [65-B](frames/65-b.png) | 115,155,105,120 | 0.476 → 42.691 | 42.214 | 0.000 |
| 78% 离场回望 | [78-A](frames/78-a.png) / [78-B](frames/78-b.png) | 76,136,101,95 | 2.765 → 49.182 | 46.435 | 0.027 |

A/B 是同一次虚构尘爆的两种模型时相，不是不同拍摄时间。前锋外半径从 11.825 增至 20.339 游戏单位（2.15→3.698 个目录半径）；外层柱密度因子从 1.210000 变为 0.409005。镜头、FOV、缩放与推进时间在每组内锁定，两次读出的 8 项相机参数相同；每组再切回 A 实测背景漂移。表中 ROI 远离 HUD/飞船，左上原点，右/下不含端点。RGB 是截图编码 0–255 三通道等权平均，非物理光度。52% 机位的全部 12,600 个像素至少一通道变化 ≥8；恢复 A 时该 ROI 完全相同。其它机位变化方向不同，因为壳壁可以移出或移入视线。恢复帧不拿来凑数。

## 真实操作和边界

- 打开 Explore 的 Arrakis 系统，从 G 导览点击目标，再按 G 或“开始实景观测”，焦点落到对照按钮；滑杆定格、真实鼠标点击改变主场景网格尺度、散射参数及颗粒分布。
- 补充一轮从 **B** 以 G 关闭（恢复启动按钮焦点），再用 G 打开，实测回到 **A**、焦点回对照。Esc 与原生“返回飞行并接管”各自在独立测试中返回主画布。相邻 `arr-gas` 未出现彗星入口或渲染读值，从导览回到原彗星又是 A。
- 原生自动巡游的船位移动 5.952811 游戏单位。独立控制测试在退出过渡后等待 115 帧，记录静止速度 0.000000；真实按住 W 时速度升至 37.538381 游戏速度单位。完整向量见报告。
- 检视原始图的中文读数与英文 A/R、Esc。Chrome CDP 回报所绘制的字体含 Noto Sans CJK SC（16 个字形）和 DejaVu；游戏运行未报告脚本/着色错误。未验手机触控、不同厂商 GPU、帧率或无障碍全量；不把此项当成 Atlas 主应用的额外观测路线。

## 冻结与复跑

源码：`6f6b76b9476881e4eeb03d11a448e9a902e3f7bc1ea4fb9ebcccd2cc9f311a25`；开发基线：`29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb`。将[两行协调员补丁](../coordinator.patch)应用在源码的隔离副本，或运行等价的 `node tools/celestial-tests/arr-comet/wire-local.mjs`（二选一），再执行 `node build-html.mjs` 与 `node tools/build-explore.mjs`。补丁 SHA-256：`5394f1d7a9174401fb1871b1e8f5e60e745b3ec9587bb1a6add7c63e777020d5`。运行时源码未在拍摄期间更改。

| 冻结产品 | SHA-256 |
|---|---|
| [Atlas](products/atlas-drift.html) | `5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1` |
| [Explore](products/explore/atlas-explore.html) | `227d24b6cc88479243708c97bc8a8b7a779f008acc8b8a023e75e59ea8c97964` |

冻结构建标识：`11689aea75bc07ba9686893cef1bc5716e5dcb48183d376e86085633d85fac5f`。双 HTML 为完整可独立打开的真实产品；本路线在 Explore。从仓库根运行：

```sh
e=docs/celestial/arr-comet/evidence
t=tools/celestial-tests/arr-comet
node --test "$t/model.test.mjs"
python "$t/measure.py" "$e/frames"
node tools/celestial-native-proof.mjs "$e/native-proof.json"
# 安装 Playwright 与 @sparticuz/chromium (固定 138.0.2) 于独立目录；
# ATLAS_BROWSER_DEPS 指向该目录，ATLAS_CHROME_BIN 可指定已经解包的可执行文件。
# 每次运行置于共享双槽限流器内；为该槽使用独立缓存、Fontconfig、临时目录。
replay=$(mktemp -d)
mkdir -p "$replay/dist/explore"
cp "$e/products/atlas-drift.html" "$replay/dist/"
cp "$e/products/explore/atlas-explore.html" "$replay/dist/explore/"
node "$t/probe.mjs" "$replay" "$replay/results"
node "$t/reopen.mjs" "$replay/dist/explore/atlas-explore.html" "$replay/reopen.json"
python "$t/measure.py" "$replay/results/arr-comet" --controls "$replay/results/arr-comet"
```

官方 proof 仅核对本地真实文件、SHA 与结构，不代表协调员独立验收。[科学依据及虚构边界](../README.md)。
