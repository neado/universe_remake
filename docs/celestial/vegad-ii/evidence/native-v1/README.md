# Vega-D2 / 双弦断带：原生观测仪

**结论范围：原生观测仪，非飞行主景升级。** [同机位对照板](sheet.png) · [清单](native-proof.json) · [实测记录及像素区域](trials.json)

原候选 d0c3f0bdfd5c52c4c0177c62a721da4a4caca96833729428433494fecbc08ee8 的 8 张站位图、1 张标记回访图来自独立观察器；另两张是通用近轨第一视角与 V 追尾，均不作本次证据。开发基线 80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088 的 READY 为 ATLAS-DOT-READY v2 / OPEN；原候选的双弦、坑群、光照、伪彩和标记已写在真实组件，但该基线未加载它。原认领和队列不变。

接线依据：src/main.js 的 updateOrbitWonderHUD → src/celestial-observers/_coordinatorAtlas6/identity.mjs 精确识别预设 vega / vega-d / vegad-ii，sync.mjs 调用 mountVegaD2 并收回清理函数。src/celestial-observers/vegad-ii/station.js 的 render 改变光源 uLight 或假色比例 uRelief，在球面绘制相同经纬度地貌。globe.js 的 terrain 生成两条断带（fault 和覆盖混合）、弦眼坑（uEyelet、中央峰和喷射纹）、残盆（uOld）及小坑群（scar）；表面梯度改变光照，不是顶点位移。假色表示虚构相对起伏，不是实测地形或仪器波段。拖动和方向键改变相机经纬度，滚轮调整球心距离，点选以 Raycaster 求球面标记并可回访。飞行中的主球仍走通用卫星渲染，不以本次仪器变化证明主景变化。

## 原生实拍 8 组 × 2 张（各 1280 × 800）

同站两帧保持经纬度与镜头距离不动，只单击“高差假色”或“反射光”，或将相位角滑杆按 Home 调至 0°。VIS 为反射光模拟，REL 为相对高差假色。按截图左上角计像素，固定区域避开标签、图例、光标与边界。差值是原始 PNG 的 RGB 三通道平均绝对差；变动像素是任一通道相差至少 8 的像素数。

| 机位 | 操作前 → 后 | ROI：左、上、宽、高 | 平均差 / 255 | 变动 / 总像素 |
|---|---|---|---:|---:|
| 1 双弦断带 | [32° / VIS](01-a.png) → [32° / REL](01-b.png) | 653, 300, 332, 231 | 31.9802 | 76499 / 76692 |
| 2 弦眼撞击坑 | [59° / VIS](02-a.png) → [59° / REL](02-b.png) | 607, 246, 415, 334 | 43.1198 | 138594 / 138610 |
| 3 错切交点 | [55° / VIS](03-a.png) → [55° / REL](03-b.png) | 644, 276, 350, 316 | 24.6714 | 110600 / 110600 |
| 4 掠光剖面 | [78° / VIS](04-a.png) → [0° / VIS](04-b.png) | 653, 307, 359, 249 | 88.6998 | 89258 / 89391 |
| 5 南侧遗盆 | [27° / VIS](05-a.png) → [27° / REL](05-b.png) | 626, 246, 387, 334 | 40.0614 | 129175 / 129258 |
| 6 高差图谱 | [41° / REL](06-a.png) → [41° / VIS](06-b.png) | 644, 264, 359, 316 | 33.5392 | 113404 / 113444 |
| 7 北极坑原 | [49° / VIS](07-a.png) → [0° / VIS](07-b.png) | 635, 282, 369, 280 | 22.6946 | 96741 / 103320 |
| 8 薄弦余照 | [122° / VIS](08-a.png) → [0° / VIS](08-b.png) | 874, 246, 166, 207 | 155.4892 | 33806 / 34362 |

冻结源码：`d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5`。构建：`31e6c47ae6ad15110b0b9d6eb02aeb94cb57fb14be707b93c65308600e98f7bd`。

- atlas-drift.html：`aeec4637c90fbff8db67dc863d7bbdd94b81e4d2dee4867fd47f3981a809990f`
- explore/atlas-explore.html：`15e5054627e4abf3f915c257e7b26bc97f0f01154221613752cabfab914a41d1`

## 入口、复位与隔离

追光 → 星图 → 导航搜索 Vega-D2 → 选择 Vega d 的卫星 → G → Vega-D2 → “Vega-D2 · 双弦断带”。观测期间 G、V、X、/、Ctrl+K 未串到背景，Esc 连发只退出仪器，“退出观测”和壳层“返回近轨”同样恢复入口焦点。X 返回原星图；再次 G 进入恢复第 01 站（10° N、3° E，3.82 R，32°，反射光）。G 依次跳至 Vega-D1、Vega d、Vega-D2，各站仅出现对应入口。

标记实测：点击第 01 站中央记录 10° N、3° E，方向键右移到 8° E，拖动后转至 16.3° N、12.9° W；滚轮将 3.82 R 缩至 3.65 R。G 重开后在 390 × 844 桌面模拟视口第 03 站召回同一坐标，再设 1.23 R、0°、高差假色。此附加路径及焦点的记录见 trials.json；原图集合仅含上表 8 组固定机位，不将导航或焦点变化计作画面差。

## 复跑

从仓库根使用 Node 24、外置 Playwright 1.62.1、sharp 0.35.6、Chromium 141、Noto Sans CJK SC 与 DejaVu 字体。BROWSER_EXECUTABLE 指向浏览器；FROZEN 指向本目录，OUT 是新的空目录。无头、减弱动态，DPR 1。测试只向浏览器提供本目录的原版游戏文件，通过可见操作从无参数的追光页开始；仅用 DOM 读取状态，不注入场景、游戏状态或测试夹具。

```sh
node tools/celestial-tests/vegad-ii/check.mjs
node tools/celestial-tests/vegad-ii/proof-native.mjs "$FROZEN" d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5 "$OUT"
node tools/celestial-native-proof.mjs "$OUT/native-proof.json"
node tools/celestial-tests/vegad-ii/proof-measure.mjs "$OUT"
```

第 1 层脚本只核对文件与格式。协调员需要对同一构建独立走完操作、对比效果；尚未验收、合并或发布。未测：正常运动、真机触屏、硬件 GPU、性能、移动端和全局回归。Explore 作为配套冻结产物，未把任何 Explore 页面当成本目标路线。
