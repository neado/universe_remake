# 折潮门成人金发旅客：来源与实现

此改版只替换城市出发试片的玩家人物。保留原行走、相机、闸门、前厅、现有列车和照明。本角色是原创虚构成年女性，不按真实人物制作，不使用人物照片、商业肖像、外部皮肤图或加载服务。

## 造型

- [ELYSANTHEM 的弧面、留白与光](../../docs/art-direction/ELYSANTHEM_FORM_STUDY.md)：以暖珍珠色哑光织物作为主体，冷灰侧面接缝，收束而非发光的细暖边。比例与动作来自衣料用途，不用飞船、护甲或礼服的字面造型。
- [环内中央公共／能量建筑简报](../../docs/art-direction/model-sheets/world-cylinder-6000km/central-civic-energy-architecture-brief.md)：外部阴影保留，角色自身给出暖色和冷色的层次，不靠调高大厅曝光区别前后版本。
- 保持自然的成人轮廓、眉眼、虹膜、下颌和手指。原创蜂蜜金侧分层叠发束在背后形成独立轮廓。均为实体网格，近看和远看使用同一模型。

## 许可与来源

[MakeHuman hm08 原网格和 CC0 许可](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md)，原 `base.obj` blob `d26635e9326e3cca30778fd7b9c00062b03cce09`。成年基准使用项目中 `MID_AGE=25.0` 对应的 female-young 宏目标（而不是 child/baby）。只裁下头、眼、手、发根引导；原软件、原身体与衣物都不进入游戏包。

- [`macrodetails/caucasian-female-young.target`](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/macrodetails/caucasian-female-young.target)，blob `9d1f0cbeedc9a6a51abe33f1ebb5fa7c5a7edbf1`，权重 0.95。
- [`cheek/l-cheek-bones-incr.target`](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/cheek/l-cheek-bones-incr.target)，blob `b239a7d2b2e186ac39628d30fa085e407e44894e`，权重 0.13。
- [`cheek/r-cheek-bones-incr.target`](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/cheek/r-cheek-bones-incr.target)，blob `6bfa79028e0a5cae65deb782c733e75c65ae020a`，权重 0.13。
- [`chin/chin-width-decr.target`](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/chin/chin-width-decr.target)，blob `5dcb2e236c7fe8c28b2e21b4ae5d0abd8510a2f4`，权重 0.12。

脸和手各自裁切与量化；脸保留约 53% 原三角面，手约 37%，保留角色特征。头发、衣料、眉睫均为新增编排，头发仅使用基准头皮作为贴合依据。步行动画沿用距离驱动周期与脚底定位，不把相机当成人物身体转向。
