# 猎户冰巨星 · 暗涡与双纬风切变

**飞行主景，原生游戏实拍；候选隔离接线，待协调员在同一冻结构建独立复跑。** 不是观测仪，不是独立组件。以下新 PNG 未经裁切、叠层或后期调色。旧证据、队列和认领均保留。

[旧／新对照（4 个相同机位）](comparison/old-new.jpg) · [新版 0／+16 h（8 张全视口原图）](contact-sheet.jpg) · [连续原生飞行 MP4](flight.mp4) · [机器可读清单](native-proof.json) · [逐图/路线测量](route-report.json)

![入口全貌、近掠、两纬度风切变](contact-sheet.jpg)

## 玩家怎样复验

1. 打开冻结的 [Explore](products/explore/atlas-explore.html)，进入古代星门（启动参数 `?system=ancient-gate`），按 **G** 从天体指南选择「深蓝带环冰巨星」，再按 **G** 开始实景；默认就是新风暴。没有「实景观测」的开发线构建还没有接入，不要用组件预览替代。
2. 原生滑轨定格机位，点击「切换实景对照」，0 → +16 h → 0。北纬 35° 是不对称眼墙、簇状暖云及断开的下游云羽；南纬 15° 是斜切、分岔的冷蓝云丝。星环与背后的星点不跟着漂移。暗深层由实际球面材质绘制；破碎高云有单独的透明几何壳（半径 1.017 R），可在掠光时遮过深层边缘。不是用颜色滤镜切换画面。
3. G 收起与再次打开复位；Esc 把飞船还给玩家，按 W 移动；同星系邻居 ori-ice 不出现该路线。详见报告的原生读回。`flight.mp4` 是松开定格后连续 34 张全视口帧（10 fps，3.4 秒，无中断、插帧或镜头改写），同一次真实时间顺序，也随报告逐帧附船位和原生巡飞相位。

## 比较口径

旧版取 #55 指定的[原冻结 Explore 和 Atlas](../native-proof.json)，不算入新版 8 张。新旧都从正式游戏入口进入；锁定 1600×900、DPR 1、同输入部件、同启动时钟和 V8 随机种子、同原生巡飞百分比，0 h；默认曝光 1.0，没有相机或曝光脚本。脚本逐一验证世界机位 xyz、四元数及 FOV 相等（日志保留 6 位小数）。同构建切换还比较 A/B/A 原图相同非 HUD 区域。像素阈值为 RGB 最大通道差大于 8/255。

|机位与区域|旧 0 h 与新 0 h 不同像素|新 0→16 h 不同像素|回切 0 h 残余像素|
|---|---:|---:|---:|
|8% · north-west eye wall [765, 164, 1065, 327]|48121/48900|36957|0|
|8% · near-equatorial stream [664, 334, 940, 463]|35598/35604|16819|0|
|15% · north-eye mixed wall [844, 133, 1180, 320]|62780/62832|54844|0|
|15% · southern flow [800, 404, 1050, 540]|33988/34000|11060|0|
|25% · near-side cloud streak [1030, 407, 1300, 595]|50758/50760|29623|0|
|37% · limb shear streamer [1120, 220, 1235, 366]|16790/16790|11180|0|

**实际操作。** 实测固连经度漂移由北 0° / 南 0° 变为北 +20° / 南 −13.6°，相差 33.6°。回切后各区域阈值残余像素均为零。连续飞行原生相位 0.16382→0.36382，采样轨迹长 78.650 游戏单位；Esc 后手动 W 两次读回船位距离 11.538 游戏单位。截图中实际中文、英文与 ° 符号逐图检查；未测真机移动端、硬件 GPU 吞吐或整游回归。

- 08% 入口全貌与北侧风暴边界 · 0 h：[PNG 原图](frames/8-a.png)
- 08% 入口全貌与北侧风暴边界 · +16 h：[PNG 原图](frames/8-b.png)
- 15% 全盘中景：断开的暖色云墙与南侧冷云带 · 0 h：[PNG 原图](frames/15-a.png)
- 15% 全盘中景：断开的暖色云墙与南侧冷云带 · +16 h：[PNG 原图](frames/15-b.png)
- 25% 斜向近掠：气旋羽流与高速云丝 · 0 h：[PNG 原图](frames/25-a.png)
- 25% 斜向近掠：气旋羽流与高速云丝 · +16 h：[PNG 原图](frames/25-b.png)
- 37% 近掠：云层明暗与晨昏线 · 0 h：[PNG 原图](frames/37-a.png)
- 37% 近掠：云层明暗与晨昏线 · +16 h：[PNG 原图](frames/37-b.png)

## 源码、产品与接线

冻结源码 `87aa9ac75a10bf340ea8340d0e4383e49a35eb2d977c631c7f7b9bd3e718be96`，开发基线 `4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`，构建指纹 `6c10476bee3ddda4c6d24d064db243deabb9f9fe8e818bd087cdbbaae8b97da7`。双产品同源；Atlas 主产品未改，重新构建后逐字节核对。
- [atlas-drift.html](products/atlas-drift.html): `09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`
- [explore/atlas-explore.html](products/explore/atlas-explore.html): `944039e62c22e2557f83f0177079a924f71b2f09a9522f43f5f2e4e99847bd9d`

- [接线 patch](wiring.patch)：登记原生 `deep-approach:ori-icegiant`、定格回绘、只在本目标工厂已挂载时压住内建自动近身白涡旋及发光幕。G 收起、退出、手动天空穿越、邻居不受影响。共享文件仅在隔离构建中应用，由协调员接线，未推开发线或 main。
- [隔离源码 bundle](replay-source.bundle) 需要上述开发基线。干净副本执行 `git fetch <bundle路径> refs/heads/ori5-local-trial`，核对 FETCH_HEAD，再在独立输出目录使用 `node build.mjs && node build-html.mjs && node tools/build-explore.mjs`。这是新试玩，未替换任何旧证据。
- 目标测试：`node --test tools/celestial-tests/ori-icegiant/native.test.mjs`。独立无头浏览器设置 ATLAS_BROWSER_DEPS / ATLAS_CHROMIUM 后，`node tools/celestial-tests/ori-icegiant/replay-v2.mjs <products目录> <新输出> new`；将前两项换为旧 products 和独立旧输出、参数换成 old，执行旧对照。在本单内 `compare-v2.py <旧输出> <新输出> roi-boxes.json` 重算所有像素差值；`node tools/celestial-native-proof.mjs docs/celestial/ori-icegiant/evidence/art-v2/native-proof.json` 核验冻结证据。
- [NASA/Hubble 的海王星暗涡与亮云](https://science.nasa.gov/asset/hubble/rotation-of-neptune/) 仅作**观测形态类比**。未经复制照片或输入观测图像。**推演**：经向差速驱动云迹绕球移动，由高云和深层形成层次。**虚构**：猎户冰巨星本身、经度漂移率、色盘、风暴结构和高云高度均为游戏参数，不是观测反演。
