# ATLAS DRIFT 3D 资产设定图

本目录汇总给 AI 图生 3D、概念细化和 Blender 人工建模使用的视觉参考。图片由内置 ImageGen 根据当前资产资料生成；原始生成文件保留在 Codex 图片目录，本目录副本随项目交付。

## 主要资产板

| 设定图 | 当前模型 / 范围 | 说明 |
| --- | --- | --- |
| `starship-explorer-sheet.png` | `assets/combat/starship-explorer.glb` | 玩家旗舰四视图与驾驶舱、装甲、引擎细节；参考 `docs/art-direction/orbital-port/corvette.png` 的楔形船体语言。 |
| `ex27-orion-sheet.png` | `assets/combat/ex27-orion.glb` | 登陆艇四视图、雷达云台、散热百叶、矢量喷口和腹部接口。 |
| `atlas-station-sheet.png` | `assets/combat/atlas-station.glb` | 帝国神堡全局视图与居住环、生态公园、客运站、货港、旗舰泊位细节。 |
| `colony-fleet-sheet.png` | `assets/combat/colony-fleet.glb` | 客运穿梭艇、模块货船、工程拖船三型同风格编队与视图。 |
| `escort-frigate-sheet.png` | `assets/combat/escort-frigate.glb` | 巡逻护卫舰多视角和推进/传感结构。 |
| `ancient-stargate-sheet.png` | `assets/combat/ancient-stargate.glb` | 古代星门正交视图、分层环体和能量槽细节。 |
| `research-outpost-sheet.png` | `assets/combat/research-outpost.glb` | 三碟面科研前哨、桁架、太阳能/散热板、对接口细节。 |
| `eva-explorer-sheet.png` | `assets/combat/eva-explorer.glb` | EVA 服正背侧视图与头盔、生命维持、手套、靴部细节，供静态模型和后续绑骨参考。 |

## 母港与组件板

| 设定图 | 对应资产 |
| --- | --- |
| `orbital-motherport-3view.png` | 母港总形体参考；`assets/combat/colony-complex.glb` |
| `motherport-components-overview.png` | 母港总体及功能区；`colony-complex.glb`、`port-bearing-hub.glb`、`port-dock-arm.glb` |
| `elevator-anchor-4view.png` | 电梯锚站结构参考；`port-bearing-hub.glb`、`port-dock-arm.glb` |
| `greenhouse-cutaway.png` | 生态温室/居住环参考；`colony-complex.glb` |
| `centrifuge-ring-exploded.png` | 离心居住环结构参考；`colony-complex.glb` |

## 使用限制

- 这些是视觉设定图，不是精确 CAD 工程图；图中文字、比例、背面补全和局部结构可能存在生成误差。
- 图生 3D 时，先把目标资产对应图作为主参考；整站/舰队图用于风格与相对尺度补充。细节特写可辅助 PBR 材质和局部结构。
- 若要替换现有 GLB，需按项目 Blender 管线重建/精修网格、UV、贴图、节点命名和场景尺度，再按 `docs/PROJECT_COMPLETION.md` 的门禁验收；仅有设定图不代表模型或游戏内资源已更新。

## 场景效果图补充

| 设定图 | 对应资产 | 说明 |
| --- | --- | --- |
| `orbital-motherport-natural-perspective.png` | assets/combat/colony-complex.glb | 母港整体场景效果图；按正常焦段和远距离机位呈现，弱化原参考图的广角透视夸张。 |



| `orbital-motherport-epic-scale.png` | assets/combat/colony-complex.glb | 史诗尺度场景效果图；远景完整巨构、地球弧面与飞船尺度参照。 |


## 史诗场景效果图

统一沿用母港史诗版的深空蓝、暖金灯光、地球弧面和文明级尺度表达。每张图是单幅场景概念图，不是正交建模图。

| 场景图 | 对应资产 | 画面主题 |
| --- | --- | --- |
| `epic-atlas-citadel.png` | `assets/combat/atlas-station.glb` | 神堡中央塔、五条居住臂、环形生态区和港口。 |
| `epic-ancient-stargate.png` | `assets/combat/ancient-stargate.glb` | 巨型古代星门与接近飞船、行星弧面。 |
| `epic-explorer-flagship.png` | `assets/combat/starship-explorer.glb` | 旗舰掠过巨型母港，以结构作尺度对照。 |
| `epic-colony-fleet-arrival.png` | `assets/combat/colony-fleet.glb` | 客运、货运和工程舰抵达母港。 |
| `epic-orbital-colony.png` | `assets/combat/colony-complex.glb` | 生态殖民环、贯通航道与太空电梯锚塔。 |
| `epic-research-outpost.png` | `assets/combat/research-outpost.glb` | 多天线科研前哨在地球轨道运行。 |


### 追加场景（续）

| 场景图 | 对应资产 | 画面主题 |
| --- | --- | --- |
| `epic-ex27-docking-approach.png` | `assets/combat/ex27-orion.glb` | EX-27 登陆艇驶向生态母港外部泊位。 |
| `epic-escort-frigate-convoy.png` | `assets/combat/escort-frigate.glb`, `colony-fleet.glb` | 护卫舰为客运与货运编队护航。 |
| `epic-eva-exterior-repair.png` | `assets/combat/eva-explorer.glb` | EVA 探索员在环形母港外壁进行维修作业。 |
| `epic-motherport-drydock.png` | `assets/combat/port-dock-arm.glb`, `port-bearing-hub.glb`, `ex27-orion.glb` | 巨型干船坞内部的登陆艇检修与港区结构。 |

## 成熟期太空城市功能图

- `mature-orbital-city-functions.png`：城市整体布局与五类核心功能剖面。
- `mature-orbital-city-functions.md`：局部面板的中文功能图例与系统关系。


- `mature-orbital-city-scaled-concept.png`：标注概念尺度的成熟期太空城市图；数值基准见同名 Markdown 说明。


- `mature-orbital-city-tech-white.png`：科技白、尖耸未来城市风格的尺度版总图。


- `mature-long-cylinder-city-fusion.png`：超长旋转居住筒、内壁城市、隐藏式端部轴承、聚变主能源的概念总图；比例及假设见同名 Markdown。

