# Canis I · 第二版观测证据

以下是 **独立组件渲染，不是原生游戏实拍**。`atlas-orbit:sir3-i` 的同一冻结组件在隔离 Chromium 158.0.8127.0 / WebGL 2 / ANGLE SwiftShader 中运行。图 01 使用内置净图模式；其余图保留交互界面。八张 JPEG 都是 Playwright 直接截取的完整视口，质量 94，DPR 1，没有裁切、拼接或复用首版素材。

| 原图 | 实测内容 |
|---|---|
| [01 蓝环升起](01-survey.jpg) | 1600 × 900，进入默认机位后按 H。冰崖遮住母星环带前端，盆地中央有峰环。 |
| [02 断环盆地](02-basin.jpg) | 1600 × 900，切回界面后俯视。右下侧缺口与散射状抛射纹相邻。 |
| [03 冰质弦月](03-limb.jpg) | 1600 × 900，切换低照度机位。局部高地先于盆底受光。 |
| [04 掠过星环](04-ringpass.jpg) | 1600 × 900，冰月轮廓位于亮环与蓝色云带之前。 |
| [05 冰面高差](05-relief.jpg) | 1600 × 900，等高线叠加于模型相对高程假色图；不是光谱。 |
| [06 极区裂隙](06-scarps.jpg) | 1600 × 900，侧向光照下，北部平行沟槽切过旧坑区。 |
| [07 夜面伴照](07-shadow.jpg) | 1600 × 900，冷色夜面隐约可见坑壁；星环的一段处于母星阴影。 |
| [08 远离冰月](08-depart-narrow.jpg) | 390 × 844，模拟触控选择后撤机位。母星与近处冰月重新分开。 |

## 冻结构建与复验

`atlas-canis-i.html` 共 40,139 字节，SHA-256：`6e6920ccf711c75a4e1e1e977df27a2288a5b27e53c98f539944e622ee5bee54`。构建脚本把本目标的三个 ES 模块内联进仅供测试的宿主页。生产宿主如何接线见[交接说明](../README.md)。

- [九项组件测试、源码与构建哈希、视轴、各图 SHA-256](results.json)
- [JPEG 校验清单](SHA256SUMS)

在仓库根目录执行。测试用 Playwright，可通过 `PLAYWRIGHT_PACKAGE` 指向独立安装的包，`CHROMIUM_PATH` 指向独立浏览器，或设置 `SPARTICUZ_PACKAGE` 使用便携 Chromium。本轮使用 Node 24.24.0、playwright-core 1.66.0 和 @sparticuz/chromium 158.0.1，独立临时目录和字体缓存。复验请输出到新目录，勿覆盖这批证据。

```sh
out="$(mktemp -d)"
node tools/celestial-tests/sir3-i/build.mjs "$out/atlas-canis-i.html"
node tools/celestial-tests/sir3-i/capture.mjs "$out/atlas-canis-i.html" "$out/shots"
(cd docs/celestial/sir3-i/evidence && sha256sum -c SHA256SUMS)
```

图像哈希用于校验已提交的原图，不要求不同 GPU、字体或浏览器的重绘逐字节相同。实测包括指定组件路由进入、切换、拖动、缩放、假色、复位、净图、Esc 与按钮退出、回调目标、焦点恢复、重入、窄屏模拟触控、横竖切换和错误路由拒绝。未接入共享飞行入口；**整合后的游戏原生进出、实际飞控与相机恢复、手机真机、硬件 GPU、失去上下文后的恢复均未验证**。
