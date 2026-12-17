# Keel I · 船底座的地形与投影

[11 张实拍及构建指纹](evidence/README.md) · [独立冻结版 HTML](evidence/frozen.html) · [观测组件](../../../src/celestial-observers/carc-i/) · [测试与采集](../../../tools/celestial-tests/carc-i/)

**候选，未接入原生游戏。** 选「中央峰」，将盘心仰角从 7° 调到 45°，看陡壁投影如何从坑底退去。再切换「高程」，分清轮廓与明暗；在「极区阴影」中转动光源，看坑缘交替进入阴影。画布可拖动、滚轮缩放，聚焦后也可用方向键、加减键、Home 和数字键 1–8。Esc 先关说明，再退出。

## 身份与接口

- [开发基准](https://github.com/neado/universe_remake/commit/798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc) · [v2 锁](https://github.com/neado/universe_remake/commit/8a841ccf8bc3bbaaeddf34640fe06ed78bcf77d3d72c8a4548886016e6915c8e) · 工作者 `dot-atlas-quasar-b31f2a7d` · 槽 4。
- [登记入口](../../../coordination/targets.json) 只有 `atlas-orbit:carc-i`。[导航键](../../../src/atlas-destinations.js) `moon:carina:carc-i`、显示名 Keel I、ID `carc-i` 指同一颗卫星。它环绕 Carina c（`carina-c`），不是 Carina e 的 Keel Ice（`care-i`）。目录里的「登陆」通向地表，**不是**本次近轨入口。
- **需协调员接线**：在原生近轨已就绪且系统、母星、卫星和入口全部匹配时，按需挂载到独立有尺寸的容器。暂停底层操控并隔离宿主快捷键。用户退出时组件先销毁，随后调用一次 `onExit('carc-i')`。切场景或取消时由宿主调用可重复的 `destroy()`，不会触发回调。请恢复镜头、输入、焦点和同一卫星选择，并对接入后的冻结构建重验进入、观测、退出与再次进入。

```js
import { mountObserver, identity, routes } from './celestial-observers/carc-i/index.mjs';
// 由宿主检查 route、systemId、bodyId、moonId；不修改目录或底层存档。
const lens = mountObserver(container, { onExit: resumeOrbit });
// 强制切场景时：
lens.destroy();
```

## 科学边界

| 层级 | 根据与限制 |
| --- | --- |
| 观测类比 | [NASA / LRO 以不同太阳高度拍摄同一月坑](https://science.nasa.gov/photojournal/illumination-comparison-of-a-mare-crater/)：低角度突出粗糙地形，高角度更易辨认反照率差别。[NASA 月球撞击坑专题](https://science.nasa.gov/moon/lunar-craters/)展示中央峰、峰环与阴影。观测对象是地球的月球，不是 Keel I。未移植实测地形、相片或反照率。 |
| 几何推演 | 远处点光源、平行光线、无折射且地面平坦。参考竖杆在盘心切平面上的影长与杆高之比为 `cot(α)`，α 为盘心仰角。地平线及以下不报告有限值，天顶为零。方位从屏幕向右逆时针计。该比值不是从截图反演的坑深。 |
| 程序模型 | 单位球正交投影，固定种子 2048 × 1024 高度、反照率与坡度图。沿光线最多采样 15 次估算自遮蔽；平滑、量化、极区纹理变形及细节漏采会改变边界。球面轮廓未置换，地貌由法线和遮蔽表现。高程伪彩只表相对高低；直射模式橙色表示估算的受光区，不是温度图。 |
| 虚构 | [游戏目录](../../../src/data/star-systems-catalog.js)给出母星、名称、颜色、场景半径与相位。未从场景半径推断真实大小。坑形、坑链、溅射纹、坐标零点、光照、背景母星位置和红色补光为演示设定，不构成星历、光度测量、热环境预测或轨道稳定性结论。 |

## 测试与复现

仅改动 `src/celestial-observers/carc-i/`、`tools/celestial-tests/carc-i/` 和 `docs/celestial/carc-i/`。下列指令从仓库根运行。依赖用隔离目录，不改宿主依赖声明或锁文件。测试时 Node 24、three 0.160.1、esbuild 0.24.2；额外的 Playwright 1.62.1 和 @sparticuz/chromium 138.0.2 可通过 NODE_PATH 提供。浏览器只监听回环服务器，独立 HOME、临时目录与缓存；Chromium 先完成解包再启动。复验请把 CARC_OUTPUT 指向空的独立输出目录，防止覆盖证据。完整游戏需受共享机器的两实例上限保护。

```sh
node --test tools/celestial-tests/carc-i/test.mjs
npm run check:targeted -- --files src/celestial-observers/carc-i/*.mjs tools/celestial-tests/carc-i/*.mjs --no-cache
node tools/celestial-tests/carc-i/freeze.mjs
node tools/celestial-tests/carc-i/component.mjs
# 第一个参数为由未改动的上述开发基准通过 node build.mjs 构建的独立 dist 目录
node tools/celestial-tests/carc-i/native.mjs "$ATLAS_BASELINE_DIST"
node tools/celestial-tests/carc-i/check-evidence.mjs
node tools/dot-coordination.mjs guard --worker dot-atlas-quasar-b31f2a7d --slot 4 --id carc-i
```

| 核验 | 结果 |
| --- | --- |
| 目标测试与定向检查 | 目标 4/4；[定向 37/37](evidence/targeted.json)，无缓存、无跳过。 |
| 组件 | [通过](evidence/component.json)。切换 8 个机位、改变仰角与方位、拖动和释放、缩放、切模式、复位、关闭说明、Esc 退出、再入和按钮退出。390 × 844 仅核验窄屏布局与切换机位，不是真机或触摸实测。 |
| 旧版原生 | [通过](evidence/native.json)。搜索 carc-i、核对船底座及 Carina c 与 Keel I 选择、点「轨道」、第一视角、V 追尾、X 返回，按 4 再进入并 X 退出，两次均恢复同一目标。导航与观测实测，不是候选已入游戏的证明。 |
| 候选原生 | **未接线，未测。** 不宣称已集成、已上线、正式验收通过。真机触屏、实体 GPU、其他浏览器、完整游戏性能、切场景中断与存档恢复未验证。 |
