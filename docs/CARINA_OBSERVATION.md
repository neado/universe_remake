# 船底座主星：识别和观测边界

`carina-star`（Atlas 系内跃迁）和 `car-star`（Explore `carina-pillars` 星域）是同一个**虚构的 B2 IV 蓝白亚巨星**。玩家看到的行星系、照片之外的尘柱和 Explore 的 118.4 光年值属于设定。没有为这个条目认领真实的恒星、系外行星或星云，没有改变两个入口原有的轨迹，也不另增一个天然天体行。

## 观测台两条证据线

- **程序模型：** 室内剖面中厚尘柱受光时形成亮边，背光处变暗。可更换入射侧、调整光学深度、比较 21,500 K 设定与 5,800 K 对照，或切换透过图。给定 `T`，代码计算能电离基态中性氢的黑体光子按**数量**所占的份额（无绝对辐射率）。[NIST 电离阈值](https://physics.nist.gov/cgi-bin/ASD/ie.pl?at_num_out=on&el_name_out=on&shells_out=on&spectra=H-Og+i&units=1) 13.5984 eV（约 91.2 nm）。两种温度比较的是相同总光子数的归一化黑体。用灰吸收 `I/I0 = exp(-τ*s)`，`s` 为侧向累积归一化柱深。颜色、尘柱、几何、厚度、光子输运和亮边均为教学推演；没有计算散射、真实尘埃消光曲线、电离平衡、气体动力学或已解析的盘。21,500 K 是游戏设定，不是从这次照片估计的温度；早 B 型真实大气尤其在极紫外不同于黑体，参见 [Lanz & Hubeny 2007](https://arxiv.org/abs/astro-ph/0611891)。
- **观测实拍：** [Mystic Mountain，Hubble/WFC3，2010 年 2—3 月](https://science.nasa.gov/asset/hubble/comparison-views-of-mystic-mountain/)。真实结构在约 7,500 光年外、约三光年高。可见光 502 / 657 / 673 nm 和近红外 1.26 / 1.28 / 1.64 µm 分别由窄带数据以代表色组合，并非肉眼颜色。红外中可辨别一些尘柱内的星，以及更多背景星；不要把每一颗显现的星都认作尘柱成员。比较条不用于测量天体运动或光谱。

照片来自 [ESA/Hubble heic1007b](https://esahubble.org/images/heic1007b/)，署名原文 **NASA, ESA, M. Livio and the Hubble 20th Anniversary Team (STScI)**，按 [ESA/Hubble 权利政策](https://esahubble.org/copyright/) 和 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 离线附带。素材是两幅对应的 472 × 647 JPEG，从 [官方 1280 × 898 对照图](https://cdn.esahubble.org/archives/images/screen/heic1007b.jpg) 裁去边框并等比例缩放、压缩；没有重上色、合成补画或作天体测量级配准。裁切源坐标 `(28,34,632,862)` 和 `(648,34,1252,862)`，源 SHA-256 `93f7a23ed381d7a8b605ff74b796485ad7719c49236f589616e1c79fc3cda611`。

## 容易混淆的真实名称

| 名称 | 实际含义 |
| --- | --- |
| 船底座星云 | [Carina Nebula / Caldwell 92](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-92/)，大型恒星形成区域，不是一个恒星系。 |
| 海山二与小人星云 | [Eta Carinae 和 Homunculus](https://science.nasa.gov/svs/eta-carinaes-homunculus-nebula-now-in-3d/)，真实的大质量双星及其自身 19 世纪大爆发的双叶喷出物，不是星域主星或尘柱。 |
| Mystic Mountain 与 Cosmic Cliffs | 两个不同的船底座星云复杂区观测目标。Hubble 拍摄前者，后者指 [Webb 所见 NGC 3324 空腔边缘](https://science.nasa.gov/asset/webb/cosmic-cliffs-in-the-carina-nebula-nircam-image/)。 |
| 创生之柱 | [Pillars of Creation](https://science.nasa.gov/asset/hubble/eagle-nebula-pillars-of-creation/) 在鹰状星云 M16，不在船底座。 |

运行 `node tools/check-carina-observation.mjs` 检查数值、ID 限定、目录与照片摘要。原生两入口及截图证据须验证实际离线构建；组件夹具截图不算飞行实机截图。
