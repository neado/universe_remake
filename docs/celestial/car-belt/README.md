# 船底座主小行星带 · 双站测距

**[原生返工及接线建议（待验收）](evidence/native-v1/README.md)**。以下为历史交接，仅对应原候选 f01ee2f，不作为本轮原生证据。

**候选组件，尚未接线。** [11 张原图和冻结构建](evidence/README.md)包括 8 张独立组件渲染、3 张旧版原生游戏实拍。两组不是同一构建，不能合并计算成新组件的原生验收。

- 稳定 ID：`car-belt`；原生名称「船底座主小行星带」，类型「3D 碎岩小行星环带」；所在系统 `carina-pillars`（船底座星域 · Carina Giant）。
- 唯一登记入口：`deep-approach:car-belt`。Deep Explore 环境下从天体导览进入，含「跃迁」与点击条目标题巡礼两种操作；不是行星表面、星内循环跃迁目标或太阳系目录别名。
- 工作者 `dot-atlas-6b22410800b483e89ac0919180dba1e9`，槽 3，候选分支 `atlas/dot-work/car-belt/dot-atlas-6b22410800b483e89ac0919180dba1e9/slot-3`。
- 开发基准 `79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3`；v2 锁 `3fb5117727ca84358f2f72bb1af4e319cbe57ca511365e76d2e72fc8d827dc32`。
- 补丁仅含 `src/celestial-observers/car-belt/`、`tools/celestial-tests/car-belt/` 与 `docs/celestial/car-belt/`。未改共享入口、渲染器、目录、队列、原生构建或部署。

## 如何看出远近

先看 05「刻痕」，再看 08「回声」。两次都让左右两站各采一次。前者的岩心跨过近 300 像素，后者只移了约 43 像素（1440 × 900，基线 12 km）。青色十字跟随岩心，金色空圈保留对侧位置。水平拖动可连续扫过两站；也可直接按 A、B 两个按钮。把基线从 12 拉到 18 km，再补采另一站：视差增大 50%，测得距离应保持不变。切换视场或调整基线都会清除上一对读数。「原理」解释计算过程，Esc 先关闭说明，再退出观测。

## 哪些是真实知识，哪些是模型

- **观测依据**：[NASA Asteroid Facts](https://science.nasa.gov/solar-system/asteroids/facts/) 描述太阳系小行星常有不规则外形和撞击坑；[ESA Parallax](https://www.esa.int/articles/about-us/directorates/science/gaia/parallax) 解释改变观察位置后，近处物体相对远景发生位移以及如何由几何关系推得距离。这里没有船底座此岩带的观测数据，也没有沿用任何任务照片。
- **推演**：静态岩心在两台等焦平行针孔相机中间的法线上，基线 B 垂直光轴，焦距 f 用 CSS 像素计；两站横向偏移分别为 ±fB/(2D)，总视差 Δ = fB/D，轴向距离 D = fB/Δ，两条视线总夹角 2 atan(Δ/(2f))。这是受控的几何自校验，不是图像自动匹配、实测深度或地球周年视差。忽略自转、时间差、畸变和光行时；离轴碎片只作景深示意。
- **游戏设定**：[系统目录](../../../src/explore/explore-systems-catalog.js) 的环带半径 1380–1740、碎岩计数 460 均为游戏参数。组件按半径等分八段，每视场含 460 块程序生成碎岩（含视野外部分），不是八次独立天文普查。仅在教学局部坐标使用虚构的千米数，绝不把游戏半径当公里。
- **虚构表现**：八个名称、岩心距离、大小、坑形、倾斜构图、尘带、巨星、背景色与镜头炫光均为艺术选择。距离为 40–280 km、基线为 4–18 km。碎岩由确定性起伏场、坑缘、法线与定向阴影生成；双站之间重用同一表面并按深度平移。不是自由飞行的完整 3D 物理仿真，极限视点不重算岩体背面或相互投影。

## 给协调员的接线说明

从 [index.js](../../../src/celestial-observers/car-belt/index.js) 按需导入 `mountCarBelt`、`targetId`、`route`。在原生 `car-belt` 跃迁到达或巡礼中提供独立「双站测距」动作，不要替换原有跃迁、电影巡礼及其他天体的入口。

```js
const observer = mountCarBelt(sizedHost, { onExit: restoreFlight });
// 外部切场或卸载时，宿主也可调用 observer.dispose()，再自行恢复飞行。
```

宿主应提供宽高明确的容器，保存并暂停飞行输入、相机与巡礼推进，挂载期间隔离原生全局快捷键和焦点；在退出时恢复原入口、相机与输入。组件使用独立 Shadow DOM / Canvas 2D，关闭按钮与 Esc 卸载后调用一次 onExit，外部 dispose 可重复调用且不触发 onExit。组件不写游戏存档、全局对象或原生渲染器。首次切换视场会同步生成地形，拖动时复用当前视场；低端机帧率尚未测量。

## 实测边界

1. **旧版原生游戏实拍，通过**：[运行记录](evidence/native.txt)。在同一份未注入组件的 Explore 冻结构建上，`?system=carina-pillars` → G 天体导览 → 船底座主小行星带「跃迁」→ 目标锁定并到达，chase 坐标约 (-551.6, -134.8, 1154) → B 舰桥观察 → C 两次返回 system。再次 G → 点天体标题，巡礼锁定 `car-belt`，cruise 坐标实际变化，Esc 后回到 chase，巡礼状态清除。未把返回系统视角误记为清除目标锁。
2. **组件渲染，通过**：[运行记录](evidence/component.txt)。全 8 视场逐对比较独立画布像素摘要、核对距离；基线重测、拖动、说明层、Esc、重新进入与退出按钮通过。另做桌面浏览器 390 × 844、720 × 375、960 × 540 视口操作检查，非手机真机。Linux 独立无头 Chromium 138.0.7204.0；Fontconfig 匹配 Noto Sans CJK SC 与 DejaVu Sans，人工核对原生及组件 PNG 中的中文标题、英文和数值。窄屏复测不计入交图张数。
3. **新组件集成原生，未测**：没有原生挂载、返回现场、输入冲突、真机触控、存档恢复或原生性能的通过结论。协调员接线后须用同一冻结新构建复跑登记入口两条路径和两种退出方式，核实原生飞行控制恢复。

## 可复核步骤

Node 24.24.0，three 0.160.1、esbuild 0.24.2；Playwright 1.62.1 来自隔离的测试依赖，未改变仓库依赖。配置可用的独立无头 Chromium（可用 CHROMIUM 指定）及中文字体，输出和缓存均在单槽临时目录。以下从候选根执行，先完成正常开发依赖安装；OUT 为独立输出目录，STOCK 为按上述基准完整导出的、已安装开发依赖的独立目录。原生测试须遵守共享机器完整游戏浏览器上限。

```sh
T=tools/celestial-tests/car-belt
E=docs/celestial/car-belt/evidence
node "$T/check.mjs"
node tools/check-carina-belt-warp.mjs
node tools/check-explore-guide.mjs
node "$T/freeze.mjs" "$OUT/instrument.html"
cmp "$OUT/instrument.html" "$E/instrument.html"
node "$T/component.mjs" "$OUT/instrument.html" "$OUT/standalone"
(cd "$E" && sha256sum -c SHA256SUMS)
(cd "$STOCK" && node tools/build-explore.mjs)
(cd "$STOCK/dist/explore" && sha256sum atlas-explore.html)
node "$T/native.mjs" "$STOCK/dist/explore/atlas-explore.html" "$OUT/stock"
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 3 --id car-belt
```

静态检查覆盖目录身份、八段边界端点、360 组测距几何与退化输入；原版带区跃迁和导览检查通过。原生飞行是实时场景，不同运行中的截帧时刻不要求逐像素一致。原版 guard 只验证锁、基准和改动范围，不替代集成验收。
