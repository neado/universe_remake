# 星门掠空冰彗星 · 旋喷尘壳

唯一登记路线 `deep-approach:ori-comet`，星门系统 `ancient-gate`。这是 Explore 飞行主景候选，不是仪器或叠在画面上的合成图。协调员接线建议：在 `src/explore/native-six-flight.js` 导入目标的 `createNativeEffect` 并将 `['ori-comet', ['ancient-gate', orionComet,'旋喷尘壳间距对照',null]]` 加入主景注册表。正式入口尚待协调员接线，本分支不会修改或提交任何共享入口文件。隔离构建工具只在内存里模拟这两行，在单独的证据输出中生成测试游戏，不改官方产物。

**观测依据。** [NASA/Hubble 对 Hale–Bopp 喷出物的观测](https://science.nasa.gov/missions/hubble/hubble-sees-material-ejected-from-comet-hale-bopp/)提供旋转活动源的现实类比；[Samarasinha 的原始论文](https://doi.org/10.1086/312469)讨论宽活动区与彗发形态。此处并非复原 Hale–Bopp，更不是对虚构星门系统的观测。

**虚构模型。** 方向随彗核旋转的一股尘埃，周期 6 小时；比较 24 与 42 m/s。模型径向间距 = 速度 × 周期，518.4 / 907.2 km。尘壳、彗核及原游戏双尾各自有意压缩显示；飞行空间与物理单位不一一对应。切换会重算实际 THREE.BufferGeometry 和对应尘粒坐标，而不只是改变 HUD 文本。此提交是源码检查点，不声称原生验收完成。
