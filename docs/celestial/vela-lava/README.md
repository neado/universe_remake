# 脉冲炙烤熔岩星：飞行中的裂壳回凝对照

**当前：[#57 画质与性能修订的九张原生全视口、三段同机位、连续飞行和独占性能复测](evidence/native-v3/README.md)。** [v2 首次返工证据](evidence/native-v2/README.md)保留供回溯；宿主仍用文末 v2 接法。

**候选，待共享接线和协调员复跑，不是已发布功能。** 目标为虚构的 `vela-lava`，登记路线仅 `deep-approach:vela-lava`。基础开发线的星体/巡飞存在，未登记这个实景对照，也没有这层材质。候选实现真正的飞行主景，不是仪器、照片或切换 HUD：裂壳网格随行星一起转动；同一世界位置从 1 小时新熔流切换至 16 小时冷却状态，裸露炽热裂口收窄，盖层在顶点着色器中抬升。宽度由球面板块间距场、经扰动的岩岸和局部流盆控制，像素材质叠加细纹、熔流、冷岩与角度相关光照。可从任意巡飞进度切换，返回后重开默认新熔流。没有改造整套星系或把该数据当作温度实测。

**科学界限。** 原始研究 A. G. Davies（2003），[Temperature, age and crust thickness distributions of Loki Patera on Io](https://ntrs.nasa.gov/citations/20060029300) 以 Galileo NIMS 观测及热模型讨论木卫一 Loki Patera 的表面冷却和再铺面。这里没有任何对 Vela 行星的观测或地图。导热扩散长度示意为 2√(κt)，取固定示意 κ=8×10⁻⁷ m²/s；1 h 和 16 h 因而相差四倍。它不是实际壳厚、温度或物理辐亮度图。板块、亮色、21%开口系数、相机与两个年龄全部是游戏制作选择。

## 接线、复跑与边界

- 在干净的独立源码副本里运行 `node tools/celestial-tests/vela-lava/wire.mjs "$PWD"`；它核验两个基线源码哈希，再向 Explore 的原生飞行入口注册 ID，并在快照通道注册只匹配本目标的定机位重绘。不在候选分支提交共享路径变更。若开发线已经变动，请协调员对照原注册和快照机制手工合并，不要硬套。
- 按仓库锁文件准备 JS 依赖，先跑 `node --test tools/celestial-tests/vela-lava/model.test.mjs`。隔离副本运行 `node build-html.mjs` 与 `node tools/build-explore.mjs`，保留两份产物。真实入口是 Explore 的 Vela 星系，G 打开星图目录，选择目标本身（非「跃迁」标签），再按 G；拖动巡飞机位、按「切换实景对照」，Esc 退出后接管驾驶。
- 浏览器复跑：在隔离依赖和临时目录使用 Playwright Core + 无头 Chromium 141（软件 WebGL、CJK 字体），指向冻结构建父目录（内含 dist），执行 `node tools/celestial-tests/vela-lava/probe.mjs BUILD_ROOT CAPTURE_ROOT`。若依赖另装，设置 ATLAS_BROWSER_DEPS 为含有依赖的项目目录、BROWSER_EXECUTABLE 为独立浏览器。场景状态只读；入口、对照、机位、返回、移动均由真实按键、按钮或滑块触发。另见[原生证据与状态](evidence/native-v1/README.md)。
- 当前未在开发线合并，未在移动真机或独立 GPU 实测。最终接线、同构建独立复跑和合入后的开发线重建属于协调员。

## 第 57 号美术修订（原记录保留在上方）

v2 用断裂走向、岩床、分支和裂岸地形替代原先覆盖整球的闭合板块热网。主溢流带贯穿有限长度的玄武岩省，局部熔池有冷岩岛；第二条斜交裂隙逐渐尖灭，短支裂在冷壳内终止。材质用新鲜／抬升两张真实几何的面积加权平滑法线，像素级解析裂岸使边缘不跟随三角格，在掠光、裂岸遮挡和暗色烧结带之间区分冷壳和新鲜溢流。世界空间主线迭代与飞行路径使用同一裂带函数。1 h/16 h 两种状态共用地形：冷却时降低开口系数到 0.21 并抬升熔沟填层，HUD 的模型扩散长度和 GPU 顶点属性值可各自核对，不是恒星观测物理量。[USGS 2023-01-06 实拍](https://www.usgs.gov/media/images/radial-fracture-patterns-halemaumaus-lava-lake-surface-kilauea-volcano-summit) 给出地面熔岩湖多个上涌点、冷却薄板及板缘发亮的形态类比；这里不是地球物性、比例尺或气温对 Vela 的外推，颜色也不代表实测光谱。

**重建**：正式合入前仅在独立副本操作。从开发基线 `f56f4c9ea2e4ed24efc65b20301e4bd3273e0c70f4c3a0f94a9d8304749a6d47` 导出源码，从证据清单源码提交复制本目标 `src/celestial-observers/vela-lava/`；在该副本运行 v2 的 `node /候选/tools/celestial-tests/vela-lava/wire-v2.mjs "$PWD"`，用仓库锁文件依赖执行 `node build-html.mjs` 和 `node tools/build-explore.mjs`。开发线 SHA 需准确匹配，接线脚本遇到未知共享源码将中止。对照参考构建采取相同基线和相同新轨迹，但将 native.mjs 换成旧交付 `8d25b8d6` 里的文件，给 api 增加 `resetDefault:()=>setMode(0)` 来适配新宿主。该旧材质控制构建非旧候选原产物。旧版冻结提交自身的历史轨迹照片不可冒充同机位。新宿主正常进入即挂载真实主景，G 打开/关闭对照控件，退出或离开时卸载。
