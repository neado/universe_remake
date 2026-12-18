# 红冕掠星彗星 / Red Corona Grazer

**入口：** Explore → 参宿四红超巨星域 → G 目录 → 红冕掠星彗星（`deep-approach:bet-comet`）。正常选中即挂载；默认不按 G 也可看到彗核和尘纹。G 打开控制，粒径偏置切换改变 28,500 枚三维尘粒的位置，不是改变曝光、颜色或隐藏一条尾。蓝灰离子流为不变参照。关闭 G 恢复强分选，保留场景；退出目标恢复原对象。仅本游戏目标，不注册 Atlas 轨道或望远镜。

## 科学边界

* **实测类比：** NASA [STEREO 对 C/2006 P1 麦克诺特彗星的观测](https://www.nasa.gov/solar-system/new-insights-on-comet-tails-are-blowing-in-the-solar-wind/) 记录了分条的尘尾，且太阳风会破坏或扭曲条纹；这不意味着所有条纹都来自单一机制。[NASA 的彗星与辐射压概述](https://science.nasa.gov/learn/basics-of-space-flight/chapter1-3/) 区分了粒径被差异加速的尘埃与较直的离子尾。
* **定性模型：** 在活动核局部坐标系中，切向发射速度与沿反恒星方向的相对加速度叠加。尘粒相对位移含 `β_eff × age²`，细颗粒对偏置更敏感。以不同的发射历元生成零碎尘纹；恒星方向取自正在运行游戏的原生离子尾定向器。调节的是群体偏置，不是把同一颗粒的物质属性瞬间改变。这里只是定性示意，没有积分星风磁流体、粒子破碎或真实轨道动力学。
* **虚构：** 参宿四附近这颗指定彗星、彗核陨坑与台阶、相对辐压 1.00/0.32 和拍摄航线均属游戏构造；没有观测裸核、尺寸或排放率的主张。

## 协调接线 / 冷建

候选只含本目标三个目录。由协调员在**独立重放工作树**上运行 `node tools/celestial-tests/bet-comet/wire-local.mjs`（只接受认领基线三个共享文件的精确 SHA-256）。它将目标挂到既有 defaultOnEntry 生命周期、目标专属实飞轨迹和定格分支；不在存档中覆盖共享引擎。在不同开发头上请人工合并三处等价接线，不要绕过哈希约束。使用认领基线 dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0 的 package-lock.json。

在工作树安装锁定依赖后运行：

    node --test tools/celestial-tests/bet-comet/model.test.mjs
    node build-html.mjs
    node tools/build-explore.mjs

浏览器回放：使用包含 Playwright Core 和 Sparticuz Chromium 的 Node 环境，设置 ATLAS_BROWSER_DEPS 为其根。持全局两把渲染锁之一（不要同时占两把），运行 `node tools/celestial-tests/bet-comet/replay.mjs . /path/to/output`。BET_MATCH_EPOCH 仅用于固定历元对照，BET_CONTINUOUS 记录连续实时飞行样本。原对照保留基线的四个原生网格和材质，使用相同航线/暂停接口；它不是旧航线重放。

归档说明：原生 PNG 和清单见 evidence/native。为运行仓库原版校验，先把冷建产物 dist/atlas-drift.html、dist/explore/atlas-explore.html 按层级复制至 evidence/native/products/，然后 `node tools/celestial-native-proof.mjs docs/celestial/bet-comet/evidence/native/native-proof.json`。两份大 HTML 不重复提交。格式验证不等价于协调员独立实飞复核、合并或生产发布。
