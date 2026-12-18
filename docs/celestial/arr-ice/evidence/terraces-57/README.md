# arr-ice｜默认近掠：冰脊断端错台与沟内薄碎冰

**原生 Explore 飞行主景，候选待独立复验。** [协调员对旧版的复评](https://github.com/neado/universe_remake/issues/57#issuecomment-7835308829) · [前一版原始证据](../overlap-57/README.md)。

[四档新旧原生图及近场标注](comparison/old-new.jpg) · [12 张原生全视口及图注](contact-sheet.jpg) · [不按 G 的完整默认飞越视频](flight/flight.mp4) · [逐图哈希、原件与路线](native-proof.json)。

保留原摄像机、短脊的端点和裂缝宽度。在一处突出的断端增加三片长短、错位和断边各异的实体冰板。薄碎冰沿有限域散入沟底，不是整坡提亮；不按 G 就可看到。G 的填霜仍更改实际原生主地表顶点、法线与材质。共享入口正式接线由协调员处理。

V3、V4 都在同一开发宿主和相同画质下重构。固定进度的旋转和视场一致，星体公转会造成绝对世界坐标略异；每组 A→B→A 的绝对相机一致。四个旧图不计入新冻结原图。

| 机位 | V3 裸露 / V4 裸露 / V4 填霜 | 断端区域旧新版 RGB MAE | 按键填霜同区 RGB MAE / 复原 |
|---|---|---:|---:|
| 8% | [V3](comparison/08-v3.png) · [V4 A](08-a.png) · [V4 B](08-b.png) | 33.26 | 14.31 / 0.00 |
| 32% | [V3](comparison/32-v3.png) · [V4 A](32-a.png) · [V4 B](32-b.png) | 33.70 | 24.36 / 0.00 |
| 59% | [V3](comparison/59-v3.png) · [V4 A](59-a.png) · [V4 B](59-b.png) | 28.96 | 39.71 / 0.00 |
| 86% | [V3](comparison/86-v3.png) · [V4 A](86-a.png) · [V4 B](86-b.png) | 31.16 | 19.20 / 0.00 |

86% 定格（实际 FOV 40°），上层挡住中层 30,171 条像素视线；中层挡住下层 18,661 条。碎冰在主地表前可见 4,625 像素。按主网格和每层真实/front-facing 三角面投影后计数，消除被原床遮挡处，双层相隔至少 0.012 游戏单位；非从纹理颜色推测。见 [屏幕坐标和深度数据](depth.json)、[原图对照区、相机与画质预设](comparison.json)。

未开 G 默认巡飞 58.16 秒、134 个连续帧，从选中目标至自然退出。另测实际 W 接管位移 2.364 游戏单位；关闭、G 重开复位、Esc/返回按钮焦点、arr-toxic 隔离和返回本目标均走通。[输入和读数](trial.json)。

同预设无录屏 SwiftShader 单趟帧时 V3→V4：中位 383.4→433.4ms，P95 466.6→483.4ms。这是共享云 CPU 的软件渲染数据，不代表实机 GPU 性能。

### 可复建交接

- 宿主 `e9065c9acda9ead102578dfc1c5ddb10e1f5b28631ca6e7c38e62f4b41c6bc34`；源码 `62bb6b1b9e53e8ba2e9818188726479336d321ef92002fa9cab645b49d3811d6`；冻结构建 `e1a7d2828513e247bfc9006c8867893faa458a14b7ffed3c424846c4d44c6124`。
- [atlas-drift.html](frozen/atlas-drift.html) SHA-256 `3b7be0d70a60242f9f6acad089c577ceb268475a17e9f9dd6188b8ece1dc8fe4`。
- [explore/atlas-explore.html](frozen/explore/atlas-explore.html) SHA-256 `442303876d6089ca656250823c10c276826d98668a1ca07ae85269bda5275418`。
- [限定目标的试接构建脚本](../../../../../tools/celestial-tests/arr-ice/terrace-build.sh)：在空目录以本源码构建，old 模式重建旧对照。实际两次独立冷构建逐字节匹配。正式登记 arr-ice defaultOnEntry、survey 和定格分支仍由协调员接入。
- 回放：目标目录下 rework-replay.mjs <含dist的构建> <输出> --terraces；default-overlap-film.mjs <含dist的构建> <输出> 记录默认整趟；terrace-depth.mjs trial.json 核前后遮挡。运行 `node tools/celestial-native-proof.mjs docs/celestial/arr-ice/evidence/terraces-57/native-proof.json` 后仍需在同一构建实际独立复评画质与原生功能。
- [NASA/JPL 木卫二交错冰脊](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/) 仅作形态类比。这颗虚构天体、错台尺度与相对地层关系不是观测重建；不模拟冰体破裂动力学或完整光散射。未测手机/硬件 GPU，未合入、未发布。

目检限制：近掠可分辨主体上覆、较长中层和底层；极近侧壁仍能看见简化的多边形折面。单趟软件帧时较慢，不能据此宣称性能持平。
