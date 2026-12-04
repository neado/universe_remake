# Spec-C：00–09 主骨架融合、`sector:*` 航道与轨道降落/升空设计

> 状态：**详细设计草案待审阅**（2026-12-02）  
> 对应总蓝图模块：**M1 + M2 + M5（Explore 第 4 期 / 全尺度打通）**  
> 上位依据：[MASTER_BLUEPRINT.md](MASTER_BLUEPRINT.md)（v1.1 已冻结） · [CROSS_REPO_ALIGNMENT.md](CROSS_REPO_ALIGNMENT.md) · [SPEC_A_BRIDGE_AND_ORBITAL_WEAPONS.md](SPEC_A_BRIDGE_AND_ORBITAL_WEAPONS.md) · [SPEC_B_EQUATORIAL_RING_COLONY.md](SPEC_B_EQUATORIAL_RING_COLONY.md)

---

## 1. 现状基线与第 4 期融合目标

### 现有代码基线
- **主游戏骨架**：[index.html](file:///d:/Projects/univee-remake2/index.html) · [main.js](file:///d:/Projects/univee-remake2/src/main.js) · [scene.js](file:///d:/Projects/univee-remake2/src/scene.js)（00–06 大尺度与银河、07/08 星系、09 火星与太阳系/程序行星地表 `surface-expedition.js`）。
- **独立探索模块**：[explore-scene.js](file:///d:/Projects/univee-remake2/src/explore/explore-scene.js)（已具备开普勒公转、时间流速、星舰巡航、舰桥/轨道武器[Spec-A]、超巨型赤道环[Spec-B]、5 大深空望远镜 DSO）。

### 第 4 期融合总目标
将分散的探索模块正式并入主游戏 `00–09` 骨架，**让用户在一个应用内完成从 930 亿光年宇宙网到行星地表脚印的无断层远征**：
1. 在单一 `EngineHost`（共享 `WebGLRenderer` + 统一 `RenderProfile`）下无缝切换 **00–06 宏观大尺度**、**07–08 探索级动态恒星系（`solar` / `catalog:*` / `proc:*` / `sector:*`）**、**赤道环殖民地开放世界** 与 **09 行星地表/轨道**；
2. 在 05 银河系引入独立的 **`sector:*` 科幻奇观航道层**，科学边界零混淆；
3. 打通 **轨道伴飞 ↔ 大气再入降落 ↔ 09 多样化行星地表 ↔ 升空重返实时轨道** 完整闭环；
4. 守住双构建交付约束：`dist/index.html` 全量高模异步按需加载；`dist/atlas-drift.html` 离线单文件严格 **≤ 4 MB**。

---

## 2. 单一渲染宿主融合方案（`EngineHost`）

为解决 `AtlasScene` 与 `ExploreScene` 合并后的相机视锥、后处理曝光与显存冲突，建立统一宿主控制器 `src/host/engine-host.js`：

| 尺度 / 域 (`domain`) | 托管引擎模块 | 应用的 `RenderProfile` | 生命周期边界 |
| --- | --- | --- | --- |
| `00–06` (`cosmos`) | `AtlasScene` 宏观层 | `fov: 52`, `near: 0.1`, `far: 5000`, `exposure: 1.32` | 保留稳定银河按需帧调度与 6200 星拾取 |
| `07–08` / `sector:*` (`system / orbit`) | 升级后的 `ExploreScene` 底座（支持 `solar`、`catalog:*`、`proc:*`、`sector:*`） | `fov: 40–54`, `near: 0.35`, `far: 55000`, `exposure: 1.0`, `Bloom(0.12, 0.24, 1.85)` | 通过外部注入 `sharedRenderer`，切出时强制调用 `dispose()` 与 `renderLists.dispose()` |
| `colony` (`Layer-1` 赤道环开放世界) | `ColonyRingWorld`（Spec-B） | `fov: 55–72`（随车速）, `near: 0.2`, `far: 12000`, `exposure: 1.05` | 千栋楼宇/车流/行人走 `InstancedMesh`，退出完全卸载 |
| `09` (`surface`) | `AtlasScene.buildSurface` + `CombatSimulation`（Spec-D） | `fov: 58–68`, `near: 0.1`, `far: 3200`, `exposure: 1.25` | 保留既有地表漫游、中继扫描、POI 采集与战斗 |

*注：独立调试入口 `explore.html`（`npm run build:explore`）与 `combat.html`（`npm run build:combat`）继续保留，共用同一套模块源码，互不拷贝逻辑。*

---

## 3. 05 银河系 `sector:*` 奇观航道接入（科学隔离）

- **空间表达**：在 05 银河系星图中保留 6,200 颗普通恒星，同时额外挂载一层**青金六边形「奇观航道信标」（8 个 `sector:*` 节点）**，例如 `sector:imperial-core`（帝国核心 · 赤道环）、`sector:carina-pillars`（船底座星域）、`sector:gargantua-bh`（克尔黑洞奇点）等。
- **科学边界硬约束**：
  - 银河筛选条提供「显示科幻奇观航道」开关（默认开启，可一键隐藏）；
  - 选中 `sector:*` 航标时，详情卡左上角强制显示 **`科幻奇观星域 · 非实测星表`** 徽章，与 `catalog:*`（真实近邻星表）和 `proc:*`（程序演化示意）彻底区分。
- **双路径直达**：
  - **路径 1（大尺度下潜）**：在 05 银河直接点击青金奇观信标进入 `07` 对应 `sector:*` 动态星系；
  - **路径 2（星舰跃迁）**：在任意恒星系驾驶星舰时，打开 `[M]` 星图抽屉即可跨星系曲速跃迁至 `solar`、`sector:*` 或已访问的 `proc:*` 星系。

---

## 4. 07/08/`sector:*` ↔ 09 轨道降落与升空闭环

将原有独立在 `08` 太阳系面板中的“登陆火星”按钮，升级为**在全宇宙所有可着陆天体（太阳系、程序星系、`sector:*` 奇观行星）轨道上亲手飞近触发的无缝升降体验**。

### 4.1 天体着陆能力与群落映射扩展
在 `surface-expedition.js`（`getExpeditionBiome`）现有群落基础上，补充与探索模块行星类型一一对应的地表风格（全过程式地形与天空配色，不增 GLB）：

| 星球类型 (`planetType` / ID) | 可否着陆 (`canLand`) | 对应 09 地表生物群落预设 | 地表特色视觉要素 |
| --- | --- | --- | --- |
| `mars` / `desert`（火星、赤沙边防星等） | 是 | 经典赭红峡谷荒漠（保留既有基线） | 铁锈红沙丘、风蚀岩柱、中继站 |
| `moon` / `mercury`（月球、灰岩卫星） | 是 | 无大气深黑星空 + 高反差环形山灰岩 | 锐利太阳硬影、低重力高跳跃感 |
| `ice`（米勒冰洋星、木卫二、冰裂卫星） | 是 | 极寒冰原与湛蓝裂隙天穹 | 冰晶高光地表、蓝白微光晶簇与雾气 |
| `lava`（赫菲斯托斯、穆斯塔法裂壳星） | 是 | 黑曜石玄武岩地壳 + 暗红火山灰天穹 | 地表低洼熔岩裂隙发光带 + 灰烬飘浮粒子 |
| `toxic`（金星、琥珀毒雾外行星） | 是 | 浓厚琥珀硫雾大气 + 黄绿化学晶体地形 | 低能见度指数雾、硫磺色高空散射 |
| `ecumenopolis`（新科洛桑都市星） | **转入赤道环停靠** | 不走荒野 09 地形，直接触发 **Spec-B 赤道环四幕入港演出** | 开放世界都市星港、无人车流与赛车 |
| `gas` / `iceGiant`（木/土/天/海） | 否（高空轨道观测） | 显示「气态巨行星无固态表面 · 维持轨道云顶巡航与辐射带扫描」 | — |

### 4.2 大气再入降落序列（Orbit → Surface，3.5 秒）
当玩家在星系中驾驶旗舰靠近可着陆行星进入伴飞半径后，HUD 出现高亮按钮**「执行大气再入降落 [L]」**：
1. **0.0s–1.4s（离轨推进）**：旗舰（或下放的 EX-27 登陆艇）翻转机头俯冲向行星昼夜晨昏线附近，行星球体在视野中迅速放大铺满屏幕；
2. **1.4s–2.6s（大气摩擦电离鞘）**：若目标有大气层（如火星/冰洋/毒雾），视口边缘与船首外围燃起半透明**等离子再入火光 Shader**与剧烈气动抖动，随后穿入柔和云雾层白/色温过渡淡化；无大气卫星则展示纯真空反推减速制动；
3. **2.6s–3.5s（稳态触地衔接）**：宿主卸载 `ExploreScene`、挂载 `AtlasScene.buildSurface(markers)`，镜头从俯冲天空平稳拉平至 `lander` 登陆艇旁待命的 EVA 角色身上（**支持 `[Space]` 快进跳过过渡**）。

### 4.3 地面升空返轨序列（Surface → Orbit Ascent，2.8 秒）
1. 玩家在 09 地表回到 `lander` 登陆艇旁按 `[E]`（或点击 HUD「登舰升空」）；
2. 进入经典的 `orbit` 爬升段（保留当前测试验收认可的 `高度 km / 油门 % / 速度` HUD 反馈），可选择**在高层轨道停留驾驶（甚至触发轨道 EX-27 战斗）**，或持续拉升冲破大气卡门线；
3. 冲出卡门线（`altitude >= 120 km`）或点击「切回星舰航行」后，无缝切回该行星当前的实时开普勒公转轨道旁伴飞状态（`ship_ext` / `bridge`），且**刚才地表采集的资源、击杀与扫描发现全部实时同步入 `ExpeditionLedger` v2**！

---

## 5. 双构建体积预算与分包架构（死守单文件 ≤ 4 MB 红线）

融合全部模块后，`build.mjs`（分块 Web）与 `build-html.mjs`（离线单文件）严格执行以下产物配额：

| 资产 / 代码单元 | 分块 Web (`dist/index.html`) | 离线单文件 (`dist/atlas-drift.html`) |
| --- | --- | --- |
| 核心引擎 + `00–09` + `Explore` + `ColonyRing` + `CombatSimulation` 源码（压缩 JS + CSS） | 分包按需加载（首包 < 1.1 MB） | 全部内联（约 **1.4–1.9 MB**） |
| `starship-explorer.glb` (55 KB) | 异步加载 | 可按 Tier-1 预算内联（~75 KB Base64）或走过程式兜底 |
| `atlas-station.glb` (786 KB) / `ancient-stargate` (41 KB) / `outpost` (50 KB) / `colony-fleet` (38 KB) / `frigate` (11 KB) | 异步按需加载 | 除极轻组件外，**主建筑主体在单文件版优先走过程式几何体**，单文件内联总预算严格控制 **≤ 1.0 MB** |
| **`eva-explorer.glb` (7.29 MB) / `earth-epic.glb` (5.90 MB) / `ex27-orion.glb` (2.32 MB) / `fps-viewmodel.glb` (891 KB)** | 仅在进入对应 08 地球近景或 09/轨道战斗时按需加载 | **严禁内联！** 100% 自动回退至已有过程式几何体兜底 |
| **预期总产物大小** | 按需分块下载，首屏秒开 | **约 2.1–2.9 MB（稳守 `≤ 4 MB` 红线）** |

---

## 6. 验收门槛（Gate-C）

1. **双构建与红线门禁**：
   - `npm run build`、`npm run build:html`、`npm run build:explore`、`npm run build:combat` 全部 PASS；
   - `dist/atlas-drift.html` 实测文件大小严格 **`≤ 4,194,304` 字节**，且在 `file://` 断网环境下 0 外部资源请求。
2. **科学边界与寻址验证**：
   - 无头 Edge 验证 `05` 银河星图 `sector:*` 航标正确显示「科幻奇观星域」标签，且可一键隐藏；`catalog:*` 真实星表与 `proc:*` 不受污染。
3. **跨尺度全闭环浏览器旅程（`1280×800` + `390×844`）**：
   - `00 宇宙网` → `05 银河选星` → 进入 `sector:imperial-core`（体验赤道环入港、地面探索/赛车、升空）→ 跃迁至 `solar` 太阳系（验证开普勒公转与时间流速）→ 飞近火星执行**大气再入降落** → 进入 `09` 地表完成采集与中继扫描 → **登舰升空返回火星实时轨道**；
   - 全程页面/控制台/WebGL 异常为 `0`，且每步切换前后显存清理无报错。
