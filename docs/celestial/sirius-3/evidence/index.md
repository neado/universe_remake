# Sirius III 组件取证

类型：**独立游戏组件实际渲染**。不是原生游戏截图，更不是天文观测照片。PNG 由 Playwright 直接输出，未修图、缩放、拼接或重复。八张都用各自视角的新绘制缓冲区，并核对了场景像素签名和整个 PNG 的 SHA-256。

1. [总览](01-overview.png)
2. [贴近环面](02-grazing-plane.png)
3. [高纬与极区](03-polar-survey.png)
4. [云带近观](04-cloud-transect.png)
5. [晨昏线](05-terminator.png)
6. [夜侧背光](06-backscatter.png)
7. [环影](07-ring-shadow.png)
8. [偏置外缘](08-outer-annulus.png)

[机器索引](index.json) 记录浏览器版本、各图的像素尺寸和 SHA-256、组件测试结果及冻结构建散列。构建 SHA-256 是按 `index.mjs`、`scene.mjs`、`styles.mjs` 的次序，每行以「文件 SHA-256，两空格、仓库相对路径、换行」串接后对 UTF-8 取散列；它不是整游戏构建散列。

登记入口：`atlas-orbit:sirius-3`，组件驱动中已验证进入、观测、退出。**候选未做共享接线，原生游戏入场、操作、恢复未以此候选验收。** 窄屏检查是桌面 Chromium 模拟视口，不是手机真机。
