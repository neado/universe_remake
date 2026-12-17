# 猎户冰巨星：选中即见风暴

**原生游戏飞行主景，隔离接线实测；待协调员独立复跑与正式合入。** 本次改变的是主景的默认生命周期，而非再造风暴或重贴截图。

[4 组冷入场旧／新对照](comparison/default-entry-old-new.jpg) · [连续默认近掠](flight.mp4) · [14 张原生实拍](contact-sheet.jpg) · [路线报告](route-report.json) · [校验清单](native-proof.json)

![新版游戏实拍](contact-sheet.jpg)

## 正常玩到这个效果

1. 从[冻结 Explore](products/explore/atlas-explore.html)以 `?system=ancient-gate` 进入古代星门。按 G 打开天体指南，点「深蓝带环冰巨星」，**不必再按 G**。正常巡飞已经看得见暗涡眼墙、两纬度的暖云与冷色云丝、外沿高薄云和压暗的环；不会回到高亮环和自动白涡旋。
2. 再按 G 才打开对照，定格后按「切换实景对照」。北纬35°云迹在 +16 h 漂移 +20°，南纬15°漂移 −13.6°，相差 33.6°。G 收起后，深层与 1.017 R 高云着色器回到 0 h，保留同一原生球面材质及云壳。重开仍是 0 h。
3. Esc 结束巡飞恢复原材质和游戏画布焦点；W 实测移动 12.265 个游戏单位。飞到同系统邻居 ori-ice，检查原壳已卸载，无此目标路线、读数或云系。

## 从正常入场连续飞过

原生录像 11.2 秒，共 112 个连续全视口，采样船迹长 251.008 游戏单位。期间不打开对照、设置相机、插帧、剪辑或跳转。使用同一无头软件渲染环境的模拟时钟，每 100 ms 采一帧，以 10 fps 编码；不表示硬件帧率。

固定 1600 × 900、DPR 1、曝光、起始时钟和种子。取旧版不按二次 G 的同机位作基线；世界相机位置 XYZ、四元数、FOV 与船位实测一致。对照区和矩形坐标见[逐图报告](route-report.json)，避开 HUD 和飞船。

| 巡飞样本 | 新旧同区 RGB 平均绝对差 /255 | 最大相机量差 |
|---:|---:|---:|
| 15 | 53.624 | 0 |
| 45 | 59.746 | 0 |
| 75 | 75.502 | 0 |
| 105 | 54.933 | 0 |

| 机位 / 对照云域 | 0→16 h RGB 平均差 /255 | 复位差 /255 |
|---|---:|---:|
| 8% · north-west eye wall | 35.945 | 0.000 |
| 8% · near-equatorial stream | 19.693 | 0.000 |
| 15% · north-eye mixed wall | 43.471 | 0.000 |
| 15% · southern flow | 10.680 | 0.000 |
| 25% · near-side cloud streak | 29.950 | 0.000 |
| 37% · limb shear streamer | 30.758 | 0.000 |

## 新版全视口原图

1. [首次选中冰巨星 · 对照尚未打开](frames/cold.png)
2. [默认巡飞：近侧云层](frames/cold-15.png)
3. [默认巡飞：云带与星环](frames/cold-45.png)
4. [默认巡飞：掠光云丝](frames/cold-75.png)
5. [默认巡飞：离开近掠弧段](frames/cold-105.png)
6. [8% 全盘风暴 · 0 h](frames/8-a.png)
7. [8% 全盘风暴 · +16 h](frames/8-b.png)
8. [15% 中距眼墙 · 0 h](frames/15-a.png)
9. [15% 中距眼墙 · +16 h](frames/15-b.png)
10. [25% 近掠云带 · 0 h](frames/25-a.png)
11. [25% 近掠云带 · +16 h](frames/25-b.png)
12. [37% 侧光晨昏线 · 0 h](frames/37-a.png)
13. [37% 侧光晨昏线 · +16 h](frames/37-b.png)
14. [G 关闭对照 · 基准 0 h 主景保留](frames/closed.png)

## 源码、冻结与接线

源码 `5ccd10b41e37b7d887ab47bbc123e85f86b4a1e6738f6088ea2a6d9bf2dfe3f5`；开发基线 `4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`；构建指纹 `478f38aa2aefc364e56e53d304d2dd588458701b09fbdb21635174bc3c022b4a`。
- [atlas-drift.html](products/atlas-drift.html)：`09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`
- [explore/atlas-explore.html](products/explore/atlas-explore.html)：`1f9e5e302b4f39ace1876b94dd9d09d9c5e92c3ce78885644568bcf48894db92`

- [协调接线补丁](wiring.patch)：仅为本 ID 登记第五参数 `{defaultOnEntry:true}`；真实路线进入时 mount，G 关闭时调用目标的 `resetDefault()`，只在离开路线时 dispose。其它目标未选择该选项即保持旧行为；各候选通用宿主修改只集成一遍，不依次叠加。
- [隔离冻结源码 bundle](replay-source.bundle) 以同一开发基线为先决条件。独立工作树 fetch bundle 的 `refs/heads/slot5-entry-v3-frozen`，核对提交，运行 `node build-html.mjs && node tools/build-explore.mjs`，对核双摘要。
- 测试：`node --test tools/celestial-tests/ori-icegiant/native.test.mjs`。提供 ATLAS_CHROMIUM、ATLAS_BROWSER_DEPS、中英 Fontconfig，运行 `node tools/celestial-tests/ori-icegiant/replay-entry.mjs <冻结产品目录> <新输出> new`；使用[上版 V2 产品](../art-v2/native-proof.json) 和另一个输出目录、参数 old 重算冷入场参照。官方清单：`node tools/celestial-native-proof.mjs docs/celestial/ori-icegiant/evidence/entry-v3/native-proof.json`。
- [NASA/Hubble 海王星暗涡亮云](https://science.nasa.gov/asset/hubble/rotation-of-neptune/)仅是有实测基础的形态类比。本目标及设定均为虚构；两纬向差速为简化理论模型，非该天体的实测风速。未测移动真机、硬件性能或全游戏回归。
