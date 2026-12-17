# Keel I · 原生近轨光学站

**原生观测仪，待协调员同构建独立复跑。** 不是飞行主景升级。旧交付的组件及旧游戏基线图均未计入本次 16 张证据。

[带图注汇总](contact.png) · [逐图尺寸、摘要及构建](native-proof.json) · [路线、焦点、输入与测量数据](trial.json)

![八组同机位前后对照，每组左前右后](contact.png)

## 从交付截图追到玩家操作

[旧候选 ac910bf8](https://github.com/neado/universe_remake/tree/ac910bf842b4693ec0fcd3a14e884228322bf2ac42e2c724fb489d60aed46f22/src/celestial-observers/carc-i) 的八个机位确有程序地形与着色代码，但 [开发基准 80f86a62](https://github.com/neado/universe_remake/commit/80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088) 没有对应目录及入口。修复类型为“已实现但未接正式入口”。

本次 [冻结源码](https://github.com/neado/universe_remake/commit/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5)：src/main.js 的 updateOrbitWonderHUD 交给 _coordinatorAtlas6/identity.mjs 核验 carina / carina-c / carc-i 和实际近轨主物体，_coordinatorAtlas6/sync.mjs 注册专属入口、挂载和释放观测仪。carc-i/index.mjs 的玩家事件更改视角、光源或模式；terrain.mjs 的高度、反照率和法线坡度图送入 optics.mjs 的 WebGL2 片元着色器。最多 15 次光线采样估算自遮蔽。没有修改飞行主景材质或几何。

## 实测与重放

打开冻结 [Atlas](products/atlas-drift.html)（下载后运行），退出开场，搜索 carc-i，选 Keel I · Carina c，点「轨道」，再点「Keel I · 撞击环阴影」。八个机位各以默认状态拍前图，仅改变表中的一项控件拍后图。选择机位 03 时也实测数字键 3。全部为 1360 × 840、DPR 1 的原生全视口 PNG，登记路线 atlas-orbit:carc-i。

| 机位 | 原图 | 操作 | ROI x,y,w,h | 平均 Y8 前 → 后 | RGB 平均绝对差 | 变化面积 |
| --- | --- | --- | --- | --- | --- | --- |
| 伴星同框 | [01](frames/01-orbit-a.png) → [02](frames/02-orbit-b.png) | 仰角30° → 仰角0° | 375, 299, 302, 252 | 117.9111 → 52.5537 | 65.6409 | 88.5735% |
| 月缘 | [03](frames/03-rim-a.png) → [04](frames/04-rim-b.png) | 仰角8° → 仰角35° | 375, 299, 302, 252 | 94.4503 → 134.6354 | 40.3173 | 97.6112% |
| 中央峰 | [05](frames/05-summit-a.png) → [06](frames/06-summit-b.png) | 仰角7° → 仰角45° | 558, 428, 88, 54 | 15.288 → 112.2007 | 97.0354 | 100% |
| 溅射纹 | [07](frames/07-rays-a.png) → [08](frames/08-rays-b.png) | 仰角72° → 仰角8° | 375, 299, 302, 252 | 178.7193 → 70.7606 | 108.2931 | 99.9212% |
| 南部高程 | [09](frames/09-contours-a.png) → [10](frames/10-contours-b.png) | 相对高程 → 可见光 | 375, 299, 302, 252 | 118.5286 → 131.9562 | 44.2672 | 99.5151% |
| 串坑带 | [11](frames/11-chain-a.png) → [12](frames/12-chain-b.png) | 仰角15° → 仰角50° | 375, 299, 302, 252 | 77.7385 → 138.1517 | 60.5747 | 99.8463% |
| 极区阴影 | [13](frames/13-polar-a.png) → [14](frames/14-polar-b.png) | 方位220° → 方位40° | 350, 362, 145, 126 | 110.937 → 31.4344；橙色 96.3656% → 0% | 88.9701 | 96.5681% |
| 夜侧回望 | [15](frames/15-sliver-a.png) → [16](frames/16-sliver-b.png) | 仰角-28° → 仰角6° | 375, 299, 302, 252 | 17.0104 → 73.9349 | 57.3476 | 74.8108% |

左上角为原点；ROI 位于画布内，不含界面、文字、按钮和图例。Y8 为 8 位 sRGB 码值的加权和，并非物理辐射量。变化面积为至少一个通道差值 ≥20 的像素比例。极区直射图的橙色阈值为 R≥80、R>1.4G 且 R>2B；仅解读为该屏幕区域的模拟照明分类，不是实际天体光照率。中央峰参考杆读数 8.14 × → 1.00 × 是平面几何推演，坑底变化另由原图独立测量。

复位、拖动、滚轮、Home 及 V/X/G/斜杠隔离见 trial.json。Esc 先关科学说明，再退出；另测内层退出、外层返回，均还焦专属入口。Enter 重开并复位。退出后 V 切换追尾，G 到 Keel Ice（care-i）检查无 Keel I 入口，G 回 Keel I 后重开，首焦画布及默认图像恢复。X 回到原母星与卫星，4 重入、退出、再次 X。未测触屏、硬件 GPU、其他浏览器及完整性能；Explore 没有登记入口，冻结 [Explore](products/explore/atlas-explore.html) 只用于构建身份。

## 复核命令

从仓库根目录执行。复算需要 pngjs，重放另需 Playwright、@sparticuz/chromium、sharp、Noto Sans CJK SC、独立浏览器临时目录和缓存。先解包 Chromium，设置 CHROMIUM_BIN；依赖可经 NODE_PATH 提供。

~~~sh
e=docs/celestial/carc-i/evidence/native-v1
t=tools/celestial-tests/carc-i
node tools/celestial-native-proof.mjs "$e/native-proof.json"
node "$t/pair-metrics.mjs" "$e/native-proof.json"
export CARC_OUTPUT="$(mktemp -d)"
flock /tmp/atlas-quasar-game-a.lock node "$t/native-replay.mjs" "$e/products" d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5 31e6c47ae6ad15110b0b9d6eb02aeb94cb57fb14be707b93c65308600e98f7bd
node tools/celestial-native-proof.mjs "$CARC_OUTPUT/native-proof.json"
~~~

构建 31e6c47ae6ad15110b0b9d6eb02aeb94cb57fb14be707b93c65308600e98f7bd。两份实际产品和全部原图 SHA-256 均在清单内。文件门禁只确认结构与内容摘要，不替代独立重放。

## 科学边界

[NASA/LRO 月坑不同入射角对照](https://science.nasa.gov/photojournal/illumination-comparison-of-a-mare-crater/)只作地球月球的观测类比。这里的高度层、坡面、溅射、遮蔽、红色补光和母星位置均为程序模型或游戏设定。Keel I 与 Carina c 属虚构；正交球面轮廓未置换，高程颜色不表示温度。
