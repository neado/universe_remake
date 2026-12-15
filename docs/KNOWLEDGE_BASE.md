# ATLAS DRIFT 项目知识库

新会话读取 [执行约定](../AGENTS.md) 和 [当前状态索引](PROJECT_COMPLETION.md#当前状态索引)，按下表搜索所需符号，专项 Skill 把数值和细节放在 references。先读任务对应行；历史资料在定位复现、回退或比较时按需查阅。

## 架构与文件边界

`index.html → src/main.js → src/scene.js → src/scene/` 是主图谱调用链。`main.js` 负责输入、导航、远征状态和 UI；`AtlasScene` 负责渲染、拾取、镜头与场景切换。`explore.html → src/explore/explore-app.js → src/explore/explore-scene.js` 有独立飞行、星域和交互控制；`combat.html → src/combat/combat-app.js → src/combat/combat-scene.js` 有独立战斗入口。主图谱、探索版与独立战斗模块通过 [返回编码](../src/atlas-return.js) 传递可恢复视图，通过 [远征账本](../src/expedition-ledger.js)、[储存桥接](../src/save-bridge.js) 与 [战斗账本桥接](../src/combat/combat-ledger-bridge.js) 在浏览器同源下共享数据。共享入口、构建、浏览器和缓存归主会话协调，专项文件所有权按当次任务划定。

## 按任务查阅

以下为开发验证入口，运行前确认授权和资源所有权。路径代表调用链起点，按实际影响面扩展。

| 任务 | 文档与 Skill | 源码入口 | 定向验证 |
| --- | --- | --- | --- |
| 宇宙尺度、坐标、轨道、观测数据 | [尺度 Skill](../.agents/skills/cosmic-scales-and-orbits/SKILL.md) | [world-data](../src/world-data.js)、[观测目录](../src/data/observational-catalog.js)、[AtlasScene](../src/scene.js) | `npm run check:targeted -- --files src/scene.js src/world-data.js`，对变动的尺度验证两种轨道模式、拾取与来源标签 |
| Three.js、银河、恒星系、行星 | [银河渲染与性能](galaxy-visual-performance.md)、[主图谱画面复验](ATLAS_DRIFT_VISUAL_20261213.md) | [深空层级](../src/scene/deep-field-scenes.js)、[猎户臂](../src/scene/orion-arm.js)、[太阳系细节](../src/scene/celestial-showcase.js)、[冰巨星与卫星](../src/scene/ice-giants-and-moons.js)、[极端奇观](../src/scene/extreme-wonders.js)、[遗迹星云场](../src/scene/remnant-sky.js) | `node src/galaxy-layout.probe.mjs` 或对应任务检查，比较总览和焦点实景 |
| 跨尺度运镜、导航、手机与触控 | [导航复验](ATLAS_DRIFT_REVIEW_20261213.md#主图谱导航巡游与地表)、[尺度 Skill 的导航参考](../.agents/skills/cosmic-scales-and-orbits/references/navigation.md) | [目录](../src/atlas-destinations.js)、[巡游](../src/ui/voyage.js)、[HUD](../src/ui/hud-overlays.js)、[穿越](../src/scene/scale-warp-tunnel.js) | `node tools/test-atlas-return.mjs`，实际页面断言目标 ID、目录、返回状态、取消与窄屏触达 |
| 地表生态、地形、天气、降落 | [光穹计划](ATLAS_DRIFT_AURORA_20261213.md)、[骨架与降落设计](SPEC_C_SKELETON_FUSION_AND_DESCENT.md) | [地表远征](../src/scene/surface-expedition.js)、[地形细节](../src/scene/aurora-terrain-detail.js)、[生态](../src/scene/expedition-ecology.js)、[天气](../src/scene/expedition-weather.js)、[进近](../src/scene/planet-approach.js) | `node tools/check-terrain-detail.mjs`；复核同一地点进近、着地、返回和重新进入 |
| 角色骨架、运动、相机及交互 | [地表转身与跑酷衔接](ATLAS_DRIFT_AURORA_20261213.md#地表转身与跑酷衔接) | [动作状态](../src/aurora-motion.js)、[动画](../src/scene/aurora-locomotion.js)、[角色](../src/scene/aurora-traveller.js)、[相机](../src/scene/aurora-follow.js) | `node tools/check-aurora-motion.mjs` 与 `node tools/check-aurora-trial.mjs`；现场复核急停、侧移、落地和后随 |
| 建筑、飞船、巨构、材质与镜头 | [造型判据与联测交接](art-direction/ELYSANTHEM_FORM_STUDY.md)、[ELYSANTHEM Skill](../.agents/skills/elysanthem-cosmos-craft/SKILL.md)、[探索舰](art-direction/EXPLORER_STARSHIP.md)、[轨道港](art-direction/orbital-port/DESIGN.md)、[概念模型](art-direction/model-sheets/README.md) | [色板](../src/scene/elysanthem-palette.js)、[探索设计](../src/explore/elysanthem-design.js)、[星舰 Blender](../tools/blender/build_starship_explorer.py)、[巨构 Blender](../tools/blender/build_megastructures.py) | `node tools/check-elysanthem-style.mjs`，对应入口复核远中近剪影、航道及光影 |
| 深空探索、飞控、入港补给 | [探索专题](ATLAS_DRIFT_INTERSTELLAR_20261213.md)、[舰桥设计](SPEC_A_BRIDGE_AND_ORBITAL_WEAPONS.md)、[环城设计](SPEC_B_EQUATORIAL_RING_COLONY.md) | [探索应用](../src/explore/explore-app.js)、[飞控](../src/explore/flight-controller.js)、[跃迁运镜](../src/explore/warp-cinema.js)、[泊位](../src/explore/harbour.js) | `node src/explore/flight-controller.probe.mjs`、`node src/explore/warp-framing.probe.mjs`；独立驾驶、首次跃迁、重访、入港 |
| 存档、状态恢复、跨版数据 | [存档与返回](SAVE_AND_RETURN.md) | [账本](../src/expedition-ledger.js)、[迁移桥](../src/save-bridge.js)、[探索存档接线](../src/explore/explore-save.js)、[导航快照](../src/atlas-return.js) | 显式检查主/探索探针与同源往返，见专题 |
| 战斗、输入与音频 | [设计范围](SPEC_D_COMBAT_INPUT_AUDIO_LEDGER.md) | [战斗入口](../src/combat/combat-scene.js) | `node src/combat/combat-sim.probe.mjs` 与目标页面实操 |
| 性能、生命周期、构建与浏览器 | [工程验收](DEVELOPMENT_METHODOLOGY.md)、[帧时间与分配](../.agents/skills/elysanthem-cosmos-craft/references/visual-and-performance.md) | [调度与场景生命周期](../src/scene.js)、[检查 runner](../tools/run-checks.mjs)、[构建声明](../package.json) | 先定向，按交付范围选构建/浏览器门禁；采集阶段、帧时间和资源释放证据 |

## 历史与已知问题

- [当前状态与优先级](PROJECT_COMPLETION.md)、[阶段历史目录](archive/README.md)。阶段记录中的结论绑定当时输入。
- [银河视觉与性能案例](galaxy-visual-performance.md)、[极端奇观着色器复盘与光学红线](galaxy-visual-performance.md#极端奇观着色器复盘与光学红线)（加法自乘陷阱、发射/消光解耦、同源场复用与横向标杆验收）、[卫星地平线与母星同框](galaxy-visual-performance.md#卫星地平线与母星同框)（近轨构图、冰面与极光、双视角复查）、[星舰与环城迭代复盘](art-direction/STARSHIP_AND_RING_RETROSPECTIVE.md)。
- [融合蓝图](MASTER_BLUEPRINT.md) 和 [跨仓库对齐](CROSS_REPO_ALIGNMENT.md) 记录设计与移植边界。接手旧规格时从对应入口核对实现。
- [本地 Agent Hub](AGENT_HUB.md) 提供适用时的队列接线。模型分工和共享资源规则由执行约定管理。

## 维护方式

功能变化后更新对应任务行和专题，只把影响当前决策的最新证据写进状态索引。专题内按「现象 → 根因 → 处理 → 适用范围 → 证据 → 遗留」维护复用经验。项目引用使用相对链接。外部日志保留运行目录、文件名、哈希与可复核摘要。项目 Skill、专题与引用它们的入口一并进入版本控制，干净检出复核链接和 Skill 发现。
