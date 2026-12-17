# 炽沙熔岩内星 · 飞行主景候选

**范围：** `arrakis-dune` / `arr-lava`，唯一登记路线 `deep-approach:arr-lava`。以开发提交 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088` 的可玩场景为基础，沿原槽 3 认领，不修改队列或既有验收。旧 [候选热像仪](README.md) 的单独画布、JPEG 以及旧基线都**不是**这次的原生证据。本文件是实现与复跑说明，不是验收结论。

## 玩家操作改变了什么

在探索版的正式飞行主景，由宿主将该目标 `item.mesh` 和 `item.spec.radius` 交给 [native.mjs](../../../src/celestial-observers/arr-lava/native.mjs) 的 `createNativeEffect({body,id,radius,systemId,route})`。只接受上述三个精确标识。宿主桥接负责玩家输入、目标变换与返回；不要从控制台直接调用 `toggle()` 代替玩家操作。

- 挂载时，不创建独立相机、画布或渲染器。球体主网格是 `src/explore/explore-scene.js` 的 `#buildPhysicalPlanet` 所创建的 `item.mesh.userData.planetBody`。新地壳作为其子网格 `arr-lava:thermal-relief` 随原天体旋转，使用原生相机、遮挡深度和宿主随公转更新的 `uLight`。原行星、粒子和子对象保持不动，退出只释放新增的几何、噪声纹理及材质。
- 默认模式 0：凝壳与熔池。挠曲断陷带、次级裂隙、隆高的冷却壳和低位熔池共用球面坐标。地形由 CPU 写入 32,625 个实际顶点；片元细化熔池中的冷筏、狭缝、浅滩边缘和局部坡面高光。热源与日照分离。
- 模式 1：同一主景的 2 μm 假彩色热对照。通过玩家可见切换控件让现有材质 `uMode` 从 0 变为 1、`uGain` 从 1 变为 1.32。着色器不再用原色近似自发光，而按同一温度场计算黑体谱辐亮度比，拉伸后映射为深蓝、青、橘黄。二者使用同一片真实地形；没有更换背景、相机或成图。再次切换复原。
- 证据应在同机位、同一片地表分别取两次全视口 PNG，排除 HUD，量化同一主景关注区像素差。旁证可用 `getReadout()` 对照已挂载材质的 `mode`、`heatGain`、`draws` 和 `drawnMode`。后两项只在该网格的原材质绘制回调更新。切换后须等 `draws` 递增且 `drawnMode` 对应新模式；只切换状态值不算通过。顶点数量、`peakK`、`hotFraction` 是网格静态量，不能当成切换效果。
- 退出后检查焦点、原飞行路径及接管，按 G 重开检查默认模式。再飞近同星系 `arr-desert` 或 `arr-moon`，确认无本目标控件、网格及按键残留。保留前后对照、飞行移动/接管、重开、退出和邻居的真实记录；构建、图注、原图和哈希以独立证据清单为准。

## 物理边界

1. **观测类比。** [NASA/JPL：木卫一 Chors Patera，Juno/JIRAM](https://www.jpl.nasa.gov/images/pia26371-juno-captures-lava-lake-chors-patera-on-io/) 的 4.5–5 μm 红外资料显示高亮环缘。较冷覆盖壳与暴露的高温熔岩是研究人员的解释。游戏没有使用该图像作为贴图，也没有把它当作这颗虚构行星的观测。
2. **推演。** 原热像仪的三维扰动、凝壳/熔池和单波长相对辐射模型改为适合自由飞行的固定球面地形。2 μm 模式用 `Bλ(T)/Bλ(2500 K) = [exp(7193.884/2500)-1]/[exp(7193.884/T)-1]`，再取 0.47 次幂调节暗部；不模拟实际红外相机响应、大气透过率或光谱反演。默认显示的暖色与高光是美术近似。
3. **虚构。** 星系、行星、地形、热场、潮沟宽度、位移高度以及 2 μm 观测设定来自游戏。片元按局部细节将模型温度限制到 460–2500 K；`peakK` 是**顶点底温峰值**，`hotFraction` 是**底温 ≥1750 K** 的球面面积近似（按纬度余弦加权，不重复经度缝）。它们不是实际测温或探测器反演结果。

## 局部复验与验收边界

```sh
node --test tools/celestial-tests/arr-lava/native.test.mjs
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 3 --id arr-lava
node tools/celestial-native-proof.mjs <本目标独立目录>/native-proof.json
```

对象测试检查错目标拒绝、实际几何起伏、材质变量、隐显、卸载和复位。它们不启动完整游戏，不能替代原版 guard、同一冻结构建的玩家路径实测、8–16 张原生全视口 PNG、带图注汇总图、双产物哈希与协调员复跑。未具备这些材料前按候选处理。
