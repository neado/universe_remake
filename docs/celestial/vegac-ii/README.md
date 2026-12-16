# Vega-M2：星光穿过冰环

**候选组件，尚未接入原生游戏。** 目标 `vegac-ii`，唯一登记入口 `atlas-orbit:vegac-ii`，目录别名 `moon:vega:vegac-ii`。它是织女星预设里的第二颗 Vega c 卫星，不能与 Vega-M1 或 Vega-D2 对调。

[查看 8 张组件原图和 3 张旧版原生实拍](evidence/README.md) · [冻结的独立组件](evidence/instrument.html)（下载后本地打开，无外部资源）。

## 在冰原上做一次测光

1. 进入 Vega-M2 观测，黄圈中的背景星起初位于环外，透射率为 100%。点「记下读数」保持参照点。
2. 点「主环」后星光只剩 **6.1%**；点「环隙」又回到 **95.3%**。这两个数对应相同的 +25° 张角。拖动曲线上的金线或用方向键可逐段检查，白色虚线是上一份参照。
3. 在「狭缝」切到「微隙」，改变张角。+7° 时为 **79.9%**，+46° 时为 **96.3%**。同一条稀薄狭缝，从低角度看，光经过的消光物质更多。南、北角度互为相反数时，前后遮挡和光照改变，理想化模型下的透射率相同。
4. 「退出观测」或 Esc 释放控件并回调宿主。没有改动存档；换一次观测可从头比较。

## 观测、推演、虚构

- **观测事实**：NASA [Hubble / Webb 对织女星碎屑盘的研究](https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/)描述了相当平滑的盘，在这组观测中没有嵌入大行星的证据。这是恒星周围的盘，**不是**画面里绕母行星的环。使用背景星穿环测光的方法参考 NASA [Cassini 的 A Helpful Star](https://science.nasa.gov/resource/a-helpful-star/)；它记录的是土星，不是 Vega c。
- **理论推演**：参照 [NASA PDS《Cassini UVIS User’s Guide》p.56](https://pds.nasa.gov/data/pds4/misc/document_cassini/Cassini_UVIS_Users_Guide_20180706.pdf#page=56)，用法向光深 τ、视线与环面夹角 B 算窄束透射率 `T = exp(−τ / |sin B|)`。模型忽略散射回填、背景误差、有限恒星盘、非轴对称尾迹与衍射。限定 `5° ≤ |B| ≤ 65°`，不穿越边视奇点。点光源沿投影长轴移动，半径为 `1.12–2.52 Rₚ`（母星半径倍数），不穿过行星本体。镜头、角度切换是在比较假设视线，不是模拟真实星历或声称同一地面站能即时移到另一半球。
- **游戏虚构**：[目录](../../../src/data/star-systems-catalog.js)给出 Vega c 的冰巨星/环设定，以及 Vega-M2 的标识、颜色和显示半径。这个卫星、冰原、母星云层、环缝位置、径向光深、背景星和所有读数均为创作。未把目录视觉单位当作实测距离。屏幕上的星芒用平方根动态范围压缩，数值来自模型而非屏幕像素测量。星空及表面噪声只做造型。

## 协调员接线

基准 `798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc`，v2 锁 `1151c8b0e27cde0c8a9e1d19011760d3bf0c51054bb839d3e13435a0189c6154`，工作者 `dot-atlas-6b22410800b483e89ac0919180dba1e9`，槽 6。补丁是候选分支相对该基准的 Git 差异。仅包含：

- `src/celestial-observers/vegac-ii/{index,optics,renderer,style}.js`
- `tools/celestial-tests/vegac-ii/{browser,capture,check,freeze,native,verify}.mjs` 和 `preview.html`
- `docs/celestial/vegac-ii/README.md` 及 `evidence/` 下的索引、冻结 HTML、原图和核验清单

在原生近轨明确解析到 `vega / vega-c / vegac-ii` 时才提供观测操作。不要只按母行星或显示名路由。由协调员在共享入口挂载，组件无需 Three.js 接线或外部资源：

```js
import { mountVegaM2 } from './celestial-observers/vegac-ii/index.js';
const control = mountVegaM2(panel, { onExit: reading => restoreOrbit(reading) });
```

宿主提供有尺寸的专用容器，暂停底层飞控、音效触发及全局捕获阶段快捷键，保存原镜头、选中项与触发按钮焦点；回调恢复这些状态。主动换目标或离开视图时调用幂等的 `control.dispose()`（不调用回调）；`control.exit()` 做清理并回调；`control.snapshot()` 返回当前数值副本。独立组件用 Shadow DOM 和 Canvas 2D，按输入/尺寸变化重绘，无常驻帧循环。不得把组件单独打开视为原生接线。

## 复测

从仓库根运行。模型和现有证据校验仅依赖 Node。构建复核需要仓内锁定的 esbuild 0.24.2；浏览器探针另需测试环境可解析的 Playwright，本次为 1.62.1，独立临时目录中解包 `@sparticuz/chromium@138.0.2`，Chromium 138.0.7204.0，独立缓存、字体和输出，未接管前台。用环境变量 `CHROMIUM` 指向已解包的可执行文件，`OUTPUT` 指向仓库外空目录；原生基线另指定 `NATIVE_DIST`（原版主游戏分块构建）。两次浏览器运行分开使用各自的输出目录和缓存。

```sh
T=tools/celestial-tests/vegac-ii
node --test "$T/check.mjs"
node "$T/verify.mjs"
node "$T/freeze.mjs" --check
node "$T/capture.mjs"
node "$T/native.mjs"
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 6 --id vegac-ii
```

`freeze.mjs` 不带 `--check` 才会重建冻结 HTML。两次浏览器探针均只读本地回环服务，通过可见控件操作。程序化比较是对给定模型与交互的检查，不是天文观测认证。UI 可能因浏览器版本、字体和像素密度不同而改变；不要把重截后不同的哈希当作原始图片。
