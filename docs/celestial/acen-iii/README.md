# Toliman III · acen-iii

`atlas-orbit:acen-iii` · `alpha-cen-ab` 的第三颗目录卫星 · **虚构**

项目目录把 Toliman III 放在 `α Cen Companion` 周围。本候选将它表现为冷、无大气、经历多期撞击的深色岩冰小卫星。不写入观测质量、真实半径、实际轨道或着陆能力。画面的大小、距离、相位和伴星填光均为镜头设计，不是星历或辐照测量。

- **真实背景**：NASA 的 [Alpha Centauri 多星系统](https://science.nasa.gov/svs/alpha-centauri-stellar-system/)；[JWST 的 α Cen A 候选](https://science.nasa.gov/missions/webb/nasas-webb-finds-new-evidence-for-planet-around-closest-solar-twin/) 与项目母星/卫星不是同一对象，不能作为它们的观测证据。
- **物理类比**：NASA/JPL [Galileo 全球木卫四彩色图](https://science.nasa.gov/resource/global-callisto-in-color/) 只为深色岩冰底、浅色裸露物质和高密度叠加撞击坑提供类比。地貌、色调和所有像素均程序生成，没有复用探测影像。

## 接线约定

将 `src/celestial-observers/acen-iii/index.js` 的 `renderAcenIII(ctx, { view })` 绑定到精确观察入口 `atlas-orbit:acen-iii`，保持 `acen-iii` 是物理 ID、`alpha-cen-ab` 是母星 ID。`view` 为 `ACEN_III_VIEWS` 中的八个稳定 ID。渲染只使用调用方拥有的 Canvas 2D，不访问路由、输入、游戏状态、网络、纹理或全局渲染器。可在进入观察器、换视角、实际尺寸更新时重绘，不要每帧重跑 CPU 地图库；集成方应做一次实机性能与展示检查。

- 从 `α Cen Companion` 选中 `acen-iii` 后进入观察器，核对选择、焦点与航行锚点；切换画面、取消后恢复来源视图、镜头、时间和原选中项。窄屏入口应另验，不能把组件宽度模拟当移动真机。
- 独立交互页：从仓库目录运行静态服务器，打开 `tools/celestial-tests/acen-iii/preview.html?target=atlas-orbit%3Aacen-iii`（加 `&plate=1&view=relief` 仅保留证据画板）。可逐个切换视角、Esc 退出，之后重新进入。该退出只影响独立预览，不代替宿主恢复逻辑。
- 只触及该目标的 `src/celestial-observers/acen-iii/`、`tools/celestial-tests/acen-iii/`、`docs/celestial/acen-iii/`；共享页面未修改，尚未走原生游戏入口。本轮无原生游戏截图。


### 重绘接口与性能

宿主建议为每次观察会话创建一个 `createAcenIIIObserver()`，保留该实例并调用 `observer.render(ctx, { view })`；退出调用 `observer.dispose()` 释放缓存，再由宿主恢复来源视图。缓存最多保留一幅画板，画面、尺寸或 Canvas 文档改变会重建。重绘仍会把画面画回目标画布，因此宿主清屏后可安全再调用；不要把 1.55 ms 的缓存拷贝当整机帧率。旧 `renderAcenIII(ctx, { view })` 继续作为无需生命周期管理的一次性接口。

云端同一进程 1280×720 盆地画面五轮中位数：旧版直绘 1,584 ms，优化后未缓存 197 ms，命中缓存 1.55 ms。保守地貌网格只跳过不可能影响像素的撞击坑；八张原始 WebP 及 RGBA 和 390×620 窄屏重绘/释放后重开像素均保持一致。见 [性能验证](performance.json)，不是浏览器原生游戏验收。

## 八张独立画面

以下是相同提交渲染器、不同独立视角实际绘制的 1280×720 原始 WebP。它们是组件画面，不是原生游戏截图、天文观测或手机实拍。每张图的最终原始字节 SHA-256、渲染器 SHA-256、冻结基准和领单记录均在 [manifest.json](manifest.json)。

1. [远距接近与条带母星](evidence/approach.webp)
2. [多环撞击盆地](evidence/basin.webp)
3. [低角度晨昏线](evidence/terminator.webp)
4. [背面半球](evidence/antipodes.webp)
5. [伴星侧光](evidence/companion-light.webp)
6. [撞击地貌伪彩](evidence/relief.webp)
7. [南极巡视](evidence/polar.webp)
8. [远离合相](evidence/recession.webp)

云端 Node 验证 4 项通过：身份/入口与范围；程序形貌确定性、经度接缝与表面跨度；八个真实像素缓冲区彼此不同，且有透明盘缘、窄屏渲染差异与最小画布错误路径；单画板缓存命中、视角与尺寸改变及释放重绘。`node --test tools/celestial-tests/acen-iii/probe.test.mjs`。有 `@napi-rs/canvas` 的环境可运行 `node tools/celestial-tests/acen-iii/render-evidence.mjs <独立输出目录>` 重新导出，字体和编码器版本差异可影响帧 SHA。浏览器预览交互、原生游戏入口以及宿主退出/恢复仍待集成验收。
