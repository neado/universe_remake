# 霜晶伴行卫星：肘形撞击盆地（#55，原生飞行主景，隔离试接）
最新开发基线 `4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`，保留槽 3 和上一版全部证据。目标效果代码候选 `e9e9fd4f5257c94fd8d43817938b7a40047b5060ac99d9f42ddc2691b04722f7`。从该开发基线的独立构建经 **Explore → 远古星门 → G 导览 → 霜晶伴行卫星 → 开始实景观测** 进入；在游戏原有主场景中替换目标实际的星体网格，不是新开图片或观测仪。未合并，协调员独立复跑前不算验收。

- [入口全貌](03-entrance.png)、[中景](04-mid.png)、[最近点 / 中央山体](05-close.png)
- 固定 39% 机位的[东灯](06-basin-east.png) / [西灯](07-basin-west.png)。显示码 Y（0–255）：同一西坑壁内坡 48.113→8.364，外侧 14.731→96.099，背景控制 5.40→5.40；亮暗交替，不是全屏变亮。网格 74,305 顶点，灯切换不重建地形、相机、材质底色、霜分布或曝光。
- [游戏内实际操作记录与逐图 SHA](capture-report.json)：进入、对照、G 关闭/复位重开、Esc/按钮两种退出、焦点恢复、W 接管实移 8.60 游戏单位、相邻 ori-ice 不串线。无页面/着色器报错。Linux 软件 WebGL，1120×704，perf、DPR=1，ACES 曝光 1；非真机/全局回归。
- [冻结游戏源码增量 bundle](trial-source.bundle)，重放提交 `e2962a260c92707cfa6e982c8f8da52f51ea3a2a54a7c7f89d49282323b44e31`（在有完整开发历史的 clone 中用 `git fetch <bundle> refs/heads/moon55-native-replay` 后检出 FETCH_HEAD）；[需协调方接的宿主差分](integration.patch)。候选未动共用入口。
- [Atlas](frozen/atlas-drift.html) SHA-256：`09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`。[Explore](frozen/explore/atlas-explore.html)：`cea130c98a008029ddd22e056c9890e41076017171a9b70da9cdce185885843a`。组合 `83db7b2d533bf07c159cdab5a85b02a8a0e6dd39212c2989f6c76d79f6b34ce6`。
- 科学边界：[NASA 月球撞击坑](https://science.nasa.gov/moon/lunar-craters/) 与 [NASA《Exploring the Moon》Tycho 的坑壁台地、坑底与隆起](https://www.lroc.asu.edu/assets/educators/NASA_exploring_the_moon-5d54c2e5891dfacbf687c828e2110c4588a7b2b207608e8a409725a389d3339a.pdf#page=23) 是**形态类比**。本游戏岩月、肘形断壁、破口、次生坑、中央峰、薄霜分布、岩性和照明都是程序合成/虚构；19° 是模型内工作灯仰角，并非观测。切换方向时粗糙度材质不同但保持固定；峰与台阶靠实体几何遮挡和地平线自阴影，不是平面贴图。
