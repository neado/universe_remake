# 霜晶伴行卫星：肘形撞击盆地（#55，原生飞行主景，隔离试接）
最新开发基线 `4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`，保留槽 3 和上一版全部证据。目标效果代码候选 `e9e9fd4f5257c94fd8d43817938b7a40047b5060ac99d9f42ddc2691b04722f7`。从该开发基线的独立构建经 **Explore → 远古星门 → G 导览 → 霜晶伴行卫星 → 开始实景观测** 进入；在游戏原有主场景中替换目标实际的星体网格，不是新开图片或观测仪。未合并，协调员独立复跑前不算验收。

- [入口全貌](03-entrance.png)、[中景](04-mid.png)、[最近点 / 中央山体](05-close.png)
- 固定 39% 机位的[东灯](06-basin-east.png) / [西灯](07-basin-west.png)。显示码 Y（0–255）：同一西坑壁内坡 48.113→8.364，外侧 14.731→96.099，背景控制 5.40→5.40；亮暗交替，不是全屏变亮。网格 74,305 顶点，灯切换不重建地形、相机、材质底色、霜分布或曝光。
- [游戏内实际操作记录与逐图 SHA](capture-report.json)：进入、对照、G 关闭/复位重开、Esc/按钮两种退出、焦点恢复、W 接管实移 8.60 游戏单位、相邻 ori-ice 不串线。无页面/着色器报错。Linux 软件 WebGL，1120×704，perf、DPR=1，ACES 曝光 1；非真机/全局回归。
- [冻结游戏源码增量 bundle](trial-source.bundle)，重放提交 `e2962a260c92707cfa6e982c8f8da52f51ea3a2a54a7c7f89d49282323b44e31`（在有完整开发历史的 clone 中用 `git fetch <bundle> refs/heads/moon55-native-replay` 后检出 FETCH_HEAD）；[需协调方接的宿主差分](integration.patch)。候选未动共用入口。
- [Atlas](frozen/atlas-drift.html) SHA-256：`09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`。[Explore](frozen/explore/atlas-explore.html)：`cea130c98a008029ddd22e056c9890e41076017171a9b70da9cdce185885843a`。组合 `83db7b2d533bf07c159cdab5a85b02a8a0e6dd39212c2989f6c76d79f6b34ce6`。
- 科学边界：[NASA 月球撞击坑](https://science.nasa.gov/moon/lunar-craters/) 与 [NASA《Exploring the Moon》Tycho 的坑壁台地、坑底与隆起](https://www.lroc.asu.edu/assets/educators/NASA_exploring_the_moon-5d54c2e5891dfacbf687c828e2110c4588a7b2b207608e8a409725a389d3339a.pdf#page=23) 是**形态类比**。本游戏岩月、肘形断壁、破口、次生坑、中央峰、薄霜分布、岩性和照明都是程序合成/虚构；19° 是模型内工作灯仰角，并非观测。切换方向时粗糙度材质不同但保持固定；峰与台阶靠实体几何遮挡和地平线自阴影，不是平面贴图。

## 同机位对照、操作、飞行原片
[**旧版 / 新版三机位对照板**](comparison-contact.jpg) · [新版十帧原生汇总板](native-contact.jpg) · [不剪断的巡飞 MP4](flythrough.mp4) · [原图及双产品核验清单](native-proof.json) · [光照测量](measurements.json) · [三组成对机位读回](comparison.json) · [录像时间戳和连续进度](video-report.json) · [原版核验器输出](validation.json)

|锁定巡飞点|旧版独立复拍（非新版验收集合）|新版同机位原图|光学机至月心的距离 / 模型半径|
|---|---|---|---:|
|10%，入口全貌|[旧](comparison/03-entrance.png)|[新](03-entrance.png)|5.3567|
|28%，能读到弯肘形的坑缘和内坡|[旧](comparison/04-mid.png)|[新](04-mid.png)|3.9389|
|50%，最近点、裸岩台阶、偏心隆起和薄霜|[旧](comparison/05-close.png)|[新](05-close.png)|2.9600|

旧版来自原交付 `728a6c8e…` 冻结二进制，重新走游戏正式路线；不算入新版十张。两版相机模块内容 SHA-256 同为 `1f4f7dd20c0d60ce1f7377b0841a3566f270dd5a8c254d04ec1ad9544172d703`，相同目标坐标系视向、滚转、俯仰、距月心距离、FOV、东灯、高度、材质曝光、DPR 及相同分辨率。两次新开游戏的星系公转绝对位置可能不同，查看逐对的绝对位姿和相机系月心坐标。从实际读回计算，两版目标在相机坐标系内各差 0.000024 / 0.000014 / 0.000016 游戏单位（读回量化）；原图未做配准、合成、色调变换或裁切。

中央峰顶与相邻坑底的模型半径相差 **0.10260 R**；陡坡、断口和偏心峰均改变几何，霜/裸岩同时改变漫反射与粗糙度。两盏灯的盆地内部 48,000 像素检区中，Y≥245 的过亮占比均为 0%。巡飞影像在 3.8%→91.4% 沿**持续自动飞行**采集，期间没有拖动进度条；113 个真实合成器帧、61.2 秒、1120×704、H.264 VFR。软件端录屏约 1.84 帧/秒；未插帧、未剪接、不是实际玩家硬件流畅度的证明。录像 SHA-256 `e50a67ee7b9e075042e3c804ebd0f73d0fffbc6284027c3f10c4c8c1b5bb3775`。

同构建复验：在有 Playwright/Pillow/NumPy、系统 CJK 字体及 Chromium 的私有环境运行 `python tools/celestial-tests/ori-moon/capture-v2.py <本目录/frozen> <新输出目录> --chromium <浏览器>`；加 `--movie` 在另一个独立输出目录录制真实可见控件操作与连续巡飞（需 ffmpeg）；用原版 frozen 加 `--baseline` 采前三对旧机位。共享机器始终使用一个全游戏浏览器许可，独立缓存，不接管前台。坐标/亮度统计按 `tools/celestial-tests/ori-moon/package-v2.py`；官方核验 `node tools/celestial-native-proof.mjs docs/celestial/ori-moon/evidence/visual-v2/native-proof.json`。

**状态：** 制作方原生路线、自测及文件核验通过；不是开发线已接入、不是全局验收。需要协调员将 integration.patch 的目标映射、传入 flightScene 及单帧相机恢复钩子接入共享宿主，再按本提交/冻结构建逐项独立复跑并决定是否接受。旧锁、旧证据及队列均未改。
