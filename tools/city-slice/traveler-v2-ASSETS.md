# 折潮门成人金发旅客：来源与实现

此改版只替换城市出发试片的玩家人物。保留原行走、相机、闸门、前厅、现有列车和照明。本角色是原创虚构成年女性，不按真实人物制作，不使用人物照片、商业肖像、外部皮肤图或加载服务。

## 造型

- [ELYSANTHEM 的弧面、留白与光](../../docs/art-direction/ELYSANTHEM_FORM_STUDY.md)：以暖珍珠色哑光织物作为主体，冷灰侧面接缝，收束而非发光的细暖边。比例与动作来自衣料用途，不用飞船、护甲或礼服的字面造型。
- [环内中央公共／能量建筑简报](../../docs/art-direction/model-sheets/world-cylinder-6000km/central-civic-energy-architecture-brief.md)：外部阴影保留，角色自身给出暖色和冷色的层次，不靠调高大厅曝光区别前后版本。
- 保持自然的成人轮廓、眉眼、虹膜、下颌和手指。原创侧分蜂蜜金发型由带发缝的内层和五片错开的薄发尾构成，不再叠放有独立高光的条状发束。皮肤细色在嘴唇、颧部、眼周逐点烧入，实际颈部拓扑深入衣领。均为实体网格，近看和远看使用同一模型。

## 许可与来源

[MakeHuman hm08 原网格和 CC0 许可](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md)，原 `base.obj` blob `d26635e9326e3cca30778fd7b9c00062b03cce09`。成年基准使用项目中 `MID_AGE=25.0` 对应的 female-young 宏目标（而不是 child/baby）。只裁下头、眼、手、发根引导；原软件、原身体与衣物都不进入游戏包。

- [`macrodetails/caucasian-female-young.target`](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/macrodetails/caucasian-female-young.target)，blob `9d1f0cbeedc9a6a51abe33f1ebb5fa7c5a7edbf1`，权重 0.95。
- [`cheek/l-cheek-bones-incr.target`](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/cheek/l-cheek-bones-incr.target)，blob `b239a7d2b2e186ac39628d30fa085e407e44894e`，权重 0.13。
- [`cheek/r-cheek-bones-incr.target`](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/cheek/r-cheek-bones-incr.target)，blob `6bfa79028e0a5cae65deb782c733e75c65ae020a`，权重 0.13。
- [`chin/chin-width-decr.target`](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets/chin/chin-width-decr.target)，blob `5dcb2e236c7fe8c28b2e21b4ae5d0abd8510a2f4`，权重 0.12。

脸和手各自裁切与量化；脸保留约 53% 原三角面，手约 37%，保留角色特征。头发、衣料、眉睫均为新增编排，头发仅使用基准头皮作为贴合依据。步行动画沿用距离驱动周期与脚底定位，不把相机当成人物身体转向。

## 软布结构

四肢各保留一张连续网格，原来的圆球膝关节和衣袖两段接缝已移除。剪裁的褶量、缝线及纤维颜色烘在几何顶点上，不依赖图集或运行时联网。腿部仍以同样脚底锁定和步幅驱动；变形沿原关节弯曲，不创建逐帧几何。身体不动时不更新/上传缓冲。保留右侧弧形衣襟作功能识别，纹理低反光而非护甲。


## 通勤礼服式外搭（织物版）

沿用「明亮折潮门」概念的珍珠亚麻色、深蓝灰贴颈层和一条不发光的暖色斜襟，不复用概念图像。高位穿搭线与走廊方向呼应，仍是柔软可活动的日常外搭，不是盔甲。斜襟有真实叠层，袖口染色延展到现有前臂弯曲，衣摆下压而不是增加发光图案；原始 128×128 织物法线和粗糙度图按 UV 走向与 mips，在首建对象时生成一次，宽间距主要防止摩尔纹。腰布与裤分开两张，肩背衣料能出现持续褶量。

悬行台可选择传入 mounted：只让 +X 掌心靠在能量扶手，会保持另一只手放松与原始双脚位，切回行走后恢复原步态。仅这一可选姿态读取车状态，不接管行走、落脚、镜头或航线。


## 一体色纳米织物与站姿校型

保持同一原创成年旅客和底网 CC0 来源，不拟任何现实身份。修整真实脸颊、下颌、闭口与掌指曲度；肩盘略收、腰腹过渡平缓，下肢曲面分出大腿、膝和小腿，沿原始脚落点减少膝点长悬的感觉。步行停下后重量偏一腿，转身头肩轻微响应并收敛；登台时切回原来的对称板站位，专用单手掌点与真实能量弧不变。

本版取代先前的珍珠＋蓝灰配色。外搭、领、裤、袖、鞋与薄接缝只用一色暖石英珠灰；分层读于形状、遮挡、哑光受光。肩部和袖口只保留很小的同色物理起伏，混合取样的非发光微单元近看才出现、远看散入一个颜色；不画发光格栅和厚板。所有纹理由程序本地第一次生成，而非第三方贴图或照片。


## 纯色几何接片

肩领使用三片低厚度真实多边形裁片，前臂只有一个随连续网格弯曲的分区。它们共享暖石英色，不是硬甲或反色贴纸，只改变同纹材料的粗糙/微散射。人物头身用裸网格颏点至颅顶的高度复核（不用截去身体的近脸图），整身保持常见成人约七点八头长；从模型纠正颈部略长、腿前后负重。悬行原双足和单手掌点不动。


## 侧分发流与活体姿态

细化颧骨、鼻梁、唇角和眼缘几何，保留授权的原始脸和手。低强度粗糙光泽不模拟油亮塑料；构成鬓发的是薄曲面与少量真实侧分碎发，不挪用概念图作贴图。大几何不超过此前约 2.62 万三角面。悬行者身体略前倾、手指在弧边微屈，前臂 IK 使用上身的逆变换以继续跟随原单手掌点。头的转心绑定衣领的局部点，避免上身稍动就拉出领口缝隙。

## A03 拍摄人物校型

从同一游戏演员缩窄后跟及足弓、分左右脚的趾箱方向，保留 y=0 的原地面与站板触点。眉毛几何采样真实头模的眉骨，再用细小的发丝片补形；肤色在脸侧、眼眶和鼻梁平缓变化。更窄并层叠的独立额发和耳后发片打破厚重轮廓，保留原角色身份。未替换骨架或行走/相机。此稿仍为风格化实模候选，不声称匹配概念图或达到最终宣传近景等级。
