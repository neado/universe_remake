# Vega-D2｜双弦断带

[11 张原始截图及分级索引](evidence/README.md) · [候选组件冻结构建](evidence/observer.html) · [SHA-256](evidence/SHA256SUMS)

**候选，未集成。** 织女星预设的 Vega d 第二颗卫星。唯一登记入口为 `atlas-orbit:vegad-ii`；导航别名 `moon:vega:vegad-ii`，显示名 `Vega-D2`，物理 ID `vegad-ii`。不包括同系统其它天体。

| 项目 | 结果 |
| --- | --- |
| 独立组件 | 点击进入，逐站观测，旋转、滚轮缩放、切换相对高差、放置地貌标记，Esc 退出，重新加载后回到标记，窄屏用按钮退出。通过。 |
| 旧版原生基线 | 开发基准的未修改主星图：织女星系 → G → 选择 Vega-D2 → 第一视角 → V 切换追尾 → G 验证当前项 → Esc 关菜单 → X 返回。通过。未加载候选材质。 |
| 新组件原生验收 | **未测**。只在单元检查中通过原生近轨舞台的注入接口构建了候选网格，不等于从主游戏进入新组件。 |
| 其余边界 | 未测移动真机、性能预算、正常运动模式、控制器、多 GPU、登陆或整条远征回归。390×844 为桌面浏览器窄屏。 |

## 观测、推演和虚构

- **观测背景**：[NASA 的哈勃与韦布织女星盘观测](https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/)支持碎屑盘背景，不支持本候选的行星、卫星或地貌。银河坐标与碎屑盘不是这台独立近景观察器的画面。
- **类比和推演**：[伽利略号拍到的木卫三沟带](https://science.nasa.gov/photojournal/ganymede-groove-lanes/)可见交错断裂、明暗坡面和沟底；[沟槽与撞击坑](https://science.nasa.gov/photojournal/grooves-and-craters-on-ganymede/)用于区分坑壁与坑底。此处假设一层经历两期拉伸、一次大撞击的冷脆表壳。以球面单位向量到两组扰动平面的有符号距离产生沟槽，窄带在宽带上重写坡度；随机小坑在沟带上衰减，老盆地边缘部分被切过。此模型不估计真实年代、轨道潮汐或冰层成分。
- **纯设定**：Vega d、Vega-D2、弦眼坑、南侧残盆及所有方位、色相、相位角均为游戏设计。不同视距共用同一物体坐标，非卫星照片。目录半径 0.28 仅用于显示；物理半径、重力、温度未知。R 指球体渲染半径，距离从球心算。假色按程序相对高度赋色，再受光照调制；不是测高图、仪器波段或温度。光照用当前视角和相位角搭建，切换站位不是按真实时间演算的连续轨道。

## 请协调员接线

1. 仅对 `vega/vega-d/vegad-ii` 在主星图 `satelliteMesh` 与近轨卫星工厂中选择 [makeVegaD2Globe(radius)](../../../src/celestial-observers/vegad-ii/globe.js)，原样传入当前比例的显示半径。保留舞台世界光向量 `uLight`，默认 `uRelief=0`；此设定为无大气表面，近轨传入 `airless: true`，避免通用气壳。其他 ID 走原逻辑，不修改登陆规则。
2. 在当前 D2 近轨提供明确的观测入口。向独立、定高的空宿主调用 [mountVegaD2(host,{onExit})](../../../src/celestial-observers/vegad-ii/station.js)，暂停背景输入并保存相机。退出回调恢复原近轨及焦点；宿主销毁时调用其返回的清理函数。观察器只在标记时保存本机键 `atlas.vegad-ii.pin.v1` 的两个虚构经纬度；禁用存储时退回本次会话。
3. 接线后在同一正式构建重走 G → Vega-D2 → 观测 → 切换透视和高差 → 退出 → 重进复查标记 → X；核对邻居 Vega-D1 和母星不变。请由协调员完成正式验收并更新队列。

## 复核

- 工作身份 `dot-atlas-quasar-b31f2a7d`，槽 3，v2 锁 `b4ff0f2ab6f3f63f86c41bf7106a874c469203c589a2690abc85a35fc428a479`。
- 开发基准 `798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc`。
- 冻结产品 `de25fbfc289597e5630e5d020d73cc94e1f690310d183010aabd749ef75812e0`。本候选仅增加 `src/celestial-observers/vegad-ii/`、`tools/celestial-tests/vegad-ii/`、`docs/celestial/vegad-ii/`。
- Node 24.24.0、three 0.160.1、esbuild 0.24.2。测试运行器 Playwright 1.62.1 由外置环境提供，浏览器使用每槽独立的 profile、临时目录与 Fontconfig 缓存。Noto Sans CJK SC 已由 fc-match 匹配并目检截图。所有检查从仓库根运行，重拍时可设 `VEGAD2_OUT` 定向至单独的取证目录。
- 原生基线在 Chromium 133 三次尝试均在点击目标后、到达近轨前报 `Target crashed`；缩小视口也未消除。切至完整解包的 `@sparticuz/chromium@141.0.0` 并通过原生返回参数预选母星与卫星后，真实 G 菜单路径通过，未修改游戏。未隔离出崩溃的单一原因。

```sh
npm ci --ignore-scripts
node tools/celestial-tests/vegad-ii/check.mjs
node tools/celestial-tests/vegad-ii/freeze.mjs
# BROWSER_EXECUTABLE 指向已解包的独立 Chromium；组件使用 133.0.6943.0。
node tools/celestial-tests/vegad-ii/capture.mjs
node build.mjs
# 切换至 141.0.7390.0，遵守共享机完整浏览器并发限制。
node tools/celestial-tests/vegad-ii/native.mjs
node tools/dot-coordination.mjs guard --worker dot-atlas-quasar-b31f2a7d --slot 3 --id vegad-ii
```

原版 guard 以远端锁有效、队列仍开放为前提；交接后状态可能变化。重拍的像素可能随 GPU、字体、游戏帧时序而异；[截图校验表](evidence/SHA256SUMS)只标识本次冻结的原件。
