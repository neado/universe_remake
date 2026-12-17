# 阿拉基斯大峡谷星：从天然色读取地形

**交付范围：Explore 飞行主景，不是仪器窗口。** 玩家从阿拉基斯星系 G 导览里点击「阿拉基斯大峡谷星」名称，抵近后按 G。着色与位移都发生在原飞行 WebGL 场景中的行星坐标系里；原星环、卫星、星舰和相机仍由游戏控制。普通名称与右侧「跃迁」是不同操作；后者是导航操作，不是观测开关。按「切换实景对照」可以从天然色切到每 500 米一线的模拟地形测高图，仍在同一球面。定格、巡飞机位、G 关闭、Esc 或「返回飞行并接管」都由正式游戏处理。

## 这不是给行星贴一张图

[高度场](../../../src/celestial-observers/arr-desert/topography.mjs) 用分岔谷槽和多级台阶生成同一连续表面。主谷在相邻长经度间连续连接，支槽宽度与曲率不同，两极平滑收敛。台地叠加受风向控制的蚀脊；两极是目录设定的白色残盖。[飞行实现](../../../src/celestial-observers/arr-desert/native.mjs) 为 257 × 161 个顶点写入隆起半径、真实几何法线和模拟高程，天然色根据崖壁、床层、蚀脊和极区绘制。测高模式读取同一顶点高程并插值到像素，没有改变球体、比例尺或参数；线纹随地形弯曲，不是等间距屏幕扫描线。关闭后移除且释放新增几何与材质，不改邻居的状态。

## 哪些是观测，哪些是推演

- **真实参考**：[NASA MRO 拍到的 Coprates Chasma 层状沉积](https://science.nasa.gov/photojournal/layered-sediments-in-valles-marineris/)，以及 [NASA Mars Odyssey 在 Candor Chasma 拍到的风蚀地形](https://science.nasa.gov/photojournal/layered-deposits-in-western-candor-chasma/)。它们仅启发床层与蚀脊的形态，没有移植其纹理或高程。[NASA Mars Global Surveyor 科学仪器](https://science.nasa.gov/mission/mars-global-surveyor/science-instruments/)介绍 MOLA 的真实激光测高。
- **模型**：这里不是激光回波模拟器。渲染读取程序网格的高程，而非从光照推算。假定半径 2700 km，绘制时对高差作 18 倍夸张，使巡飞距离下能看清阶壁；标签中的 km 仍是模型高差而非显示长度。天然色是解释性配色；等高线按模型基准面每 500 m 绘制，抗锯齿会抑制低分辨率下无法分辨的密集线。
- **虚构**：阿拉基斯大峡谷星、峡谷走向、蚀脊、极盖范围、各高程值和色调都是游戏设计；没有该星真实遥测。不因猜测河流、液态水或物质组成而给岩层定性。

## 协调员接线

目标代码、测试、文档仅在本天体三个目录。共享文件没有直接提交改动。请审阅 [两行注册补丁](evidence/attach-native.patch)：在 `src/explore/native-six-flight.js` 导入 `createNativeEffect`，仅在 `arrakis-dune / deep-approach:arr-desert` 登记。不要注册成望远镜 / 仪器，也不要修改 `arr-lava`、卫星或全局材质。[冻结产物与原生证据](evidence/README.md)。协调员合入开发线并独立按同一构建复跑前，状态为**待接线、待验收**；本候选不会推开发线、覆盖队列或自行解锁。
