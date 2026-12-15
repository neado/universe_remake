# 蟹状星云交互融合交接（给 Codex）

**2026-12-15 · 源码已改，纯 Node 探针通过，尚未构建，尚未实拍，尚未提交。**

## 现象

- 主图谱「奇观 → 蟹状星云 M1」近轨与「追光 → 星云深潜」已共用 [remnantField](../src/scene/remnant-sky.js) 画面，交互却不一致。
- M1 近轨只有通用 `Q` 光谱扫描，没有四波段切换，也没有「星云深潜」直达入口。
- 星云深潜内部：未采满三点时，波段条、演化滑块、「进入近轨」全部隐藏。采满后飞船、领航和采样进度又隐藏。重飞会丢掉滑块。

## 根因

- [remnant-flight.js](../src/ui/remnant-flight.js) 用 `complete` 同时控制波段、滑块、近轨入口三组控件，状态互斥。
- 近轨奇观 HUD 只面向通用奇观，没有区分 `supernova-nebula`。

## 处理（本轮已改源码）

| 范围 | 改动 |
| --- | --- |
| 星云深潜 | 四波段全程可用；新增「演化回放」按钮（已采满三点才显示），可与「重飞采样」互切并保留波段；「进入近轨」常驻并透传当前波段。状态机 [src/remnant-flight.js](../src/remnant-flight.js) 未动 |
| 近轨着色 | [extreme-wonders.js](../src/scene/extreme-wonders.js) 的 `buildSupernovaNebulaPhenomenon` 新增 `setBand` / `getBand`；氢氧波段压暗风区与核点，波段 3 加强风区，波段 0 保持原画 |
| 舞台与场景 | [grand-orbit.js](../src/scene/grand-orbit.js) 透传 `phenomenon`、`setNebulaBand`；[scene.js](../src/scene.js) 新增 `setOrbitNebulaBand`，遥测带 `phenomenon` 与 `nebulaBand` |
| 近轨 HUD | [index.html](../index.html) 新增 `#orbit-nebula-controls`（四波段加「✦ 星云深潜」），[styles.css](../src/styles.css) 补样式与窄屏规则；[main.js](../src/main.js) 仅在 M1 近轨显示，`F` 循环波段（非 M1 仍为快拍） |
| 双向联动 | [light-chase.js](../src/ui/light-chase.js) 的 `open` / `close` 透传 `{ band }`；深潜与近轨互跳不丢波段 |
| 探针 | [check-wonder-expedition.mjs](../tools/check-wonder-expedition.mjs) 增加四波段与非法值回退断言 |

## 证据与遗留

- 已通过：`node tools/check-remnant-flight.mjs`、`node tools/check-wonder-expedition.mjs`（7/6 PASS）。
- 未做：离线构建、按钮审计、无头 Edge 实拍（桌面与 390×844 窄屏）、`F` 键在近轨与深潜的实际行为。
- 共享文件 `main.js`、`scene.js`、`grand-orbit.js`、`extreme-wonders.js` 与黑洞任务同窗口修改，构建前先复读哈希。
- 风险点：深潜顶部波段条与窄屏近轨浮条可能与顶栏重叠，实拍时重点看。
- 验收路线见 [实施计划](../docs/galaxy-visual-performance.md#奇观与星云深潜的画面对照)：深潜四波段与演化回放、近轨四波段与深潜往返、窄屏零溢出。
