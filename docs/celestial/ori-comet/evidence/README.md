# 星门掠空冰彗星 · 原生飞行实拍（隔离接线候选）

**范围：** 来自完整 Explore 飞行游戏的主 WebGL 场景，不是仪器、贴图预览或参考图。八张 1060×696 全视口 PNG 均来自下方同一冻结构建。切换速度改变尘壳网格和尘粒位置，而非只改 HUD。仓库开发线尚未接入此候选，协调员需独立复跑并接线；本记录不宣布正式验收。

[带图注的八图总览](contact-sheet.jpg) · [原始清单与所有逐图 SHA-256](native-proof.json) · [实测像素对照](report/measurements.json) · [逐步游戏遥测](report/replay.json)

**玩家路径：** Explore 以星门系统开始 → G 分类天体导览 → 点击「星门掠空冰彗星」名称（不是右侧跃迁）→ G 开启实景观测 → 巡飞机位滑块定格 → 点击「切换实景对照」。该目标只登记 deep-approach:ori-comet。一条独立原生路线已测试进入、操作、关闭、重新开启复位、退出按钮、Esc 和返回飞行；回到飞行画布后按 W 确认真实接管。同系统 ori-belt 不会显示该彗星的主景效果。

**固定机位 A/B/A。** 图03和04处于巡飞 0.49000，相同 8 元素相机位姿、视角和背景时钟。主景测区左上 (110,140) 至 (640,485)，右/下边界不含；不覆盖按钮、HUD 或底部字幕：共 182,850 像素，RGB 任一通道差大于 8 的共有 **66,978（36.63%）**，三通道平均绝对差 18.6487 /255。用同机位恢复 A 单独取得噪声对照：[不计入八图的 A 恢复原件](report/control-restored.png)，相同阈值 6,094 个、平均差 1.2292/255。背景并非逐像素静止，故不把所有差分像素归于目标。

真实几何顶点 2128 的径向距离在尘壳局部单位中由 2.5857 变为 4.06302；复位恢复原顶点。演示模型壳距从 518.4 增至 907.2 km；这是模型输出而非对该虚构天体的观测。按钮与 Esc 退出都将焦点恢复至游戏 CANVAS。退出后 W 实际位移 10.173 飞行世界单位。

## 原图
1. [入尾：远处彗核与收紧的内圈尘壳](originals/01-inbound.png)
2. [沿尾逼近：日照侧亮边与背光细尘](originals/02-folds.png)
3. [同机位对照 A：24 m/s 的紧束旋喷尘壳](originals/03-narrow.png)
4. [同机位对照 B：42 m/s 的宽展旋喷尘壳](originals/04-wide.png)
5. [掠越彗核：颗粒群与喷口根部的遮挡](originals/05-nucleus.png)
6. [向阳侧回转：宽壳边缘分离与彗尾透视](originals/06-sunward.png)
7. [反向斜视：两层尘幕厚度与尾迹纵深](originals/07-oblique.png)
8. [飞离：缓速旋喷与原生双尾的远场关系](originals/08-outbound.png)

## 冻结与复跑
- 源码提交：`7caf76ce6c6ec287d6c28eb0db36bd682efff2fddb70b85589abbe99a451a168`（开发基准 `29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb`）
- 双产物标识：`3794d08728d153ad3f3effd3ad44bb9a93e7d9fdbd79048ef2f919375c816674`
- [atlas-drift.html](frozen/atlas-drift.html)：`5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1`
- [explore/atlas-explore.html](frozen/explore/atlas-explore.html)：`be200153ba9ebd71cd23c4e3d057c7cd84e1bb254bb017768c42e00b911ca3f8`

1. 在源码提交上安装锁定依赖，用 Node 运行 `tools/celestial-tests/ori-comet/build-trial.mjs <独立输出目录>`。这会验证官方 Explore 未改 JS 与原产品字节一致，然后只在独立产物内模拟协调员的注册/巡飞接线；不写共享源码。也可直接用以上双产物复播。
2. 使用独立无头 Chromium、可写 Fontconfig 缓存和 Playwright；以 `node tools/celestial-tests/ori-comet/replay.mjs <冻结Explore HTML> <新输出目录>` 从玩家键/按钮重放。只读取真实游戏状态，未注入游戏控制命令。机位已锁，GPU、背景非目标动画仍可能引入小幅差异，重跑不要求像素逐字节一致。
3. 在证据提交上从仓库根目录执行 `node tools/celestial-native-proof.mjs docs/celestial/ori-comet/evidence/native-proof.json`；它验证文件和结构，并不替代现场复验。
4. 硬件 GPU、真实移动设备、全游戏性能及正式开发线合入后回归未测。本轮已目视确认中文标签、G/Esc、m/s、km 在实际画面可读。目标的科学依据、虚构边界与接线位置见 [候选说明](../README.md)。
