# Vela 脉冲星 · 泰坦翡翠浓雾星：从飞行中看一道云墙怎样破卷

**范围：原生飞行主景。** 从目标菜单选中这颗星时，眼前那颗行星本身就会改变。不用先找到第二个按钮或打开观测仪。此处记录的是**隔离接线候选**，不是已合入的开发版。唯一登记路线：`deep-approach:vela-toxic`，所属系统 `vela-pulsar`。

[八张游戏全视口原图的图注总览](contact.jpg) · [不用再次按 G：原开发版和候选的三个同航点](default-vs-base.jpg) · [未剪辑自然巡飞](cold-flyby.mp4) · [原图逐张清单、构建和哈希](native-proof.json) · [机位与测量](metrics.json) · [原始操作日志](route-log.json)

## 自己试一次

1. 打开冻结的 [Explore](products/explore/atlas-explore.html)（先下载原文件，GitHub 页面本身不执行游戏），URL 添加 `?system=vela-pulsar`。按 **G → 全部 → 泰坦翡翠浓雾星**。先别再按 G：远处绿色星面上那条偏琥珀色斜卷云墙就在正常飞行中。没有图片覆盖层，也不需要挂载专属预览页。
2. 巡飞中再按 G，拖“巡飞机位”到 35%，点“切换实景对照”。注意哪道亮脊前进以及原来紧邻它的暗槽如何离开原位置；不是整颗星统一换色。再点一次回到 0 模型时，关 G 会复位但不会卸载正常视野的云层。54% 机位从背光侧观察同一效应。
3. “返回飞行并接管”退出到追尾镜头；按 W 确认真的能飞。重新选择目标或同星系 `vela-moon`，留意重新进入自己的默认模式、邻星并未继承云墙；再次 Escape 返回飞行。

## 这次实际量到了什么

| 操作 | 固定区域与测量 |
|---|---|
| 不再按 G 的入场第一帧，对照原开发版 | 飞船坐标误差 0、视角差 0°；星面区域 (480,246,218,150) 中 **32,145 / 32,700 像素**任一 RGB 通道变化 >8，平均绝对通道差 **61.761 /255**。余下两张旧新版是相同巡飞阶段，航位最大偏差 0.017 游戏单位，仅供定性比较。 |
| 35% 巡飞机位：0 → +3 → 0 模型时 | 像素区 (680,330,400,275) 排除飞船和界面。**87,160 / 110,000 像素**越过 8/255；平均差 **23.506/255**。未操作 A/A 与操作后复位 A/B/A 在该区的最大通道差均为 **0**。同一几何顶点 #12235 的实际半径从 1.012805 R 升至 1.020072 R，复位后相同。 |
| 54% 背光区域 | 该暗区 68,600 像素内，只有 180 个越过阈值，平均差 0.033/255；不把这个视角当明显变化的证据，第二张暗部图仅列附加 controls/。 |
| 飞行接管与连续无 G | W 接管移动 **4.8875 游戏单位**。电影全长 **72.153 秒、141 个原始合成帧**；44 次在途只读采样始终是 0 时默认主景，采样累计航程 261.72 游戏单位，自然回 chase。 |

## 由代码生成，而不是用图作素材

[`front.mjs`](../../../../src/celestial-observers/vela-toxic/front.mjs) 在球面上生成斜向云锋、局部卷曲波包、暗槽和低层细纹。11 个涡包不共享一张参考图；边缘平滑收束，避免亮脊跨越经度时出现直切缝。[`native.mjs`](../../../../src/celestial-observers/vela-toxic/native.mjs) 实际把模型场采样到球面顶点，并在玩家切换时改变被渲染的几何和云场纹理。贴近时的细涡固定在天体坐标中，不随摄像机滑动。高度、着色模型独立于界面按钮文本。退出清理宿主、材质、几何、显隐和已分配资源。

**证据边界。** [Cassini / NASA-JPL：Waves and Shear](https://science.nasa.gov/photojournal/waves-and-shear/) 展示的是土星云层边界的波状结构及对切变的物理解释。此处只借鉴“相邻气流边界可出现卷波”的形态，不移用任务图像、材料、观测数据或行星身份。Vela 星体、翡翠/琥珀颜色、组成、0 与 +3 小时的模型状态、相位前进 0.176 rad，以及云高的可视放大均为游戏设定；这不是流体动力学预测，也不是对 Vela 有毒气氛的实测。

## 精确复现、集成与限制

- 开发基线：`dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0`；候选隔离源码：`cea43a566efb8bbf0032f125574911465de50a00c20769ab225cf9332179647d`。以该基线为父历史的 [Git bundle](source.bundle) 提供准确的临时接线源码；`git fetch <source.bundle路径> refs/heads/slot2-vela-toxic-frozen` 后，在独立工作区 checkout FETCH_HEAD，可用 `node build-html.mjs` 和 `node tools/build-explore.mjs` 重建。固定 Node 24、Three.js 和 esbuild，与仓库依赖版本一致。
- Atlas SHA-256：`09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`；Explore：`c0849fec36c1f53c91038babba1dd397d4448b3df1f4749df35d6c6b926b6ab3`。前后所有验收画面均出自这个 Explore。旧版三张只在 baseline/ 作额外对照，不计入八张候选截图；相同基线、通过未接线的原版 Explore 构建生成。
- 游戏正式接线：[共享接线建议](../coordination.patch)。协调员合并 `src/explore/native-six-flight.js` 的精确 ID 与 `defaultOnEntry` 注册，并在 `src/explore/explore-scene.js` 只对该天体已经持有效果的巡飞隔离通用天空遮挡。不要覆盖其他槽同时新增的注册/分支。制作方没有更改共享开发线。
- [浏览器回放](../../../../tools/celestial-tests/vela-toxic/replay.mjs) 接受 `<已构建Explore路径> <独立输出目录> new|movie|old`；环境变量 `CHROMIUM` 指定浏览器，Playwright 由 npm 依赖或 `ATLAS_PLAYWRIGHT` 指定。桌面 1120×720、DPR1、中文 Noto CJK。静态配对使用同一公开书签冻结公转和浏览器时钟来稳定对照；输入全部是真实菜单、按钮、键与拖条；不调用游戏/相机 setter 来造镜头。影片使用实际时钟，以浏览器收到的每个合成帧（含对应实际时间）按原顺序转为 H.264。软件渲染慢，不是性能测试。配对图片无裁切、无画字、无替换。
- 跑 `node --test tools/celestial-tests/vela-toxic/native.test.mjs` 与 `node tools/celestial-native-proof.mjs docs/celestial/vela-toxic/evidence/native-proof.json`。工具只验证清单和原件；制作方同机复跑不代替协调员独立验收。未测：手机/实体 GPU、所有其他星系、长期帧率和该目标真实大气物理；无需把这些说成已通过。仍待共享接线、协调员同构建复跑及远端释放。
