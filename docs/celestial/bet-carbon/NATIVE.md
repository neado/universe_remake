# 黑曜碳晶行星：飞行主景复验

本次补丁面向 `deep-approach:bet-carbon`。沿用 `betelgeuse-supergiant` 的原有登记和认领，不替换旧记录。开发基线为 [80f86a62](https://github.com/neado/universe_remake/commit/80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088)。过往独立观测组件的图像、交互记录都不属于这里的原生证明。

## 实际变化

进入原生飞行视角，对准黑曜碳晶行星。默认“石墨原色”下，斜射的蓝白反光沿暗色层片移动，炽金细脉在分叉处汇合。保持机位，切至“片层偏振”。金脉被压低，紫色和青色响应沿晶层的局部取向分开；两幅画面共用同一地形和球体。横向操纵星舰时，镜面亮斑和模拟偏振随视角改变，断层则留在行星的自转坐标中。

[原生材质](../../../src/celestial-observers/bet-carbon/native.mjs) 取代当前 `item.mesh.userData.planetBody` 的材质。它沿用 Explore 的主场景、太阳方向 `uLight`、深度、球网格、自转和飞行相机；不更改飞控、半径或碰撞。细密地形是片元法线扰动，不是改变轮廓的位移。纹理是由固定种子生成的噪声查找表，没有把旧图装进球面。控制改变着色器的 `uAnalyzer`；它选择不同的光照项和晶轴投影，不是给整屏换色。

## 接线及复跑要点

- 集成端在 Explore 同时核对当前系统、锁定 ID、进近状态和实际 `wonderMeshes` 项。把 `{body:item.mesh, radius:item.spec.radius, id:item.spec.id, systemId:scene.currentSystemId, route:'deep-approach:bet-carbon'}` 传给 `createNativeEffect`。仅给匹配目标挂载；取消、切换、离开时调用 `dispose()` 还原。重复挂载或 ID 不匹配时返回 `null`。
- 用正式玩家按键/按钮切换，不以测试 API 改模式。应先取得原色全视口，再在相同机位取偏振全视口，并测量同一片断层的像素变化，排除 HUD 和移动飞船。读取 `getReadout()` 的 `analyzer`、`lastDrawnMode` 和 `draws`：从 0 到 1 必须等到主场景实际提交该材质的绘制，不能只看选择状态。回切 0 作反向对照。绘制回调本身不证明最终像素可见。
- 另验移动/接管、退出返回、焦点与 G 重开默认态。同星系逐一切换 `bet-hotjup`、`bet-star`、`bet-belt`、`bet-icegiant`、`bet-outpost`、`bet-comet`，确认没有沿用本材质或残留控制。
- `node --test tools/celestial-tests/bet-carbon/native.test.mjs` 只验证目录、材质、状态同步、资源清理与重入，不是游戏验收。原生证明以[新验收规范](../../../coordination/NATIVE_ACCEPTANCE.md)规定的冻结源码、双产物、测试报告、全视口 PNG、图注汇总板、`native-proof.json` 和协调员独立复跑为准。缺任一项仍待验收。

## 科学边界

- **观测**：[NASA/Hubble](https://science.nasa.gov/missions/hubble/hubble-sees-red-supergiant-star-betelgeuse-slowly-recovering-after-blowing-its-top/) 记录的是真实参宿四及其变暗、物质抛射等现象，不是这颗行星的照片或偏振资料。
- **推演**：[Kuchner 与 Seager](https://arxiv.org/abs/astro-ph/0504214) 讨论富碳行星假说；[Hakim 等](https://arxiv.org/abs/1909.07255) 研究石墨外壳对热演化的影响。两者都不能证明游戏中的地表形态与成分。
- **虚构**：此处的行星、金脉与蓝色探照、地形、金刚石地幔均为设定。把局部轴投影到视平面后，用 `sin²(2θ)` 与互补量分配青紫伪彩，是借用交叉偏振角响应的演示；没有求解不透明石墨的实际光学常数或辐射传输，不能据此鉴定化学成分、温度或内部结构。
