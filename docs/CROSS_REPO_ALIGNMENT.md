# 跨仓库双向数据与 Shader 对齐总纲清单

> 所属总蓝图：[MASTER_BLUEPRINT.md](MASTER_BLUEPRINT.md)（v1.1 已冻结）  
> 涉及仓库：`D:\Projects\solar-atlas`（**Solar Atlas**，Three.js `^0.185.1` + TS） ↔ `D:\Projects\univee-remake2`（**ATLAS DRIFT**，Three.js `^0.160.1` + ESM JS）  
> 状态：**总纲基线 v1.0**（作为起草 `Spec-S` 与 `Spec-A..D` 的前置对齐依据）

---

## 1. 双向协作流向与技术红线

两个仓库在宇宙尺度上形成清晰的**互补闭环**：

| 宇宙区间 / 维度 | 主导输出方 | 接收与适配方 | 核心协作方式 |
| --- | --- | --- | --- |
| **00–05 宇宙大尺度与银河渲染核**（宇宙网 / 巨引源 / 拉尼亚凯亚 / 室女团 / 本星系群 / 银河星云） | **ATLAS DRIFT** (`univee-remake2`) | **Solar Atlas** | 输出 GPU 河外星系 Shader、CMB 球壳、巨洞纤维网、流线/曲率井与紧凑星云 Shader；由 Solar Atlas 用真实星表驱动并严格加注 `provenance` |
| **06–08 天体科学口径与太阳/行星细化**（行星物理参数 / 卫星地质活动 / 木星云浮雕 / 太阳光球与近邻星自行） | **Solar Atlas** | **ATLAS DRIFT** | 输出真实观测元数据、分层活动结构与行星细化材质算法，提升 ATLAS DRIFT 06–08 的科学底色 |
| **工程与交互体验（空镜 / 分级画质 / 增量检查）** | **双向共享** | **双向共享** | ATLAS DRIFT 贡献 `cleanView` 空镜、3 档画质降级与增量缓存校验模式；Solar Atlas 贡献渐进首帧揭示与 `result-tree` 编排思路 |
| **09 地表 / 科幻星舰 / 殖民地 / 战斗** | **ATLAS DRIFT 独占** | *不进入 Solar Atlas* | `starship-explorer`、`atlas-station`、`eva-explorer`、`ex27-orion`、`combat/*` 与 `sector:*` 严禁混入科普主体 |

### 跨版本移植硬性红线（`Three.js 0.160.1 ↔ 0.185.1`）
1. **禁抄运行时对象，只移数学模型与 GLSL 算法**：两侧存在 25 个次版本跨度，内置 `#include <tonemapping_fragment>`、`#include <colorspace_fragment>`、PMREM 与 `EffectComposer`/`OutputPass` 链序不能假设完全一致。
2. **禁止在玩法融合期顺手跨版本升级 `univee-remake2` 的 Three.js**：所有移植代码必须在目标仓库自身 Three.js 版本下独立编译并通过真实截图验收。
3. **单文件红线不变**：任何反向吸收回 `ATLAS DRIFT` 的 Shader 或轻量资产，必须兼容无外部贴图的过程式路径，确保 `dist/atlas-drift.html ≤ 4 MB`。

---

## 2. 数据口径与科学元数据对齐表（00–08）

### 2.1 来源标注规范对齐
| Solar Atlas (`provenance` / `CosmicProvenance`) | ATLAS DRIFT (`sourceKind`) | 含义与 UI 呈现要求 |
| --- | --- | --- |
| `observed` | `observed` | 实测巡天/星表/JPL 历元坐标或已公布参数（须保留方向与距离说明） |
| `inferred` / `derived` | `inferred` | 由速度场、重力模型或形态分类反演/推导的结构（如拉尼亚凯亚流域、银河暗晕） |
| `illustrative` / `synthetic` | `procedural` | 教学压缩比例、程序演化系外行星、艺术化表面纹理（UI 明确标示“程序示意”） |
| *(Solar Atlas 不使用)* | `fictional` | ATLAS DRIFT 专属科幻航道 `sector:*`、巨型殖民地、异星哨兵与战斗点 |

### 2.2 分尺度权威数据源映射

| 尺度 | Solar Atlas 侧文件与核心符号 | ATLAS DRIFT 侧文件与核心符号 | 对齐规则 |
| --- | --- | --- | --- |
| **00 可观测宇宙 / 宇宙网** | `app/cosmic-structure-hierarchy.ts`（关系约束，暂无几何场景） | `src/data/observational-catalog.js` (`COSMIC_WEB_LANDMARKS`) + `src/scene/deep-field-upgrades.js` (`buildObservableUniverse`) | 观测锚点（Boötes Void、Sloan/BOSS/CfA2 长城、Planck CMB 冷斑、JWST 宇宙黎明）口径对齐；纤维网与暴胀泡显式标为教学示意 |
| **01–02 巨引源 & 拉尼亚凯亚** | `app/cosmic-structure-hierarchy.ts`、`app/local-group-overview-layout.ts` | `src/data/observational-catalog.js` (`SUPERGALACTIC_CLUSTERS`, `supergalacticToScene`) + `src/scene/deep-field-scenes.js` (`getAttractorNodes`, `getBasinNodes`) | 统一采用超星系笛卡尔坐标（SGX/SGY/SGZ, Mpc）锚定主要引力节点；势阱网格与本动速度流线仅作可开关的模型辅助层 |
| **03 本超星系团 / 室女团** | `app/virgo-cluster-catalog.ts` (`VIRGO_BRIGHT_GALAXIES`)、`app/virgo-cluster-distance-catalog.ts` (`VIRGO_DISTANCE_GALAXIES`) | `src/data/observational-catalog.js` + `src/scene/deep-field-scenes.js` (`deepSupercluster`) | Solar Atlas 提供真实 Mpc 位置、星等与 `morphologyTType`；ATLAS DRIFT 可吸收真实分布替换部分随机星系云 |
| **04 本星系群** | `app/local-group-overview-layout.ts`、`app/nearby-galaxy-model.ts` | `src/data/observational-catalog.js` (`localGroupScenePositions`) + `src/scene/deep-field-scenes.js` (`deepLocalGroup`) | 保留银经/银纬真实 3D 方向；Solar Atlas 下阶段可吸收 LMC/SMC/M32/M110 等矮伴星系（须注明与主星系间比例放大） |
| **05 银河系** | `app/milky-way-model.ts`、`app/galaxy-rotation-curve.ts`、`app/milky-way-catalog.ts` | `src/galaxy-layout.js` (`buildGalaxyLayout`) + `src/star-catalog.js` | 太阳银心距（~8.15–8.178 kpc）与旋转曲线参数由 Solar Atlas 保持；ATLAS DRIFT 保留 6200 颗可拾取目标 + `sector:*` 奇观航道层 |
| **06 太阳邻域** | `app/cosmic-local-scenes.ts` (`NEARBY_STARS`, `ORION_STARS`, 自行数据) | `src/data/observational-catalog.js` (`NEARBY_STARS_26LY`, `equatorialToGalacticXYZ`) | ICRS/J2000 RA/Dec 与视差距离统一以 Gaia/Hipparcos 为准；两仓库各自维持展示半径放大声明 |
| **07 恒星系 / 奇观星域** | `app/authored-star-system-scene.ts`、`app/universe-data.ts` | `src/procedural-catalog.js` (`proc:<seed>`) + `src/explore/explore-scene.js` (`STAR_SYSTEMS` → 未来 `sector:*`) | 严格隔离真实邻星、程序系外行星与 `sector:*` 科幻星域，不交叉混标 |
| **08 太阳系** | `app/celestial-model.ts` (`SOLAR_MODEL`, 含物理/大气/表面特征) + `app/planet-orbit-model.ts` | `src/world-data.js` (`SOLAR_BODIES`, `SOLAR_ORBIT_ELEMENTS`) + `src/data/observational-catalog.js` (`SOLAR_J2000_EPOCH`) | 太阳系轨道根数、自转轴倾角与卫星列表对齐；Explore P1 的开普勒时间流速控制（`0/1/10/50×`）按总蓝图合入 08 |

---

## 3. Shader 与渲染算法双向迁移矩阵

### 3.1 Direction A：`ATLAS DRIFT` → `Solar Atlas`（主力视觉升级：河外大尺度 + 深空望远镜 + 太阳系补充）

| 优先级 | 源位置与导出符号（`univee-remake2`） | 目标与用途（`Solar Atlas`） | 移植与科学改造要点 |
| --- | --- | --- | --- |
| **P0** | `src/scene/deep-field-upgrades.js` → `createResolvedGalaxies` | 升级 `app/virgo-galaxy-population.ts`（替代 18 格 2D Canvas 图集贴片） | 将 `VIRGO_BRIGHT_GALAXIES` / `VIRGO_DISTANCE_GALAXIES` 的真实 `morphologyTType`、星等与 3D 坐标直接映射进 `aMeta`/`aGenome`，保持单 Draw Call + 远近 `vDetail` LOD |
| **P0** | `src/scene/deep-field-scenes.js` → `localSpiral` + `dwarfSatelliteClouds` | 升级本星系群概览场景 | 在 MW/M31/M33 基础上补全 LMC（带棒与蜘蛛星云）/SMC/M32/M110/NGC 6822，保留 `provenance` 说明 |
| **P1** | `src/scene/deep-field-upgrades.js` → `attachCMBShell` + `buildObservableUniverse` | 新建 `Solar Atlas` **宇宙网与可观测宇宙** 尺度视图 | 把 14 个巨洞、宇宙长城（Sloan/BOSS/CfA2）与 CMB 冷斑壳层接进 `cosmic-structure-hierarchy.ts`；将纤维骨架标为 ΛCDM 结构示意，支持单独显隐 |
| **P1** | `src/scene/deep-field-upgrades.js` → `createSpacetimeCurvatureWell` + `createFlowTracers` | 升级拉尼亚凯亚与巨引源（Cosmicflows 速度场流线） | 提供“仅显示星系节点 / 叠加重建速度流线 / 叠加引力势阱示意”图层开关，满足科学严谨性 |
| **P1** | `src/scene/milky-way-phenomena.js` → `createFilamentNebulaMat` + `createMilkyWayPhenomena` | 精简重构 `app/galaxy-phenomena-model.ts` 与银河弥散层 | 用少量共享 FBM 丝状/激波着色器替代过多唯一材质，从根上缓解 `Solar Atlas` 知识库记录的 1411 材质/234 program 切换卡顿 |
| **P1** | `src/explore/explore-scene.js` → `specs`（M31/M104/M13/3C273/M16 Shader）+ 望远镜凝视模式 | 新增 `Solar Atlas` **深空天体（DSO）程序望远镜视图** | 零外部贴图绘制 5 类典型深空形态（旋涡/侧视尘埃盘/球状星团/类星体喷流/电离柱），作为目录详情的实时 3D 预览 |
| **P2** | `src/scene/solar-upgrades.js` → `createRayleighAtmosphere`、`createSaturnRingMesh`、`createEpicSolarProminence` | 补充 `Solar Atlas` 任务树 **S4–S5**（昼夜瑞利红移边缘、环本影、耀斑磁拱） | 按 `Three.js ^0.185.1` 色彩空间重构片元末段输出，避免与现有 `planet-atmosphere-material.ts` / `saturn-ring-material.ts` 双重叠加过曝 |
| **P2** | `src/scene/black-hole.js` → `createRelativisticBlackHole` | 升级银河系中心 `Sagittarius A*` 近景科普演示 | 标明事件视界放大与多普勒增亮属于相对论教学示意模型 |

### 3.2 Direction B：`Solar Atlas` → `ATLAS DRIFT`（天体精细化 + 科学表达与性能模式）

| 优先级 | 源位置与导出符号（`Solar Atlas`） | 目标与用途（`ATLAS DRIFT`） | 移植与轻量适配要点 |
| --- | --- | --- | --- |
| **P0** | `app/celestial-model.ts` (`SOLAR_MODEL`) & `app/satellite-surface-catalog.ts` & `app/satellite-world-activity-catalog.ts` | 丰富 `08` 太阳系 & `Explore` 多卫星地质/羽流活动特征 | 将木卫一火山羽流、木卫二冰裂纹、土卫二等地质差异化特征同步给 `explore-scene.js` 与 `08` 详情卡 |
| **P1** | `app/jupiter-cloud-relief.ts` (`createJupiterCloudRelief`) & `app/planet-surface-material.ts` | 优化 `08` 木星、天王星（极冠/双频带）、海王星（亮卷云/暗斑）与水星双频陨坑质感 | 抽取去贴图化 GLSL 噪声公式写入纯 JS 模块，避免单文件体积膨胀 |
| **P1** | `app/solar-photosphere.ts` (`createSolarPhotosphere`) | 升级 `08` 太阳近景光球细胞对流颗粒、暗斑对比与微幅呼吸 | 配合 `Explore` 现有的实体耀斑磁拱，形成完整的“光球→日珥→日冕”层次 |
| **P2** | `app/scale-transition-policy.ts` | 为 `ATLAS DRIFT` 跨尺度转场提供明确的尺度语义提示 | 区分“连续轨道移动”与“对数跨尺度场景切换”，避免玩家误解天体物理间距 |

---

## 4. Blender 与 3D 资产共享边界

| 资产 / 脚本 | 当前位置 | 归属与共享结论 |
| --- | --- | --- |
| `earth-epic.glb` (5.90 MB) / `nebula-skybox.glb` (1.06 MB) / `asteroid-pack.glb` (2.13 KB) | `univee-remake2/assets/solar/` | **可跨仓库共享脚本思路**：建议只把 `tools/blender/build_earth_epic.py`、`build_asteroid_pack.py` 的 3D 周期噪声生成技巧供 Solar Atlas Blender 伴侣插件借鉴；`earth-epic.glb` 不直接塞入 Solar Atlas 首屏以免拖慢加载，也不塞入 `atlas-drift.html` 单文件以守住 `≤ 4 MB` 红线 |
| `astronaut-nasa.glb` (763 KB) + `draco/` | `solar-atlas/public/lunar-exploration/` | **Solar Atlas 独占科普月面探索**（`lunar-exploration.tsx`）；`univee-remake2` 地表继续使用自己的 `eva-explorer.glb` 与过程式兜底 |
| `blender/solar_atlas/surface_detail.py` + `solar_system.v2.json` | `solar-atlas/` | **Solar Atlas 伴侣资产**，可反哺 `univee-remake2` 天体纹理程序烘焙参数的参考 |
| `starship-explorer.glb` / `atlas-station.glb` / `ancient-stargate.glb` / `escort-frigate.glb` / `colony-fleet.glb` / `ex27-orion.glb` / `eva-explorer.glb` / `fps-viewmodel.glb` | `univee-remake2/assets/combat/` | **ATLAS DRIFT 科幻专属，严禁进入 Solar Atlas** |

---

## 5. 工程验收与后续 Spec 衔接

1. **分头起草详细设计稿的输入基准**：
   - **`Spec-S`（Solar Atlas 下一阶段演进设计）** 直接以本清单 **第 2 节数据口径 + 3.1 节 Direction A（P0/P1 为主）+ `COSMIC_SCALE_EXPLORATION_DESIGN.md`** 作为能力清单；
   - **`Spec-A / B / C / D`（ATLAS DRIFT Explore P2–P4 & 融合）** 直接以 **`MASTER_BLUEPRINT.md` v1.1 的 6 条冻结契约 + 本清单第 3.2 节 Direction B** 作为实施基线。
2. **各自独立验收不变**：
   - `Solar Atlas` 继续沿用 `npm run typecheck`、`npm run lint`、`npm run test`、`scripts/run-checks.ps1 -Profile fast/full`；
   - `ATLAS DRIFT` 继续沿用 `npm run check:targeted`、`npm run check:quick`、独立 Edge Headless 多视口验收及单文件 `≤ 4 MB` 体积门禁。
