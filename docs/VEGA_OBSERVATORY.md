# 织女星：高速自转、视角和碎屑盘

主图谱 G → 系外跃迁「织女星」→ 系内织女星近轨 `vega-star` →「织女星观测台」。不改变原飞行、轨道、相机和任务。原有碎屑盘奇观仍可从游戏设定的 Vega c 航线进入，但它不是该实有恒星的独立近轨入口，Vega c 也不是实测行星。

- **光球模型。** 以 [Monnier 等（CHARA/MIRC）](https://arxiv.org/abs/1211.6055) 表 2 的联合结果为锚：轴向约 6.2°、极/赤道半径 2.418/2.726 R☉、极/赤道温度约 10,070/8,910 K。以 0.71 天自转期计算赤道线速度约 194 km/s；近极从视线投影只有约 21 km/s。滑块展示为什么接近圆形和较小径向投影并不表示自转缓慢。沿椭球表面插值温度、亮度与颜色仅供示意。没有模拟原始干涉条纹、光谱或精确的大气模型。
- **Webb 实拍。** [NASA 发布的 MIRI F2550W](https://science.nasa.gov/asset/hubble/vega-webb-compass-image/)为 25.5 µm 数据的假色展示。图中黑色中央是饱和缺数据的掩模，不是已确认的物理空洞。离线嵌入 NASA 分发的 700×700 JPEG，像素内容、比例、假色和罗盘均不改。图下完整署名为 NASA, ESA, CSA, STScI, K. Su (University of Arizona), A. Gáspár (University of Arizona)，并链接源图。参照 [STScI 原始新闻发布](https://www.stsci.edu/contents/news-releases/2024/news-2024-030)的影像与 [STScI 使用政策](https://www.stsci.edu/copyright)，无单独版权限制说明。
- **尘盘比例示意。** [Su 等（2024）](https://doi.org/10.3847/1538-4357/ad8cde) 指出约 60 AU 的浅弱亮度凹陷和 80–170 AU 宽外碎屑带。可比较同一几何模型的倾角；画面不是标定辐射亮度图，虚拟角度也不对应已测盘倾角或恒星自转轴。没有在凹陷放入行星，也没有从图像推导不存在任何行星。[NASA 的哈勃与韦布对照](https://science.nasa.gov/asset/hubble/hubble-and-webb-observations-of-vega-circumstellar-disk/)区分反射星光与尘埃热辐射。
- **设定边界。** 真实锚点是织女星与碎屑盘；游戏中的 Vega b/c/d 和卫星不代表任何天文发现，也不与文献中可能的候选体作一一对应。近轨体积、光晕、图鉴任务和飞行都按游戏化比例。

运行 `node tools/check-vega-observatory.mjs`，验证几何、近极投影、暖极、凹陷锚点、原 MIRI JPEG 哈希、真实航线和虚构目录。验收分开记录隔离仪器实拍与实际近轨开关/返回，并区分触控模拟和真机。
