# 水星 / 桑德坑低空测绘
太阳系 → 水星 → 进入近轨 → 奇观面板内「桑德坑测绘」。这是从真实水星近轨可进入的**独立测绘视口**，不会移动舰船、改变水星/邻天体 LOD 或碰撞、改存档或发起任何第三方运行时请求。几何准备按帧切分。保持了现有水星卡洛里斯画面。视口提供正射、斜视、掠光；换视角、调窗尺寸才重画。返回、离开该星体、跃迁会清理 WebGL/GPU、Worker 及延迟挂载。Worker/CSP/资源不支持就留下原近轨。
 
数据：NASA Planetary Data System、MESSENGER/MDIS、Arizona State University，2020 V06 产品 [SANDR18](https://planetarydata.jpl.nasa.gov/img/data/messenger/MDIS/MDIS/messdem_1001/DEM/REGIONAL/IMG/)。本视口以 DTM 常规的 160 m/px 数据造真实顶点；O1/O2（54 m/px）正射影像只负责明暗纹理，不倒推高度。取 37:209 行、29:185 列内完整 DEM，约 25 × 27.4 km，高程 -290.4 到 1590.2 米。近约 1.6% 点的质量旗标是 "suspicious"（3）而不是高相关，保留在数据通道里，不能把小结构当作厘米级测量。正射细节是归一化的两张纹理，受光为渲染模拟，不是同机位或原图颜色。不能用该网格测量几十米乃至更小的单个洼地深度。与斯卡拉蒂坑并非同一地点，NASA 的 [斯卡拉蒂峰环近照](https://science.nasa.gov/photojournal/the-young-ones/) 只是对照类比；文献的 [Sander 高分辨率立体制图个案](https://www.mdpi.com/2072-4292/14/15/3564)（图 11、§5.4）给出限制。

资料引用：NASA/MESSENGER/MDIS/ASU（PDS 原始数据）；原任务也由 Johns Hopkins University Applied Physics Laboratory 与 Carnegie Institution for Science 参与。按 [JPL PDS 数据所在站点图像规则](https://www.jpl.nasa.gov/jpl-image-use-policy/) 保留来源，未使用 NASA/JPL 商标或第三方衍生资产。所有输入哈希固定在 `tools/bake-mercury-sander-survey.py`。关心精确物理形态时必须查看原始标签和置信图，而非这个文艺化视口。

仅水星且主动打开入口时额外加载约 328 KB JS 的压缩数据。复用独立 Mercury Worker，不允许主线程同步解包回退。其他天体、未打开视口的水星近轨与 V3 使用同样的渲染素材。普通网站构建通过相对拆包，不需要查询 NASA；独立 HTML 自带素材，但仍延后解压和生成几何。
