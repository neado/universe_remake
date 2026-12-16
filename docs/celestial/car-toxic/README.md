# 琥珀毒雾外行星 · 云迹测风

**候选组件，未接入原生游戏。** 船底座星域 `carina-pillars`，物理 ID `car-toxic`。基准的 [队列](../../../coordination/targets.json) 和 `node tools/audit-celestial-catalog.mjs --rows` 仅登记 `deep-approach:car-toxic`，无第二 ID 或别名。按探测器优先观测，不增加着陆或可居住性结论。

[8 张组件原图与 2 张旧版原生游戏实拍](evidence/README.md) · [冻结的独立组件](evidence/instrument.html)（下载后离线打开，点进入；初次绘制需生成云图）。

## 试一试

1. 进入「琥珀眼」，点「近看」和「起点」。只有一帧，速度显示「待比较」。用底部时间轴拉到 6 小时，白框在原经度，青圈随风暴中心东移了约 1,681 km，平均为 **77.8 m/s**。
2. 换「双时相」，点「12 小时后」。以相同的镜头同时看起点和终点。选「北极冠」与「南风带」，分别读到 **8.6 m/s** 和 **40.6 m/s**。左下曲线从南极到北极，圆点标出所选纬度。
3. 「展开」时点任一云纹，程序会由当前经纬度和时刻反推起点。切换「时差图」：橙色为该处纹理变亮、青色为变暗，和亮度差的符号对应，并非两种风向。用「暮弧」辨认明暗交界；目标转到视野外时，可回到「展开」定位。
4. 标签按钮或画面选点，时间轴支持方向键；Esc 或「退出观测」卸载组件。

## 科学边界

- **真实观测参照**：[NASA / Hubble 的金星云顶](https://science.nasa.gov/asset/hubble/venus-cloud-tops/)展示了紫外波段可辨的云纹。[ESA / Venus Express 的云追踪](https://www.esa.int/ESA_Multimedia/Images/2013/06/Tracking_clouds_on_Venus)与[对应论文](https://doi.org/10.1016/j.icarus.2013.05.018)说明如何跨时刻跟踪云纹来研究风速。引用的是方法，没有使用实拍纹理或移植金星风速。
- **运动学推演**：假设半径 R = 6,200 km 的球面，云纹随固定纬度 φ 的东向风漂移。自定义角速率 ω = 0.65 + 1.9 cos²φ + 0.32 sin(4φ)，单位 °/h。时间间隔 Δt 取 0 至 12 h，最大位移小于 180°。用反向平流在经度 λ − ωΔt 读取初始云图；标记用正向平流。东向距离 s = R cosφ × Δλ（Δλ 归一化后转弧度），风速 v = s / (3.6 Δt)，单位 m/s。0 小时不报告速度。速度为模型读数，并非对图像自动识别测速。
- **游戏虚构**：[游戏目录](../../../src/explore/explore-systems-catalog.js)赋予该行星金黄硫磺风暴的设定。星球、半径、速率曲线、风眼、云纹、镜头光照和颜色均是创作，未把目录的视觉半径 15.5 当成物理量。「模拟紫外」仅作假色反差展示；时差图比较未受光照调制的同一网格。模型不模拟真实化学、垂向流动、独立的涡旋演变、辐射传输、星历或可登陆性；近极投影存在拉伸。

## 协调员接线

只有在系统 `carina-pillars` 且目标为 `car-toxic` 时提供探测操作。不要按“toxic”一类通用风格匹配。请在共享 Explore 入口保存镜头、导览、锁定项和焦点，暂停底层飞控、巡礼计时及捕获阶段全局按键，再挂载到独占、尺寸明确的面板：

```js
import { mountCarToxic } from './celestial-observers/car-toxic/index.js';
const control = mountCarToxic(panel, { onExit: reading => restoreExplore(reading) });
```

`control.snapshot()` 返回状态副本；`exit()` 清理并回调；宿主自行切换场景时可幂等调用 `dispose()` 取消生成、移除监听器和画布，不触发回调。请在恢复时重新启用原生输入和镜头。无需改目录数据、共用渲染器或存档。集成后仍要在原生游戏实测新组件的进入、观测、退出和恢复。

## 补丁与验证范围

工作者 `dot-atlas-6b22410800b483e89ac0919180dba1e9`，槽 4，v2 锁 `eba31860dfa868367c174d44c5e04db2e8df026f1c2c34aba730b49a1c67f57a`。基准 `79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3`，补丁为该基准至 `atlas/dot-work/car-toxic/dot-atlas-6b22410800b483e89ac0919180dba1e9/slot-4` 的 Git 差异。

- `src/celestial-observers/car-toxic/`：model、clouds、projection、render、style、index 共六个 JS 模块，无外部网络或运行时依赖。
- `tools/celestial-tests/car-toxic/`：preview.html，check、host、freeze、capture、native、verify 六个 MJS 文件。
- `docs/celestial/car-toxic/`：本文与 evidence 下的原图、冻结组件和校验清单。

在仓库根目录执行。测试宿主另备 Playwright 1.62.1、esbuild 0.24.2、Chromium 133.0.6943.0、独立 TMPDIR / XDG_CACHE_HOME / OUTPUT 与 Fontconfig；CHROMIUM 指定浏览器。原生用对应基准、Three.js 0.160.1、esbuild 0.24.2 独立执行 `node tools/build-explore.mjs`，再传入产物路径。运行原生脚本前须确认有整机游戏浏览器名额。

```sh
T=tools/celestial-tests/car-toxic
node "$T/check.mjs"
node "$T/freeze.mjs" --check
node "$T/verify.mjs" "$EXPLORE_HTML"
node "$T/capture.mjs"
node "$T/native.mjs" "$EXPLORE_HTML"
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 4 --id car-toxic
```

- **组件通过**：输运与时间边界、经度接缝、纹理、7,536 条投影逆变换，冻结 HTML 复建比对；离线真实操作进入、中途取消、再进、七视角、三显像方式、自由选点、按键调时、退出和焦点恢复；390×844 与 844×390 模拟触控及滚动末项。独立无头浏览器，页面异常和请求失败为零。
- **旧版原生通过**：`?system=carina-pillars` → Shift+G → 点击「琥珀毒雾外行星」名字（不是跃迁按钮）→ Shift+G 收起导览 → 核对 `wonderDiveBodyId`、锁定目标和标题、实际观察 → Esc 返回 chase，按 2 回 system。首次测试把标题误设为纯名称，实际含「泰坦琥珀霾海云顶滑翔」副标题。修正断言后整条重跑通过；两张原生图均取重跑。原生测试仅读取状态，不注入场景。
- **未验证**：新组件在原生游戏中的完整流程，真机、Edge、硬件 GPU、全游戏回归及正式集成验收。未修改共享接线、队列、主线或开发线。
