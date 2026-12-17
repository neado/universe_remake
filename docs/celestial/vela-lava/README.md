# 脉冲炙烤熔岩星：飞行中的裂壳回凝对照

**候选，待共享接线和协调员复跑，不是已发布功能。** 目标为虚构的 `vela-lava`，登记路线仅 `deep-approach:vela-lava`。基础开发线的星体/巡飞存在，未登记这个实景对照，也没有这层材质。候选实现真正的飞行主景，不是仪器、照片或切换 HUD：裂壳网格随行星一起转动；同一世界位置从 1 小时新熔流切换至 16 小时冷却状态，裸露炽热裂口收窄，盖层在顶点着色器中抬升。宽度由球面板块间距场、经扰动的岩岸和局部流盆控制，像素材质叠加细纹、熔流、冷岩与角度相关光照。可从任意巡飞进度切换，返回后重开默认新熔流。没有改造整套星系或把该数据当作温度实测。

**科学界限。** 原始研究 A. G. Davies（2003），[Temperature, age and crust thickness distributions of Loki Patera on Io](https://ntrs.nasa.gov/citations/20060029300) 以 Galileo NIMS 观测及热模型讨论木卫一 Loki Patera 的表面冷却和再铺面。这里没有任何对 Vela 行星的观测或地图。导热扩散长度示意为 2√(κt)，取固定示意 κ=8×10⁻⁷ m²/s；1 h 和 16 h 因而相差四倍。它不是实际壳厚、温度或物理辐亮度图。板块、亮色、21%开口系数、相机与两个年龄全部是游戏制作选择。

## 接线、复跑与边界

- 在干净的独立源码副本里运行 `node tools/celestial-tests/vela-lava/wire.mjs "$PWD"`；它核验两个基线源码哈希，再向 Explore 的原生飞行入口注册 ID，并在快照通道注册只匹配本目标的定机位重绘。不在候选分支提交共享路径变更。若开发线已经变动，请协调员对照原注册和快照机制手工合并，不要硬套。
- 按仓库锁文件准备 JS 依赖，先跑 `node --test tools/celestial-tests/vela-lava/model.test.mjs`。隔离副本运行 `node build-html.mjs` 与 `node tools/build-explore.mjs`，保留两份产物。真实入口是 Explore 的 Vela 星系，G 打开星图目录，选择目标本身（非「跃迁」标签），再按 G；拖动巡飞机位、按「切换实景对照」，Esc 退出后接管驾驶。
- 浏览器复跑：在隔离依赖和临时目录使用 Playwright Core + 无头 Chromium 141（软件 WebGL、CJK 字体），指向冻结构建父目录（内含 dist），执行 `node tools/celestial-tests/vela-lava/probe.mjs BUILD_ROOT CAPTURE_ROOT`。若依赖另装，设置 ATLAS_BROWSER_DEPS 为含有依赖的项目目录、BROWSER_EXECUTABLE 为独立浏览器。场景状态只读；入口、对照、机位、返回、移动均由真实按键、按钮或滑块触发。另见[原生证据与状态](evidence/native-v1/README.md)。
- 当前未在开发线合并，未在移动真机或独立 GPU 实测。最终接线、同构建独立复跑和合入后的开发线重建属于协调员。
