# 黑曜碳晶行星 · 参宿四升起

**候选组件，未接入原生游戏。** [九张原图与测试记录](evidence/INDEX.md) · [冻结清单](evidence/capture.json)

唯一物理 ID `bet-carbon`，系统 `betelgeuse-supergiant`，登记入口 `deep-approach:bet-carbon`。中文名「黑曜碳晶行星」仅用于显示，不按文字、材质别名或运行时序号匹配。与 [Explore 目录](../../../src/explore/explore-systems-catalog.js) 中的 `obsidian` / `planetVariant: 1` 同一目标，不是该星域的热木星或红超巨星本身。

## 如何看

选「掩星」看参宿四从星球背后露出，选「切线」沿着地平线追踪金脉。到「近掠」固定机位，依次选「反光」和「热脉」：冷蓝来自虚拟探灯照亮的片层，金色才是设定中自发光的裂隙。「高程」用同一地形场看相对起伏，不是实测海拔。拖动或方向键旋转地表，滚轮或 ± 缩放；数字 1–6 切机位，R 复位当前机位，I 打开依据，H 隐藏界面。单击净景恢复；Esc 先关闭说明，再退出观测。飞近仍由游戏控制。

## 科学与图像边界

- **观测**：[NASA / Hubble 参宿四物质抛射](https://science.nasa.gov/missions/hubble/hubble-sees-red-supergiant-star-betelgeuse-slowly-recovering-after-blowing-its-top/)与 [ESA 参宿四大气](https://www.esa.int/media/the-atmosphere-of-betelgeuse)讨论真实红超巨星、观测到的变暗及尘埃遮光解释。对流斑、羽流与暗尘只取定性灵感，没有把报道中的艺术图当实拍。
- **推演**：[Kuchner & Seager, Extrasolar Carbon Planets](https://arxiv.org/abs/astro-ph/0504214)讨论富碳固态行星假说；[Hakim et al., Thermal evolution of rocky exoplanets with a graphite outer shell](https://arxiv.org/abs/1909.07255)研究石墨外壳模型。矿相依赖物质组成与温压路径。以上不证明此处有行星、地幔成分或某种表面色彩。
- **虚构**：本行星、极高碳氧比、数公里厚的金刚石地幔、可见裂谷、冷蓝虹彩和炽金碳脉均属游戏叙事。「反光」「热脉」是独立着色项的对照，保留暗地形参照；不是光谱、测温、成分鉴定或真实折射光路。没有从表面照片“观测”内部。
- **尺度**：目录中星心 `[0,20,-320]`、行星中心 `[1240,32,-740]`，半径分别 248、14.5。从行星中心看，主星角直径为 `2 asin(248 / hypot(1240,12,420)) ≈ 21.8°`，仅为游戏单位比值。相位角为星心–行星中心–相机夹角，视距按行星半径计，非天文实测。每个机位从相机重算遮掩，采用保圆立体投影；近掠是球面上的浮雕着色，不是可着陆的真实断崖几何。地表插值片层、分岔热脉和星面湍流均程序生成，不加载贴图或远程素材。

## 协调员接线建议

```js
// 在 Explore 应用中，与既有 sync…(document, scene, resetFlightInput) 同一层
import { syncBetCarbon } from '../celestial-observers/bet-carbon/index.mjs';
// 每次同步都调用，包括取消飞近、跃迁与切换目标之后
syncBetCarbon(document, scene, resetFlightInput);
```

读取 `currentSystemId`、`lockedWonderId`、`warpState`、`flightController.autopilot` 以及 `wonderMeshes[].spec`。仅本目标飞近中或已抵达、且仍锁定时显示「碳晶观测」。退出观测恢复焦点，取消飞近或换路线移除入口和面板；只清理自己的 GPU 资源、监听器和延迟重绘。无 WebGL 2 显示明确错误，仍可退出。协调员需另验共享 HUD 遮挡、键盘与飞控互斥、实际接线和双端构建。此处不修改 Explore 的共享入口与构建配置。

## 复跑

Node 24，测试依赖 `playwright-core@1.66.0` 和 `@sparticuz/chromium@158.0.1`（也可通过 `CHROME_BIN` 指定 Chromium）。从完整仓库根目录执行：

```sh
node tools/celestial-tests/bet-carbon/verify.mjs
npm run check:targeted -- --no-cache --files src/celestial-observers/bet-carbon/index.mjs src/celestial-observers/bet-carbon/model.mjs src/celestial-observers/bet-carbon/optics.mjs src/celestial-observers/bet-carbon/style.mjs tools/celestial-tests/bet-carbon/verify.mjs
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 5 --id bet-carbon
```

首条命令默认写入新临时目录，不覆盖证据；也可在末尾指定一个不存在的目录。连接器只读导出时可用 `ATLAS_BASE` 指向同一基线的三份只读依赖。仅以 loopback 供应冻结白名单，测试结束关闭浏览器与服务。不同驱动、字体和 JPEG 编码器的复跑字节不保证相同。
