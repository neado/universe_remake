# 红冕掠星彗星：从喷口到双尾（美术返工第二版）

**先看实飞：** [默认连续飞行（WebM）](default-flight.webm) · [未打开观测控件的近掠和撤离](default-flight-sheet.jpg) · [同机位旧版／新版](matched-sheet.jpg) · [8 张原生截图汇总](contact-sheet.jpg) · [原图和 SHA-256](native-proof.json)。

## 改了什么

[上一轮独立意见](https://github.com/neado/universe_remake/issues/57#issuecomment-7868142950)区分了已通过的原生功能与退回的美术。旧版最靠核的尘纹像一串等亮、钝头的椭圆，离子尾近似蓝杆。新版沿三个真实坑脊网格顶点释放连续尘束：喷口细、汇入尘幕处变宽，不同层的倾角、纹理和消散速度不同；较直的冷色离子通道从同一活动区引出，近端束紧，下游变宽、分丝、变暗。保留 28,500 枚尘粒、5,600 枚离子样本、裸核坑脊与明暗、粒径强弱模式以及原航线。55% 的近掠能追踪从核面到首段尘纹的连续关系；85% 撤离能区分前后两层尘流与弥散的冷色侧翼。不是用替换背景或改相机来制造变化。本项目不是对参宿四周围一颗真实彗星的观测；形态类比、简化动力学与虚构设定见[目标说明](../../README.md)。

## 冻结与操作

| 重建 | Atlas SHA-256 | Explore SHA-256 |
|---|---|---|
| 纯开发：9e32b812964a3b8d38116d8afdf562ca7f028f4cf2fa535bd7a11ce650f96519 | 6280c2c411bfb49ca58f8bf9cf9646511e6a28dbf771deac36421c214cd14bca | 3a6443d291b10e264fe226fd852ba4d4cf751c3a57427a458913ef36f95f7d9f |
| 同一开发底图＋未改的旧候选：626bbbfbe48da5e39c7ad4c9ed2b8935aec18c3c08fb9a04b23e26bf11baa6f2 | 同上 | 4554af3e3aeb7308d8d30ce11d8a41c2815037dc24e4416d678052e49b26e461 |
| 同一开发底图＋新源码：e3ad5a6a9b4da0c5a417fe0288adaf6fed4f6042ff9dc3171b18a6bf01ec9144 | 同上 | 84adfee27a6d550dece29639be73097a655517a001e5b6b95d9ec51c675aa141 |

独立双冷建的两份新版 HTML 字节相同；组合构建号 5d1458970003508c25680110e4d0bbec84a7d28b614dd06e68c7b8f3293ed626。Node 24.24.0、esbuild 0.24.2、three 0.160.1、Chromium 147.0.2、Playwright Core 1.59.1、Linux/SwiftShader。通过授权连接器回读开发树、源文件与构建原始资产，并核对 Git blob 摘要；不是完整 Git 克隆。未参与这两个构建的 EVA GLB 未下载或替代。无 D 盘、Windows Edge 或实体 GPU 实测。

真实入口：Explore → 参宿四星域 → G 目录 → 红冕掠星彗星。选中后默认就挂载双尾；开 G 才出现控制，弱模式关 G 后仍保留主景并恢复强模式；Esc 清除本路由并将焦点还给 explore-canvas；同星域 bet-outpost 不显示该效果；再次进入同一彗星时强模式自动复原。[逐步交互记录](route-trial.json)。

默认实飞**不打开观测控制、不定格、不剪切、不插帧**。视频从目录开始，到游戏自动结束航线；960×540，98 个实际采集帧，播放器约 45.36 秒，原始首尾时戳相差 45.33 秒。飞船路径采样累计 279.77 U，首次与末次有效船位直线距离 268.75 U。另一次活动航线上直接按 W，无需先 Esc：中断巡飞，随后手动移动 6.43 U。两套交互回放均无脚本和渲染错误。[飞船位置、原始逐帧时戳与按键前后状态](default-flight.json)。

## 同机位双版本与 A/B/A

旧候选不是本次的“纯开发目录画面”：它是首次提交的双尾及坑核按原样叠到与新版完全相同的开发底图上重新冷建。9%、33%、55%、85% 四个相位的新旧相机三维位置、四元数、FOV 共八个实测值逐一相同（FOV 40°）。真实轨迹、游戏质量 high、曝光 1.0、1600×900、DPR 1、同一冻结轨道历元；[机位记录和完整旧图](matched-camera.json)。另做 4 组同一新版内的强→弱→强；只调节粒径偏置，不改变相机或离子流。ROI 避开界面和按钮；数字为任一显示通道差 >12 的像素数，不是全屏比例。

| 相位 | HUD 外 A→B 变化像素 | 平均亮度 A → B（0–255） | A′ 最大残差 |
|---|---:|---:|---:|
|9%|156,819|37.49 → 33.81|0|
|33%|227,598|50.97 → 56.55|0|
|55%|183,333|56.50 → 67.50|0|
|85%|226,239|48.56 → 57.81|0|

[区域坐标、像素与摘要](regions.json)；8 张本次原图为 4 个机位各 2 个真实状态，另存的回切图和旧图均不计入 8 张。

## 性能取舍

相同软件 GPU、960×540、同一原生入口，独占两把游戏 GPU 锁。每版 3 次从新加载页面进目录，12 次定格切换，66 个默认飞行 RAF 间隔。按键／点击延迟从实际输入事件到第二个 RAF，不等价于物理显示器的光子延迟；中位数取升序数组的中间样本（偶数取上中位数）。先旧版后新版，仍有软件调度噪声。不是 Windows 帧率测试。

| 毫秒 | 旧 | 新 |
|---|---:|---:|
| 默认进场中位 / 最慢 | 859 / 893 | 906 / 1059 |
| 对照切换中位 / 最慢 | 360 / 463 | 317 / 667 |
| G 打开中位 | 506 | 629 |
| 默认飞行 P95 / 最长间隔 | 317 / 583 | 433 / 583 |

12 次切换前后，全场景 bufferSubData 合计 18 → 6；bufferData、createProgram、linkProgram 均为 0。新版尘粒位置偏置由一个既有 uniform 驱动，没有模型粒子缓冲区重传；整场景统计不能直接归因为该模型。切换中位变快但最慢值、进场、G 和巡飞尾部均未改善，**不能判定整体性能通过**。[逐次数据](matched-timing.json)。第一轮跨多次进入的测试脚本遇到上一次离场后的目录同步竞态，未作为通过数据。后续每一轮重新加载同一目录完成测量，没有修改游戏来规避问题。

### 逆序复测与有界定位

保持上述两份 HTML、预设、分辨率、路线和采样程序不变，将顺序反过来（先新版，再旧版）。旧→新：默认进场中位 **834→818 ms**，G **371→378 ms**，切换中位/最大 **286/634→302/429 ms**，飞行 P95 **367→367 ms**、极大 **750→633 ms**。首轮冷进入和 P95 的退步幅度没有在逆序再现，不能把所有差异说成稳定回归；也不能只挑逆序数据证明达标。合并两轮每版 132 个 RAF 间隔，旧→新的 P95 为 **367→433 ms**，最长 **750→633 ms**；24 次切换的 P95 **463→590 ms**，6 次进场中位 **859→818 ms**。[逆序原始观测及两轮合并](reverse-timing.json)。

另作 **CPU 局部诊断，不是实机帧率**：V8 中每版预热一次，10 对挂载交错 AB/BA，每次挂载前 GC，两版同样的核、粒数及目标入口。模型工厂挂载中位 **169.70→166.02 ms**，单次粒径切换 **2.51→<0.01 ms**，一千次局部更新 **1.45→1.44 ms**。[每一轮原始计时](factory-cpu.json) · [诊断脚本](factory-cpu-probe.mjs)。新版在 GPU 中就地调节辐射压偏置，未为了计时修改粒数、曝光或航线；上述局部阶段未复现浏览器的尾部耗时，不能从 RAF 或调用次数单独归因给另一处代码。完整场景的尾部延迟仍待实体硬件独立复测；未把噪声当作“全局已修复”，也没有为刷指标重做材质。

## 复现和交接边界

在两个干净副本固定上述开发 SHA，从对应目标提交仅复制目标自身代码和测试。注意旧版使用新版提供的固定接线脚本，不改旧版运行时代码。运行：
```
node tools/celestial-tests/bet-comet/wire-9e32b812.mjs
node --test tools/celestial-tests/bet-comet/model.test.mjs
node build-html.mjs
node tools/build-explore.mjs
```
在其他开发头不能跳过脚本的共享文件保护；协调员处理正式接线。令 ATLAS_BROWSER_DEPS 指向独立安装的浏览器依赖。常规回放持任一渲染锁；性能回放按 1、2 顺序持两把，旧、新分别运行：
```
BET_MATCH_EPOCH=1 BET_OLD_REFERENCE=1 node tools/celestial-tests/bet-comet/replay.mjs OLD_ROOT OUT_OLD
BET_MATCH_EPOCH=1 node tools/celestial-tests/bet-comet/replay.mjs NEW_ROOT OUT_ABA
node tools/celestial-tests/bet-comet/live-r2.mjs NEW_ROOT OUT_LIVE flight
node tools/celestial-tests/bet-comet/live-r2.mjs ROOT OUT_TIMING timing
```
物理模型、安装卸载与隔离等 6 项专项单测通过。原版[文件与结构检查](proof-result.json)通过。重放时将新版构建的 dist/atlas-drift.html 和 dist/explore/atlas-explore.html 按同名层级放入本目录 products/，运行 `node tools/celestial-native-proof.mjs docs/celestial/bet-comet/evidence/plumes-r2/native-proof.json`；大 HTML 不重复提交。原版 [Git guard 未通过](git-guard.txt)：没有带私库认证的完整 Git 工作树。此证据是原槽 2 的制作方候选，不代表协调员独立美术复验、合入或槽位释放。
