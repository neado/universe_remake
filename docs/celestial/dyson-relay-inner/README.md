# 聚能熔岩前哨星 · Inner Relay

**虚构**｜`dyson-relay-inner`｜`atlas-orbit:dyson-relay-inner`｜`dyson-horizon`｜母恒星 Helios-IX Dyson

项目目录将它定义为熔岩主题岩质行星，不是名为 Relay 的人造中继站。候选观察器表现冷凝黑曜质板块、局部辉亮裂谷、背光稀薄边缘及母星的四层分段采集翼。几何距离、阵列大小和光照是游戏构图；发亮区不是目录 340 °C 的全表面测量，热像也是无标定的相对伪彩。没有使用天文图像、没有推断真实系统存在，也不假设可以进入地表。

- **理论来源**：Freeman Dyson [1960 年原始论文](https://doi.org/10.1126/science.131.3414.1667) 提议搜寻人工红外辐射；[NASA 技术迹象说明](https://science.nasa.gov/universe/search-for-life/searching-for-signs-of-intelligent-life-technosignatures/) 将废热列入可能搜索方向。这既不证实存在真实戴森结构，也不支持项目中虚构采集翼、耀斑、裂缝或大气参数。
- **实现边界**：恒星光圈、独立面板间隙、裂谷、相位及所有像素都是程序绘制；不会把天体伪彩当作红外传感器影像，不改变深空目录、共用路由或着陆能力。

## 八张原始画面

1280×720 真实组件绘制。它们不是原生游戏、天文或移动真机截图。文件的逐张 SHA-256、冻结开发基准和渲染器哈希在 [manifest.json](manifest.json)。

1. [初见采集阵](evidence/arrival.webp)
2. [黑曜岩省](evidence/basalt.webp)
3. [采集翼凌日](evidence/transit.webp)
4. [夜半球熔流](evidence/nightside.webp)
5. [伪彩相对热辐射](evidence/thermal.webp)
6. [低角掠光](evidence/grazing.webp)
7. [南极地形](evidence/polar.webp)
8. [离场阵列远景](evidence/departure.webp)

## 接线与验收

宿主每次观察会话创建 `createDysonRelayObserver()`，为精确路由调用 `enter(route, returnTo)`；`returnTo` 是宿主自己的选择/相机/时间快照。`observe(ctx,{view})` 绘制调用者提供的 Canvas 2D；视角是 `DYSON_RELAY_SHOTS` 中的稳定 ID。`exit()` 释放单幅缓存，返回同一个宿主快照供恢复。不要劫持 `dyson-garden`、`dyson-ice-outpost` 等同系统目标，不使用标签做别名。一次性输出可用 `renderDysonRelay`。

在隔离 Node + `@napi-rs/canvas` 环境执行 `node --test tools/celestial-tests/dyson-relay-inner/probe.test.mjs`（6 项通过），包含画面、路由拒绝、缓存/尺寸/释放及真实独立预览控制器功能；按钮和键盘事件于 Node 夹具驱动，不当成浏览器或原生游戏的验收。单独使用浏览器预览时从仓库根起静态服务，访问 `tools/celestial-tests/dyson-relay-inner/preview.html?target=atlas-orbit%3Adyson-relay-inner`。加 `&plate=1&view=thermal` 可单独显示画板。要重制原图，运行 `node tools/celestial-tests/dyson-relay-inner/render-evidence.mjs <独立输出目录>`。

同一云端 1280×720 接近画面，9 轮中位数：直接绘制 106.52 ms，会话首次缓存 139.74 ms，命中 1.57 ms、无新画布且像素一致，详见 [performance.json](performance.json)。不当作 GPU 帧率。原生集成、深空视图进出、镜头和操作恢复以及窄屏真机仍待宿主验证。
