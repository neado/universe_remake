# 北风 Boreas · 冰壳剖面仪

**原生观测仪候选，非飞行主景改造。** `proxima-c-i` 仅有一条登记路线 `atlas-orbit:proxima-c-i`，属于半人马座的 `proxima-c`。本次以开发线 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088` 中的 #34 接入为基线。原认领、队列、共享入口及其他目标不变。

## 正式入口和复验

1. 在冻结的 `atlas-drift.html#galaxy` 内按 G，选半人马座。抵达后再按 G，选 Boreas，点击「北风 Boreas · 近轨观测」。主程序的 `updateOrbitWonderHUD` 调用 `_coordinator73/sync.js`；经 `_coordinator73/identity.js` 核对母星和卫星后，`_shared/shell.js` 才挂接本目录的 `mountBoreas`。
2. 初始为可见光、64°、双峰盆地且定位环开启。切换地貌测绘，比较同一坑缘的可见光和起伏伪彩。检测同一横剖面不因照明而改变。选择断裂谷、冰原，再点击左侧月面、用方向键微调；观察右侧 2.5× 放大、剖面与局部读值同步变化。
3. 选择双峰盆地，调到 90°，依次切换可见光、掩光推演。两次几何亮面都为 50%，而探针处的局部透光从 100% 变为 7.5%；比较主盘的同一片像素。将相位降至 78° 可看见横扫冰壳的半影。
4. 复位后再改通道，按 G 不应打开跃迁浮窗。按 Esc 回到近轨，焦点应落在启动钮。按 X 返回星系，保留 Proxima c 与 Boreas 选中状态。再按 G 去 Notus，应找不到 Boreas 控件。X 返回后 G 重新选 Boreas，核验三处默认渲染哈希、读值和焦点。另测内部「退出观测」和外壳「关闭」。

## 证据和边界

[美国航天局月相说明](https://science.nasa.gov/moon/moon-phases/)仅用于解释观察方向改变时可见亮面的差异。亮面比例采用正交投影球体 `(1 + cos α) / 2`，与局部透光率分开。Boreas、冰壳高程、双峰坑、断裂谷、透光曲线和母星投影均为游戏设定，不是比邻星系实测或轨道预报。剖面取样于同一高度场，面板起伏读值为模型高度的千倍，非米或公里。伪彩以固定侧光显示；日照读值使用当时相位、模拟遮挡、局部法线及短程地平线。

在独立目录安装项目依赖和测试用 `playwright-core`、`sharp`，指定带 WebGL 2 及中文字形的 Chromium。按每次测试的实际提交生成两份独立产品，提交不得混用。示例：

```sh
node --test tools/celestial-tests/proxima-c-i/model.test.mjs
node build-html.mjs
node tools/build-explore.mjs
node tools/celestial-tests/proxima-c-i/native.cjs dist "$(git rev-parse HEAD)" "$PRIVATE_PROOF" "$CHROMIUM"
node tools/celestial-native-proof.mjs "$PRIVATE_PROOF/native-proof.json"
```

`PRIVATE_PROOF` 指向尚未创建的私有输出目录。脚本读取真实游戏窗口，不改场景状态。输出包括双产品、10 张 1440×900 原始视口 PNG、图注板、`trial.json` 与 `native-proof.json`。报告列明圆盘、放大镜、断面图三个渲染区域的哈希，以及 90° 同角度全视口图内对应区域的实测差值。旧截图、独立组件图、跨版本比较和汇总板不计入原图数量。结构核验不代表协调员复验、合入或发布。
