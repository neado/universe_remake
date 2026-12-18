# arr-ice｜默认近掠：冰脊错台与冰床的接触过渡

**原生 Explore 飞行主景，候选待独立复验。** [协调员对旧版的复评](https://github.com/neado/universe_remake/issues/57#issuecomment-7836577775) · [前一版原始证据](../terraces-57/README.md)。

[四档新旧原生图及近场标注](comparison/old-new.jpg) · [12 张原生全视口及图注](contact-sheet.jpg) · [不按 G 的完整默认飞越视频](flight/flight.mp4) · [逐图哈希、原件与路线](native-proof.json)。

保留 V4 的巡飞轨迹、真实三层板片和锋利自由边。板片和冰床共用同一原生材质、纹理坐标与霜态；按底床三角形采样法线，随露出高度渐变。受限接触暗化沿实际轮廓，两处边缘有少量同材质碎冰。G 的填霜仍更改实际原生主地表顶点、法线与材质。共享入口正式接线由协调员处理。

V4、V5 都在同一开发宿主和相同画质下重构。固定进度的旋转和视场一致，星体公转会造成绝对世界坐标略异；每组 A→B→A 的绝对相机一致。四个旧图不计入新冻结原图。

| 机位 | V4 裸露 / V5 裸露 / V5 填霜 | 断端区域旧新版 RGB MAE | 按键填霜同区 RGB MAE / 复原 |
|---|---|---:|---:|
| 8% | [V4](comparison/08-v4.png) · [V5 A](08-a.png) · [V5 B](08-b.png) | 20.24 | 14.32 / 0.00 |
| 32% | [V4](comparison/32-v4.png) · [V5 A](32-a.png) · [V5 B](32-b.png) | 19.55 | 24.36 / 0.00 |
| 59% | [V4](comparison/59-v4.png) · [V5 A](59-a.png) · [V5 B](59-b.png) | 18.72 | 39.71 / 0.00 |
| 86% | [V4](comparison/86-v4.png) · [V5 A](86-a.png) · [V5 B](86-b.png) | 20.22 | 18.90 / 0.00 |

86% 定格（实际 FOV 40°），上层挡住中层 30,171 条像素视线；中层挡住下层 18,661 条。碎冰在主地表前可见 5,266 像素。按主网格和每层真实/front-facing 三角面投影后计数，消除被原床遮挡处，双层相隔至少 0.012 游戏单位；非从纹理颜色推测。见 [屏幕坐标和深度数据](depth.json)、[原图对照区、相机与画质预设](comparison.json)。

未开 G 默认巡飞 59.40 秒、134 个连续帧，从选中目标至自然退出。另测实际 W 接管位移 2.057 游戏单位；关闭、G 重开复位、Esc/返回按钮焦点、arr-toxic 隔离和返回本目标均走通。[输入和读数](trial.json)。

同预设无录屏 SwiftShader 单趟帧时 V4→V5：中位 383.3→400.0ms，P95 450.0→480.8ms。这是共享云 CPU 的软件渲染数据，不代表实机 GPU 性能。

### 可复建交接

- 宿主 `08f7e4d6abbb940791de9918ec9b167d4281fa9134572dcd223a593295a1f98f`；源码 `924b0d1de1a81a6f6a467593b2e3a0e91a40d68500b8485120fdcc0fcb54a5b0`；冻结构建 `0169ee0b850c3cb3d3d910d7d021998a22f31979f3552aa7922795502f7c4438`。
- [atlas-drift.html](frozen/atlas-drift.html) SHA-256 `9256d02afaa2ab55af771c818f38d0cb86b005c7db849fb64b37556a494fc8bc`。
- [explore/atlas-explore.html](frozen/explore/atlas-explore.html) SHA-256 `ea3db54b2ef7713383d6d880258e1f5d548ad61c483a62d4f39987bd585c13d0`。
- [限定目标的试接构建脚本](../../../../../tools/celestial-tests/arr-ice/icebed-build.sh)：在空目录以本源码构建，old 模式重建旧对照。实际两次独立冷构建逐字节匹配。正式登记 arr-ice defaultOnEntry、survey 和定格分支仍由协调员接入。
- 回放：目标目录下 rework-replay.mjs <含dist的构建> <输出> --terraces；default-overlap-film.mjs <含dist的构建> <输出> 记录默认整趟；terrace-depth.mjs trial.json 核前后遮挡。运行 `node tools/celestial-native-proof.mjs docs/celestial/arr-ice/evidence/icebed-57/native-proof.json` 后仍需在同一构建实际独立复评画质与原生功能。
- [NASA/JPL 木卫二交错冰脊](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/) 仅作形态类比。这颗虚构天体、错台尺度与相对地层关系不是观测重建；不模拟冰体破裂动力学或完整光散射。未测手机/硬件 GPU，未合入、未发布。

### 接触颜色实测（不等于画质签收）

以同一近掠机位的真实可见三角面深度选择板根：板面与底床沿同条视线相距不超过 0.16 游戏单位，距相邻裸床像素 3 px；排除 HUD、碎冰和远悬边。固定坐标对，直接读 V4／V5 裸露原图的平均跨缝绝对 RGB 差值（0–255），不按颜色选样。原始坐标在 comparison/contact-59.json、contact-86.json。
- 59%：1,640 对，86.84 → 6.48。
- 86%：1,862 对，84.29 → 6.64。

这是局部接触暗化近似，不是全局动态投影。保留自由边局部棱面；未做真机或合后验收。

86% 机位两处新增边缘碎冰分别有 467、174 个可见像素（不含原碎冰）。贴根材质在连续近掠不再出现 V4 大块冷灰拼边，但掠过自由顶缘时仍可见少数轮廓折角。该项是局部画质改善，不是全球冰原重制。制作者已跑 6 项测试、原 guard、原版 native-proof，并从原始视口重算四组干预与复位。软件渲染此次单趟略慢，不宣称性能持平。
