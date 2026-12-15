# ELYSANTHEM 的弧面、留白与光

2026-12-14 的造物评审。以数学曲面为骨架的超未来极简主义，强调轮廓、通行空间和局部精度。配套[离线图解](file:///D:/SolarAtlasLogs/elysanthem-form-study-20261214/ELYSANTHEM.html)含存档实拍、原始贴图与三档距离示意。见[交通设施](#环城交通与导航设施)、[外壁与星舰](#母港外壁与星舰逆光)、[主楼与背甲](#地表支腿和作战服)、[联测交接](#给反重力的联测交接)及[后续试验](#建议按顺序试验)。

## 霜珠星格与十二芒主舰

2026-12-15。玩家选定深空探索「霜珠星格 · 十二芒雕花」为主舰。进探索版打开「环带与特写」可以切回其他方案。主图谱在星图的「星舰环游」「自由驾驶」、近轨 V 追尾、系内与系外跃迁、首页驾驶飞船和星云深潜中使用这套造型。第一人称仍让出视野。实际降落及地面停泊保留降落艇。

### 给反重力的造型交接

1. **先核对形状。** [探索端预设](../../src/scene/frost-inlay.js)选曲面扭带、0.084 厚、冷珠白与浅银金、轮廓优先、1 倍速、银金内缘镶纹、十二芒立体雕花星核。三个偏心椭圆相隔 120°，宽肩与收尖段交错。主舰中间留空，靠环面遮挡与星核反旋交代纵深。不要把旧机翼、金箍或喷口叠回中心。
2. **共用截面，分开预算。** 探索版保留 [GLB](../../assets/combat/starship-explorer.glb) 和微距调节。[图谱飞行版](../../src/scene/frost-starship.js)按 [Blender 生成器](../../tools/blender/build_starship_explorer.py) 的 180 个截面重建一条带，三叶共用。将 `SculptedRibbon` 和 `ThickerSection` 两个相对形变分别加到原始截面。加厚沿原截面法向，若沿雕塑后的法向加厚，窄端会偏。用 [match.cjs](file:///D:/SolarAtlasLogs/frost-ship-20261215/match.cjs) 解压 Draco 并逐点比较三条带的主表面，共 4,344 个点，最大最近顶点偏差小于 0.0002 模型单位。该检查不含附属细轨、材质、UV 和动画。
3. **近看雕花，远看轮廓。** 让蓝灰反光停在厚度面，珠白宽面用缓弧法线滚动高光。两向斜纹各自按像素覆盖率淡出，缩远后只留窄银边。两端共用[立体星核](../../src/explore/filigree-star-core.js)的 12 主尖、20 副尖、240 个晶面与拱瓣。微距用清透棱镜和反射细丝，飞行时加深背面蓝色，降低明亮冰面对晶体的穿透。只缓存 CPU 几何模板，各舞台分别持有几何体和推力参数。取消预热和销毁某一场景不能影响另一场景。
4. **再看运动。** 银河环游滚轮推近、拖动换角度，检查扭带接头有无断光。木卫二检查冰面对比，土卫六看遮挡，天狼星看跃迁前后星舰与母星的占幅。首页的飞行相机朝 −Z，图谱舰体朝 +Z，装配时转向一次。尾迹从星核后方引出，切舷窗应完全消失。对照[卫星地平线与母星同框](../galaxy-visual-performance.md#卫星地平线与母星同框)复核背景，避免为照亮星舰而修改整幅天体曝光。

### 跨星系时保持一艘主舰

从土卫六近轨起跳，先看加速前的几帧。旧版的近轨场景和深空叠加场景分别绘制主舰，叠加场景会自行开启追尾。视角提示包含下一次按 V 的动作，检索“第一视角”四个字会同时命中两种模式。验收时读取当前视角、下一跳的实际镜头和两层模型的可见性。

- [输入](../../src/main.js)沿用起跳时的镜头。途中切 V 要在充能、星系交接后及下一颗天体近轨都有效。第一视角保留星系、星云和速度线，收起舰体、激波和尾迹。
- [近轨场景](../../src/scene.js)在叠加画面生效前交出舰体。用[跃迁镜头](../../src/scene/atlas-warp-fx.js)的焦距与出发镜头焦距之比换算舰体深度，使画面中心位置与投影大小连续。把出发时的姿态转换到新相机坐标系，用四元数插值过渡到左下方的斜后追尾。交接首帧继承扭带和晶核各自的转角，避免十二芒雕花突然转向。
- [回归检查](../../tools/check-atlas-warp-drive.mjs)比较投影中心、转角、缩放与显隐，切镜头不能清空星空。取消时留着模型供下一次起跳，销毁跃迁场景时再释放共用几何体和材质。实测记录见[天狼星航线](../galaxy-visual-performance.md#天狼星抵达时的首帧与预热)。

## 各种造物怎样共享一套设计

| 对象 | 已有构造 | 视觉作用 |
| --- | --- | --- |
| [探索舰](../../tools/blender/build_starship_explorer.py) | 三条偏心椭圆绕轴相隔 120°，高度随各自局部横坐标变化，半带宽在 0.165 至 0.210 间过渡 | 俯视有序，斜视交织。保留中央晶核周围的暗空，让前后环带可以分辨。 |
| [双弧港](../../tools/blender/build_megastructures.py) | [布局参数](../../src/explore/harbour.json)规定两弧各 142°，平面上各留 38°，中心高度为 ±2.2。宽度按正弦平方变化，厚度按正弦变化，端头另作圆角。 | 宽面在末端先收，厚度留得更久，斜看仍能读出舷侧。中间的空白直接给飞船通行。 |
| [星舰镶纹](../../src/explore/explore-scene.js) | 双线时分时合，局部尖梭区由渐窄的包络限制，细线随表面明暗调整。不同花纹预设密度各异。 | 远看是整条带，靠近才看到交织细线。最密的区域应有明确落点。 |
| [母港外壁](../../tools/blender/build_colony_complex.py) | 每个贴图周期包含二次与三次起伏的斜波。细菱格沿两组窄带显现，边缘独立提亮。 | 远景连续，近景沿曲线逐渐出现局部纹饰。 |
| [地表设施](../../src/scene/port-forms.js)与[作战服](../../src/scene/aurora-traveller.js) | 珠白外壳包住深色内层，金线贴着截面转折，设备与背甲局部收尖。 | 主楼横向展开，天线竖向分叉，装备贴合动作关节。相同的截面关系允许不同的剪影。 |

## 星门、太空前哨与星舰如何处理中心

这三种造物都是保留样本。设计新设施时，先问视线到了中心应该继续向前、横向停留，还是聚焦在一点。

- [猎户座远古星门](file:///D:/SolarAtlasLogs/explore-gate-session-20261213-2123/release/orion-gate.jpg)把细节放在圆周。珠白外框与细金环界定入口，[能量膜](../../src/explore/stargate-portal-shader.js)向中心逐层变暗，透出远星。保留门心的暗度和通透感，让视线能穿过去。
- [六处科考前哨](file:///D:/SolarAtlasLogs/explore-dyson-20261213-2222/outposts.jpg)用[两道竖弧](../../tools/blender/build_elysanthem_outpost_v2.py)围出近圆的空隙，一道纤薄横廊从中间掠过。横廊两头与立翼之间露出星空，给人悬浮感。保留横竖之间的粗细差、错层和空隙。
- 三叶星舰把精度集中在晶核与环面局部。宽阔的素面衬托窄边编织纹，细线在少数位置展开成尖梭纹，再收回边缘。保留这组疏密反差，逆光调整只处理过曝遮住的细节。

## 建议保留的规则

1. 先决定要留下哪一块空。星舰留晶核窗口，星港留航道，母港留通向生态内壁的视野。设备要给传感器、关节和维修留空间。
2. 每个视角控制一个最亮的焦点。珠白接光，深蓝交代凹陷与层间距离，香槟金标出转折，青蓝和琥珀灯分别提示能量及活动状态。约四分之三主表面留白是构图起点，实际面积取决于观察距离和光照。
3. 把精度放在弧线收束、分叉、接合处。金纹闭合时随曲率减细，避免整圈等亮、等粗或重复贴徽章。大面在掠射光下应能显出连续高光。

## 环城交通与导航设施

2026-12-14，探索版离线文件 `0902b5c3b781`。这一轮只处理附属设施与列车追尾构图，保留双弧港、星门、主舰及其纹饰、科考前哨、母港本体和降落艇。把双弧当作一种控制截面和留白的方法。若每件物体都有同样的双环、晶核与反旋，远处就难以判断用途。

| 对象与原有问题 | 造型处理 | 复核依据 |
| --- | --- | --- |
| [环城磁浮列车](../../src/explore/ring-rail-tour.js)的方翼、金杆、首尾转环和亮色尾流把三节车体割开。旧追尾视角下车尾压进底栏。 | 连续珠白外壳覆盖三舱，金边随内凹天窗收尖。下缘蓝槽只在腰部展开。追尾相机稍退，视线向下收，给下方控制栏让位。 | [旧机位](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/prior-rail/sheet.jpg)与[新机位](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/final-rail/sheet.jpg)均在游戏内拍摄。三线起始段能看全列车，前窗还能看到环壁向上卷起。 |
| [内环跃迁信标](../../src/explore/explore-scene.js)的三个发光圆环和中心八面体在径向接近时叠成亮线。 | 两片长短不同的竖弧沿深度错开，中央留空，琥珀短弧轻呼吸。保留局部锚点 `(1342, −14, −92)`、显隐层级和既有跃迁逻辑。 | 径向看清开口，斜视仍有两层。这里是导航标记，开口不代表新增可穿越的星门。 |
| [五处共鸣点](../../src/explore/resonance-beacons.js)原有整圈光环持续旋转、放大，完成后会靠近接收翼。 | 横向双翼保留。两段光标未完成时在两侧轻摆，完成后对齐接收翼并静止。一次性扩散脉冲仍持续 1.65 秒。 | 检查触发前、触发后和脉冲消退后。遮掉颜色仍能从方向辨认状态。内侧光标最大半径约 2.225，小于接收翼内缘 2.32。 |
| [十二个泊位](../../src/explore/spaceport-traffic.js)原先每位由 24 条直角方条框出。 | 在原先前后两端各画一对开口弧，沿用按泊位交替分配的金白色与全组缓慢明暗变化。 | 保留 12 个实例矩阵、228 艘船和 7 批交通绘制。颜色不表示空闲或占用，需结合船体和进出方向判断。 |

**曲线怎么控制。** [交通造型源码](../../src/explore/elysanthem-transit.js)将车身纵向位置归一到 `t ∈ [0, 1]`。半宽与半高分别乘以 `sin(πt)^0.42` 和 `sin(πt)^0.45`，控制整体梭形。`|sin(3πt)|^0.55` 只调天窗开角，`sin(πt)^4` 只调腰线的开合。三个频率各有职责，窗框和玻璃共用截面边界。先调外轮廓，再调分舱，最后看金线是否需要加宽。信标复用[星港截面与线性色板](../../src/explore/elysanthem-design.js)，不再对线性颜色重复做 sRGB 转换。

**怎么决定下一处改哪里。**

1. 从玩家能到达的入口反查实际生成器。区分 GLB 本体、运行时附加件、缺资源时的备用模型和界面标记。只改当前画面里造成冲突的那层。例如星图节点上的圆圈是选中提示，不按实体星门处理。
2. 固定镜头、缩放、曝光与背景，先看缩略图能否辨认用途，再看正侧面、斜侧和逆光。第一版两类信标都是横弧，缩图后难分，所以把跃迁改成竖向开口，让共鸣保留横向和状态动作。给玩家一条可从外形读出的规则。
3. 先去掉无功能的亮点或转环，再修负空间、曲率、承力位置，最后微调材质。表面纹样跟着接缝、窗口或应力方向走。对已经成立的剪影优先做局部对照，只改一个变量，保留旧图。
4. 回游戏检查镜头、交互和场景切换。录像或截图至少包含目标靠近、停留与离开的状态。单件棚拍可以判断造型，不能证明飞行中可读、档案正确或帧时间改善。

**证据和成本。** 见相同灯光及 ACES 映射的[旧件](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/prior-studio/sheet.jpg)与[新件](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/final-studio/sheet.jpg)。[旧计数](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/prior-studio/report.json)与[新计数](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/final-studio/report.json)来自独立模型渲染。列车由 7 次绘制变为 3 次，三角面 6616 → 6664。跃迁信标由 4 次变为 3 次，共鸣点静态仍为 4 次。泊位弧面让单实例由 288 面增至 608 面，全组仍一次绘制。没有据此推算整场帧率。两类信标和泊位的近照来自独立模型，仍需补拍实飞远近切换、强逆光和泊位占用变化。

**放回场景后再判断。** [母港六视图](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/final-field/sheet.jpg)按行展示径向和斜看跃迁信标、共鸣前后、泊位两端。使用探索构建的临时副本，复制相机，临时打开局部显隐并直接渲染，未经过完整后处理。相机距离和显隐覆盖见[诊断记录](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/final-field/report.json)。在 `central-sanctum`，后方高亮地面与放射线曾吞掉旧版 `AdditiveBlending` 内侧细线；**2026-12-14 复改已按「嵌入深色凹边、不叠光环」方案在 [resonance-beacons.js](../../src/explore/resonance-beacons.js) 落盘**（内侧光标改用常规高反差金/青混合并背贴略宽深海蓝遮光凹边 `0x071526`，缩放后最大半径 `2.28 < 2.32` 接收翼内缘），同机位强光复拍 [merged01-field/sheet.jpg](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/merged01-field/sheet.jpg) 确认未完成竖摆与已完成横贴状态在正午强白光前均锐利可读。

## 母港外壁与星舰逆光

2026-12-14。本轮外壁对照使用探索版 `fb10f9370b70` 和 `aa78f33fec0a`。后者是地表改造前的中间构建。外壳 GLB、轮廓、原有金纹与三倍周向重复均保留。对照图用临时副本中的相机定位，成品没有添加调试接口。

### 先判断哪一层缺少尺度

沿同一段外壁拍摄[改前](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/before-field/sheet.jpg)和[改后](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-field/sheet.jpg)。远景仍能看到金纹和星光，近景原本只剩大块渐变。原有 1024 × 256 贴图已经承担宏观起伏。按名义直径，周向一个纹素约为 π × 28,000 ÷ (1024 × 3) ≈ 28.6 km。该尺度不能直接换算成屏幕像素。外壳截面在 Blender 中按六段分配 V 坐标，主壁与窄倒角各占相同份额，直接按 V 画等距接缝会把细纹挤在端缘。

[新材质](../../src/explore/pearl-shell.js)沿原始 U 闭合，轴向使用模型局部 Y。周向 24 个缓慢起伏和 288 个开口周期都是整圈的整数分频。每 33 个场景单位只留一道浅缝，其中 ±66 的两条观测带展开成深蓝梭形窗。金边收于开口两端，低对比拉丝只改变微小的反射和明暗。原有的暖色掠射光留在壳体上，玻璃内侧做受光衰减。视角变化时只有里面的灯列相对外框退移。这里用材质模拟纵深，没有新增可进入的舱室。

### 检查明暗、闪烁与成本

1. **先看轮廓。** [穿盾破界实拍](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-flight/sheet.jpg)按 0%、12%、21%、35%、68% 抽查航线。Esc 接管后重新启动，确认进度推进，再主动结束。[航线记录](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-flight/report.json)与[环城复测](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-rail/report.json)区分公开控制接口和临时相机取样。
2. **再看细节。** 比较[近景](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-field/near.jpg)、[掠视](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-field/rake.jpg)、[反向掠视](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-field/reverse.jpg)与[周向接缝](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-field/join.jpg)。在距离 65 至 340 个场景单位间整体淡出，高频灯点和拉丝另按像素宽度提前衰减，到轴向边缘时给原有倒角让位。
3. **出现异常先拆分遮罩。** 首版只有深色梭形，灯列消失。[分色诊断](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/pixel-debug/sheet.jpg)显示凹槽有覆盖而灯光通道为零。原始 UV 导数的最小值 0.0001 乘 288 后为 0.0288，超过了灯光消隐阈值 0.022。移除该下限，先换算成开口周期再过滤。遇到同类问题先检查单位，避免直接增加自发光。
4. **最后看代价。** [距离采样](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-field/report.json)固定镜头朝向窗带，6 至 390 单位取 49 个对数间距，读中心 128 × 64 像素。最远采样不再出现窗带的暗区和暖灯。[十机位计数](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/sampling.json)中各机位前后绘制次数相等，着色程序数均为 134。未新增贴图或独立窗体。采样未覆盖全部速度与分辨率，也未测片元着色的 GPU 耗时。

### 快慢掠飞与窄屏外壁

2026-12-14。主图谱保持 `5d12da02f719`。探索版从 `7ef4546b46ff` 更新到 `3298c200b475`。只改[珠白外壁材质](../../src/explore/pearl-shell.js)，没有改环体几何、窗槽排布、金纹、星舰或全局曝光。先看[宽屏对照视频](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/wide-revised.mp4)和[窄屏对照视频](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/narrow-revised.mp4)。左旧右新，先按 24 帧每秒播放全部采样点，再每隔三个点取一帧。两段都是固定机位路径的逐帧回放。

**先判断亮斑来自哪里。** 选同一条窗带，从斜前方拉远再沿外缘掠过。比较[旧窗灯](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/warm-sweep/wide-021.jpg)与[新窗灯](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/revised-sweep/wide-021.jpg)。原来的灯点随像素覆盖范围扩大，窗高不足时灯宽也被拉长，逐渐挤成一条线。现在分别计算周向和轴向一个像素覆盖多少灯点半径，按扩大的面积衰减亮度，最细的灯点先淡出。中景保留分开的灯列，远景保留深蓝开口。[十机位取样](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/revised-field/sheet.jpg)还核对了反向视角、接缝和倒角。

**边缘只收新增的光。** [原版窄屏](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/warm-sweep/narrow-060.jpg)里外沿已有明亮底色，再叠暖色边光会洗白倒角。[新版同机位](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/revised-sweep/narrow-060.jpg)保留底色，新增边光占用每个颜色通道剩余亮度的六成后逐步减弱。曝光固定为 1，分别统计第 55–72 帧整幅 JPEG 中 RGB 三通道均不低于 250 的像素，18 帧累计宽屏从 13,684 降至 44，窄屏从 7,402 降至 66。该计数包括背景星点，只用于定位大片亮白，不能单独证明无闪烁。

**如何复查。** 在本机项目根目录执行 `& D:/SolarAtlasLogs/elysanthem-flyby-20261214/accept.ps1 repeat01 'sweep,field,flight,rail'`，每次使用新标签。前两项用当前探索构建的临时副本固定场景与相机，后两项直接使用正式离线入口。按[已核对的哈希及数据](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/verified.json)区分输入。不要把旧版的补给复测算进本次材质验收。

| GTX 1060，D3D11，像素比 1 | 慢速窗带 / 倒角 P95（毫秒） | 快速窗带 / 倒角 P95（毫秒） |
| --- | ---: | ---: |
| 1024 × 640，旧 → 新 | 16.9 / 16.8 → 16.8 / 16.9 | 16.9 / 16.7 → 16.8 / 16.8 |
| 390 × 844，旧 → 新 | 17.1 / 16.8 → 17.0 / 17.0 | 16.8 / 16.8 → 16.8 / 17.2 |

每个半程慢速 36 个、快速 12 个动画帧间隔，先预热再计时，最后单独抓帧。新版最长 17.3 毫秒，超过 33 毫秒和 50 毫秒均为 0。终点前后都是 26 次绘制和 115 个着色程序。初次未充分预热的[独立记录](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/before-sweep/report.json)有 5881.1 毫秒间隔，未定位原因，不能据此归咎于外壁，也不能把上表当作冷启动或整场游戏帧率。窄屏为桌面模拟，未测手机 GPU。

正式入口核对了[穿盾与退出接管](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/revised-flight/sheet.jpg)、[环城列车和飞船](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/revised-rail/sheet.jpg)，两条路线都可停止。定向门禁 42/42，重跑造物检查 1 项、缓存 41 项、跳过 0 项。下一步把相同的明暗分层检查用于星舰逆光，先区分恒星遮挡、晶核自身亮度和外缘反光，保留镶纹与暗侧色彩。

### 星舰逆光只做对照

[三组同机位](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-ship/sheet.jpg)从上至下为原版、金色边光系数 0.28 → 0.14、亮部镶纹系数 0.96 → 0.72。使用临时星舰副本、默认花纹、固定灯光，绕主体每 30° 取一帧，每组 12 帧。三个通道均达到 255 的像素累计分别为 775、685、775，见[逐角数据](file:///D:/SolarAtlasLogs/elysanthem-shell-20261214/final-ship/report.json)。同一组数据中，接近白色的像素也主要受边光影响。这里统计整帧，不能据此认定每个亮点都损害了晶核可读性。

**保留正式星舰。** 降低边光能压住少量高亮，也会削弱暗侧的细亮边。压低镶纹没有减少纯白裁切。若实飞时出现晶核与后方环带粘连，优先在高亮区局部衰减边光，保留暗侧剪影、花纹疏密和晶核结构。验证时补拍有恒星背景的近轨追尾视角，保持相同曝光与相位。

## 环内交通中心与系内跃迁

2026-12-14，本地双端。主图谱 `c0852ec37b03`，探索版 `fc03860c0353`。以下记录取代旧版「保留中央晶核」的处理建议。主舰、星门、母港外壳、外部双弧星港及玩家降落艇的资产保持原样。

### 让航道决定造型

1. **先从航道看轮廓。** [前版对照](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/compare/sheet.jpg)中，旧 GLB 三环、金球、准晶网、底座和六条放射拱分属不同生成路径。单独调暗灯光仍会留下拥挤的轮廓。[内城装配](../../src/explore/orbital-port-city.js)现在移除原型容器，让 225.9 km 交通中心和 139.5 km 港站共用[双弧廊桥截面](../../src/explore/ring-architecture.js)。前者靠两座高低错开的跨水拱标明位置，后者压低屋面，以深蓝甲板和两条细线标明泊位。进近框两边开口，保留原有五处引导位置。
2. **让反光沿曲线走。** 跨度参数为 t，半宽随 sin(πt) 的 0.72 次方收尖，拱高按 sin²(πt) 调制。两侧峰位向相反方向错开，金边只走内唇中段。[首轮近景](file:///D:/SolarAtlasLogs/atlas-corridor-20261214/v1-light/col-city-closeup-full.jpg)暴露出旧立面纹理的横条和逐面法线的亮块。[同机位复查](file:///D:/SolarAtlasLogs/atlas-corridor-20261214/v2-light/sheet.jpg)改用共顶点法线和星港珠白材质，保留玻璃凹槽。两组分层图均来自临时观测副本，船位相位不同。
3. **把交通当作画面的一部分。** [环内载具](../../src/explore/ring-traffic.js)的短驳艇和货运艇共用收尖的弧翼、内嵌舷窗与短尾灯，颜色合入顶点。260 架通勤艇中留 12 架绕中心，其余走环线。货艇按泊位错相，同泊位同向、同周期，最多四架。旧的固定 48 架在有效泊位少时会在入口重叠。[静态几何探针](../../src/explore/elysanthem-design.probe.mjs)验证两座建筑的轴向半宽之和小于 8.64，并逐三角形检查中线净空。动态航路仍需分时段观察。

### 从镜头锁定改为沿航线加速

2026-12-14 本地复核，主图谱 `433dd1ee29e1`，探索版 `8ac737b15618`。下一轮请先看[追尾连续帧](file:///D:/SolarAtlasLogs/atlas-glide-20261214/sheet.jpg)，每行从左到右，依次为火星、土星、木卫二。画面取自带观测代码的离线副本，帧号按进度千分数标记。时延另用原包测量。

1. **让目的地从舰侧进入视野。** 近距离选中行星后，先倒飞再冲刺会抵消起跳的力量。现在从玩家当前视点出发，前 1.4 秒沿弧长按时间平方推进。镜头以航线切向为主，只向天体方向偏转 15% 到 27%。看船首、行星和背景星的相对运动，三者不应钉在同一点。窄屏减少侧向弯曲，保留星体进入画面的空间。
2. **把公转也放进测试。** 静止目标的单测掩盖了起步倒退。火星筛查中连续三帧从 10.150 退到 10.179。把曲线放在随天体平移的坐标系内，完整跟随轨道位移。用[移动目标回归](../../tools/check-atlas-warp-drive.mjs)检查每一帧的相对距离和首尾等时段行程，再观察追尾模式下的激波、双翼拉烟和转向。
3. **按屏幕位置衔接两个尺度。** [飞行镜头](../../src/scene/atlas-warp-fx.js)记录实际渲染的最后一帧视线、视半径和天空方向。交接时先让近轨星体落回同一条视线，再用最后一秒横向收拢并三次方减速。比较接缝两侧的屏幕投影，不能直接比较两套世界单位。近轨互跳沿原舰首方向离开，不假设两处近轨共享星图坐标。
4. **给暗部留空间。** [银河与天象](file:///D:/SolarAtlasLogs/atlas-glide-20261214/showcase/sheet.jpg)中，银核和近轨天体承担主亮度，尘带在前景截断亮部。面纱只保留不连续的冷暖壳缘，避免和星门竞争。探索版按 **3** 进入银河，**U** 隐藏航标，再转到侧面看盘厚与核球。恢复界面后确认 **← 主图谱** 可点，尤其要检查[窄屏](file:///D:/SolarAtlasLogs/atlas-glide-20261214/glide-gal/phone.jpg)。
5. **复测顺序。** 在主图谱分别用默认第一视角和 **V** 追尾，测试贴近预览后的火星、带环土星和有母星的木卫二。再测 Esc 改选、减弱动态、禁用并行编译、升空与跨页返回。记录选中至起跳、起跳至近轨、主线程最长任务和帧间隔。后续优化先定位最长间隔所在阶段，保留星舰、银蓝细束和退出折射。见[测量口径与实测](../galaxy-visual-performance.md#探索版银河与主图谱系统内飞行)。

### 在实景里表现速度

以下是前版记录。当前镜头轨迹与计时以上节为准。

在太阳系或系外恒星系单击预览，按 **V** 预选追尾，再双击天体或点抵近按钮。默认第一视角。到达后仍可按 V 切换。系外跨恒星系继续走原导演。[系内导演](../../src/scene/atlas-warp-drive.js)的设计时长是 0.55 秒充能、0.85 秒冲刺和 1 秒破空。减弱动态跳过镜头位移与光效。

- [实景镜头](../../src/scene/atlas-warp-fx.js)从近距离预览起跳时先沿观察方向拉开距离。冲刺段用实时世界坐标更新 Catmull–Rom 控制点，保留行星与轨道；卫星需包含父级变换。已经在近轨时沿舰首方向出发。退出按卫星 450、行星 600、恒星 700 单位三次方收距。天体半径本来就可超过退距，故同步调节近轨舞台显示比例，反向补偿星空穹顶。落稳后恢复 1 倍，玩家坐标和轨道数据始终独立。
- [首轮画面](file:///D:/SolarAtlasLogs/atlas-corridor-20261214/v1-flight/sheet.jpg)中固定尺寸的引擎光斑淹没了追尾舰体。跃迁期间隐藏旧光斑，复用探索版[三维激波与双翼拉烟](../../src/scene/ship-warp-effects.js)，在舰体局部坐标系适配朝向与翼展。银蓝细束保留中央视野，只有退出波纹经过的前 0.62 秒采样画布折射。[三段音效](../../src/audio-feedback.js)跟随阶段切换，继承声音开关和音量，中止时停掉跃迁声源。
- **检查切景前后两帧。** 追尾舰体自带点光源，预编译须带上同一艘舰和对应灯光。首次切景若卡住，下一帧不能直接吞掉四分之一秒的入场动画。[逐帧图](file:///D:/SolarAtlasLogs/atlas-corridor-20261214/final-flight/sheet.jpg)及[观测数据](file:///D:/SolarAtlasLogs/atlas-corridor-20261214/final-flight/report.json)来自加了采样钩子的副本。追尾切景相邻采样的间隔从第二轮 620 ms 到本轮 117 ms，录图本身影响计时，仅作单次诊断。此前一版[火星全程](file:///D:/SolarAtlasLogs/atlas-corridor-20261214/final-main/report.json)第一视角从出现充能到横幅消失约 3.09 秒，期间最长主线程任务 393 ms。仍需单独测冷启动下的 GPU 等待，不能把设计时长当作实测。

### 方案 A 验收与反重力复核

**镜头审查。** 用[拼图](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/sheet.jpg)逐行看火星、土星和木卫二。左两格看轨道、恒星和卫星是否产生相对位移，中间看舰体能否在最暗帧维持尺度，最后看环面和母行星是否仍能辨认。前三行取自带采样钩子的[观测副本](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-frames/report.json)，后缀为进度千分数。末行来自正式包，依次是选中、Esc 中止、改选土星、关闭并行编译后的火星、默认第一视角与 V 追尾。

- 保持航道中心清透。160 道银蓝细束沿视野边缘分布，单束强度上限 0.44。追尾时加速三叶环，把晶核亮斑约束在投影半径内，舰首激波和两翼尾迹随舰身转动。三颗目标的追尾视场角峰值约 79.1°。按 V 可以在起跳前、飞行中和抵达后切换。Esc 在移交前释放预览，保留原星图。
- 实机采样核对了三段音效的四个起始频率，依次为 128、256 与 84 同响、320 Hz。[模拟音频探针](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/audio.json)另查音量、静音和中止。[资源复用探针](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/reuse.json)在固定视口模拟 20 次飞行，2880 次绘制共用帧对象、曲线、向量、材质参数与折射缓冲，销毁时释放。该检查只覆盖跃迁绘制路径，无法证明整个浏览器零垃圾回收。

**第一次抵近怎么测。** 使用 GTX 1060、隔离无头 Edge 158、D3D11、1280 × 800。每轮先跑旧包 `5d12da02f719` 再跑新版，分别启动浏览器。真实点击火星抵近按钮，直到首个同时显示近轨位置、隐藏跃迁横幅的动画帧。只计入此区间开始的长任务，期间不截图。未清空驱动或浏览器磁盘缓存。[六次原始记录](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/metrics.json)与逐轮结果如下，单位均为毫秒。

| 指标 | 旧版三轮 | 新版三轮 | 旧版中位数 | 新版中位数 |
| --- | --- | --- | ---: | ---: |
| 点击至抵达 | 3035 / 5179 / 3438 | 3270 / 3038 / 3175 | 3438 | 3175 |
| 最长主线程任务 | 598 / 2736 / 909 | 663 / 454 / 571 | 909 | 571 |
| 最大帧间隔 | 599 / 2737 / 909 | 664 / 572 / 572 | 909 | 572 |

**下一轮检查点。** [中间版](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/film-metrics.json) `3cfcf9074707` 虽然缩短了最长任务，抵达仍慢 196 ms。[单次定位](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/film-profile/report.json)观察到首帧流束程序和末帧反射模糊的同步等待。现已在银河空闲期按画布输出格式预编译流束，第一视角按可见材质生成环境贴图。冷编译已经花掉的充能时间计入当前幕，冲刺与一秒骤停保留各自时长。第一轮新版仍慢 235 ms，下一步分别追踪大气与地表着色器首次使用、第一次按 V 需要的反射贴图。关闭并行扩展只验安全抵达，不能套用上表的性能结果。

**同一对本地包。** 主图谱 1,492,416 B，0 外部资产。探索版 10,313,401 B。此次跃迁任务开始后，探索源码与战斗资产 70 份文件哈希未变。定向检查 42/42（5 项执行、37 项缓存、0 跳过），按钮静态审计 281/281。完整日志位于 `D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214`。

- 主图谱检查[火星近轨至降落再升空](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-main/report.json)、[中止改选](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-edge/report.json)、[禁用并行扩展](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-noext/report.json)和[近轨互跳、减弱动态及 TRAPPIST-1e](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-route/report.json)。
- 双端检查[同源月球往返](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-bridge/report.json)、[地表与触屏对照](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-contrast/report.json)。探索版另查[环内交通中心](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-tour/report.json)和[登陆艇放飞、回收](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-berth/report.json)。

**母港下轮取景。** 从[回收后的俯视画面](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-berth/back.jpg)看双弧负空间，从[近距强光](file:///D:/SolarAtlasLogs/atlas-intra-warp-upgrade-20261214/prod-berth/approach.jpg)查材质。后者珠白亮面与浅色引导区局部重合，边缘层次偏弱。后续先固定泊位、光向和舰桥视角，单独比较引导区透明度与内唇明暗，保留开放航道。本轮未改探索版材质。

## 内壁港站与造物复核

2026-12-14。探索版从 `3298c200b475` 更新到 `72e2a8456d04`，主图谱仍为 `5d12da02f719`。这次改的是母港环内的民用候船廊和公共地标照明。外部双弧港、星门、前哨站、星舰、降落艇及母港外壁均保留。[同视角对照](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/compare/sheet.jpg)左旧右新，上排是中央地标，下排是内壁泊位。交通相位随时间变化。

### 先找遮住入口的那一层

1. 从帝国核心进入「内壁 225.9 km 中央主地标与港站」及「飞船入港」。[分层对照](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/before-light/sheet.jpg)依次隔离局部灯、透明层和光晕，发现灯光减弱后，地标与港站仍是同色同亮度的大面。把中央晶核留在亮处，给它下方的台面和旁边的泊位留出深色背景。只调整[内城局部材质与灯光](../../src/explore/orbital-port-city.js)，不改全局曝光。
2. 初版沿七道拱肋对齐玻璃后，[俯视出现等宽条纹](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/after-light/col-tunnel-full.jpg)，顶棚仍横跨泊位。最终让[两侧候船廊](../../src/explore/ring-architecture.js)沿 Z 向航道对称展开。取纵向参数 t 从 0 到 1，横向外展与拱高随 sin(πt) 起落，半宽按 sin(πt) 的 0.68 次方收束。这样宽面比高度收得慢，端部仍有可读的薄唇。珠白顶、内沿金线和深蓝玻璃共用中心线。所有使用该建筑原型的内壁港站共享这次改动，重点实拍位于 139.5 km 的主泊位。
3. [几何检查](../../src/explore/elysanthem-design.probe.mjs)逐三角形检查候船廊、台面、塔和金边。在该原型的局部坐标中，X 为 ±1.25、Y 为 0.42 至 4、Z 为 ±3.4 的通道内没有静态三角形。动态交通另测。正式入口用现有分区定位，再按 L、H、H、L，核对[放飞、锁定、解锁、回收](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/final-berth/sheet.jpg)。放飞后距离 2.0，锁定后距离 0，最后主舰接管。此项不代表所有动态航路都已消除交叠。

### 逆光结论和后续顺序

下表为前版优先级。其中短驳艇、货运艇与主地标已按[环内交通中心与系内跃迁](#环内交通中心与系内跃迁)更新。

在旧版探索构建的临时副本里，用默认镶纹、同一模型姿态，比较[四个方向的星舰与恒星光晕](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/before-shadow/sheet.jpg)。把游戏里的恒星光晕移到舰后，用单独渲染的写深度环带作遮罩，排除轮廓边缘。235,802 个采样像素中，20 个的 RGB 绝对差之和大于 6。没有大面积透过实体环带的迹象。中央开口与光晕最亮处重合时，晶核细线会失去反差。保留金边、晶核和花纹。这个实验没有模拟完整恒星、所有相位或近轨追尾航线。

| 优先级 | 候选与实拍 | 下一次只改什么 | 怎么判断有效 |
| --- | --- | --- | --- |
| 1 | [中央短驳艇群](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/final-light/col-tunnel-full.jpg)围在三环附近，三角轮廓和长尾容易压住晶核 | [环内交通](../../src/explore/ring-traffic.js)的 260 架空中短驳艇里有 36 架绕中央地标。先分开航路高度与相位，给入口让出空隙，再试收尖弧翼和内嵌式短尾灯。 | 同相位从正上、斜侧和入港方向看，晶核和入口不被连续遮住。保留远处繁忙感。 |
| 2 | [双舱货运艇](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/final-light/col-tunnel-full.jpg)靠近时像几根并排的圆柱，部分投影叠在泊位中心 | 保留双舱辨识，给中央货仓加深色凹槽和连续承力翼。检查 48 艘货艇的进出相位，分开等待位与落点。 | 跑完整个进出周期，比较静止与运动时的侧影、船距和中央通道，不增加逐船绘制。 |
| 3 | [双弧港补给泊位](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/final-tour/col-supply.jpg)的开口弧能标位置，强光下难判断哪个可用 | 在[泊位标记](../../src/explore/spaceport-traffic.js)上试验开口方向和短弧长短。先核实有真实占用数据才显示状态，不拿装饰颜色冒充信号。 | 对照进港、停靠和离开，缩图与灰度下也能分辨，保留原有通道和批次。 |
| 4 | [环城列车与高架](file:///D:/SolarAtlasLogs/elysanthem-flyby-20261214/revised-rail/sheet.jpg)从车窗看车站、桥墩与轨道容易连成白带 | 仅在承力面、进站侧和换乘口加深蓝内衬与短窗带，桥跨中段留白。 | 同一路线车窗和俯视各复测一次，能辨认进站方向，高速通过时没有连续闪线。 |

定向检查 42/42，重跑 2 项，缓存 40 项，跳过 0 项。正式探索版复核[分区与航线](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/final-tour/sheet.jpg)、舰桥窄屏和实际对接。分层灯光、舰体遮罩使用隔离副本。[版本与记录](file:///D:/SolarAtlasLogs/elysanthem-backlight-20261214/verified.json)区分旧版、中间版和最终版。复测当前构建可在项目根目录执行 `& D:/SolarAtlasLogs/elysanthem-backlight-20261214/accept.ps1 review01 'light,tour,berth'`，每轮更换标签。未重跑跨页存档或测整场帧率。

## 地表支腿和作战服

2026-12-14。可在本机打开[九组可拖动对照](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/comparison.html)，或直接看[旧件](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/before-studio/sheet.jpg)和[新版](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-studio/sheet.jpg)。固定灯光和视角的模型图用于比较轮廓、间隙与材质。正式离线页面另见[双端联测](#给反重力的联测交接)。

### 从地面看承力

[主楼](../../src/scene/expedition-station.js)原有三条支腿使用同一平面的截面，侧后方向的曲率不一致，腿根直接没入地面。现在每个支点朝向主楼中心，支腿沿各自的径向平面起弧。向内偏移按 `0.18 sin(πt) − 1.69 t³` 控制，顶部折入压力舱下缘，底部嵌进独立深蓝基座。基座半径 0.79，仍在半径 0.96 的原碰撞柱内。沿地面高度分别调节三条腿的竖向比例，屋面双弧、玻璃舱、翼楼功能和导航位置保持不变。

- 先看[正面](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-studio/front.jpg)的负空间，再看[仰视](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-studio/under.jpg)的接合。见 [check-aurora-architecture.mjs](../../tools/check-aurora-architecture.mjs)。在火星、地球、月球核对三处实例基座的世界坐标、地面高度、碰撞中心、支腿下端和上端截面中心。上端须落在舱底椭球内。这个检查不替代对任意地形的穿插检查。
- 同一正面棚拍含地面，[原版](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/before-studio/report.json)为 14 次绘制、17,338 个三角面，[首版](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/fit-studio/report.json)增加到 23 次。把同截面的三腿与三座分别实例化，[最终](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-studio/report.json)为 15 次、20,290 个三角面。实例化减少重复提交，保留了新曲面的几何成本。

### 背甲的开合关系

[肩胛分缝](../../src/scene/aurora-traveller.js)按现有双侧截面贴合，深蓝槽两头收束，细金线只描活动边。左右仍分别跟随摆臂。[姿态驱动](../../src/scene/aurora-locomotion.js)沿用喷口开度控制下缘的让位，肩部枢点不移。中央五颗常亮方灯改成单条琥珀光缝，长度在 22% 到 100% 之间平滑变化。它表示喷口开度，不表示生命值、剩余燃料或任务进度。只缩放该角色的灯条，不写共享材质。

- 固定机位检查[站立](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-studio/back.jpg)、[冲刺](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-studio/run.jpg)、[俯身](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-studio/crouch.jpg)和[推进](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-studio/thrust.jpg)。中央光缝始终留在深色内槽。推进时分缝打开，停止后归位。静态背面棚拍前后均为 51 次绘制。
- [颜色和截面检查](../../tools/check-elysanthem-style.mjs)原先按五颗方灯的十排顶点断言，现改查暖琥珀材质、单条轮廓和两端收尖。[动作检查](../../tools/check-aurora-rear.mjs)验证肩胛让位、灯条展开与复位、第二个角色不串状态。保留原来的摆臂、膝盖、背部柔性与降落艇材质检查。降落艇源码未改。

## 给反重力的联测交接

### 首次近轨与画面连续性

**本地版本。** 主图谱 `5c9e00a22ecc` 配探索 `643779bb3298`，未发布。定向检查通过 42 项，其中重跑 9 项，缓存 33 项，跳过 0 项。探索版通过 `atlas-session.js` 共用 `AtlasScene`，所以也重编。新版主图谱分别与旧探索版 `8a16841a18d8`、最新探索版完成[同源月球返回](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/synced-bridge/sheet.jpg)。主图谱命名后转入探索，进入月球真空站再回图谱，读到“静海 · 回航”、1 枚印章和唯一的干涉阵记录。此项没有覆盖补给签收、故障恢复或不同来源的存储共享。

2026-12-14 在 GTX 1060、D3D11、1280 × 800 的独立无头 Edge 上比较主图谱 `c0fda74c13cc` 与 `5c9e00a22ecc`。新开浏览器进程，按旧新、新旧、旧新顺序从银河点太阳系，经目录选火星，抵近后立即按 V。每版三次，保留系统与驱动缓存。下表取各列中位数，单位为毫秒。完整样本见[实测记录](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/verified.json)。

| 操作与观察点 | 旧版 | 新版 |
| --- | ---: | ---: |
| 点太阳系至过渡收起 | 2087 | 2148 |
| 点太阳系至目录实际选中火星 | 4913 | 5031 |
| 点抵近至画面帧首次显示近轨地名 | 2698 | 2211 |
| 点抵近至跃迁横幅收起 | 3669 | 3188 |
| 跃迁期间最长主线程任务 | 1221 | 711 |
| 跃迁期间最大相邻动画帧间隔 | 1221 | 713 |
| 点抵近至 V 切追尾响应 | 3800 | 3373 |

**怎样读结果。** 新版三次最长任务为 844、711、630 毫秒。一次追尾响应用了 4793 毫秒，仍有可见卡顿。太阳系入口并未测出提速。目录选中时间包含脚本点击，地名与横幅属于界面标记。首幅完整像素和后台全部就绪时间未独立测量。单独插桩时两版横幅收起为 3356、3466 毫秒，结果有波动，不能用单次最快值估算收益。

**为何改这里。** 旧版在切换时才等待行星、卫星着色器。保留充能首帧的 `onPrewarm(dest, mode)`，在[共用场景](../../src/scene.js)用近轨灯光和画布输出编译实际目的地，随后恢复原渲染目标。只有目标对象一致且起点 X/Z 都为零才移交这一套模型。改选、中止或销毁时释放未移交资源。地表升空保留原点。没有并行编译扩展时沿用普通构建。[生命周期检查](../../tools/check-grand-orbit.mjs)覆盖移交、重复取消、换目标、非零起点和无扩展分支。

**保留画质的边界。** 没有缩小天体、降采样环境贴图、删减细节或延长演出。等待并行程序就绪后再安排空闲环境贴图预热。切到近轨仍会按需生成全质量贴图。曾试过提前编译模糊着色器，两轮分别出现 1339、927 毫秒长任务，已撤回对 Three 内部接口的依赖。后续可对照 [旧版调用耗时](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/before-profile/metrics.json) 与 [新版调用耗时](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/final-profile/metrics.json)，区分等待 GPU 队列与实际运算时间。

**实拍检查顺序。** 先看[取消后改选土星](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/final-edge/sheet.jpg)是否残留火星，再看[无并行扩展的火星](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/final-noext/sheet.jpg)是否仍有完整地貌。该回退样本用了 5735 毫秒。最后看[近轨、追尾、四幕下降、步行及重返近轨](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/final-main/sheet.jpg)。另测了下降暂停、反向、跳过及 X 返回图谱。

**火星再入约 70% 高度山体与设施悬浮问题（已修复并双端验证）。** 最新本地版本为主图谱 `5d12da02f719`（`1,478,484 B`）配探索版 `7ef4546b46ff`（`10,309,496 B`），定向检查 42/42 PASS，三端按钮审计 281/281 PASS。

- **根因与改法。** 原 `AtlasScene.updateSurface` 在 `altitude < 98` 时将 `props`（红岩台地、玄武岩柱、岩石）与 `colonyBase` 以 100% 不透明硬切显现，而 [planet-approach.js](../../src/scene/planet-approach.js) 的本地高精度地表覆盖率 `coverage = 1 - smoothstep(h, 73, 99)` 在 70% 高度（`h ≈ 92`）仅有约 17.8%，导致立体地物早于地面悬空在浅色球面上。现由 `createPlanetApproach` 统一接管 `features: [props, colonyBase]`，新增单调包络 `surfaceFeatureOpacity(coverage) = coverage * smoothstep(coverage, 0.34, 0.84)`（严格满足 `featureAlpha <= coverage`），初始化时将地物网格排序至 `renderOrder = -1`（紧跟 `terrain = -2` 之后、`clouds = 0` 之前）并一次配好透明管线（运行期零着色器重编译）；`h = 98 / 92` 完全隐藏（零悬浮，同时省去 34 次绘制），`h = 82` 以约 62.8% 实度柔和贴地浮现并暂缓投硬影，`h <= 73` 同步达到 100% 实色并恢复原阴影。严格保留 `ORBIT_LEVEL = 132`、`APPROACH_SECONDS = 20`、降落艇、双弧基地造型与地面细节。
- **同机位四档前后对照与正式复测。** 同相机、同光照实拍下降与上升 `98 / 92 / 82 / 73` 及落地 `0`（含无大气月球四档抽检）：[改前火星对照板](file:///D:/SolarAtlasLogs/mars-reentry-contact-20261214/before/mars-sheet.jpg) vs [改后火星对照板](file:///D:/SolarAtlasLogs/mars-reentry-contact-20261214/after/mars-sheet.jpg)、[改后 70% 高清](file:///D:/SolarAtlasLogs/mars-reentry-contact-20261214/after/mars-desc-92.png)、[改后落地检验](file:///D:/SolarAtlasLogs/mars-reentry-contact-20261214/after/mars-ground-0.png) 与 [改后月球对照板](file:///D:/SolarAtlasLogs/mars-reentry-contact-20261214/after/moon-sheet.jpg)（0 控制台错误、0 页面错误）。正式双端联测 `accept.ps1 review02 'main,bridge,contrast'` 三阶段全部 `exit 0` PASS（[主图谱再入实拍](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/review02-main/07-entry.jpg)、[探索版同航次再入实拍](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/review02-contrast/entry.jpg)、[同源月球返回](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/review02-bridge/atlas.jpg)）。
- **P0 同源补给签收与故障恢复闭环（已实测 PASS）。** 同步完善 `ExpeditionLedger.saveFailed` 与 `save-bridge.js`（新空档与纯坏档回退不再误报存储配额满；主图谱档案支持接续在途订单、签收 `+250` 并镜像回写探索旧键、取消同步回退防残留 `loaded`、重载防二次发奖、损坏扩展域自动隔离保留核心发现/命名/库存及配额故障后一键「重试本地保存」）。最新同哈希双端同源 HTTP 端到端实测 7/7 PASS，0 404 / 0 错误，详见 [result.json](file:///D:/SolarAtlasLogs/p0-supply-handoff-20261214/result.json)。

**探索版实测。** [三天体同机位检查](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/synced-contrast/sheet.jpg)覆盖火星、月球与 TRAPPIST-1e。火星从点击到进近开始用了 2.142 秒，随后四幕下降用了 20.322 秒。月球实测窄屏切相机、反推、暂停、反向及触控加速。火星和月球地表只出现人造勘测单位，TRAPPIST-1e 保留浮伞和行者。返回星舰通过。[两端哈希及测试步骤](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/synced.json)与[源码、产物清单](file:///D:/SolarAtlasLogs/atlas-warp-first-20261214/artifacts.json)可用于确认证据版本。

**本机复测。** 在仓库根目录执行 `& D:/SolarAtlasLogs/atlas-warp-first-20261214/accept.ps1 review01 'profile,edge,noext,main,bridge,contrast'`。用新标签保存每轮证据。脚本串行持有共享锁，使用隔离浏览器。计时复测将步骤换成 `'prev1,next1,next2,prev2,prev3,next3'`，旧版从该目录的 `before/atlas-drift.html` 读取，新版使用当前 `dist`。核对每份报告内哈希、实际追尾切换和画面，再比较中位数。

### 地表造型版记录

**2026-12-14。** 主图谱 `c0fda74c13cc`，探索版 `8a16841a18d8`。定向检查 42/42，重跑 3 项、缓存 39 项、跳过 0 项。变更了共用地表模块，两个入口均已重编。以下三组隔离无头 Edge 记录与这两份离线文件匹配。没有部署到线上。

- [主图谱火星实拍](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-main/sheet.jpg)和[原始时序](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-main/report.json)。银河 → 太阳系 → 火星近轨 → V 追尾 → 四幕降落 → 步行与人物视角 → 登舰起飞 → 反向和跳过 → X 返回图谱。按逐帧界面变化，低轨弧面首次出现到步行面板开放为 20.851 秒，爬升开始到返轨为 19.799 秒。自动化另一次读到低轨阶段时已过去 1.068 秒，不能混用两种起点。
- [探索版实拍](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-contrast/sheet.jpg)和[三天体记录](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-contrast/report.json)。火星点击到检测进度低于 130 用时 1.742 秒，随后到地表 20.178 秒。检查前哨引导、返舰、第一视角切换、月球触屏反向与油门、TRAPPIST-1e 生物名单。390 和 360 像素宽为桌面模拟触摸。
- [同源月球实拍](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-bridge/sheet.jpg)和[往返记录](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/final-bridge/report.json)。隔离服务 `127.0.0.1:56118`，PID 14312。返回主图谱后保留月球改名、1 枚印章与 1 条干涉阵记录。三组页面与控制台错误均为零。[输入与产物核验](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/verified.json)和[阶段日志](file:///D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/status.jsonl)留在本机。
- **长帧仍需跟踪。** 本轮主图谱点太阳系到过渡结束 2.379 秒，目录成功选中火星 5.563 秒，后者含截图操作，后台就绪未测。点抵近至横幅消失 4.631 秒，最长主线程任务 1.943 秒。该记录高于上一轮独立样本。缓存与负载条件不一致，未证明原因。下一步固定机器、画质和操作脚本，冷启动与进程内复访分组，单独测编译等待、贴图预处理和首个可控帧。

**复测方法。** 在仓库根目录运行 `& D:/SolarAtlasLogs/elysanthem-surface-fit-20261214/accept.ps1 review02 'studio,main,bridge,contrast'`。每次换新标签。脚本在独立目录串行持锁，使用本机 Edge 和相邻 solar-atlas 的 Playwright。复测既有产物无需 build。`studio` 直接加载源码，`main`、`bridge`、`contrast` 读取已有离线构建，先核对源码与产物哈希。更改共用模块后再按项目流程构建两端。不复用他人的前台会话。

### 已合入的上一轮基线

- **主图谱 `5FC62EDA7DD2` + 探索 `FB10F9370B70` 已完成正式版合入与同哈希双端复验：** 已合入 `orbit-sky.patch`（近轨穹顶并行预编译 + 升空方向文案 + 太阳系着陆「扫描科研设备」文案）并额外在 `AtlasScene` 级别缓存可复用 PMREM 环境贴图（空闲预热、`dispose()` 统一清理），正式版首次火星近轨跃迁由 `7.30s` 降至 `3.68s`、最长长任务由 `4.98s` 降至 `1.06s`（二次跃迁至土星 `3.28s`、最长任务 `567ms`）；快速 `Esc` 中止、连续跨系、低画质节能、模拟禁用 `KHR_parallel_shader_compile` 扩展 6/6 全通（[handoff-merged-20261214/result.json](file:///D:/SolarAtlasLogs/handoff-merged-20261214/result.json)），同时正式双端 `accept.ps1 merged01 'rail,bridge,contrast'`（含同源月球往返 `mainHash=5fc62eda7dd2`）全线 `exit 0` PASS。

**更早的联测记录。** 主图谱 `f321a6559c1d` 配探索 `0902b5c3b781` 已完成[第二轮同源与三天体复测](../ATLAS_DRIFT_INTERSTELLAR_20261213.md#环城交通与同源复测)。先看[三天体实拍](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/final-contrast/sheet.jpg)和[月球往返](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/final-bridge/sheet.jpg)。复用时先核对[完整构建哈希和输入](file:///D:/SolarAtlasLogs/elysanthem-civil-20261214/verified.json)。共享的[降落控制](../../src/scene/planet-approach.js)保留 `ORBIT_LEVEL = 132`、`APPROACH_SECONDS = 20`，首段启动与进近时长分开记。改动共享场景后，两端都要重编再验证。

请把造型和航程放在一起复核。近轨能看到主舰背面的暗隙，进近能看清基地的层次，落地后能走到设备前，升空时才能判断同一套造型在三个尺度下是否成立。前一轮[完整路线、原始计时和补丁边界](../ATLAS_DRIFT_INTERSTELLAR_20261213.md#宏大近轨接续与同源往返)对应主图谱 `f321a6559c1d` 和探索 `642f8d700c73`。以下主图谱实测仍绑定该主图谱文件。

| 复现路线 | 通过条件与注意事项 |
| --- | --- |
| [主图谱火星](file:///D:/SolarAtlasLogs/orbit-handoff-20261214-1/sync-main/sheet.jpg) | 银河 → 太阳系 → 目录单击火星预览 → 按钮跃迁 → 第一视角 → V 追尾 → 引导登陆 → 四幕进近 → 步行环视 → 登舰起飞 → 返轨。第二次进近试悬停、反向、跳回轨道和 X 回图谱。首个低轨阶段出现后至步行界面 21.320 秒，起飞至返轨 19.899 秒。 |
| [探索版同航次](../../src/explore/atlas-session.js) | 首次近轨第一视角，俯角 −0.06 弧度。V 和触摸切镜只在近轨生效，返舰升空后追尾。火星看四幕和前哨引导，月球在 390 像素宽点切镜，360 像素宽测悬停、反向、油门与跳过。太阳系只允许人造移动单位，TRAPPIST-1e 保留原生生物。 |
| 双页月球往返 | 在同一源启动两份离线构建，先核对监听 PID、命令行、两端标题和 DOM。主图谱月球改名「静海 · 联航」，经 `#atlas` 和 `standalone=1` 进探索，拍照，切同航次再改名「静海 · 回航」，降落抵达干涉阵。由舰桥返回，核对选中的仍是月球，改名保留、印章 1 枚、前哨记录 1 条。不能用两个独立 file 页面代替同源存档联测。 |

**历史诊断，适用于合入前的主图谱。** [正式文件实测](file:///D:/SolarAtlasLogs/orbit-handoff-20261214-1/sync-main/report.json)从点太阳系到出现到达阶段 1.727 秒、过渡消失 2.126 秒、目录成功选中火星 5.168 秒，最后一项含截图和操作。未测后台全部就绪。首次点击抵近到横幅退出 7.300 秒，最长任务 4.976 秒。[另一次采样](file:///D:/SolarAtlasLogs/orbit-handoff-20261214-1/sync-profile/report.json)中穹顶程序的 `getProgramInfoLog` 同步等待 2.314 秒。不要把两次时长相加，或当作显卡单独执行时间。

太阳系高画质使用线性目标，近轨直绘画布。旧预热检查的 `step` 在当时的 [solar-materials.js](../../src/scene/solar-materials.js) 中没有暴露。独立候选 `a94730ab374e` 用实际灯光和画布目标预编译穹顶，程序可用前保留星点，还修正了升空显示“大气再入”和太阳系提示“生命信号”的文案。[候选实走](file:///D:/SolarAtlasLogs/orbit-handoff-20261214-1/beta-sample/report.json)记录 3.756 秒，仍有 1.388 秒长任务。样本与缓存不同，不承诺固定收益。此处为当时的独立诊断，后续合入结果见上方基线。

原[独立交接记录](file:///D:/SolarAtlasLogs/orbit-handoff-20261214-1/HANDOFF.md)和[历史补丁](file:///D:/SolarAtlasLogs/orbit-handoff-20261214-1/orbit-sky.patch)仅供追溯，当前版本已包含相关改动，不要重复套用。

## 建议按顺序试验

1. 星舰遇到恒星逆光时先测遮挡，再单独调亮部边光，保留现有镶纹、晶核与暗侧反光。
2. 用低太阳高度和斜坡样本复核三座支点。背甲补测急停转身和双臂同时抬起，若出现穿插，优先微调活动边和枢点，保持降落艇不变。

原图解实拍来自不同版本和机位，适用于造型比较。原始[外壳读取记录](file:///D:/SolarAtlasLogs/elysanthem-form-study-20261214/shell.json)和[图解浏览器验收](file:///D:/SolarAtlasLogs/elysanthem-form-study-20261214/browser.json)保存在本机。图解在 1220 与 390 像素宽度验证了三档切换，未做游戏性能或新模型验收。
