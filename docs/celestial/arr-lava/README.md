# 炽沙熔岩内星 · 热像仪

**候选组件，未接入原生游戏。** [日出断崖原图](evidence/01-first-light.jpg) · [凝壳群岛近掠](evidence/03-rafts.jpg) · [九张原图索引](evidence/README.md)

- 物理 ID `arr-lava`（炽沙熔岩内星／近轨熔岩行星），星系 `arrakis-dune`。唯一登记入口 `deep-approach:arr-lava`，不是沙丘大峡谷巡礼。
- 基准 `atlas/development` @ `9d0c4a97b795f89044e7b6b4d45c00bf66b37955bd3a3d4b90de13400f96a7c0`。固定工作者 `dot-atlas-6b22368fa88083eaa62bc98d5a22eee7`，槽 3，v2 领单 `2146eff66d235c632d7dd3a40c36f1207fd6b66ce26605af63f1c3e5bd5fb60c`。
- 补丁边界：仅 `src/celestial-observers/arr-lava/{index,panel,survey,relief}.mjs`、`tools/celestial-tests/arr-lava/probe.mjs`、`docs/celestial/arr-lava/README.md` 及本目录的 `evidence/`。无共享接线或第三方图片。

## 交协调员接线

由探索版入口像其他独立观测组件一样，从 `../celestial-observers/arr-lava/index.mjs` 引入 `syncArrLava`，在主循环调用 `syncArrLava(document, scene, resetFlightInput)`，包括离开该星系后。仅当星系、锁定 ID、飞控目标、岩浆行星类型匹配，且自动飞近已抵达、可以手控、飞船距当下星心不超过停靠距离加两倍半径，才显示「打开热像仪」。离开范围、目标或可飞行模式时移除组件。模态框中的观测不接管共享 3D 场景或更改飞行状态。

左右键或箭头换 8 个机位。拖动松手重新取景；点按地表取样；切换 2 / 4.5 μm，比较同一位置的黑体曲线及伪色；「热阈」用 800–2400 K 门限标出模型热点。净景隐藏仪表。Esc 先收起「依据」，再退出并归还焦点；可重新开启。

## 观测、推演、虚构

1. **观测类比。** NASA/JPL 的 [Juno JIRAM · Chors Patera 红外图](https://www.jpl.nasa.gov/images/pia26371-juno-captures-lava-lake-chors-patera-on-io/) 呈现高温边缘；[较冷覆盖壳与暴露热熔岩](https://www.jpl.nasa.gov/news/nasas-juno-gets-a-close-up-look-at-lava-lakes-on-jupiters-moon-io/) 是研究团队的解释。[Galileo 木卫一坑链图](https://www.jpl.nasa.gov/images/pia02566-ios-chain-of-craters/) 提示可能存在漂移的破碎薄壳。这些是木卫一的资料，不是本星的观测。
2. **推演。** [Nguyen 等（2020）](https://academic.oup.com/mnras/article/499/4/4605/5948140) 研究近星熔岩行星 K2-141 b 的理想化岩浆海和大气；本实现只借用局部受热、熔融与凝结的物理动机。先把冷却程度、裂隙和局地热源映射成 460–2410 K 的假设底温，再加入与恒星入射余弦成正比的四次方热项及细节，截至 2500 K。热图由同一温度场计算单色普朗克辐亮度相对于同波段 2500 K 的比值，分别用 0.47 / 0.53 幂次拉伸。曲线为 Bλ 自身峰值归一，维恩峰值波长 ≈ 2897.77/T μm；像元读数约 10 K 一档。没有分子谱线、真实滤波器响应或大气辐射反演。
3. **虚构。** 目录中的星系与天体、断裂地貌、温度、机位、光向和色调都是游戏设计。高度 H 相对模型球半径 R 标示；各机位独立取光，并非连续公转模拟。热阈不是矿物熔点。WebGL 2 通过带域扭曲的球面热场、真实高度位移网格和深度缓冲处理遮挡，保留熔流上的冷却浮筏和近岸细褶。反照、辉光及地形起伏有视觉夸张。切换模式可复用地形，不持续空转渲染。

## 验证范围

- **候选组件实测通过。** 隔离测试直接取出基准 ExploreScene 的 `approachWonder` 与 `stopApproach` 原方法，用真实目录、Three.js 物体和 FlightController，宿主为固定位置测试夹具。触发飞近、取消、再次飞近，245 步抵达；打开、八机位、热谱取样、净景、拖动、门限、关闭与焦点恢复、窄屏重开、再次进入和换目标卸载均执行。错误星系、错锁、跃迁及远离均被拒绝。未捕获页面或控制台错误，未向宿主泄露按键。见 [构建、输入及原图 SHA-256](evidence/manifest.json)。
- **仅原生基线。** 统筹在上述开发基准的旧探索版构建 `cedfed983bcb9e77e2b6004c3ed540693fb61fb797321e8fe6b0c5d69612889d` 核对原生目标、自动飞近、切镜和出帧，显式停止、再进入，未见页面错误。该构建没有本次组件，不抵扣新构建的原生验收。
- **未通过／待验。** 当前无已登录的 Git 工作树，原版 `guard` 未运行，不以连接器检查代替。候选尚未原生接线，须协调员在同一接线后构建重验唯一入口的进入、观测、退出、重开及飞行恢复。未测真机触控、物理 GPU 性能、动态天体跟随、完整离线打包和全项目回归。软件光栅化单次取景可能停顿数秒。

## 复验

用包含上述基准文件的干净工作区，Node 24.24.0、three 0.160.1、esbuild 0.24.2、playwright-core 1.66.0；测试机使用 @sparticuz/chromium 158.0.1、SwiftShader、Noto CJK 和 DejaVu Sans Mono。也可通过 CHROME_BIN 指定隔离 Chromium。依赖由外部测试环境提供，不修改仓库包配置。若基准文件独立导出，将 ATLAS_REFERENCE 指向其根目录；默认读取仓库根目录。截图参数使用全新空目录；不传参数仅运行验证。

```sh
node tools/celestial-tests/arr-lava/probe.mjs
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 3 --id arr-lava
```
