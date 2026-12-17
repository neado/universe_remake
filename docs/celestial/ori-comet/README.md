# 星门掠空冰彗星 · 旋喷尘壳

**当前交接：普通抵近即显示局部喷口和不规则彗核，无需第二次 G。** [默认入场原生验收（十张图、连续飞行、冷入场对照、双哈希）](evidence/default-v3/README.md) · [协调员接线补丁](evidence/default-v3/coordination-entry.patch)。仅在精确系统和路线采用可选 `{defaultOnEntry:true}`；用 G 关对照时回到 24 m/s 并保留主景，离开时卸载。隔离源码接线已实测，尚未正式合入。下面保留早期候选说明与原实验记录；旧版的按 G 初始化方式不是本次建议。

## 历史交付说明

唯一登记路线 `deep-approach:ori-comet`，星门系统 `ancient-gate`。这是 Explore 飞行主景候选，不是仪器或叠在画面上的合成图。协调员接线建议：在 `src/explore/native-six-flight.js` 导入目标的 `createNativeEffect` 并将 `['ori-comet', ['ancient-gate', orionComet,'旋喷尘壳间距对照',null]]` 加入主景注册表。正式入口尚待协调员接线，本分支不会修改或提交任何共享入口文件。隔离构建工具只在内存里模拟这两行，在单独的证据输出中生成测试游戏，不改官方产物。

**观测依据。** [NASA/Hubble 对 Hale–Bopp 喷出物的观测](https://science.nasa.gov/missions/hubble/hubble-sees-material-ejected-from-comet-hale-bopp/)提供旋转活动源的现实类比；[Samarasinha 的原始论文](https://doi.org/10.1086/312469)讨论宽活动区与彗发形态。此处并非复原 Hale–Bopp，更不是对虚构星门系统的观测。

**虚构模型。** 方向随彗核旋转的一股尘埃，周期 6 小时；比较 24 与 42 m/s。模型径向间距 = 速度 × 周期，518.4 / 907.2 km。尘壳、彗核及原游戏双尾各自有意压缩显示；飞行空间与物理单位不一一对应。切换会重算实际 THREE.BufferGeometry 和对应尘粒坐标，而不只是改变 HUD 文本。此提交是源码检查点，不声称原生验收完成。

**巡飞视角。** 首次两种喷速确实改写了几何，但原通用追尾镜头掠向星门，不能作为尘壳画面证据（这一版图不计数）。额外的目标模块 `camera.mjs:cometFlight(spec,u,ctx)` 指向实时彗核，在向阳半空间作弧形巡飞。建议协调员在 `cinematic-dives.js:sampleBodyShowcase` 仅对 `ancient-gate/ori-comet` 转入这个函数；其他目标、退出、按键、焦点、变焦控制仍为已有游戏逻辑。隔离构建用内存打包钩子演练这一建议，不改公共文件、不推开发线。

**最新候选证据：** [完整游戏八张原图、同机位对照、源提交与双冻结产物](evidence/README.md) · [带图注总览](evidence/contact-sheet.jpg)。本目标已完成隔离完整游戏内实测与文件校验，**仍待协调员独立复跑、正式接线并验收**。

## #55 美术返工：局部活动喷口替换完整规则尘环
原验收记录及原认领保留。二版让三个活动源在有限角域内喷出粉尘，沿流向展扇为三维不连贯尘幕，并与原飞行双尾区分。喷速对照移动真实顶点；颜色与亮度不代替几何变化。ESA/Rosetta 的 [67P 活动形态分类](https://www.esa.int/media/guide-to-comet-activity) 与 [OSIRIS 喷流细结构](https://blogs.esa.int/rosetta/2015/01/16/fine-structure-in-the-comets-jets/) 仅作形态类比，不移植该彗星实测值或照片。该虚构目标仍需在协调员正式接线后独立重放；[二版独立实测索引](evidence/v2/README.md) · [旧/新三机位对照总览](evidence/v2/matched/paired-sheet.jpg) · [连续原生飞行](evidence/v2/flythrough.mp4)。上一级 evidence 为保留不动的首版记录。
