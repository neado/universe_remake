# 船帆座 · 激波后的两层光

**类别：飞行主景候选。** 在船帆座脉冲星系统用 G 打开真实游戏目录，选「超新星残骸内带」进入原生巡飞，再按 G 和「切换实景对照」。Hα 档可沿亮脊追踪铜红色褶层；[O III] 档会呈现另一组青白色的弯折薄片。在同一机位可比对亮结与脊线的投影移动，而不只比较颜色。视角由原航线决定，可拖「巡飞机位」固定曝光，再 A→B→A；G 关闭重开回到氢线，Esc 返回飞行画布并接管。实施在三维主景中，沿视角具有真实网格透视与原碎石深度遮挡，不开启仪表或更换背景。保留原有 440 块岩石、脉冲星和游戏天空。

**真实参考：** [NASA/Hubble 的铅笔星云](https://science.nasa.gov/asset/hubble/the-pencil-nebula-remnants-of-an-exploded-star-ngc-2736/)与 [ESO 的船帆座照片说明](https://www.eso.org/public/news/eso1236/)记录真实超新星遗迹中不同冷却程度的气体可呈现不同的氢/氧辐射结构。**模型：** 玩家切换的是游戏的谱线显示选择而非改变星云化学。每组 3 张弯折发光曲面；半径、高度和亮脊函数分别计算，原场景岩石仍遮挡薄片。青白与赤铜是显示映射，不是绝对表面亮度、温度或光谱解算。**虚构：** 银河系中的真实船帆座遗迹并无此已知小行星带；局部飞船尺度、薄片数量、摆放与位置分层仅用于演示，不把星云的光年尺度解释为小行星带实测结构。

**冻结构建与复跑：** 原认领 2e547cb0 是仅含目标目录的候选分支父线。验收截图使用开发线 29821064 加本候选的目标文件：从仓库建立下述独立临时工作树，CANDIDATE 替换成清单中的 sourceCommit。
```sh
git worktree add --detach /tmp/vela-review 29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb
cd /tmp/vela-review
git restore --source="$CANDIDATE" -- src/celestial-observers/vela-belt tools/celestial-tests/vela-belt docs/celestial/vela-belt
npm ci
node --test tools/celestial-tests/vela-belt/native.test.mjs
node tools/celestial-tests/vela-belt/wire-local.mjs .
node build.mjs && node build-html.mjs && node tools/build-explore.mjs
ATLAS_BROWSER_DEPS=/path/to/browser-dependencies node tools/celestial-tests/vela-belt/replay.mjs . /path/to/captures vela-belt
```
浏览器依赖目录的 node_modules 需要 playwright-core、@sparticuz/chromium；使用系统中英文字体与独立缓存。两处共享接线仅由临时重放脚本创建；候选分支不提交共享文件。脚本校验原认领基线及开发线 29821064 两个已知版本的 SHA-256，不覆盖未知版本。兼容新版时保留 Kepler 窄环接线。协调者自行决定是否接入：在 native-six-flight.js 注册目标工厂，在 explore-scene.js 只对本路线定格时重绘同一场景，正常飞行不被暂停。两个不同基线的构建证据不能混用。

证据和对照统计见 [原生证据](evidence/native/README.md)。原版清单自查不取代协调者独立复跑或 Git guard。未测移动真机和硬件 GPU 性能。
