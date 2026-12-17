# 羽流冰火山卫星 · 原生飞行主景候选

此项是虚构的 Kepler-22 系冰月 `kep-gas-moon`，母体 `kep-gas`，唯一登记路线 `deep-approach:kep-gas-moon`。参考开发线 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088`；沿用槽 6 领单，原组件、原图和队列不改。旧观测组件的九张 JPG 不属于本次证据。下述节点检查不证明飞行实测已通过，须看同构建原始 PNG、操作报告和独立复跑。

## 原生变化与复跑路径

旧开发版 `src/explore/celestial-phenomena.js` 给所有带母体的冰月三股相同布局的简化冰泉。本次 [native.mjs](../../../src/celestial-observers/kep-gas-moon/native.mjs) 在原有 `item.mesh.userData.planetBody` 上挂载南极冰壳及单条弯曲源线，沿用游戏的深度缓冲、星光方向、自转和公转。无额外画布、静图或独立摄像机。进入时暂时关闭且只关闭本球的旧喷头，退出归还原状态。专用 `sampleOceanicaPose` 随真实冰月中心运动，改善通用航线后段使小卫星出框的问题。

1. 在探索版开普勒星系打开地标「羽流冰火山卫星（虚构）」的电影巡飞，再按 G 或点「开始实景观测」。宿主由 `src/explore/explore-app.js`、`src/explore/native-six-flight.js` 接入，机位由 `src/explore/cinematic-dives.js` 调用。检查初次为「冰壳静息」。
2. 定格，拖动「巡飞机位」至 32%，记录同机位南极及下方背景。点「切换实景对照」应出现「裂隙喷发」：冰壳着色器在地表裂隙加入近地散射，且主舞台增加 16,512 枚渲染采样粒子；小粒子扩散外飘、大粒子沿弧线回落，球体遮挡其后方冰粒。再次切换，喷流和微光应同时消失，原有冰脊仍在。比较时不裁图；可在报告中统计全幅中间偏下固定区域的差值，避开左下飞船和右上 HUD。查看 `data-renderer-state` 中 `particles`（绘制集合的顶点数，不等于可见粒子数）、`sourceGain`（材质参数）和 `plumeDraws`（真实绘制回调累计值，需等游戏刷新）。不以按钮文字或计数代替画面。
3. 10% 看球体全貌，46% 沿缝，58% 从斜侧看重叠的冰幕，70% 看月缘遮挡，82% 俯视折线，94% 回到斜光。滚动巡飞与定格须区分，不能只拍同一画面。G 关闭后再次打开检查默认复位；按 Esc 或「返回飞行并接管」后检查焦点、操纵和归路。转向同星系的 `kep-gas`、`kep-22b` 时不得保留本月控件或粒子。
4. 从项目根目录运行 `node --test tools/celestial-tests/kep-gas-moon/native.test.mjs`。节点测试检查入口拒绝、模式对应的绘制集合、深度和旋转绑定、资源恢复、三种比例各 101 个机位的冰月月心与喷口投影；不包含玩家入口实测。另按 `coordination/NATIVE_ACCEPTANCE.md` 运行 `node tools/celestial-native-proof.mjs <清单路径>` 和独立复验。

## 观测、推演与创作

- **观测**：[NASA 的 Kepler-22 b 档案](https://science.nasa.gov/exoplanet-catalog/kepler-22b/)与游戏冰月并非同一天体。[伽利略号的木卫二冰脊](https://science.nasa.gov/resource/ridges-and-fractures-on-europa/)和[卡西尼号拍到的土卫二背光羽流](https://science.nasa.gov/resource/high-phase-plumes/)只提供太阳系参照。
- **推演**：[JPL PIA19061](https://www.jpl.nasa.gov/images/pia19061-enceladus-curtains-comparing-data-and-simulation/) 表明折叠的喷发幕沿视线重叠可形成亮柱，真实土卫二仍需部分离散喷流解释。模型只检验前一种机制。相位增益采用经限幅的单瓣近似，亮度不能直接换算成喷发通量。
- **虚构**：赫利俄斯带环气态巨星、这颗卫星、南极曲线、冰壳颜色及几何、喷发节律与玩家控制均为游戏设计。屏幕上的粒子是模拟采样而非观测计数；没有用它推断 Kepler-22 有冰卫星或海洋。
