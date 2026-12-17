# Argos I · 环面之上的赤道脊

**候选组件，尚未接入原生游戏。** [打开实拍索引](evidence/README.md) · [独立冻结构建](evidence/argos-i.html)（下载后用支持 WebGL 2 的浏览器打开）。

`card-i` 是船底座预设 `carina` 中多环巨星 `carina-d` 的第一颗卫星 Argos I，不是 Argos II / III，也不是探索版的其他卫星。唯一登记入口为 `atlas-orbit:card-i`。目录[记录](../../../src/data/star-systems-catalog.js)给出显示半径 0.42、相位参数 0.4 和色值 #dfd4ec；前两者不是物理半径与观测相位角。组件里的相位角只控制模型光源方向。

- 工作方：`dot-atlas-quasar-b31f2a7d` · 槽 5 · [v2 领单](https://github.com/neado/universe_remake/commit/69fca635eae79b832fe3d58b28116da5739f6ed0148b51e5d616ed722a460cb7)。
- [开发基准](https://github.com/neado/universe_remake/commit/798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc)上的目标状态为 open。候选只含 `src/celestial-observers/card-i/`、`tools/celestial-tests/card-i/` 和 `docs/celestial/card-i/`；没有改动共享主入口、渲染器、目录、开发线或发布配置。

## 看什么

对比第 2 景和第 3 景：从赤道方向看，脊缘从卫星两侧伸出；转到北极上方，同一条脊变成接近圆形的外沿。第 4 景可拖动查看坑壁；第 5 景用相位角滑块扫过明暗交界；第 6 景可来回切换高程与着色。高程只表达相对起伏。左右键、机位编号和前后按钮均可切景；拖动自转、滚轮或 +/- 缩放、Home 复位、Esc 退出。

**观测依据。** Cassini 拍到了土星卫星 Pan 的突出赤道脊；Pan 位于土星 A 环的恩克缝中。可参见 [NASA：Pan](https://science.nasa.gov/saturn/moons/pan/) 及 [JPL：邻近环粒的 Daphnis](https://www.jpl.nasa.gov/images/pia21056-daphnis-up-close/)。这些是太阳系内的真实类比，不是 Argos I 的观测。

**推演。** [NASA 对 Pan 的说明](https://science.nasa.gov/wp-content/uploads/2023/05/NuggetCassini_ThePantasticMoon20170317.pdf)把环物质吸积列为脊缘来源的一种可能。组件把这种假说转为可旋转的几何例子：在单位椭球上叠加随纬度衰减的脊项 `0.099 exp(-22 |sin φ|)`，用带噪声的冲击盆地场改变高度和反射率。光源方向与视线夹角可调，明暗取自法向与光向的点积并加入艺术化补光。模型没有计算环粒动力学、热平衡、真实反照率、严格的遮掩轨道或自投影阴影。

**虚构。** 这个恒星系预设、Argos I 的形状和地貌、环隙、母星云纹、投影距离、照明、所有色带与机位均为游戏创作。背景巨星与卫星分层构图，非等比例轨道模拟；假彩色不代表某种矿物。纹理由固定种子程序生成，不含 NASA 图像贴图。

## 验收边界与接线建议

| 层级 | 本次结论 |
|---|---|
| 独立组件 | 在冻结 HTML 上实测 8 个机位、滑块、拖动、缩放、键盘、假彩色、复位、退出和重入。第 8 景是桌面 Chromium 窄窗，不是手机真机。 |
| 旧版原生基线 | 通过原有星图 Carina 的 Argos I 按钮 → 4 进入近轨 → V 切星舰追尾 → X 返回 → 复入并退出；返回后复核系统、行星、卫星的选中态。没有注入候选。 |
| 新组件在原生游戏 | **未接线、未验收**。共享 UI 的输入仲裁、切场释放、存档恢复、实机触控、GPU 性能和正式包回归留待集成方。 |

协调员仅应在既有 `atlas-orbit:card-i` 进入后，按精确 ID 挂载可关闭的独立观测层，不替换邻近卫星。建议容器有明确宽高，并在观测时暂停宿主相机、全局导航键和飞行输入。用 [index.js](../../../src/celestial-observers/card-i/index.js) 导出的 `mountArgosI(container, {onExit})`，可调用 `select(0…7)` / `state()` / `dispose()`。用户退出将释放画布及监听后调用 `onExit('card-i')`；宿主销毁或切场时主动 `dispose()` 不再回调。无 WebGL 2 时保留旧版入口。集成后应在同一冻结原生构建上复核入轨、交互、退出、重入和相邻目标不受影响。

## 复测

在独立工作树根目录运行。测试环境：Node 24、锁文件依赖、Playwright 1.62.1、Chromium 138.0.7204.0、Noto Sans CJK SC。使用隔离的 HOME、TMPDIR、Fontconfig/浏览器缓存和输出。系统 Chromium 包装器不可用时，在仓库外独立前缀安装 `@sparticuz/chromium@138.0.2`，让 `CARD_RUNTIME` 指向该前缀；脚本会等解包结束再启动。也可设置 `CARD_BROWSER` 为独立 Chromium。让 Node 可解析 Playwright，不改仓库依赖。共享机器执行原生测试前需占用协调员分配的浏览器配额。

```sh
npm ci --ignore-scripts
T=tools/celestial-tests/card-i
node "$T/check.mjs" --evidence
(cd docs/celestial/card-i/evidence && sha256sum -c SHA256SUMS)
# 以下会重新生成本目标证据，只在独立的可写复测副本运行
node "$T/freeze.mjs"
node "$T/capture.mjs"
node build.mjs
node "$T/native.mjs"
node "$T/check.mjs" --evidence
node tools/dot-coordination.mjs guard --worker dot-atlas-quasar-b31f2a7d --slot 5 --id card-i
```

guard 是原版在线检查，要求当前开放锁、正确候选分支、完整 Git 历史和已认证 origin，不是协调员的最终验收。不同驱动和游戏时钟可能改变复拍像素；SHA-256 对应本次原图。
