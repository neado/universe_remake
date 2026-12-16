# Vega d · 外环气态巨星

**候选组件，尚未接线。** [查看 11 张游戏原图与构建指纹](evidence/README.md) · [独立冻结版](evidence/frozen.html)（下载后用支持 WebGL 2 的浏览器打开）。

这颗不可着陆的虚构巨行星提供一项可操作的环影实验。在「云上日食」里改变恒星仰角，看环影越过赤道；再到「透光环隙」拖动环谱，比较主环和空隙。青色线是采样位置，不是发光物质。

## 身份与交接

- [游戏目录](../../../src/data/star-systems-catalog.js)：`systemId=vega`、`bodyId=vega-d`、无 `moonId`，显示名「Vega d · 外环气态巨星」。[导航键](../../../src/atlas-destinations.js) `body:vega:vega-d` 对应唯一登记入口 `atlas-orbit:vega-d`，不是第二条路线。不要把它绑定到名字相似的卫星 Vega-D1、Vega-D2 或织女星碎屑盘奇观。
- 工作者 `dot-atlas-6b22410800b483e89ac0919180dba1e9` · 槽 7 · [领取记录](https://github.com/neado/universe_remake/commit/a748ee55c378af65e50869fe3103c59fa83466820f3b5d0ca4c8b8f1a4c6bbd9) · [开发基准](https://github.com/neado/universe_remake/commit/798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc)。
- 变更只在 [组件](../../../src/celestial-observers/vega-d/)、[探针](../../../tools/celestial-tests/vega-d/) 和本文档目录。**协调员接线**：在原生近轨已就绪、系统与行星 ID 匹配时提供观测按钮、独立且有明确尺寸的容器，按需导入 [index.mjs](../../../src/celestial-observers/vega-d/index.mjs)。打开时暂停底层操控。按钮退出或 Esc 会先释放组件再调用一次 `onExit('vega-d')`；切换目标、取消或离开路由时由宿主调用可重复的 `destroy()`，不触发退出回调。协调员负责原生相机、输入、焦点恢复及再入验证。

```js
import { mountObserver, routes, observerId } from './celestial-observers/vega-d/index.mjs';
// host 已接入 DOM；由宿主确认当前 route、systemId、bodyId 和 moonId。
const observer = mountObserver(host, { onExit: resumeOrbit });
// 宿主切换目标或卸载时：
observer.destroy();
```

组件在自己的 Shadow DOM 中使用 WebGL 2，按需重绘，不拉取贴图，不写游戏状态。点击机位或聚焦画布用 1–8，拖动画布或用方向键改变视点，滑杆调恒星仰角和取样半径；「复位」只重置当前机位。展开科学边界时，第一次 Esc 先关说明。

## 科学边界

| 层级 | 说明 |
| --- | --- |
| 观测 | [NASA：哈勃与韦布所见的织女星碎屑盘](https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/)是环绕恒星的尘埃。该研究没有提供画面中巨行星或其行星环的观测证据。 |
| 观测类比 | 卡西尼号记录了[分点附近变窄的土星环影](https://science.nasa.gov/resource/crescent-at-equinox/)与[背照下明亮的细尘](https://science.nasa.gov/resource/a-dark-bend/)。这里只借鉴几何及明暗趋势，不把土星数据移植成织女星行星测量值。 |
| 推演 | 正交射线与扁球、无限薄的赤道环面求交。环层对恒星直射光的局部透过率取 `T = exp(−τ(r) / abs(sin B))`；B 是光线相对环面的仰角，空隙 τ=0 时 T=1，非空处取掠射极限。读数不包含行星遮挡。渲染另算行星投影、遮挡与风格化的背光增亮。光学厚度曲线和着色器共享同一函数，着色时有纹理量化和像素滤波。不是多重散射、粒子动力学、风场模拟或测光仪器。 |
| 虚构 | 56,000 km 赤道半径、行星身份和不可着陆属性来自游戏目录。0.914 的轴比、1.16–2.40 倍行星半径的环区、间隙、色彩、星空、风暴和所有机位均为演示设定。八个机位不是连续的实测时间序列，也没有推算当地季节或对系统稳定性下结论。 |

## 验收与未测项

- **组件独立实测：通过。** 8 个机位的画面中心分别取样，排除只有界面文字变化的重复图；仰角调整改变画面，环谱定位、复位、指针拖动、键盘、科学说明、退出、重入和重复销毁均经操作。390×844 为桌面 Chromium 的窄视口检查，不是真机。
- **旧版原生游戏基线：通过。** 未改动的主图谱打开导航，搜索精确行星，点击「近轨观测」，第一视角切 V 追尾，按 X 后回到同一目录条目。核对了目录选中项、未选卫星、近轨 HUD、镜头状态以及返回后的选中项。未把此结果算作新组件的原生验收。
- **新组件接入后的原生游戏：未测。** 需要协调员接线后在同一冻结产品中实测进入、改变恒星仰角、比较环隙、退出、焦点与相机恢复、X 返回原选中项及重入。未测真机、其他浏览器、全游戏性能和发布门禁。未改共享入口、渲染器和目录。

## 复现

从仓库根目录运行。此轮 Node 24、Playwright 1.62.1、Chromium 141.0.7390.0、esbuild 0.24.2。浏览器测试需可解析 Playwright；组件打包还需仓库锁定的 esbuild。系统 Chromium 包装器指向缺失二进制，所以在独立临时目录安装 `@sparticuz/chromium@141.0.0`，等待解包完成后设置 `VEGA_CHROME`；使用独立的临时目录、Fontconfig 配置和可写缓存，加载 Noto Sans CJK SC 与 DejaVu Sans。测试浏览器独立无头运行，临时服务仅监听回环地址。

```sh
node tools/celestial-tests/vega-d/test.mjs
(cd docs/celestial/vega-d/evidence && sha256sum -c SHA256SUMS)
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 7 --id vega-d
```

默认组件测试重算构建、校验指纹和原图，重新执行浏览器交互但不覆盖证据。仅在需要替换冻结版和重新采集时使用 `--capture`，同步更新索引与校验清单。旧版基线另在无候选接线的干净副本中用 `npm ci --ignore-scripts` 和 `node build.mjs` 构建；将 `VEGA_NATIVE_DIST` 指向该产物目录，`VEGA_NATIVE_LOGS` 指向独立输出目录，再运行 `node tools/celestial-tests/vega-d/native.mjs`。动态游戏帧因时刻不同不要求重跑逐字节相同。

仓库定向检查在隔离的同基准副本中运行，防止日志污染工作树：`node tools/run-checks.mjs --profile targeted --no-cache --files src/celestial-observers/vega-d/*.mjs tools/celestial-tests/vega-d/*.mjs`，实际执行 33/33 通过，缓存、失败及跳过均为 0。原版 guard 有完整 Git 历史和已认证 origin，校验了有效槽锁和本目标路径。
