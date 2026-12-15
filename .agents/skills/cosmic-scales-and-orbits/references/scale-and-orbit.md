# 尺度与轨道

## 08 太阳系的长度和时间

| 模式 | 行星轨道半长轴 | 单位 |
| --- | --- | --- |
| 易读 `readable` | `body.orbit`，地球为 36 | 场景单位 |
| 真实 AU `au` | 非程序太阳系且有 `semiMajorAxisKm` 时取 `semiMajorAxisKm / AU_KM × SOLAR_UNITS_PER_AU` | 场景单位，当前 39 单位约 1 AU |
| 回退 | 缺少半长轴时仍用 `body.orbit`；程序恒星系使用自己的布局 | 场景单位 |

当前代码采用 `AU_KM = 149_597_870`，地球半长轴输入等于此常量，AU 模式得到 39。易读模式由水星至海王星是 18、27、36、50、148、258、476、710。数据来自 [world-data](../../../../src/world-data.js)，渲染见 [AtlasScene](../../../../src/scene.js) 中 `SOLAR_UNITS_PER_AU`、`updatePlanetOrbit` 和 `updateSolar`。尺规的 AU 指当前焦平面轨道间距；独立检查 `bodyScaleMode`、卫星和示意带，避免把全画面的宽高或大小折算成实测距离。使用 [观测目录](../../../../src/data/observational-catalog.js) 中的数据出处和坐标转换；近邻对数尺寸、程序深空背景或 JWST 风格是展示表达。

## 椭圆、相位与历元

- 半长轴来自上述模式；`orbitShape` 读取 `eccentricity`、`inclination`、`node`、`periapsis`。太阳系默认取 `SOLAR_ORBIT_ELEMENTS`，天体覆盖与程序生成有自己的来源。保留根数路径将偏心率裁到 0–0.62。常规易读太阳系使用展示倾角和偏心率，AU 模式走参考轨道。
- 第六个元素由相位提供：太阳系用 `j2000PlanetMeanAnomaly` 按 J2000 平均经度、近日点经度、周期和当前日期近似初始化，程序系统从种子取相位。仿真后续累积 `solarTime += dt × timestep`，平均近点角用 `phase + solarTime × 0.095 / sqrt(max(0.055, period))`。既有 `timeScale` 是游戏速率；日期初始化和动画速率分别核对。
- `eccentricAnomaly` 用七次牛顿迭代解 `M = E − e sin(E)`。在局部平面按 `a(cos E − e)` 与 `a√(1−e²) sin E` 定位，再施加同一轨道旋转。轨道线、相位尾迹和拾取应随同一半长轴、椭圆与旋转变化。

## 验收

用地球 36/39 检查模式、半长轴标签、尺规和镜头边界。在两个模式下检查内外行星、倾斜/高偏心样本、近远点快慢、轨道线位置、暂停和倍率，另查缺数据回退。用相同样本比较目录、渲染目标、碰撞体、视觉效果和视图恢复。若要宣称更高观测精度，先确定输入来源、历元、坐标轴、误差与独立对照。
