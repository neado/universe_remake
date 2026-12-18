# 红巨星抛射尘岩带：碎岩的剖面与粒径分选

**原生游戏实拍 · Explore 飞行主景 · 候选隔离接线，未计协调员独立复验。** 普通玩家从参宿四导览点选天体，第一次飞近就可见主岩、剥落片和薄尘幕。不需第二次 G。切换改变主渲染器内真实空间顶点，不是读取科学仪器或更换图片。

[全视口汇总图](contact-sheet.jpg) · [连续不按 G 的整段飞行](cold-flythrough.mp4) · [同机位像素和顶点变化](report/measurements.json) · [路线原始键鼠记录](report/replay.json) · [原版核验清单](native-proof.json)

同年龄、密度和光压效率模型：40 → 10 → 40 μm，末端漂移 18 → 72 → 18 展示单位；同一尘带网格的末端 x 为 54.63 → 108.63 → 54.63。固定 [585, 248, 854, 383] 区域，A/B 共 9,594/36,315 像素变化超过 8，平均 13.05757 /255；A/A 恢复平均 0.0 /255。原生返回、关闭、重开、焦点、邻体和 W 接管均按键鼠重测；W 位移 16.204。连续片段 210 帧，实际采样累计位移 178.522，软件渲染速度不是设备性能测试。

守恒对照：不在尘幕上的岩面 [354, 329, 504, 407]，切换前后平均差 0.0 /255。航道内 28 块原有碎岩沿用原实例位置、旋转和尺度重新着色，其余保留原始远景；离场恢复原表。中文导览和面板在全视口原图中可辨。

1. [未开对照：近景断裂岩体、剥落碎砾与局部尘幕](frames/00-default.png)
2. [迎光侧：粗粒尘脊与宏观断裂面](frames/01-inbound.png)
3. [碎片簇前缘：裸露富硅断面、外侧剥落砾](frames/02-folds.png)
4. [同机位 A：40 μm 匀龄粒子，辐射漂移 18 u](frames/03-narrow.png)
5. [同机位 B：10 μm 匀龄粒子，辐射漂移 72 u](frames/04-wide.png)
6. [视线越过主岩：碎屑粒径分布与重叠界线](frames/05-nucleus.png)
7. [尘幕侧视：细粒被推离破裂源](frames/06-sunward.png)
8. [掠过主岩侧缘：三级碎砾及尘纹透视](frames/07-oblique.png)
9. [离场侧逆光：粗粒流束更靠近源头](frames/08-outbound.png)
10. [关闭对照后继续飞行：默认粗尘扇和砾岩保留](frames/09-closed.png)

## 源和冻结产物
开发基线 dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0；[候选源码](https://github.com/neado/universe_remake/commit/fa5984dbf84733c90bbb64bd45df6d0d600111449361effe6cf59840fd1173e1) 与[目标内接线补丁](../integration.patch)。只注册 deep-approach:bet-belt；没有另一个可验收的 atlas-orbit 或望远镜入口。
- [atlas-drift.html](build/atlas-drift.html)：`09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`
- [explore/atlas-explore.html](build/explore/atlas-explore.html)：`f93fb339c6bddc328f6a24d06552e38ac9cc282c8916c924d657fb55e30888c4`

协调员在该候选的独立工作树应用目标目录内的 integration.patch，再用原版 build-html.mjs 与 tools/build-explore.mjs 构建。运行 tools/celestial-tests/bet-belt/native.test.mjs、replay.mjs 和 cold-flight.mjs，最后运行 node tools/celestial-native-proof.mjs docs/celestial/bet-belt/evidence/native-proof.json。未测：生产合线、物理 GPU 帧率、移动真机、全游戏回归。科学模型与虚构边界见[说明](../README.md)。
