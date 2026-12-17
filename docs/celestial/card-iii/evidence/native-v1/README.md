# Argos III · 近轨观测仪 / 原生游戏实拍

**候选，待协调员在同一构建独立复跑。** 入口只有 `atlas-orbit:card-iii`。以下均为主图谱实际打开的观测仪，不是飞行主景升级、组件预览或外部参考图。原有 [旧版交接与 11 张组件/基线图](../README.md) 原样保留，不进入本组。

[原图清单和逐图 SHA-256](native-proof.json) · [实测报告](instrument.json) · [带图注的汇总板](contact-sheet.png)

[![按行左右配对，左图预设、右图操作后](contact-sheet.png)](contact-sheet.png)

## 从效果到玩家操作

开发线 80f86a62 仅登记了目录对象。旧候选 e8773f72 的八景由渲染器实际生成，但未接入游戏。此次复用 [高程与抛射物生成](../../../../../src/celestial-observers/card-iii/terrain.mjs)、[光向和影长模型](../../../../../src/celestial-observers/card-iii/model.mjs)、[WebGL 2 着色](../../../../../src/celestial-observers/card-iii/renderer.mjs)，在原生 [身份核验](../../../../../src/celestial-observers/_coordinatorAtlas6/identity.mjs) 与 [控制器](../../../../../src/celestial-observers/_coordinatorAtlas6/sync.mjs) 中接入 [仪器](../../../../../src/celestial-observers/card-iii/index.mjs)。严格匹配 carina / carina-d / card-iii、主网格及所选父子级。滑杆现在保留原生方向键、允许数字键复位和 X 退出；切入反照率禁用滑杆前恢复焦点。说明面板 Esc 不再连同宿主对话框一起关闭。

导航输入 card-iii，选 Argos III · Carina d；4 到近轨，V 切追尾，再点击「Argos III · 晨昏线与射纹」。每次点击底栏对应景别，再仅改变光角滑杆或切换顶部通道，镜头、地表、视角及测量区域不动。下面均为原生游戏 1440 × 900、DPR 1 全视口原图。

| 原图 A / B | 机位与选区 | 操作 | x,y,w,h | 平均亮度 A → B | 变化像素 | RGB 平均绝对差 |
|---|---|---|---|---:|---:|---:|
| [01](01-ringrise-a.png) / [02](02-ringrise-b.png) | 星环升起 · 环巨星与投影 | 12° → 55° | 475,208,470,205 | 59.4395 → 75.1589 | 49.3119% | 24.0868 |
| [03](03-rays-a.png) / [04](04-rays-b.png) | 白羽辐射纹 · 整盘射纹 | 光影 → 反照率 | 520,270,400,300 | 164.1084 → 175.4994 | 99.9458% | 21.7141 |
| [05](05-limb-a.png) / [06](06-limb-b.png) | 夜侧薄弧 · 右缘明暗界 | -38° → 15° | 840,205,285,350 | 45.1836 → 133.235 | 97.2992% | 92.3879 |
| [07](07-sunrise-a.png) / [08](08-sunrise-b.png) | 破晓坑心 · 中央峰与坑底 | 7° → 45° | 525,245,390,350 | 61.534 → 171.3707 | 99.9758% | 113.6361 |
| [09](09-pair-a.png) / [10](10-pair-b.png) | 双生环壁 · 交叠坑缘 | 光影 → 等高线 | 470,250,490,335 | 92.6175 → 76.8873 | 99.8447% | 49.296 |
| [11](11-plume-a.png) / [12](12-plume-b.png) | 溅射物图谱 · 辐射纹与坑壁 | 反照率 → 光影 | 505,255,430,350 | 184.6861 → 157.3383 | 99.9927% | 29.2609 |
| [13](13-relief-a.png) / [14](14-relief-b.png) | 沉降盆地 · 低地与环壁 | 等高线 → 光影 | 465,215,510,380 | 76.4563 → 84.679 | 99.6832% | 54.3579 |
| [15](15-far-a.png) / [16](16-far-b.png) | 背面残照 · 背面高原 | 3° → 60° | 435,255,535,345 | 49.4429 → 132.5387 | 97.3778% | 87.2557 |

01/02 另量前景坑链 [460,535,480,66]，平均亮度 95.7732 → 209.85、变化 99.8927%。07/08 光角 7° → 45° 时，界面影长/杆高由 **8.14 × → 1.00 ×**。此数是切平面直杆的 1/tan α，不是由像素反演坑深。夜侧无有限值；反照率为去方向光的相对图，等高线为相对高程假色，均无米制标定。NASA 月球仅供[观测类比与模型边界](../../README.md#科学边界)；Argos III 与背景环巨星属虚构。

选区原点在左上，单位为原图像素，不包含文字、按钮或滑杆。平均亮度是 8 位 RGB 以 0.2126、0.7152、0.0722 加权的 Y′ 均值；变化指任一通道绝对差 ≥ 8；平均绝对差按全部 RGB 通道统计。完整差值、分区哈希、拖动与方向键对照见 [instrument.json](instrument.json)。没有用截图全局摘要差异代替渲染变化。

## 同构建复跑

打开说明后 Esc 仅收起说明；仪器内 G、V 和 / 不触发底层操作。拖动及方向键改变照面，数字 4 能恢复原机位与选区像素。滑杆 X 退出回原追尾近轨，焦点回入口；近轨 X 返回原目录。分别从目录 G 和同系邻体 Argos II 的 G 菜单选 Argos III，重开均恢复第 01 景、光影 12°、4.70 × 及相同区域 RGB。邻体近轨只有 card-ii 的入口；G 的“当前近轨”行及 X 返回后的可见目录也核对了 card-ii。报告中 catalogVisible=false 时的 moon 和 planet 来自关闭的目录缓存，不作为实时近轨判据（main.js 在星图目录打开时才刷新列表）。另测仪器「退出观测」和 Esc 返回入口、最后 X 恢复母星卫星。

- 源码提交：`d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5`
- 构建：`31e6c47ae6ad15110b0b9d6eb02aeb94cb57fb14be707b93c65308600e98f7bd`
- [atlas-drift.html](atlas-drift.html) SHA-256：`aeec4637c90fbff8db67dc863d7bbdd94b81e4d2dee4867fd47f3981a809990f`
- [explore/atlas-explore.html](explore/atlas-explore.html) SHA-256：`15e5054627e4abf3f915c257e7b26bc97f0f01154221613752cabfab914a41d1`
- 实测：Chromium 138.0.7204.0，无头 SwiftShader，简体中文 Noto Sans CJK SC、DejaVu Sans。未测实体触屏、硬件 GPU、其他浏览器及合入后远端重建。

在仓库根目录，复用 [原隔离运行环境](../../README.md#复验) 并安装 ImageMagick、Fontconfig。下例的独立输出目录禁止指回原证据。第一层验证只核文件和记录，不代替协调员独立操作。

```sh
T=tools/celestial-tests/card-iii
E=docs/celestial/card-iii/evidence/native-v1
node --test "$T/test.mjs"
node tools/celestial-native-proof.mjs "$E/native-proof.json"
node "$T/finalize.mjs" "$E" --check
export ARGOS_OUT="$(mktemp -d)"
flock /tmp/atlas-quasar-game-b.lock node "$T/capture.mjs" "$E" d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5
node "$T/finalize.mjs" "$ARGOS_OUT"
node tools/celestial-native-proof.mjs "$ARGOS_OUT/native-proof.json"
```
