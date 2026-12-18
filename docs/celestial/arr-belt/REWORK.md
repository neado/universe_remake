# #57 画面返工 · 赭石采矿带

原认领与[旧版交付](evidence/native-v1/README.md)保留。以下变化为虚构模型；[NASA/OSIRIS-REx：Bennu 表面上的明亮嵌块](https://www.nasa.gov/solar-system/nasas-osiris-rex-to-asteroid-bennu-youve-got-a-little-vesta-on-you/)支持「部分亮色嵌块对暗基底的观感对比」作为造型参考；不把 Bennu 或 Vesta 的成分推论移作游戏天体实测。明亮碎片数、切面深浅、碎块排列及尺度都不是科学观测数据。

- **旧问题**：风化壳贯穿性等宽层纹似木，浅色 Voronoi 几乎均匀布满剖面；普通环带视角把不同岩体依次推到边缘，大亮星持续占据焦点。
- **新实现**：壳面用各向不一致的矿物斑、短风化沟与暗坑。实际截断边界同时约束表壳与剖面，侧壁与体积法线随镜头转动产生遮挡和明暗。新角砾是一组可见面高于或埋入截面的带深度网格，角数、倾斜、大小与配色非周期；暗色细基质之间只在局部出现浅色矿脉。明亮夹杂只是少数。旧轮十个固定空间站位及原 460 个碎岩保留。
- **可用入口**：原生 Explore → 阿拉基斯 → G 天体目录 → 点赭石小行星采矿带。不按 G 已看见新版；按 G 只展开控制，切换对照是真实的壳盖/截面显示与隐藏，关闭/重开恢复风化壳。目标只在正确轨迹、星系、天体和网格守卫下工作。原生飞船路径和舱内视角保留；修订绕拍相机跟住同一个真实世界坐标的 17 号岩样，沿曲线距标本约 75–212 游戏单位。
- **最小协调接线**：在开发线固定基准 f56f4c9 上，仅向原生注册表加入 arr-belt + defaultOnEntry:true 元组、向 cinematic-dives 最终通用采样末尾加入限定本星系、本天体的外部摄像机钩子（见本目录 coordinator-v2.patch）。保留已有目标接线和通用飞船轨迹，不用 v1 补丁覆盖共享文件。提交未修改共享文件、队列及原有证据。

从候选源码提交，按 lockfile 安装依赖。必须有非浅 Git 历史和固定开发基准。使用下列命令从本仓库根构建到**不存在且位于仓库外**的目录，工具自动取固定基准的完整生产 src/assets/tools、V2 源与独立接线；不碰当前或开发线共享源码：
```bash
node tools/celestial-tests/arr-belt/build-v2.mjs /tmp/arr-belt-new
node tools/celestial-tests/arr-belt/build-v2.mjs /tmp/arr-belt-old-art old-art-control
node --test tools/celestial-tests/arr-belt/native.test.mjs
```
配置隔离的 Playwright Core、中文 Fontconfig、Chromium SwiftShader，并设 BROWSER_EXECUTABLE。两次串行捕获都要独立浏览器配置、缓存和输出：
```bash
node tools/celestial-tests/arr-belt/replay-v2.mjs /tmp/arr-belt-new /tmp/run-new
ART_CONTROL_ONLY=1 node tools/celestial-tests/arr-belt/replay-v2.mjs /tmp/arr-belt-old-art /tmp/run-old
python3 tools/celestial-tests/arr-belt/package-v2.py /tmp/arr-belt-new /tmp/run-new/arr-belt /tmp/arr-belt-old-art /tmp/run-old/arr-belt SOURCE_COMMIT /tmp/new-proof
node tools/celestial-native-proof.mjs /tmp/new-proof/native-proof.json
```
视频来自游戏画布所在的完整真实视口，使用实际 CDP 帧时间，没有截图补间。性能比较限同机器同预设施加同样录屏负载的实测，不能视作硬件 GPU 或手机端结论。新功能、证据结构门禁和可复现结果不替代协调员的独立画质评审与原生复跑。
