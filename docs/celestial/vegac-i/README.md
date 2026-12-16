# Vega-M1 · 冰月测温

**候选组件，未接入原生游戏。** [10 张独立实拍与冻结构建](evidence/README.md)包括 8 张组件渲染、2 张原生游戏旧版基线。全程由隔离的无头浏览器操作，未连接用户前台浏览器。

| 核验项 | 本轮结果 |
| --- | --- |
| 身份 | 物理 ID `vegac-i`，显示名 Vega-M1；`vega / vega-c / vegac-i`，目录键 `moon:vega:vegac-i`，不是同一母星的 Vega-M2 |
| 唯一登记入口 | `atlas-orbit:vegac-i`。目录键是选择别名，不是另一个入口 |
| 组件独立验收 | 通过：四个机位、三种视图、点选和方向键采样、光向调整、同照对比、暗面无值、窄屏、Esc 和按钮退出、再次进入与载入中取消 |
| 旧版原生基线 | 通过：进入织女星目录，点选 Vega-M1，按 4 进近轨，核对第一视角，按 V 切换追尾并确认画面及相机文案变化，按 X 退出，复核原系统、母星及月球 ID |
| 新组件原生验收 | **未测**。需协调员接线后，在同一冻结游戏构建中重复进入、观测、退出。未测恢复原相机变换及焦点、完整航次、真机移动端或着陆 |
| 开发基准 | `798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc` |
| v2 锁 | `d3fceb29dfc0b5fc5011402db6ca0192ff367fb1b1bdb6766caa2ed1f9f9cdd6`，工作者 `dot-atlas-6b22410800b483e89ac0919180dba1e9`，槽 5 |

## 玩家可以验证什么

先在「霜冠坑」钉住中心测点，再切到「暗原盆地」。仪器会把两处都置于垂直入射条件，排除光照角度差异。在冻结样本中，暗原测点比坑心低反照率，标准直射下约暖 **38.4 K**。这不是实测温差，也不能把两个不同光向下的即时温度直接相减来复现。切换到反照率视图，再改变光向：地表反照率图不变，热平衡读数会变。虚线横切月面，剖面自左向右显示这条线的整个可见半球，金线是当前测点。

## 观测、类比和虚构边界

- **观测**：[NASA 的哈勃及韦布观测](https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/)支持织女星周围存在碎屑盘，不能据此认定本游戏中的 Vega c 或 Vega-M1 存在。
- **形态类比**：[NASA/JPL 木卫三撞击射纹](https://www.jpl.nasa.gov/images/pia00334-crater-rays-on-ganymede/)展示冰质喷出物形成的亮纹以及假彩色判读。这里用独立的程序纹理组织假设的放射纹，不移植木卫三的数据、尺寸或年代；不能用图上亮暗反推真实成分。
- **虚构**：冰巨星、环、卫星、霜冠坑、暗原、高地、地形、反照率及相对视尺寸均为游戏设计。目录的 `radius: 0.32` 是展示值，未换算为物理半径。背景母星只给出方位参照，不由光向滑杆驱动。标尺坐标为朝向观察者的正投影，中心为原点，单位为图上月半径；不是经纬度。场景没有真实观测照片。可见光使用增强的起伏和色调，不是辐射定标图。
- **推演**：采用无大气、无传热、无夜间储热的局部瞬时平衡近似。形式参考 [Burdanov 等原始研究的补充材料，第 37 页](https://ntrs.nasa.gov/api/citations/20240015810/downloads/Burdanov%20de%20Wit%202025_JWSTasteroids.pdf#page=37)，这里固定束射修正为 1，并以程序表面的局部有效宽带反射比例 A 作为输入，不是该论文对目标的反演结果。

取游戏目录给定的相对光度 40.1，固定距离 1.52 × 10⁹ km（半长轴，不随轨道走时变化），参考辐照度 1361 W/m²，1 au 取 149597870.7 km。若 μ 为光向与局部球面法线的夹角余弦，S 为按距离平方反比缩放后的辐照度，则：

```text
S = 1361 × 40.1 / (1520000000 / 149597870.7)²
T = [S (1 − A) μ / (0.95 σ)]^(1/4)       μ > 0
ΔT = T(当前测点, μ=1) − T(钉住测点, μ=1)
```

σ 取 5.670374419 × 10⁻⁸ W·m⁻²·K⁻⁴，发射率假设 0.95。A 截在 0.12–0.90。热图色标 100–310 K，范围外颜色饱和，数值读数不按色标限幅。μ ≤ 0 时标为「无直射」，不报告 0 K。未计入坡面遮挡、反射回照、潮汐热、相变、升华和物质输运；暖区数值不代表当地能稳定留冰或有液态水。剖面示意只覆盖朝向观测者的半球。

## 协调员接线

1. 仅当 `systemId === 'vega'`、`bodyId === 'vega-c'`、`moonId === 'vegac-i'` 对应上述入口时，向专用、具有明确高度的宿主节点挂载 [index.mjs](../../../src/celestial-observers/vegac-i/index.mjs) 导出的 `mountVegaM1(container, { onExit })`。该模块还导出 `ID`、`ROUTE`、`DESTINATION`。
2. 主机暂停自身飞控和全局快捷键，保留所选项、相机与原焦点；组件使用 Shadow DOM，仅在输入或尺寸变化时重绘。鼠标或触控点选可见月面，聚焦画布后方向键移动测点，Shift 加大步长。退出按钮或 Esc 释放组件并回调一次 `onExit({ id, route })`；宿主据此恢复游戏状态。外部切换目标应调用返回对象的 `destroy()`，可重复调用且不触发回调。
3. 接线后需从目录或导航选中 Vega-M1，操作机位、热图、钉选和光向，再退出并尝试切换到 Vega-M2，核验选中、视角、键盘焦点、无重复 UI 和无泄漏。共享入口、渲染器、目录及队列均未改动。

## 可复验性

变更仅在 `src/celestial-observers/vegac-i/`、`tools/celestial-tests/vegac-i/`、`docs/celestial/vegac-i/`。代码、测试、冻结构建及原图在同一候选分支。Node 24.24.0；浏览器依赖与缓存均在工作树外；测试通过 CommonJS 查找 Playwright 1.62.1、esbuild 0.24.2。设置 `CHROME` 指向已解包的 Chromium，`OUT` 指向独立临时目录，`DIST` 指向未经修改的主图谱构建。测试脚本只监听本机回环端口；不要并行占用超出共享上限的完整游戏浏览器。

```sh
T=tools/celestial-tests/vegac-i
E=docs/celestial/vegac-i/evidence
node --test "$T/field.test.mjs"
node "$T/freeze.cjs" "$OUT/vega-m1.html"
cmp "$E/vega-m1.html" "$OUT/vega-m1.html"
node "$T/observe.cjs" "$OUT" "$OUT/components"
node "$T/native.cjs" "$DIST" "$OUT/native"
(cd "$E" && sha256sum -c SHA256SUMS)
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 5 --id vegac-i
```

本轮单元与证据测试 5/5 通过；在可访问私库的非浅克隆中，仓库原版 guard 返回 ok: true，核验锁、分支及 26 个目标文件。本候选不表示已被协调员验收或已合并。
