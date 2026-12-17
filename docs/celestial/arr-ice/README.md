# 远轨冰原结晶星 · 双脊冻裂带
**飞行主景候选**，只用于 `arrakis-dune / deep-approach:arr-ice`。点击原生探索航图中的「远轨冰原结晶星」，在巡飞中按 G，再按「切换实景对照」。裸露暗沟和浅色双脊保持同一地貌；对照模式让低洼处积霜、填高谷底并改变散射与高光。不是交替两幅图片，也不是弹窗。

- [真实天体观察](https://science.nasa.gov/science-research/3d-view-of-double-ridges-on-europa/)：NASA/JPL Galileo 拍摄的木卫二地表可见平行脊及其间凹槽，脊坡和沟底亮度不同。纯冰和夹杂盐类等成分是解释，不是由可见光图像直接测得的化学组成。
- **设计模型：** 三组弯折裂隙沿球面相交，两侧高程峰和低谷共用同一连续场，霜优先填低处。积霜为两种假设情景，不是模拟实时气象，也不代表木卫二的形成机制。颜色与地形垂直比例为游戏夸张；读出单位为游戏距离，不是米。
- **虚构：** 这颗行星、星系、现场调查和具体参数均为虚构。无参考图被用作游戏截图或贴图。
- **代码：** [主世界网格与着色](../../../src/celestial-observers/arr-ice/native.mjs)，绑定真实母网格和恒星光向；切换重写顶点、法线缓冲和材质参数。退回后移除该网格并释放 GPU 资源。错目标、错星系、错入口均拒绝安装。
- **待接线：** 在正式 Explore 的 `src/explore/native-six-flight.js` 导入该模块的 `createNativeEffect`，登记 `['arr-ice',['arrakis-dune',factory,'冰原双脊霜盖对照',null]]`。既有 HUD 和返回逻辑无需更改。[精确注册补丁逻辑](../../../tools/celestial-tests/arr-ice/wire-local.mjs)。本候选不写共享文件；[独立冻结脚本](../../../tools/celestial-tests/arr-ice/build-candidate.mjs) 对官方构建使用同一注册注入，只生成独立、真实可玩的 Atlas 与 Explore 正式产物。开发线正式接入及协调员独立同构建复跑未完成；不能认定已上线。

[原生 Explore 全视口实拍、差值与同构建复验步骤](evidence/native/README.md)（开发线接线与独立复跑仍待协调员）。
