# 统一宇宙总蓝图（Master Blueprint v1.1 · 已冻结）

> 状态：**已冻结（v1.1，经架构深审与取舍拍板）**（2026-12-02）  
> 覆盖范围：`D:\Projects\solar-atlas`（**Solar Atlas 星际漫游**）与 `D:\Projects\univee-remake2`（**ATLAS DRIFT** 主游戏 + 探索模块 + 3D 战斗模块）  
> 变更说明：基于真实源码、构建产物与跨仓库依赖核查，在 v1.0 基础上补齐渲染宿主、正交状态机、分级资产体积红线、星图分类寻址、存档版本迁移与跨版本 Shader 移植边界。

---

## 1. 顶层定位：统一宇宙双产品

两个仓库共享同一套“宇宙世界观、科学表达底线与视觉美学标准”，但在产品形态与技术栈上保持**清晰解耦**，避免互相拖累：

| 维度 | Solar Atlas (`D:\Projects\solar-atlas`) | ATLAS DRIFT (`D:\Projects\univee-remake2`) |
| --- | --- | --- |
| **核心定位** | **纯净 3D 天文科普图鉴** | **完整科幻宇宙探索与玩法游戏** |
| **体验重心** | 严谨天文可视化、比例/形态对比、天体物理现象、科普阅读 | 宇宙奇观漫游为核心，星舰操控、巨型殖民地、行星地表与战斗构成深度闭环 |
| **技术栈** | React 19 + TypeScript + Tailwind + shadcn + Three.js (`^0.185.1`) + Vinext | 原生 ES Module JS + Three.js (`^0.160.1`) + Blender GLB 资产管线 |
| **交付形态** | 在线 Web（Cloudflare/Vinext 部署） | **在线分块 Web 为主体验** + **零外部依赖离线单文件 HTML（≤ 4 MB 红线）保底** |
| **科学边界** | 严格区分观测依据与近似边界，维护《天文模型知识库》 | 遵守同等科学标注规范（`observed / inferred / procedural / fictional`），在科幻层叠加星舰、殖民地与战斗 |

### 共享与隔离原则
- **共享（跨仓库统一标准）**：
  1. **视觉与科学语言**：真空深黑底色、高对比电影级调色、天体可视化数学模型与科学来源标注规范。
  2. **基础天体口径**：太阳系行星/卫星、真实近邻恒星与河外深空天体的核心命名与分类对齐。
  3. **工程验收模式**：沿用 Playwright + 独立无头 Edge（SwiftShader）验收架构与 `D:\SolarAtlasLogs\` 证据归档规范。
- **隔离（防止相互拖累）**：
  1. **不合并前端框架**：不把 React/TS 引入 `univee-remake2`（保护其极简启动与单文件离线 HTML 交付能力），也不把游戏战斗/殖民地逻辑塞入 `solar-atlas`。
  2. **算法移植而非跨版本硬抄**：`solar-atlas`（Three.js `^0.185.1`）与 `univee-remake2`（Three.js `^0.160.1`）存在 25 个次版本跨度及 `ShaderChunk`/后处理差异；优质渲染效果仅移植数学模型与 GLSL 算法思路，在目标仓库各自重写并独立走截图验收。玩法融合期间不顺手跨版本升级 `univee-remake2` 的 Three.js。

---

## 2. ATLAS DRIFT 全局架构与模块全景

将当前 `univee-remake2` 中分散的 **主游戏（`index.html`）**、**星舰探索模块（`explore.html`）**、**3D 战斗模块（`combat.html`）** 收敛为一个统一的“共享渲染宿主 + 可插拔场景模块”多尺度引擎，同时保留各独立模块在开发期与定向检查中的快速入口。

```mermaid
flowchart TD
    Host["共享引擎宿主层 (Engine Host)<br/>单一 WebGLRenderer · RenderProfile 切换 · InputRouter · AudioBus · 统一会话状态"]
    
    subgraph Universe["宇宙探索与视觉奇观层（核心体验）"]
        M1["M1 宇宙大尺度层 (00-06)<br/>宇宙网 → 本星系群 → 银河 → 邻星"]
        M2["M2 恒星系与动态天文层 (07-08 + Explore P1)<br/>开普勒公转 / 多卫星 / 昼夜晨昏 / 耀斑与流星 / 深空望远镜"]
    end

    subgraph Gameplay["星舰、殖民地与地表玩法闭环（深度玩法）"]
        M3["M3 星舰操控与舰桥层 (Explore P2)<br/>外视角伴飞 ↔ 舰桥内视角 / 跃迁停泊 / 轨道扫描与武器"]
        M4["M4 巨型太空殖民地层 (Explore P3)<br/>帝国核心轨道环与空间站 / 停靠补给 / 任务与设施交互"]
        M5["M5 大气降落与地表探索层 (09 + Explore P4)<br/>轨道降落与升空 / 行星地表漫游 / POI 扫描与采集"]
        M6["M6 轨道与地表战斗层 (Combat 融合)<br/>CombatSimulation 无头核 + 场景渲染 / EVA / EX-27 / FPS 武器"]
    end

    M7["M7 统一发现档案与迁移层<br/>星图解锁 / 扫描目录 / 货舱资源 / 舰船与装备进度 / 向后兼容迁移"]

    Host --> M1 & M2 & M3 & M4 & M5 & M6
    M1 <--> M2
    M2 <--> M3
    M3 <--> M4
    M3 <--> M5
    M5 <--> M6
    M3 <--> M6
    M1 & M2 & M3 & M4 & M5 & M6 --> M7
```

### 七大模块职责与现状映射

| 模块 | 定位与核心职责 | 现有代码基础 | 后续演进目标 |
| --- | --- | --- | --- |
| **M1 宇宙大尺度层 (00–06)** | 00 宇宙网至 06 邻星宏观浏览、银河拖动缩放选星 | `src/scene.js`, `src/galaxy-layout.js`, `src/scene/deep-field-*.js`, `src/scene/milky-way-phenomena.js` | 保持高对比电影调色与科学标注；银河层增加 `sector:*` 奇观航道锚点显示 |
| **M2 恒星系与动态天文层 (07–08)** | 开普勒真实公转、多卫星、昼夜晨昏、动态天文现象、深空凝视 | `src/explore/explore-scene.js` (P1 完成), `src/scene/solar-upgrades.js`, `src/procedural-catalog.js` | 剥离独立 Renderer 与强绑定 DOM，将 P1 天文底座与 07/08 统一接口对接 |
| **M3 星舰操控与舰桥层** | 外视角星舰驾驶 ↔ 舰桥第一人称内视角、航电 HUD、轨道扫描与星球轨道武器 | `src/scene/starfleet-craft.js`, `assets/combat/starship-explorer.glb`, `assets/combat/ex27-orion.glb` | **Explore 第 2 期核心**：定义舰桥内饰视角、操纵交互、目标锁定与轨道武器演出 |
| **M4 巨型太空殖民地层** | 帝国核心级巨型轨道建筑群（五悬臂神堡/离心环/船坞）、停靠与补给枢纽 | `src/explore/explore-scene.js` (帝国核心初版), `assets/combat/atlas-station.glb` | **Explore 第 3 期核心**：多级 LOD 建筑群、引导入港停泊、补给与枢纽交互 |
| **M5 降落与地表探索层 (09)** | 行星轨道无缝降落至地表与升空返轨、步行/扫描/中继/POI 采集 | `src/scene/surface-expedition.js`, `src/scene/nms-player.js` | **Explore 第 4 期核心**：打通 08/`sector:*` 轨道 ↔ 09 地表过渡与多生物群落模板 |
| **M6 轨道与地表战斗层** | 地表 EVA/FPS 战斗（武器手臂、哨兵遭遇）与轨道 EX-27 武装冲突 | `src/combat/combat-sim.js`, `src/combat/combat-scene.js`, `src/encounter-model.js`, `assets/combat/*.glb` | 复用 `CombatSimulation` 无头仿真核，作为可叠加在 `orbit` / `surface` 的战斗状态层接入主引擎 |
| **M7 统一档案与迁移层** | 跨模块持久化（访问、扫描发现、命名、库存、舰船/弹药/殖民地进度） | `src/expedition-ledger.js` | 实现版本化向后兼容迁移器，不清空老版本本地存档 |

---

## 3. 核心冻结接口契约

所有后续详细设计（Phase 1）与编码实现（Phase 2–5）必须严格遵守以下 **6 条冻结契约**：

### 3.1 正交会话状态机（`UniverseSessionState`）
将“空间域”、“载体视角”与“战斗态”彻底正交拆分，避免 `combat` 与 `surface/orbit` 冲突：
```js
{
  scaleLevel: "00" | "01" | ... | "09",
  domain: "cosmos" | "system" | "colony" | "orbit" | "surface",
  rigMode: "observer" | "ship_ext" | "bridge" | "eva_third" | "fps",
  combatActive: boolean, // 战斗作为叠加态，附带 theater: "surface" | "orbit"
  systemId: "solar" | "catalog:<id>" | "sector:<id>" | "proc:<seed>",
  focusBodyId: string | null,
  timeScale: 0 | 1 | 10 | 50,
  qualityPreset: "high" | "balanced" | "eco",
  cleanShotMode: boolean // 一键纯享空镜
}
```

### 3.2 星图分类寻址与科学标注契约（`SystemRegistry & CelestialEntity`）
严禁将科幻奇观星域混入真实天文观测目录：
- **四类唯一寻址前缀**：
  1. `solar`：太阳系（08，JPL/观测参考）
  2. `catalog:<id>`：真实近邻恒星表（06/07，`NEARBY_STARS_26LY` 等观测锚点）
  3. `sector:<id>`：银河特殊奇观航道（如 `sector:imperial-core`、`sector:gargantua-bh` 等 8 大探索星域；在 05 银河星图以独立高亮信标呈现，UI 明确标注为**科幻/奇观航点**）
  4. `proc:<seed>`：银河程序恒星系（程序演化示意）
- **实体元数据结构**：
```js
{
  id: string,
  name: string,
  kind: "star" | "planet" | "moon" | "dso" | "colony" | "poi",
  sourceKind: "observed" | "inferred" | "procedural" | "fictional",
  orbit: { a, e, inc, omega, period, parentId } | null,
  capabilities: { canOrbit: boolean, canLand: boolean, canDock: boolean, hasCombat: boolean }
}
```

### 3.3 渲染宿主与场景生命周期契约（`RenderHost & SceneModule`）
解决 `AtlasScene`（`far=5000`, `exposure=1.32`）与 `ExploreScene`（`far=55000`, `exposure=1.0`, `UnrealBloomPass`）的渲染冲突：
- **单一 `WebGLRenderer` 宿主**：由主引擎唯一持有并管理 `WebGLRenderer` 与共享后处理管线，子模块**禁止**在合入后自行新建 `WebGLRenderer`。
- **模块自报 `RenderProfile`**：切入模块时应用对应配置文件（`fov`、`near`、`far`、`toneMappingExposure`、`bloom: { enabled, strength, radius, threshold }`），支持分尺度大跨度视锥而不互抢全局曝光。
- **强制生命周期与显存门禁**：所有模块统一实现 `mount(hostContext, sessionState)` / `update(dt, sessionState)` / `resize(w, h, dpr)` / `onTransitionOut()` / `dispose()`，切换退出时必须释放临时 `Geometry`、`Material`、`Texture`、`RenderTarget` 并清理 `renderLists`。

### 3.4 输入独占路由与单一音频总线（`InputRouter & AudioBus`）
- **输入焦点状态机**：全局唯一 `InputRouter` 根据 `domain` / `rigMode` / 弹窗抽屉态分发键盘、鼠标、PointerLock 与触控事件；模式切换、窗口 `blur` 或打开星图/档案抽屉时，**强制清空 `held` 按键表并安全释放 PointerLock**，根绝粘滞移动与双模块抢键。
- **单一音频总线**：合并主游戏的 `ExpeditionAudio` 与探索模块的 `bridgeAudio`，全项目只维持一个 `AudioContext`，统一受控于全局静音开关与主音量滑块。

### 3.5 三级资产与单文件 4 MB 体积红线（`TieredAssetPolicy`）
保护 `npm run build`（在线分块 Web）与 `npm run build:html`（离线单文件保底）并存不崩溃：
- **单文件整合版（`dist/atlas-drift.html`）硬性体积红线：`≤ 4 MB`**。
- **分级策略**：
  - **Tier-0（单文件兜底必选）**：大体积高模（如 `eva-explorer.glb` 7.29 MB、`earth-epic.glb` 5.90 MB、`ex27-orion.glb` 2.32 MB）**禁止全量 Base64 内联进统一整合单文件**，单文件版强制使用轻量化过程式几何体或极简代理模型。
  - **Tier-1（轻量关键内联，单文件总内联资产预算 ≤ 1.5 MB）**：仅核心旗舰或极轻量关键模型（如 `starship-explorer.glb` ~55 KB、轻量化空间站代理等）经压缩与预算审计后允许内联。
  - **Tier-2（在线分块 Web 专属）**：全量高精度 Blender `.glb` + Draco 解码器仅在 HTTP/HTTPS 分块构建下按场景异步按需加载（加载失败安全回退 Tier-0）。
- **统一构建与门禁收敛**：后续将 `build:explore` 正式接入 `package.json` 与 `tools/run-checks.mjs` 增量校验图，不再游离于主构建检查外。

### 3.6 统一发现档案与向后兼容迁移（`LedgerMigration`）
针对 `src/expedition-ledger.js` 当前严格校验 `LEDGER_VERSION === 1` 否则整包重置的现状：
- 升级 `LEDGER_VERSION` 时必须提供幂等 `migrateLedger(raw)` 函数，将 v1 的 `visited / discoveries / names / inventory` 无损迁入新版结构；
- 新增领域采用独立可扩展命名空间（如 `explore: { scannedWonderIds, telemetryPoints }`、`fleet: { activeShip, hull, shield, ammoReserve }`、`colony: { dockedIds, completedContracts }`），并继续保持纯本地存储原则与字段白名单校验。

---

## 4. Solar Atlas 演进定位与双向协作

- **Solar Atlas 独立演进重点**：
  - 继续强化科学写实与天文科普深度（太阳系精细天体表面/卫星地质活动、银河光度与悬臂结构、室女座星系团与河外星系目录）。
  - 维持 `tsc + oxlint + vitest + playwright` 全套工程化门禁。
- **跨仓库双向协作边界**（详表见 [CROSS_REPO_ALIGNMENT.md](CROSS_REPO_ALIGNMENT.md)）：
  - **ATLAS DRIFT → Solar Atlas（00–05 主力输出）**：将经过验证的 GPU 河外星系引擎（`createResolvedGalaxies`）、本星系群矮星系群落、CMB 双层球壳、3D 巨洞宇宙网、速度场流线/势阱、紧凑 FBM 星云着色与 5 大深空望远镜 Shader 思路移植进 Solar Atlas，并由 Solar Atlas 的观测星表驱动与标注 `provenance`。
  - **Solar Atlas → ATLAS DRIFT（06–08 科学反哺）**：把 Solar Atlas 验证通过的太阳系物理元数据、木星云带浮雕/行星去贴图化着色、太阳光球细节以及交互体验（反哺空镜、移动端防遮挡 HUD）引入 ATLAS DRIFT 并独立走截图验收。

---

## 5. 详细设计与落地分期路线图

本蓝图已于 **v1.1 冻结**。后续严格按**“先定模块 Spec 並审定视觉/交互门槛，再分期实现与无头浏览器验收”**推进：

| 阶段 | 目标 | 产出物 | 验收门禁 |
| --- | --- | --- | --- |
| **Phase 0（已完成）** | 冻结《统一宇宙总蓝图 v1.1》 | `docs/MASTER_BLUEPRINT.md` | 架构深审通过 + 关键取舍已拍板冻结 |
| **Phase 1（详细设计）** | 按模块补齐交互/视觉/数据结构级 Spec | 4 份独立模块设计稿（按需补 `Spec-S`） | 明确页面布局、状态机流转、RenderProfile 与静态画面验收点 |
| **Phase 2（Explore P2）** | 星舰舰桥内视角 + 轨道武器系统 | `explore.html` 升级版 + `build:explore` 纳入检查 | 独立 Edge 截图 + 视角切换/瞄准开火 0 报错 + 具备 `dispose()` |
| **Phase 3（Explore P3）** | 帝国核心巨型太空殖民地 | 殖民地多级 LOD 与停靠补给交互 | 远/中/近景构图视觉验收 + 入港停泊与补给闭环 |
| **Phase 4（主干融合）** | Explore 融入 `00–09` + `sector:*` 航道 + 08/航道↔09 降落/升空 | `index.html` 统一主游戏 | 十级尺度 + 轨道降落/升空 + 单文件 `≤ 4 MB` 回归全绿 |
| **Phase 5（战斗与档案闭环）** | 接入 `CombatSimulation` 与战斗渲染 + M7 存档迁移 | 完整可玩整合版 | 地表/轨道战斗 + v1→v2 档案无损迁移 + 分块/单文件/多视口全绿 |

### Phase 1 子模块详细设计稿清单
1. **Spec-A《星舰操控、舰桥与轨道武器设计》**（对应 M3 / Explore P2）
2. **Spec-B《巨型太空殖民地与停靠枢纽设计》**（对应 M4 / Explore P3）
3. **Spec-C《00–09 主骨架融合、`sector:*` 航道与轨道降落/升空设计》**（对应 M1+M2+M5 / Explore P4）
4. **Spec-D《战斗接入、输入音频收敛与档案迁移设计》**（对应 M6+M7 + Host）
5. *(可选)* **Spec-S《Solar Atlas 天文图鉴下一阶段演进设计》**
