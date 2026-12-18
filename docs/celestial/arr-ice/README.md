# 远轨冰原结晶星 · 主断裂与错断冰脊

**当前：[#57 短冰脊二次返工、原生全图与连续回放](evidence/overlap-57/README.md)**。旧连续脊仅作历史基准；本版保留可逆霜层，已在隔离原生构建中验证，仍待协调员独立同构建验收。

**#57 返工候选，原生 Explore 飞行主景。** 正常在阿拉基斯星图选择「远轨冰原结晶星」后即可看到新地表；G 仅打开控制，切换在同一处给沟底填霜。退出或换星还原原有状态。不是观测仪、组件或换整球贴图。

- [新版原生图、三段以上旧新对照、连续巡飞和性能记录](evidence/rework-57/README.md)。原观测与画质分开验收，协调员需独立复验。
- **参考观察：** [NASA/JPL/ASU：木卫二多组交错的脊与断裂](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/)。只借用可见的形态层次，未复制照片、确认为同一物质或主张观测过这颗游戏行星。
- **推演 / 虚构：** 不同长度的断裂、侧向错移和后期主断裂造成的中断均为程序设计，积霜是可逆假设情景；没有把虚构世界的年代、冰成分、亮度或霜深解释为物理实测。
- [地形函数](../../../src/celestial-observers/arr-ice/terrain.mjs) / [实际网格和材质](../../../src/celestial-observers/arr-ice/native.mjs) / [巡飞机位](../../../src/celestial-observers/arr-ice/survey.mjs)。形体不同导致迎光、背光侧亮度不同，并使用沟底近似环境遮蔽；不是实测光度，也不声称做了完整投影阴影追踪。
- **交协调员的精确接线**见[独立冷构建脚本](../../../tools/celestial-tests/arr-ice/rework-build.sh)。在最新基线的现有注册表设 `defaultOnEntry:true`，为该 ID 选择新的巡飞机位，并仅对该 ID 的定格用真实场景重绘、设置机位朝上与立即定位。开发 / main 和共享源码均未改，这里的安装发生在私有临时构建副本内。
- [上一版原生证据和冻结产物](evidence/native/README.md) 完整保留；上一版功能通过不等于本轮画质通过。
