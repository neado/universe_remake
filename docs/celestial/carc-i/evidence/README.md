# Keel I · 11 张观测原图

**8 张候选组件渲染，3 张旧版原生游戏实拍。候选未接线，没有新组件原生验收图。** 点击标题查看原尺寸 PNG。[返回交接与科学依据](../README.md) · [全部 SHA-256](SHA256SUMS)

## 组件渲染 · 01–08

[冻结 HTML](frozen.html)（下载后用支持 WebGL 2 的浏览器打开） · [机位、参数及交互记录](component.json)

文件 SHA-256：`c84e83a5f11c26ff89c770b379149915a3ac170c420a252402552c52d72dc19c`。下列图片实拍自同一冻结组件。以画布自身的 48 × 32 RGB 缩采样逐对比较，最小平均绝对通道差为 40.87 / 255，不靠更换标题区分场景。

| 原图 | 机位与读图方法 |
| --- | --- |
| [01　伴星同框](01-orbit.png) | Carina c 在后方，Keel I 的大坑在晨昏线附近。 |
| [02　掠过月缘](02-rim.png) | 盘心仰角 8°，高地延伸至右侧亮缘。 |
| [03　中央峰](03-summit.png) | 盘心仰角 7°，中央高地向坑底投出长影。 |
| [04　溅射纹](04-rays.png) | 高角度照明，观察环形山周围的放射状亮纹。 |
| [05　南部高程](05-contours.png) | 相对高程伪彩，两处相交盆地可见。 |
| [06　串坑带](06-chain.png) | 放大南部坑链，比较坑缘与暗坡。 |
| [07　极区阴影](07-polar.png) | 直射模式：橙色的照明区与深蓝色阴影，并非热像。 |
| [08　夜侧回望](08-sliver.png) | 盘心仰角 −28°，参考平面无直射，月缘仍向光。 |

![Keel I 伴星同框，组件渲染](01-orbit.png)

## 原生游戏实拍 · 09–11（旧版基线）

[入口操作与选中状态](native.json) · [原生冻结构建 21 个文件的校验清单](native-build.sha256) · [开发基准](https://github.com/neado/universe_remake/commit/798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc)

主图谱 app.js SHA-256：`7b03ca794b706bc5c22ad38c876a84befbcd355c7231361dfb803ad409b7c550`。从未接入组件的分块版启动，未改动共享入口或注入候选代码。

| 原图 | 实际操作与结果 |
| --- | --- |
| [09　轨道第一视角](09-native-orbit.png) | 搜索 carc-i，核对 Keel I 与母星；点顶部「轨道」，出现 Keel I 超级近轨。 |
| [10　切换追尾](10-native-chase.png) | 按 V，画面和 HUD 均进入第三人称追尾。 |
| [11　返回星图](11-native-return.png) | 按 X，船底座、Carina c、Keel I 均保持选中。随后按 4 再入，X 再次退出。 |

![原生游戏追尾，旧版基线](10-native-chase.png)

## 检查环境

无头 Chromium 138.0.7204.0（@sparticuz/chromium 138.0.2）、Playwright 1.62.1、ANGLE / SwiftShader，1360 × 840、DPR 1、独立浏览器与临时缓存。检查 Fontconfig 匹配 Noto Sans CJK SC，并对实拍核对中英文。原生初跑目录中 ↳ 缺字，隔离 Fontconfig，启用 DejaVu 和 Noto 字体后原样重跑；提交的三张原生图为复测版。未修图，未拼接。各图的完整 SHA-256 位于 [SHA256SUMS](SHA256SUMS) 和对应 JSON。
