# 船底座长尾冰彗星 / 原生双尾观测仪

**待协调员接线、独立复跑。** 此处是以 80f86a6 为起点的本地 Explore 原生试接，非开发线现状，非飞行主景升级，未发布。原候选的独立组件确实绘制双尾、地形与喷流，但当时没有原生入口。旧记录保持原样，不计入本次验收。唯一登记路线为 `deep-approach:car-comet`。

[原生全视口汇总](sheet.png) · [13 张 1280×800 PNG](frames/) · [逐图构建、哈希及路线清单](native-proof.json) · [实测记录与差值](replay.json) · [接线建议](explore-app.patch)

![同一构建的原生仪器试接与观测对照](sheet.png)

## 玩家操作与实际变化

- Explore 选择船底座星域（`?system=carina-pillars`）→ **G → 天文现象 → 船底座长尾冰彗星下的「抵近并观测 · 双尾测角仪」**。[01 导览](frames/01-entry.png)。点名称本身仍是普通巡礼。观测入口调用真实锁定和飞近，待追尾更新两帧后暂停飞行并打开仪器；不等待自动飞抵。本次首次观测期间导航距离稳定在 1155.2（引擎读值）。
- [02 双尾](frames/02-fan.png) → 开标尺，倾角滑条 Home、PageUp 五次到 0° → [03 侧视](frames/03-edge.png) → 倾角 Home、剖面 End → [04 反转](frames/04-reverse.png)。投影张角从 18.0° 到 0.0° 再到 24.0°；角度依照绘制参考线的几何模型计算，不是图像拟合。
- 点离子尾，扰动滑条 [05 Home](frames/05-smooth.png) → [06 End](frames/06-ripple.png)，观察流丝从平直变为起伏。同机位区间 (280,235) 宽 700 高 200，74,990 / 140,000 像素发生变化（53.56%），RGB 平均绝对差 12.992 / 255。
- 复位后按 3、4、5，依次进入 [07 尘埃扇](frames/07-dust.png)、[08 内彗发](frames/08-coma.png)、[09 默认光照](frames/09-core.png)。彗核视场将光源仰角从 28° 调至 [10 Home −30°](frames/10-low.png)，再到 [11 End +75°](frames/11-high.png)。可见核面直射占比由 39.1% 到 **7.7% → 92.3%**。同机位区间 (475,246) 宽 380 高 274，81,187 / 104,120 像素发生变化（77.97%），RGB 平均绝对差 68.642 / 255。按 6 看 [12 喷口](frames/12-vent.png)。
- 比较均取完整无损 PNG 内相同左上角与尺寸的区域，避开读数、控件和光标。任一 8 位 RGB 通道绝对变化大于 8 计为变化；平均绝对差对所有像素三通道取平均。可见核面直射占比由 `render.js#rock` 逐像素统计：高度场内正向受光且沿光线没有被采样地形遮蔽的投影像素 / 可见投影像素。不是滑条数值、总表面积、真实亮度或飞行主景测量。
- 科学说明中焦点为 back，Esc 回到 guide；再 Esc → [13 退出](frames/13-return.png)，解除自动驾驶、保留 car-comet 锁定并回到手动 chase，焦点为 btn-colony。G 重新选观测仪并按 Enter，恢复双尾、63°、64%、扰动 60%、光源 28°、标尺关，聚焦 MAIN；「返回驾驶」同样恢复。G 分别点邻居 car-belt 和本体 car-comet 的普通标题，只进入各自巡礼，G 收起、Esc 返回，两者均未误开仪器。
- 参考太阳系双尾及 67P 喷流，见[来源与推演界限](../../README.md)。该天体、地形、喷口和颜色均为虚构，非实测影像。图中观测为游戏模型操作。检查了 Fontconfig 和原图的中英文，Chromium 138.0.7204.0 独立无头，未测真机、触屏、整游戏性能、无干预飞抵及主景材质变化；本轮不声称升级主景。

## 冻结构建与复跑

| 项目 | SHA-256 / Git 提交 |
| --- | --- |
| 开发基线 | `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088` |
| 本地试接源码 | `6df32a5cda694d532bd03cf959db8ea101b3f68ed571ed86cd68d3dc75c069c2` |
| [Atlas](products/atlas-drift.html) | `d70f2bf55e896ad7fee202cce20ac10a1630adbc2e222f6bfc37ce96b5e07c6a` |
| [Explore](products/explore/atlas-explore.html) | `5bb7488736d06859c7e4833bb7c8f0f0e53eb86e5850ec7ff875e73e9b98e445` |
| 构建 | `0231bfbe64efa238b2e74335109af74ccec817c316a10a8d300ccb1842cfff25` |

原候选保留原领单基准与历史。只有目标目录代码、测试与文档进候选；共享文件 `src/explore/explore-app.js` 仅在本地试接：导入 `native.js`，导览中接入 `createCarCometAction`，主循环输入处理前调用 `suspendCarCometFrame`。请协调员审查 [12 行建议补丁](explore-app.patch) 后集成，不要直接合并历史候选或试验提交。开发线接线后须从远端重建复测。

以下从候选根目录执行。使用完整 Git SHA-256 仓库；`trial.bundle` 只打包相对开发基线的一个本地试验提交，供还原相同源码，不作为另一个远端分支。需先有上述开发基线对象，独立测试目录须为空。浏览器测试依赖 Playwright 1.62.1，CHROME_BIN 可指定已解包 Chromium；打包依赖 ImageMagick 7，CJK_FONT 可指定中文字体。独立缓存和浏览器配额按仓库要求。测试只读 DOM 和游戏状态，不写内部状态。

```sh
E="$PWD/docs/celestial/car-comet/evidence/native-v3"
TMP="$(mktemp -d)"
(cd "$E" && sha256sum -c SHA256SUMS)
git bundle verify "$E/trial.bundle"
git bundle unbundle "$E/trial.bundle"
git worktree add --detach "$TMP/game" 6df32a5cda694d532bd03cf959db8ea101b3f68ed571ed86cd68d3dc75c069c2
cd "$TMP/game"
T=tools/celestial-tests/car-comet
node tools/celestial-native-proof.mjs "$E/native-proof.json"
node "$T/check.mjs"
node "$T/flight-instrument.mjs" "$E/products/explore/atlas-explore.html" "$TMP/run"
node "$T/pack-native.mjs" "$E/products" "$TMP/run" "$TMP/proof"
node tools/celestial-native-proof.mjs "$TMP/proof/native-proof.json"
```

从试接源码复建用 Three 0.160.1、esbuild 0.24.2、Node 24，执行 `node build-html.mjs` 和 `node tools/build-explore.mjs`，核对 dist 的两个产物。实时星图及飞行帧时序可能不同，复跑核对路由、焦点、场景和测量而非要求两次截屏全图逐字节相同。官方清单脚本仅校验文件和结构，不代替协调员实机复跑。
