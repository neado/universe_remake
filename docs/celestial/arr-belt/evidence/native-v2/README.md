# 赭石采矿带：原生飞行主景，#57 返工候选

[旧/新同机位板](contact-sheet.jpg) · [连续飞行 MP4](native-flight.mp4) · [逐图构建、尺寸和哈希](native-proof.json) · [ROI、控制图、帧耗时原数](measurements.json) · [运行日志](trial.json)

开发基线 `f56f4c9ea2e4ed24efc65b20301e4bd3273e0c70f4c3a0f94a9d8304749a6d47`；本候选生产源码 `fd2df90cd3a3aa6ab2fd416e95be98f8a8a8fd2f6a6a462dc6c74e2be0f5f591`；冻结构建 `e1694db42c15ca8caafd6bf3a9e8f3c85b3fa118276a1dfd2d32f8c5a0f2ba2b`。唯一登记路线 `deep-approach:arr-belt`，非观测仪或组件。尚未正式接线、合入或由协调员签收。

远处盯住 17 号赭色岩样，不再跟着视角扫过亮星；中近距离观察损伤壳面、暗基质、明显大小不一的嵌块及少数浅亮夹杂。新剖面不是在旧整面网纹上换颜色：共享截断边界仍在，盖/剖面可逆替换，角砾具有顶面、断边、侧壁和深度遮挡。飞船沿原碎岩航线运动，460 个原生碎岩实例保留。

### 三段同机位对照和 8 位屏幕读数
新图与旧材质控制均为相同基线、同一真实轨道、1280×800、同预设和曝光、同一只读相机取样。为了避免把两种不同构图的图称为同机位，比较控制仅将 6a83c57f 的旧岩体实现装入新相机与相同宿主；不是把截图加工成旧版。旧候选原始进场/旧轨迹见[存档](../native-v1/README.md)，不计入本版原图。新图的 A/B/回切位置、姿态和 FOV 一致，测同一区域 [610,366]–[674,430]。亮度是屏幕编码值，不代表真实岩石的反射率或矿物测量。

| 巡飞 | 旧剖面 | 新壳面 | 新剖面 | A→B Y′ | RGB MAE | 变化≥8/4096 | 回切 MAE |
|--|--|--|--|--|--|--|--|
| 8% | [旧岩样](matched-old/08-section.png) | [新壳](frames/08-rind.png) | [新剖面](frames/08-section.png) | 72.732→46.172 | 33.9661 | 4088 | 0.0 |
| 29% | [旧岩样](matched-old/29-section.png) | [新壳](frames/29-rind.png) | [新剖面](frames/29-section.png) | 59.729→35.363 | 27.4013 | 4083 | 0.0 |
| 56% | [旧岩样](matched-old/56-section.png) | [新壳](frames/56-rind.png) | [新剖面](frames/56-section.png) | 78.807→51.829 | 39.086 | 4096 | 0.0 |
| 83% | [旧岩样](matched-old/83-section.png) | [新壳](frames/83-rind.png) | [新剖面](frames/83-section.png) | 18.328→35.588 | 17.7542 | 3897 | 0.0 |

旧材质控制：SwiftShader、1280×800、未调整原版画质预设；相同原生自由巡飞片段的真实 RAF 间隔（含同样 CDP 录屏），78 帧，中位 545.1 ms，P95 670.99 ms。不外推手机真机/GPU 性能。

新材质：SwiftShader、1280×800、未调整原版画质预设；相同原生自由巡飞片段的真实 RAF 间隔（含同样 CDP 录屏），78 帧，中位 345.5 ms，P95 578.76 ms。不外推手机真机/GPU 性能。

玩家 G 进天体目录 → 点击精确岩带 → 默认表壳已显示 → G 展开实景控制 → 真实滑块固定机位 → 点击对照换真实网格 → G 关闭恢复/重开 → Esc 还焦点到画布，实按 W 接管位移 8.379。邻居 arr-desert 原生画面无本目标 HUD，再经天体导览回本带，默认模式和焦点恢复；按钮退出也还焦点至画布。录像记录连续多帧未拖动进度条的实际巡飞，不冒充 GPU 真机或协调员验收。

- [atlas-drift.html](frozen/atlas-drift.html) SHA-256 `9a2ee433727c85827a4875fa0baa0cd29639fd4b4be6f368c726c84dfd75418e`
- [explore/atlas-explore.html](frozen/explore/atlas-explore.html) SHA-256 `19cf618e8352eb6b08afc74fb43fa42ff4d7976f5a90c64d9d65e6aee57bad42`

[默认进入原图](frames/default-entry.png) · [重建与实测方法](../../REWORK.md)
