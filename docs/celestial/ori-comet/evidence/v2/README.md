# 猎户彗星（ori-comet）返工二版：原生飞行主景
**待协调员独立复跑、正式接线及验收，不是已合并版本。** 本页原图和视频均取自原生 Explore 单文件游戏，不是观测仪、组件、概念图或叠加后期。保留上一级旧证据、旧分支与原认领。本候选没有改共享文件。
    
- [八幅带注释原生实拍总览](contact-sheet.jpg) · [清单和所有 PNG 的 SHA-256](native-proof.json)
- [三组同机位旧/新对照](matched/paired-sheet.jpg) · [六张全视口原图、精确位姿与哈希](matched/comparison.json)
- [单段未经剪切的游戏飞行 MP4](flythrough.mp4) · [合成器时序、遥测、文件哈希](report/continuous-flight.json)
- [同区域 A/B/A、读数与还原检验](report/measurements.json) · [全流程原生键鼠回放记录](report/replay.json)

## 玩家看到了什么
原来两条连续尘环会在核外闭合。新版将喷流固定在三个分离的表面活动区，让窄而密的根部扇开、分叉；短时释放沿开放弧段形成稀疏脊线，远处变薄，不再绕核一周。三维尘粒的切向与厚度分布不同，随航线产生遮挡与视差；留用原生远场双尾。调节喷速重写局部三维顶点和尘粒位置。摄影机、视场与曝光规则未用来替代实体效果。

**观测与模型边界。** [ESA 对 67P 活动的分类](https://www.esa.int/media/guide-to-comet-activity)与[Rosetta OSIRIS 记录的细喷流](https://blogs.esa.int/rosetta/2015/01/16/fine-structure-in-the-comets-jets/)仅支持局部喷流、扇状或弥散尘埃的形态类比。星门系统、喷口分布、三维尘片曲率、展示比例、周期和两档喷速均为本作虚构；这里不是 67P 的测量或物理重建。气体、辐射压力和尘埃散射是示意，不是经标定的数值解。

## 入口与同区实测
星门系统 → G 分类天体导览 → 点击“星门掠空冰彗星”名称 → G 开启主景。按机位滑块固定视觉位置，玩家“切换实景对照” 24 → 42 → 24 m/s；图 03、04 与[恢复原件](report/control-restored.png)为完整 1060×696 原图。两次相同的主景几何得到完全一致的读数，而未冻结的背景颗粒仍可能不同，故另外测量噪声。核心 ROI 左上 (110,140) 到右下 (640,485)，右下不含，不含 HUD。

|指标|24 → 42 m/s|24 → 24 m/s 恢复对照|
|---|---:|---:|
|任一 RGB 通道差 > 8（共 182,850 像素）|23,324|5,961|
|平均通道差 / 255|4.0206|1.2251|

同一个实际绘制顶点 1696 的局部半径：3.34207 → 5.29795 → 3.34207。原生按钮与 Esc 均能退出，焦点回到画布、W 接管位移 2.679 场景单位；重进复位，邻居 ori-belt 未串线。连续录像使用玩家“继续巡飞”，后台以原浏览器合成帧时序记录 133 帧，原生无头软件渲染持续 61.1 秒；这段实录约 2.2 fps，不代表硬件 GPU 帧率。不删帧拼贴、不加速、不更改相机。

三组旧/新对比另用玩家 **T ×3** 暂停天体公转，而后按完全相同的玩家控件定格。原始遥测中的相机 XYZ、四元数和视场（40°）在每一对都逐项完全一致；两版都使用默认曝光 1 和 24 m/s 模式。六张跨版本比较原件独立编组，不混入新版八张计数。

## 八幅同构建全视口原图
1. [入场全貌：从彗核发散的局部喷流与远尾](originals/01-inbound.png)
2. [中景：向阳喷口、稀薄外弧与弥散尘幕](originals/02-folds.png)
3. [同机位对照 A：24 m/s，近核致密的多股窄喷束](originals/03-narrow.png)
4. [同机位对照 B：42 m/s，宽展的断续尘幕](originals/04-wide.png)
5. [掠越彗核：颗粒群与喷口根部的遮挡](originals/05-nucleus.png)
6. [侧逆光：颗粒与扇状尘幕的透视厚度](originals/06-sunward.png)
7. [反向斜视：局部扇形喷口与尾迹纵深](originals/07-oblique.png)
8. [飞离：分离的喷口、稀薄尾迹与原生离子尾](originals/08-outbound.png)

## 冻结与复跑
- 开发基准：`4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`；目标源码：`d7ac4c0540340f97f271fe7dd0fa579cd5721d57a24c221c1cb8c9513fa4e3aa`；原锁与队列未改动。
- 双产物标识：`9d1f86f2ef662b9df4a89c57a73ae09ee7fc606a9a9cc888af08aa024456197e`。
- [atlas-drift.html](frozen/atlas-drift.html)：`09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`。
- [explore/atlas-explore.html](frozen/explore/atlas-explore.html)：`1414aaf1e366d40244e9d7ecb29a8361e9494972e28525b6edeab61d507f8033`。
- 从上述开发基准导出独立可写构建树；仅将目标源码提交中的 `src/celestial-observers/ori-comet` 和 `tools/celestial-tests/ori-comet` 放入该树，安装对应锁文件依赖。在独立树用 `node tools/celestial-tests/ori-comet/build-trial.mjs <独立目录>` 构建。该脚本先验证未改 Explore JS 与原版字节一致，仅在独立产品里模拟协调员接线，不改共享源文件。
- 原始分支使用 `node --test tools/celestial-tests/ori-comet/native.test.mjs`。对冻结产品也可用仓库目标目录内的 `bash tools/celestial-tests/ori-comet/rebuild-v2.sh <空目录> <已锁定 node_modules>` 复建。
- 用独立无头 Chromium / Playwright：`replay-v2.mjs <新版 Explore> <空输出>` 跑正式键鼠路径；`match-views.mjs <旧 Explore> <新 Explore> <空输出>` 比对带相同浏览器时钟的三个原生相机；`flythrough.mjs <新 Explore> <空输出>` 实时录制。每次为脚本指定 CHROMIUM，独立缓存、可读中文字库和浏览器限流锁。
- `node tools/celestial-native-proof.mjs docs/celestial/ori-comet/evidence/v2/native-proof.json` 核哈希、尺寸与路线。此门禁不替代协调员同构建重播。
- 协调员接线：只在 `ancient-gate/ori-comet` 的 `native-six-flight.js` 注册 `createNativeEffect`，在 `cinematic-dives.js:sampleBodyShowcase` 按该 ID 调 `cometFlight`。其他目标保留原路径。未测：正式开发线合入后回归、独立物理 GPU、真机移动端及全游戏性能。
