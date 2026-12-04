# ATLAS DRIFT 战斗模块 3D 资产规范（`.glb`）

本目录用于存放按概念设定图生成的写实 PBR / 骨骼动画 `.glb` 资产，战斗模块会自动加载、归一化尺度并绑定战斗驱动节点。

## 1. 标准文件槽位

| 槽位 | 默认文件名 | 目标尺度 | 说明 |
| --- | --- | --- | --- |
| `eva` | `eva-explorer.glb` | 身高归一化 `1.80 m`，脚底贴地 `y = 0` | 第三人称 EVA 战斗探测服（支持静态模型或 Mixamo/Blender 绑骨动画） |
| `ex27` | `ex27-orion.glb` | 最大水平翼展/机身归一化 `5.40 u`，中心原点 | EX-27 ORION 深空探索飞船（地表停靠、CAS 通场支援与轨道空战共用） |
| `fps` | `fps-viewmodel.glb` | 保持第一人称相机空间尺度 | 第一人称手套手臂 + 武器模型（支持换弹动画 Clip） |

> 放入 `.glb` 后，将同目录 `manifest.json` 对应槽位的 `"enabled"` 改为 `true` 即可启动自动加载；**也可以直接在战斗界面按 `M` 打开「模型资产 / 三视图检视台」，将 `.glb` 拖入窗口或点击导入，立即在 360° 审视并进入实战。**

## 2. 推荐骨骼与节点命名（自动识别，不强制）

- **角色骨骼（Mixamo / Blender / 通用）**：自动匹配 `Hips`, `Spine`/`Spine2`, `Head`, `RightHand`/`Hand_R`/`R_arm_*`, `LeftHand`/`Hand_L`, `WeaponRoot` 等节点，用于挂载武器和计算枪口世界坐标。
- **角色动画 Clip**：自动匹配名称包含 `idle`, `walk`, `run`/`sprint`, `aim`/`grip`, `fire`/`shoot`, `reload`, `dash`/`dodge` 的动画片段。
- **EX-27 节点/材质**：名称包含 `radiator`/`heat`/`louver` 的材质或网格会随轨道散热槽发热变红；名称包含 `dish`/`radar`/`sensor` 的节点会在锁定目标时自动偏转；名称包含 `engine`/`thruster`/`nozzle` 的节点自动挂载离子尾焰。
