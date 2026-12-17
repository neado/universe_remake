# Argos II · 环影测光｜原生观测仪

**提交协调员独立复跑，尚未正式验收。** 这是 Atlas 近轨内可操作的观测仪，不改变飞行主景。卡西尼的土星环影仅为物理类比；虚构卫星、裂隙、环带结构及八个视点均系游戏设定，透光率按局部薄屏模型推演。[科学边界](../../README.md#科学边界)

[整板图注](contact.png) · [逐帧与构建清单](native-proof.json) · [操作、焦点及测量原始记录](trial.json)

## 原因和修复

旧候选已有 WebGL 投影、地表裂隙、伪彩和测光计算，但只在组件内能操作。开发基线 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088` 没有 Argos II 模块，Carina d 的入口只识别母星。旧组件图与旧近轨图均不计入本组。

整合候选通过 `src/celestial-observers/_coordinatorAtlas6/identity.mjs` 核对系统、母星、实际近轨对象和选中 ID，`sync.mjs` 只在精确匹配后创建“Argos II · 环影透射”按钮。仪器 `card-ii/index.js` 在原生模态内以内嵌方式打开，避免第二个模态压住返回按钮；原独立用法不变。实际光深表、几何及透射计算在 `card-ii/model.js`，着色在 `card-ii/render.js`，开角、偏移、透光率伪彩会重绘。移动探针仅改变取样位置、曲线标记及读数，不改变月面。

## 操作对照

固定机位，不以按钮或文字变化代替渲染。前三组共同以前图 02 为原点，每次先复位，固定月面区避开文字、光标和控制栏。后两组取固定仪器读数区，对照探针更换位置。坐标原点为全图左上角，区域顺序 x,y,w,h；RGB 平均绝对差的尺度 0–255，变动像素按任一通道差 ≥8 计数，不能当作物理辐亮度。

|原图|操作|透光率 %|法向光深|相对直射通量|区域|RGB 差|变动像素|
|---|---|---|---|---|---|---:|---:|
|[02](02-base.png) → [03](03-opening.png)|01：光线开角滑杆 End，28° → 80°，探针不动|10.7 → 34.5|1.049 → 1.049|0.104 → 0.336|491,337,141,244|14.420726|25067/34404|
|[02](02-base.png) → [04](04-shift.png)|01：复位后环影偏移滑杆 End，−0.14 R → +1.60 R|10.7 → 100|1.049 → 0|0.104 → 0.975|491,337,141,244|35.403374|27907/34404|
|[02](02-base.png) → [05](05-color.png)|01：复位后地貌 → 透光率伪彩|10.7 → 10.7|1.049 → 1.049|0.104 → 0.104|491,337,141,244|35.507373|31896/34404|
|[08](08-gap.png) → [09](09-dark.png)|04：画布获得焦点，Shift+↑ 两次，从明隙移至暗带|100 → 6.8|0 → 0.918|0.867 → 0.057|1039,279,290,151|7.896841|2378/43790|
|[10](10-night.png) → [11](11-day.png)|05：点击向阳月面，对照夜侧探针直射通量|80.4 → 100|0.119 → 0|0 → 0.433|1039,452,290,63|2.774056|479/18270|

## 路线和构建

- 导航 card-ii 精确选择 Argos II → 轨道 → 环影测光；另走 G 系内跃迁。
- 仪器退出、Esc、外壳返回分别回到同一近轨；X 返回原选中卫星。
- 视点 08 退出，X 返回后 G 再跃迁；视点 07 Esc 后 Enter 再开。均恢复 01、地貌、28°、−0.14 R、默认探针与读数。
- G 跳转 Argos I、III，仅有各自入口；回到 II 再次检查默认值。
- 打开聚焦退出观测，模态内 G/X/搜索不穿透；三种关闭方式均恢复当前近轨启动按钮。

唯一登记路线 `atlas-orbit:card-ii`。Atlas 经回环 HTTP 原样提供，已核对导航响应摘要及独立 HTTP GET 正文 SHA-256；Explore 同构建冻结，不虚报额外路线。全部 16 张为整合游戏 1360 × 860 全视口 PNG。浏览器 138.0.7204.0，软件 WebGL 2；中文与英文按实际字体记录及原图核对。未测硬件 GPU、移动真机、其他浏览器、线上部署。

- [源码提交](https://github.com/neado/universe_remake/commit/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5)：`d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5`
- 构建：`31e6c47ae6ad15110b0b9d6eb02aeb94cb57fb14be707b93c65308600e98f7bd`
- [atlas-drift.html](frozen/atlas-drift.html)：`aeec4637c90fbff8db67dc863d7bbdd94b81e4d2dee4867fd47f3981a809990f`
- [explore/atlas-explore.html](frozen/explore/atlas-explore.html)：`15e5054627e4abf3f915c257e7b26bc97f0f01154221613752cabfab914a41d1`

## 逐图索引

|原生全视口 PNG|说明|SHA-256|
|---|---|---|
|[01-orbit.png](01-orbit.png)|近轨 · Argos II 的原生测光入口|`05bbe6ba333d6a7efbcf7e41484d7cb1cf981f2446e44e118d37474832ccd0fc`|
|[02-base.png](02-base.png)|01 地貌 · 开角 28°，偏移 −0.14 R|`f2c40f5008b8b1648020b84b6d908e758330ad41b7412cd70f3efd79a20b9e14`|
|[03-opening.png](03-opening.png)|只改开角至 80° · 固定探针|`aa25212ee800bab2bc76c1020b0a437f93b0ebf9d1b85cb86996d0850f3cac63`|
|[04-shift.png](04-shift.png)|只改偏移至 +1.60 R · 移出环影|`aee03b0ce647af3832c6bbb6dcf075d07f0b3bbef6fb2dfe9cbfc524d619c486`|
|[05-color.png](05-color.png)|只换透光率伪彩 · 读值不变|`e2684cd4ee31ec981cb66059f5d49e65425577066c2d06b02fb81b23864614a4`|
|[06-fringe.png](06-fringe.png)|02 西缘 · 低开角下的细环|`0052bc394a5aa5e67cf0009324e3fd4104754bf65e5e8d3921449bce3d92b8ad`|
|[07-band.png](07-band.png)|03 主带 · 暗区仍有环境光|`209ca4579894ca7f736584fbb4375c2d2fda63f291c2703a0e95f7b787ac6fa0`|
|[08-gap.png](08-gap.png)|04 明隙 · 探针在金色亮窗|`8348f426c7e3981f8eb4609bf1a64dbdd94c50bd5d51d478423fa145e638dcf0`|
|[09-dark.png](09-dark.png)|向上移动探针两步 · 进入暗带|`4497c2f3b99b666192bb67c02caebf4fce39c3860b3c9c7487ccf9cb5a2cf69c`|
|[10-night.png](10-night.png)|05 夜侧 · 环可透光，直射为零|`62daaf8625de882bc5f360530dd1cd14443552cf83e5161444548934e4f057ca`|
|[11-day.png](11-day.png)|同视点点击向阳面 · 恢复直射|`2e27bafee6b3e5dc5e1561067eba2658114009c4f8f01d2e52517df4e2263641`|
|[12-scarp.png](12-scarp.png)|06 断崖 · 掠射光下的合成裂隙|`1c8d773aeb162ecc2bea9df37454ad2e9ea82fa08eaa492e5d76c0981f95bb4a`|
|[13-polar.png](13-polar.png)|07 南极 · 透光率窄峰|`3816197719beb12c97c80bf8442220b62aa5866219c5ae08949b5770596cc252`|
|[14-egress.png](14-egress.png)|08 离影 · 无遮挡向阳面|`b698498933f19825660575329b495d70133706f061931bb3fda608a485d13f84`|
|[15-current.png](15-current.png)|退出观测 · G 确认当前近轨|`7c9034e62d1649806a931b6046282c984a5a8cca41be31bb0aae2238287b37b9`|
|[16-return.png](16-return.png)|X 返回星图 · 仍选中 Argos II|`010900508cec7b5214c718f138222ed01b1456cc03818e08ce4c1e3be1be3fa3`|

## 复测说明

首轮调试因浏览器调试缓存无法保留整个 Atlas 导航响应而中止，改为比对服务端实际响应字节摘要和独立 GET 结果。第二轮错误地把隐藏的星图列表当作飞行中的选中状态：列表只在星图中重建。最终从头重跑，在近轨分别核验可见 HUD、唯一可用仪器入口和 G 菜单当前天体 ID，只在 X 返回后核对星图选中项。上列 16 张图和报告全部来自最后同一场游戏。

## 从仓库根目录复核

Node 24，Playwright 1.62.1、sharp 0.35.6（可经 NODE_PATH 提供）。独立临时目录配置 Chrome 138 / SwiftShader、专用缓存和 Fontconfig（Noto Sans CJK SC、DejaVu Sans、Liberation Sans）；预先设置 CARD_CHROME 指向已完整解包的浏览器。原始验证使用 @sparticuz/chromium 138.0.2。新输出务必使用空目录，每次重放只占一个完整游戏浏览器限流槽。

```sh
P=docs/celestial/card-ii/evidence/native-v1
T=tools/celestial-tests/card-ii
node --test "$T/check.mjs"
node tools/celestial-native-proof.mjs "$P/native-proof.json"
node "$T/native-metrics.mjs" "$P"
export CARD_BUILD_DIR="$PWD/$P/frozen"
export CARD_OUTPUT="$(mktemp -d)"
export CARD_SOURCE_COMMIT=d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5
export CARD_EXPECT_BUILD=31e6c47ae6ad15110b0b9d6eb02aeb94cb57fb14be707b93c65308600e98f7bd
flock /tmp/atlas-quasar-game-a.lock node "$T/native-replay.mjs"
node tools/celestial-native-proof.mjs "$CARD_OUTPUT/native-proof.json"
node "$T/native-metrics.mjs" "$CARD_OUTPUT"
```

结构校验只验证文件和摘要，不替代独立实机复跑。旧的 `verify.mjs` 按旧源文件及目录冻结，须在原候选 `a1f17f53` 上单独复核；它不是本轮验收。
