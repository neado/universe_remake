# 深渊海王冰巨星｜暗涡边缘的甲烷伴云

从船帆座系统的天体目录选择「深渊海王冰巨星」。近处的探险船、斜穿视场的行星环和缓缓掠过的冰巨星构成三个深度层。远处可辨深色椭圆；沿航线接近时，窄云脊在暗涡两侧隆起、转弯、断开。入场直接显示较高云顶；G 是实验控制，不是场景开关。定格后切换「高凝结态／低凝结态」，可比较凸起云体、遮挡范围与暗涡形态。关闭面板回到高态并继续飞行；离开此天体才拆除材质、几何与云纹理。

**观测的对象是海王星，不是 Vela 行星。** [NASA/Hubble：海王星暗斑与亮伴云](https://science.nasa.gov/missions/hubble/hubble-reveals-dynamic-atmospheres-of-uranus-neptune/)介绍了暗涡迫使气体抬升、冷却并凝结成甲烷冰云的解释。[NASA：Neptune’s Clouds](https://science.nasa.gov/asset/hubble/neptunes-clouds/)可作高层亮云造型与不均匀覆盖的对照。游戏中 Vela 冰巨星、云带位置和形状、脉冲星照明条件、抬升幅度均为虚构设定；两态是帮助观察的夸张几何端元，不是流体模拟，也不是测量值。外环保留基线半径、倾角与遮挡关系。

**交接。** 认领根为 `dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0`。候选仅含本目标三个目录，刻意不提交公共接线或产品。在该基线的独立 checkout 还原候选三目录，运行下列命令复现协调端接线；勿在开发线直接运行。该脚本遇重复接线或锚点变更会中止，协调员应在集成时按用户意图合并。

```sh
node tools/celestial-tests/vela-icegiant/wire-local.mjs .
node --test tools/celestial-tests/vela-icegiant/native.test.mjs
node build-html.mjs
node tools/build-explore.mjs
sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
```

参考构建使用同一套原生镜头和冻结机制，但不替换主景或隐藏默认云层：仅在**第二份可丢弃的 checkout** 完成接线后执行 `node tools/celestial-tests/vela-icegiant/stock-reference.mjs .`，再单独打包 Explore。该脚本是对照构建工具，不能作为正式产品接线。不把旧产品、旧图或接线模拟当本目标的证据。

浏览器复跑采用 Playwright Core、Chromium 和软件 WebGL。设 `ATLAS_BROWSER_DEPS` 为含 playwright-core、@sparticuz/chromium 的目录；必要时为 Chromium 设置系统字体配置。对完整游戏浏览器持既有 GPU 槽锁（两把任选一把，同机最多两个）。普通运行不切换轨道时钟；为原版／新版同机位附图才先按游戏时钟控制再重载到相同历元：

```sh
node tools/celestial-tests/vela-icegiant/replay.mjs . ../normal
VELA_MATCH_EPOCH=1 node tools/celestial-tests/vela-icegiant/replay.mjs . ../matched-new
VELA_MATCH_EPOCH=1 VELA_OLD_REFERENCE=1 node tools/celestial-tests/vela-icegiant/replay.mjs ../stock-reference ../matched-old
VELA_CONTINUOUS=1 node tools/celestial-tests/vela-icegiant/replay.mjs . ../recording
```

渲染实现不依赖 Playwright、截图或摄像机读回；单元测试只验证形状、作用域与清理，不计算主景验收成败。云脊使用曲面的真实局部顶点位移和定向云体密度。局部光学遮蔽是美术近似，并非基于甲烷吸收谱的辐射传输求解。

同机位 HUD 外像素计量：`python tools/celestial-tests/vela-icegiant/measure.py ../matched-new/vela-icegiant tools/celestial-tests/vela-icegiant/regions.json`（Pillow、NumPy）。按左闭右开矩形比较 A、B 与恢复帧；色差统计对每个像素取三通道最大绝对差，亮度为显示 RGB 的 Rec.709 加权值，非物理辐射通量。
