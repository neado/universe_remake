# 沙海冰彗星 V3｜从核面喷口到开口尘锋

**实际 Explore 飞行主景；候选待协调员独立重放和画质复评。** [原评审](https://github.com/neado/universe_remake/issues/57#issuecomment-7839276825) · [五档同机位新旧对照](old-new.png) · [玩家时相开关对照图](contact-sheet.png) · [11 张原生全视口与双产品清单](native-proof.json) · [新版默认完整巡飞](flight.webm) / [旧版同路线巡飞](old-control/default.webm)。

## 已写入的渲染

正常进入虚构 Arrakis 系统，从 G 导览选择沙海冰彗，无须打开观测面板就能看到：
- 彗核原来沿整颗连续的等宽亮纹，改成局部错开的层理与阴影。克隆原核网格，在实际顶点上加入有限域台阶、三处凹地，随原核自转。核面噪声用于断续矿质/冰色，不是实测成分。
- 三个不规则源点取自射线与**实际三角面**的交点。喷流起点随核的矩阵运动，在末端接到对应的内锋弧段；不是从核中心的同一点画两只圆锥。
- 保留开放的双锋和 A→B 自相似膨胀。替换的离子细股沿当下背日方向逐渐衰减，尘尾较宽，粒子沿不对称弯曲轨迹展开。现在 V3 不再绘制原宿主圆锥，但保留它的当帧背日方向；退出后恢复原状。与 V2 的核、尾深度的区别可以在三维源码和实拍里复核，未改摄影机、曝光或全局画质。

**证据边界：** 这是游戏虚构的喷口、时相与尾流模型，不是彗星实测影像或流体仿真。17P/Holmes 的观测只用作爆发前后形态类比，[科学边界](../../README.md)。真实 GPU、手机、触控未测。星场中漂浮的小行星仍是宿主内容。

## 同机位对照，先区分改设计和玩家操作

两版均在宿主 `07e7a9cb1eaa8832cb37e6a942a28f68db2360afb0d38184bab283ea14be98c5`，V2 对照重建源码取 `1e894620fa3a58e521d92e04dba7a9023b0fc17d489aa213f654c99566f30a43`，V3 源码见下。两版的原轨迹相同，质量 perf、视口 1200×760、FOV 40°，原始显示曝光没有改动。菜单内定格比较时，两版均通过内置时间倍率把公转暂停，五个机位的新旧位置/旋转/FOV 均有逐分量记录。[旧机位/性能](old-control/camera-perf.json) · [V3 玩家输入及机位](readouts.json)。默认连续视频另从正常公转、未开过观测面板的实飞录制；按相同比例的定格图比较设计，不按两次云机的墙钟时间逐帧配对。

**设计改动（V2 A → V3 A）：** 在 52% 同一机位、同一曝光的 [V2 原图](old-control/52-a.png) 和 [V3 原图](frames/52-a.png) 中取相同像素区。下表为显示 RGB 编码平均绝对差（0–255），不是辐射功率。

| 测量对象 | 左上/右下像素 | RGB MAE | 任一通道变化 ≥8 的像素 |
|---|---|---:|---:|
| 彗核内部 | [638, 362, 699, 403] | 39.15 | 2,501 |
| 通向内锋的核面喷流 | [544, 310, 631, 398] | 49.92 | 7,064 |
| 尾流内侧结构 | [315, 133, 478, 231] | 49.49 | 14,498 |
| 远端双尾分离区 | [207, 65, 348, 160] | 23.67 | 7,704 |

**玩家操作（V3 A→B→A）：** G 打开真实观测面板，定格巡飞机位，点对照按钮。相机不动；外锋名义尺度 11.825→20.339→11.825 游戏单位；柱密度系数 1.210→0.409→1.210。实际绘制时三处根像素坐标 A/B 不变，内锋目标的投影移动分别为 75.33, 61.95, 104.45 像素，回切恢复。[从实际 WebGL 绘制读取的 uniform 及屏幕投影](vent-geometry.json)。同一固定区域 `x,y,w,h=[400, 190, 190, 308]`：

| 巡飞机位 | 全视口原图 | 切换 RGB MAE | 复原 RGB MAE |
|---|---|---:|---:|
| 10% | [A](frames/10-a.png) / [B](frames/10-b.png) | 42.567 | 0.000 |
| 31% | [A](frames/31-a.png) / [B](frames/31-b.png) | 44.044 | 0.000 |
| 52% | [A](frames/52-a.png) / [B](frames/52-b.png) | 41.411 | 0.000 |
| 72% | [A](frames/72-a.png) / [B](frames/72-b.png) | 16.801 | 0.000 |
| 88% | [A](frames/88-a.png) / [B](frames/88-b.png) | 8.213 | 0.000 |

## 路线、性能和交接

- 默认路线 `deep-approach:arr-comet` 从普通导览选中到自然退出，中途不按 G、不拖动。V3 录制 31.69 秒（68 张离屏真实采样帧、134 个连续轨迹样点），V2 录制 28.81 秒（68 帧、134 样点）。[原生录像 V3](flight.webm) / [V2](old-control/default.webm)。未做插帧，播放节奏来自实际帧时戳。
- 另测 B 关闭恢复 A、G 重开/焦点、Esc 和屏幕返回按钮退出、邻星 arr-gas 隔离后返回。退出后用真实 W 接管，速度模长 0.000→22.300 游戏速度单位。[输入、焦点与回归原表](report.json)。固定视口原图可见中英文字，字体实际渲染见报告。
- 同机位同预设、无录屏 29 个连续帧间隔（SwiftShader）V2 中位/P95 200.00/216.70 ms → V3 216.70/233.30 ms。单趟软件渲染，不作实机性能结论。
- 源码 `5319b12188d6f7bcc3e78f5b1cede196cbf1a975916dc28602662e6f026ad567`；构建 `4358bbbd37561b6e80d0bc946b1c2e8a89a509e77bd39dd1ccff66f0c2e9b4e3`。同源码两次冷构建字节一致。[Atlas](products/atlas-drift.html) SHA-256 `ce8fd0af02b90ae76863873f0c8320c3556f781e67b5a43bb7cfe7a4df1ee9ea`；[Explore](products/explore/atlas-explore.html) SHA-256 `1fddfbbb11c68b9570ee1f405977d6b16258b4ad86060b5b989bcf8dcc7c3e44`。
- 制作方目标测试、原版 guard 与 native-proof 文件门禁已过。共享入口暂在隔离的正式游戏构建接线，开发线集成、同哈希独立画质/功能验收与合后复跑仍属协调员；未合入、未部署、未放槽。复用 [V2 接线工具](../../../../../tools/celestial-tests/arr-comet/wire-v2.mjs)；在本宿主对 `src/explore/native-six-flight.js` 加 defaultOnEntry 注册，对 `src/explore/cinematic-dives.js` 加仅本目标的镜头分派。候选并未改共享文件。

复跑（从候选仓库根，在隔离空目录构建，浏览器参数沿用原 V2 说明）：
```sh
t=tools/celestial-tests/arr-comet
bash "$t/freeze-v3.sh" "$RUN/new" current
bash "$t/freeze-v3.sh" "$RUN/old" legacy-matched
node --test "$t/"*.test.mjs
node tools/celestial-native-proof.mjs docs/celestial/arr-comet/evidence/vents-57/native-proof.json
python "$t/check-v3.py" docs/celestial/arr-comet/evidence/vents-57
```

[近景三处喷口与内锋的实际投影位置（原图标注，非额外原图）](vent-map.jpg)。近核某些致密尘带仍有可见颗粒，尾部并非连续气体光输运。
