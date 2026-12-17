# Horizon II | 近掠，第二次视觉校准

[近掠终点 · 1280 × 825](./09-approach.png) · [大视场弯光对照](./10-caustic.png) · [10 张 PNG 的 SHA‑256、参数与绘制数据](./manifest.json)

![前景冰壳掠过母星环，远方吸积盘上方可见远侧像](./09-approach.png)

这些是隔离 Chromium / SwiftShader 中加载本候选 WebGL 组件的**实际页面截图**。不是完整游戏、真机、望远镜观测或实测轨道。首版 [22d25d7b](https://github.com/neado/universe_remake/commit/22d25d7b41b69fb53a43f8f82be4d2d320a1459da50ada4a4f096212f4dac7f6) 的原图保留。

## 同机位 A/B

前五组使用相同视图、转角、增益、标线、透镜开关及 1280 × 825 视口。左旧右新，320 像素预览用于观察大轮廓，点开可看原尺寸。第六组是关闭弯光的基准，不是第二个黑洞。

|首版|本次|
|---|---|
|[<img src="../evidence/01-alignment.png" width="320" alt="1 首版">](../evidence/01-alignment.png)|[<img src="./01-alignment.png" width="320" alt="1 本次">](./01-alignment.png)|
|[<img src="../evidence/02-ice-fractures.png" width="320" alt="2 首版">](../evidence/02-ice-fractures.png)|[<img src="./02-ice-fractures.png" width="320" alt="2 本次">](./02-ice-fractures.png)|
|[<img src="../evidence/03-ring-transit.png" width="320" alt="3 首版">](../evidence/03-ring-transit.png)|[<img src="./03-ring-transit.png" width="320" alt="3 本次">](./03-ring-transit.png)|
|[<img src="../evidence/04-shadow.png" width="320" alt="4 首版">](../evidence/04-shadow.png)|[<img src="./04-shadow.png" width="320" alt="4 本次">](./04-shadow.png)|
|[<img src="../evidence/05-warped-disk.png" width="320" alt="5 首版">](../evidence/05-warped-disk.png)|[<img src="./05-warped-disk.png" width="320" alt="5 本次">](./05-warped-disk.png)|
|[<img src="../evidence/06-flat-disk.png" width="320" alt="6 首版">](../evidence/06-flat-disk.png)|[<img src="./06-flat-disk.png" width="320" alt="6 本次">](./06-flat-disk.png)|

### 观察重点

1. 旧版冰球只有色斑，坑缘几乎不成立体。新版用同一个连续高程场驱动裂谷、棱脊、坑壁、照明法线与边缘位移；冷色暗部有回光，掩光和普通近掠仍能分辨。对照 [02 冰痕](./02-ice-fractures.png)、[04 掩光](./04-shadow.png) 与 [07 拖动换面](./07-reverse-terrain.png)。
2. 原母星环和远端吸积盘都像亮椭圆。母星环现按倾斜环面做前后遮挡、径向不透明度与双向投影，气体旋涡卷入纬向条带。背景盘另按对数半径和角度定义紊流，直接像前缘覆盖黑影，远侧上下像压缩比例不同。用 [05 定性弯光](./05-warped-disk.png) 和 [06 平盘](./06-flat-disk.png) 分辨；该模型不是光线积分或光谱合成。
3. 背景不再均匀铺点；局部密度同时影响蓝色薄雾、尘带和消光。着色器按线性值合成，最后做高光压缩。视场缩小时过滤盘纹，远端亮带在截断前渐隐。检查 [03 母星环](./03-ring-transit.png) 与 [08 422px 窄屏](./08-narrow-keys.png) 的近侧环和边缘。应缩放比较而非把窄屏当作手机实拍。
4. 参照[仓库蟹状星云对照方法](../../../galaxy-visual-performance.md#奇观与星云深潜的画面对照)及 [remnantField](../../../../src/scene/remnant-sky.js) 的分层原则，不将实际场景换成蟹状星云背景。仓库中的该基准图是另一设备的本地链接，没有相同设备、同产品、同机位的横评证据，不能声称高出多少倍。

## 复验

在根目录运行：

```sh
node --test tools/celestial-tests/ghalo-ii/model.test.mjs
CHROMIUM=/path/to/headless-chromium node tools/celestial-tests/ghalo-ii/browser.test.mjs /tmp/ghalo-ii-new
```

- Node 5 项：目标隔离、状态与输入边界、分辨率预算、飞行插值、256 × 256 的确定性噪声格和层间索引。
- Chromium 158：真实 WebGL、进出与重开、指针及键盘、邻居拒绝、无 WebGL 降级、丢失上下文与恢复、导航焦点、安全暂停和继续、减少动态效果。桌面 1280 × 825 下，绘制缓冲从静止 457,838 像素降至运动 309,400，暂停恢复。1920 × 1080、2× DPR 时为 759,278 像素，未封顶对应 2,715,452。边界重复 8 次按键没有新绘制，反向一次绘制一次，无闲置循环。不是 FPS 或 GPU 时延。
- 进入「全景」可去掉侧栏，按「近掠」开始约 7.4 秒的有界运镜；可暂停、继续、拖动打断、返回原机位。开启系统减少动态效果时直接显示终点。宿主必须另行复核原生进入、返回及现场性能。
