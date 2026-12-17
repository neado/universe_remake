# bh-belt · 原生潮差观测仪 · 待协调员复跑

独立试验基于 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088`，READY v2 OPEN。原登记 `deep-approach:bh-belt`，锁、队列与旧证据均不变。本目录交接补丁，候选没有直接改共享入口，开发线未包含此试验。不是飞行主景升级。

在一份空闲、干净、非浅克隆的独立副本中，以原候选最新提交为当前分支。只操作下面新建的临时工作树，不覆盖当前副本。保留原组件冻结脚本与原图，因此产品版的标题与退出标签另外存为一份补丁。两份补丁应用后，源码树应与 `source.commit` 声明一致：

```sh
set -eu
base=80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088
target=4217abb68a1802e372be878420434b72a6cf2c4d083e11905cb9c8a716f4480e
src=src/celestial-observers/bh-belt
testdir=tools/celestial-tests/bh-belt
patches="$PWD/docs/celestial/bh-belt/rework"
scratch=$(mktemp -d)
git worktree add --detach "$scratch/flight" "$base"
git archive HEAD "$src" "$testdir/model.test.mjs" | tar -x -C "$scratch/flight"
(
  cd "$scratch/flight"
  git apply "$patches/bh-belt-labels.patch" "$patches/bh-belt-wire.patch"
  git add "$src" "$testdir/model.test.mjs" src/explore/explore-app.js
  test "$(git write-tree)" = "$(sed -n '1s/^tree //p' "$patches/source.commit")"
  test "$(git hash-object -w -t commit "$patches/source.commit")" = "$target"
  git switch --detach "$target"
  node --test "$testdir/model.test.mjs"
  # 由外部环境提供开发线依赖（esbuild 0.24.2、three 0.160.1）。
  node build-html.mjs && node tools/build-explore.mjs
  sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
)
```

同一构建以 `?system=gargantua-bh` 开局。G → 天文现象 → 洛希碎岩陨石带原行，普通巡礼正常；巡礼按钮进入观测。另一种方式是在 G 列表直接点独立的「抵近并观测 · 碎岩潮差」。按 Esc 收起依据卡、退出仪器，下一次 Esc 才结束原巡礼。候选先于 bindAtlasSession 注册 Shift+J 捕获过滤，其他按键在对话框内正常响应，不覆盖旁边的暗物质外缘碎石带。若合并多个观测仪，各自的暂停条件须并列，不能覆盖已有的 session.frame 分支。

## 对照最初展示与可玩版本

[原生实拍索引](../evidence/native/README.md) · [同构建操作记录](../evidence/native/trial.json) · [13 帧汇总](../evidence/native/sheet.png) · [新清单](../evidence/native/native-proof.json)

旧 V2 候选 `1dda5e919f89463cbce072a564c3659cb9d8f047878df0bcfd3926892d404f9c` 的画面确由前端实时计算，但在本轮开发基线没有导入这套仪器。缺口是玩家路由与宿主交接。原生试验接通后重走游戏；未把旧组件或旧基线帧并入验收。

| 画面 / 操作 | 运行时来源 | 复查 |
|---|---|---|
| 暗影、前后盘光、尘脊 | [field.js](../../../../src/celestial-observers/bh-belt/field.js) 的 sky、lane；由机位种子、视角和曝光控制 | 原生 03、05、06、11、12 |
| 近岩撞击坑及掠飞 | 同文件 fragment / createField 与 [model.js](../../../../src/celestial-observers/bh-belt/model.js) 的 cameraParallax；[index.js](../../../../src/celestial-observers/bh-belt/index.js) 的掠飞、定格与回位 | 03 → 04 定格，采样器仍为 920 u；07 看地形 |
| 取样及潮差箭头 | slider.oninput → paint → gradient / arrows，随半径重绘 | 08 ↔ 09 同半径开关，08 → 10 同机位改半径；13 独立内缘机位 |
| 进入、暂停与恢复 | [native.js](../../../../src/celestial-observers/bh-belt/native.js) 接 [Explore 接线补丁](bh-belt-wire.patch) | 01 导览、02 巡礼左上入口；与右上「环带与特写」不交叠。恢复和邻居见 trial.json |

另做[历史效果核对](compare-v2.json)，**不属于本次原生证据集**：原 V2 八个静态机位与本轮八个对应原生实拍，去除标题栏和控制台后逐一比对固定区域 [0,180,1440,400]，各 576,000 像素，RGBA 差异均为零。说明八个机位绘制未在接入时丢失；不能凭这项比对声称飞行主景升级。动态掠飞按本轮真实定格时刻测量，不用旧图凑数。复核命令：

```sh
node tools/celestial-tests/bh-belt/compare-v2.mjs docs/celestial/bh-belt/evidence docs/celestial/bh-belt/evidence/native
```

科学边界沿用[观测、推演、虚构的划分](../README.md)：AT2022dsb 是恒星瓦解的观测参照，不是本天体的实拍。牛顿点质量一阶近似给出相同微小间隔的径向潮差比 (920/r)³，正交分量为径向的 −1/2；不推算洛希极限或破裂，不在视界附近作实测断言。形态、盘光、岩石和游戏单位均为虚构光学示意。
