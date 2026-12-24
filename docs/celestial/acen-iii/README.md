# Toliman III / acen-iii：飞行主景候选

入口：打开冻结的 `atlas-drift.html#galaxy`，G 选择半人马座，G 选择 Toliman III（`atlas-orbit:acen-iii`，母体 `alpha-cen-ab`）。不要用组件页、测试夹具或截图打开目标。

- 飞行中的「主星光」「反向掠光」「高程伪彩」改变同一个主场景岩质球体上的材质和照明，不打开观测窗。「多环盆地 · 近察」只切镜头。U 切 HUD，V 切飞行视角，A 转向、W 加速。X 返回目录，再按 G 到同一目标时恢复默认状态。
- 「近轨观测」是另一个原生仪器。另验焦点、控制、关闭与重开，不把观测画板算作飞行主景或原图证据。
- 双坑切入旧环崖，翼状沉积与新鲜坑缘对齐。几何顶点按球面高程实际位移，侧光下在高精度盆地区域沿入射方向作四点局部投影估计。伪彩是相对高程和新鲜喷出物的组合示意，不是测高或光谱数据。
- 这是虚构卫星。仅保留游戏已标注的 [NASA Galileo 木卫四色彩图](https://science.nasa.gov/resource/global-callisto-in-color/) 作视觉类比，不是实拍 Toliman III。地形、相对尺寸、双坑、相位和两组光向均属艺术设定。仪器旧图与飞行新地貌分别渲染，不能拿旧画板当成新地貌的测量。

## 协调员接线

`src/scene.js` 已用严格目标身份调用 `createAcenIIIRockGlobe` 和 `frameTolimanIIIOrbit`。由协调员在 `src/celestial-observers/_coordinator73/sync.js` 引入 `../acen-iii/survey.mjs` 的 `syncTolimanIIIWeathering`，在 `syncBasinLens(...)` 后调用 `syncTolimanIIIWeathering(app,stage,m?.id==='acen-iii',reset,wake)`。未接线时玩家无法切换通道，不能认作验收通过。

## 复验

从已提交、干净、完成接线的同一检出构建两个 HTML。验证工具依赖 Python、Playwright、Pillow、Chromium、思源/Noto 简体中文字体。可用 `--font` 指定字体。输出目录必须新建、私有、独立于源码树。

```sh
node --test tools/celestial-tests/acen-iii/*.test.mjs
python tools/celestial-tests/acen-iii/native.py --freeze dist --commit "$(git rev-parse HEAD)" --chromium /usr/bin/chromium --out /path/to/new-private-evidence
node tools/celestial-native-proof.mjs /path/to/new-private-evidence/native-proof.json
```

原生报告使用 02、03 两张未裁剪原图中的同一关注区，在两边都隐藏 HUD、未操作飞行方向、未切镜头时比较主场景 RGB。自动旋转仍在运行，差异值不是纯光照的物理测量。另检查 V、W 的游戏读数、X 返回、G 重进，以及 Rigil I 和 Toliman II 的邻居隔离。脚本只负责本地自动检查，协调员仍须重放确认；不据此变更领单或验收状态。

## 此候选的验收状态

旧冻结构建的原图和本地校验不属于本分支的双产物验收。Toliman II／III 的接线补丁在 `docs/celestial/acen-iii/coordinator-hooks.patch`，只供协调员集成：Toliman II 增补地貌对准与按钮状态；Toliman III 接通观测模式。默认不修改共享运行时。协调员应用接线后，须重新构建 Atlas／Explore、核对双 SHA-256 并独立复跑真实游戏路线。保持队列、认领及旧验收不变。
