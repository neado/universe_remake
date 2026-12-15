# 银河视觉与性能说明

## 跃迁的视差与抵达节奏

2026-12-15，接续[黑洞近轨与连续跃迁](#黑洞近轨与连续跃迁)。这轮以主图谱上一版本地离线文件 `7e465fe8519e` 为对照，当前主图谱为 `96a59434bb08`，探索版为 `a053e2b2cd15`。沿用深空探索的星系群和星云资源，镜头和速度线改在主图谱一侧。

### 看画面时先找三个参照

1. **船与行星**。看[火星、土星的起跳与制动](file:///D:/SolarAtlasLogs/warp-design-20261215/w8-frames/sheet.jpg)。让行星从舰首一侧进入，保留偏心轨迹和接近时的尺度扩张。用 156 条沿深度运动的收尖细带替代箱体，按投影位置减弱画面中央的流光，避免船和目标同时被星迹盖住。近景检查星迹尾端是否自然淡出，远景检查弧线和环缝是否可读。
2. **近尘与远星系**。对照[改动前](file:///D:/SolarAtlasLogs/warp-design-20261215/w4-inter/sheet.jpg)和[改动后](file:///D:/SolarAtlasLogs/warp-design-20261215/w8-inter/sheet.jpg)。旧画面巡航时仍能看出出发天体的大圆边。现在让近尘与远星系经过同一段侧移，靠深度产生视差。巡航进度 56% 时交接星系，69% 后才显露目标。完全遮挡期间继续模拟并预热目标，支持并行编译时跳过不可见的背景绘制。交接时就预置抵达机位的纵向距离，防止制动开始时突然倒退。星舰沿航向远去，直到缩成光点。
3. **信标与航程**。双弧信标的外唇法线朝外，珠白、深蓝和香槟金共用一个 `OrbitBeaconSilk` 着色程序，颜色和高光宽度由参数区分。检查[黑洞边缘](file:///D:/SolarAtlasLogs/warp-design-20261215/w8-phone/first.jpg)和[火星亮面](file:///D:/SolarAtlasLogs/warp-design-20261215/w8-frames/mars-arrival.jpg)，保留开口和深色凹槽。顶部航程条用双弧标记、目的地、阶段和细进度线，缩窄时优先保留地名和中止按钮。[412 × 840 触屏模拟实拍](file:///D:/SolarAtlasLogs/warp-design-20261215/w8-phone/warp.jpg)中，中止热区为 44 × 44 CSS 像素。

### 首跳排查与复验

- 先按目标拆开测量。火星轨道也有观测信标，旧版三套物理材质会触发环境贴图与三个复杂程序的编译。检查[原始程序调用](file:///D:/SolarAtlasLogs/warp-design-20261215/w4-inspect/report.json)中的程序 85–87，并和[单程序版本](file:///D:/SolarAtlasLogs/warp-design-20261215/w5-inspect/report.json)比较。真实反射设施仍保留环境反射。
- 分开查编译提交、链接和首次绘制。一次中间版实测中，流光已提前提交编译，第一次读取程序信息仍等了 461 毫秒。现在只提前读取仍有效且链接完成的程序参数，星际追尾与近轨采用一致的灯光数量，普通自发光天体分帧预编译。已取消的场景不再提交剩余工作。入口分别是 [atlas-warp-fx.js](../src/scene/atlas-warp-fx.js)、[atlas-warp-drive.js](../src/scene/atlas-warp-drive.js) 和 [scene.js](../src/scene.js)。
- 下表为独立无头 Edge、GTX 1060、D3D11、1280 × 800、同一路线各一次。取点击目标前到跃迁条消失的时间，关键帧截图和 WebGL 调用探针另跑。最长帧间隔是连续两次动画帧回调之间的时间。火星这次最大主线程长任务为 81 毫秒，不能把整段 430 毫秒都归因于 JavaScript。

| 目标 | 航程耗时，秒 | 第 95 百分位帧间隔，毫秒 | 最长帧间隔，毫秒 |
| --- | --- | --- | --- |
| 火星首跳 | 3.29 → 2.51 | 22 → 18 | 719 → 430 |
| 土星连跳 | 2.49 → 2.66 | 19 → 18 | 189 → 201 |
| 天狼星 | 3.76 → 3.27 | 75 → 18 | 388 → 108 |
| Canis I | 2.57 → 2.48 | 19 → 18 | 130 → 34 |

土星的单次耗时和最大间隔均有回退。下一步用多次冷启动区分驱动等待、图形队列和呈现阶段，重点复核火星起跳与土星环面首次出现，避免把单次成绩视为稳定帧率承诺。

## 黑洞近轨与连续跃迁

2026-12-15 在 GTX 1060、D3D11、独立无头 Edge 的主图谱离线页复核。入口为追光页的「图谱」和图谱中的「奇观」。从奇观目录前往卡冈图雅可切换两个近轨视角。深空探索独立页不在本轮镜头改造范围内。

### 保留巨物感的方法

- **卡冈图雅**沿用[追光与近轨共用的盘面光照](../src/scene/black-hole-light.js)。[黑洞着色器](../src/scene/black-hole.js)在局部空间计算视线、前景盘面交点和背面双弧，分开处理遮挡与发光，限制亮侧过曝。保持近轨基准半径 1450，暗影半径由基准的 0.42 调到 0.59，盘面外缘由 1.92 调到 2.16。扫描信标离开暗影中心，扫描距离约 150。这里是游戏光学近似，未做克尔时空光线积分或观测标定。
- **抵达时看相邻两帧**。用星图最后一帧的视角半径、近轨半径、天体纵深与入口距离反解初始比例。在[跃迁镜头](../src/scene/atlas-warp-fx.js)中按对数插值放大，保留三次方制动，防止小卫星在第一帧突然翻倍。追尾时对齐两侧舰体距离、高度、滚转和环带旋转相位。保留出发侧弧线与避障，后段才逐渐瞄准目标。
- **用星舰作比例参照**。旧版把霜珠环带当作行星附属着色器，星核会先于环带显示。[太阳系材质队列](../src/scene/solar-materials.js)将整舰放进首批编译，预先创建激波和尾流。冲刺时继续接收已完成的材质，暂停提交无关的后台编译。不要把舰体缩小或提高整屏辉光来遮盖断层。

### 冷启动与资源交接复核

1. 先跑纯计时，再单独拍关键帧。计时从点击跃迁目标前到跃迁条收起，含点击调度，不含导航和进入太阳系。沿用[旧版路线](file:///D:/SolarAtlasLogs/warp-touch-20261215/base-timed/report.json)，从太阳系追尾前往火星、土星、天狼星和 Canis I。通过地点文本和截图确认真实抵达。
2. 基线出现 36 条 `GL_INVALID_VALUE: glGetProgramiv`。探针没有捕获业务代码直接查询已删除句柄。只将删除延后到链接完成后，四段对照中警告消失。[场景管理](../src/scene.js)现在立即回收几何和纹理，仅暂存仍在链接的材质，每 60 毫秒复查，关闭或丢失上下文时清空。不屏蔽 WebGL 日志。
3. 追尾星舰用自带反射的珠白着色器，飞行星核采用基础材质。按实际可见的物理材质决定是否生成 PMREM。保留观测阵等反射设施所需的环境预编译，切追尾本身无需触发环境绘制。
4. [本地计时](file:///D:/SolarAtlasLogs/warp-touch-20261215/w4-timed/report.json)的火星首次跃迁为 3.29 秒，基线 3.66 秒。最长帧间隔分别为 719 和 772 毫秒。土星 2.49 秒，天狼星 3.76 秒，Canis I 2.57 秒。天狼星基线为 3.27 秒，本次较慢。每版各一次，不能据此推断稳定提速。后续优先分开记录起跳着色器首次绘制、驱动等待和系外切换阶段，保留帧间隔与主线程长任务两组数据。
5. [火星和土星实拍](file:///D:/SolarAtlasLogs/warp-touch-20261215/w4-frames/sheet.jpg)检查舰体从起跳到制动是否完整。[竖屏黑洞实拍](file:///D:/SolarAtlasLogs/warp-touch-20261215/w4-phone/chase.jpg)用 412 × 840 触控模拟，实际轻触追尾、恢复第一视角、扫描、开关跃迁菜单和返回。确认隐藏地表方向键，十个近轨按钮中心均可命中，扫描卡与按键间隔 9 CSS 像素。实体手机与其他宽高比仍需抽查。
6. [同一份主图谱的六组记录](file:///D:/SolarAtlasLogs/warp-touch-20261215/w4-verified.json)还覆盖了起跳后按 Esc 中止土星并改选火星、[地球追尾切木卫二第一视角](file:///D:/SolarAtlasLogs/warp-touch-20261215/w4-earth/sheet.jpg)。模拟禁用 `KHR_parallel_shader_compile` 仍可到达火星，耗时 4.78 秒，最大帧间隔 1.86 秒。该项只能确认降级路径可走通。

## 奇观与星云深潜的画面对照

**2026-12-15 · 给反重力的复核记录。** [四组前后实拍](file:///D:/SolarAtlasLogs/frost-ship-20261215/wonder-review/sheet.jpg)左列为改动前，右列为改动后。使用同一台 GTX 1060、Edge D3D11、1280 × 800，从图谱打开「奇观」并点击目标卡片。按实际位置和近轨视角确认抵达。各轮截帧时刻不同，转动的喷流和双星相位会变化。[同一版的四个视角](file:///D:/SolarAtlasLogs/frost-ship-20261215/atlas-wonder/sheet.jpg)依次为星云深潜、近轨第一视角、追尾、返回 07 总览。

### 怎样排查星云看起来像一张网

1. **先把图缩到四分之一。** [原蟹状星云](file:///D:/SolarAtlasLogs/frost-ship-20261215/base-wonder/crab.jpg)在三个规则球面上铺满细丝，整个球面都有纹理。三层独立旋转，暖色与冷色的边界互相滑动。缩图后先看到圆球、细线和一个很大的实心星核。深潜版先确定破碎的壳缘与内部空腔，再按壳缘距离分配气体密度，密度高的地方才有成束的细丝。
2. **检查片元输出到帧缓冲的全过程。** 原壳层把亮度峰值用作透明度，普通加法混合又将颜色乘以这个透明度。以单通道 0.2 为例，混合后只贡献 0.04，暗气体消失，剩下孤立亮线。新版分开计算自发光和背景透射，采用预乘混合。需要分清自发光、遮挡和高光压缩各自生效的位置，避免再次相乘。
3. **共用计算函数，分开相机和几何。** [remnant-sky.js](../src/scene/remnant-sky.js) 导出的 `remnantField` 统一壳缘、卷流、细丝和风区函数。`remnantSky` 仍由深潜相机控制演化和波段。[奇观模型](../src/scene/extreme-wonders.js)将单位球坐标保存在 `shellCoord`，实际顶点沿三轴拉伸、弯曲和起伏。前后两面用不同的空间尺度与种子，中央风区独立倾斜。初版底部仍有[圆形截边](file:///D:/SolarAtlasLogs/frost-ship-20261215/look1-wonder/crab.jpg)，第二轮让轮廓随顶点起伏并把发光带收进壳缘内侧。[最终近轨图](file:///D:/SolarAtlasLogs/frost-ship-20261215/atlas-wonder/crab.jpg)保留了观测信标与暗隙。这里采用曲面近似，属于程序化科学示意。
4. **查视角和动作。** 从「星云深潜」进入，再从奇观卡片跳到 M1，按 V 查看星舰与星云的相对大小，按 X 看总览。细丝缩远后允许淡出，外缘、风区方向和中央亮点应继续可辨。近轨和总览共用噪声数据，各自维护时钟。[自动检查](../tools/check-wonder-expedition.mjs)核对上下两个尺度、前后壳深度、预乘混合和时钟隔离。最终以实景截图复核边界和亮度。

### 不同奇观要保留什么

| 对象 | 旧画面的问题 | 调整与复核依据 |
| --- | --- | --- |
| [船帆座脉冲星](file:///D:/SolarAtlasLogs/frost-ship-20261215/atlas-wonder/vela.jpg) | 三片交叉发光面叠成白柱，磁力线比风区突出。原转序让转动主要绕喷流自身进行。 | 减弱束芯，沿轴向给外层加入流动和断续亮结，减淡磁力线。调整旋转顺序，使磁轴有明显扫掠。中央光源保留极区亮斑，紫蓝风区围出赤道面。 |
| [天鹅座双星](file:///D:/SolarAtlasLogs/frost-ship-20261215/atlas-wonder/binary.jpg) | 两颗星使用相同颗粒，气体桥与盘缘相交处接近纯白。 | 红色主星采用较大的对流胞，蓝色伴星使用紧致光源，收低盘缘热点与气体桥的叠加强度。保留游戏目录中的双星示意设定，未作观测拟合。 |
| [戴森阵列](file:///D:/SolarAtlasLogs/frost-ship-20261215/atlas-wonder/dyson.jpg) | 星面偏白，深色斑点散布，弧带与星面亮度接近。 | 保留八道弧和原镜头。让大尺度温度分布控制细颗粒，远处把细节平滑到局部均值，保留临边明暗变化。 |

[同一对离线包的验收记录](file:///D:/SolarAtlasLogs/frost-ship-20261215/wonder-verified.json)含实景路线、文件哈希与检查结果。该轮只复查黑洞与星门的造型或实例。后续的盘面高光与遮挡改造见[黑洞近轨与连续跃迁](#黑洞近轨与连续跃迁)。

### 极端奇观着色器复盘与光学红线

承接上文 [四组前后实拍](file:///D:/SolarAtlasLogs/frost-ship-20261215/wonder-review/sheet.jpg)（基线 `9490d8d8bb7d` vs 重修 `6fea08752229`），复盘初版重写 [extreme-wonders.js](../src/scene/extreme-wonders.js) 时连续犯下 6 处光学/尺度硬伤的**深层根因**，并沉淀为后续天体与体积着色器的必查红线：

**为什么会犯这些错误（4 条深层根因）：**

1. **把 `NormalBlending` 直觉错套到 `AdditiveBlending` 与体积辐射**：习惯给每个半透明片元按亮度反推 `alpha = max(col)` 再写入 `vec4(col, alpha)`（甚至输出 `vec4(col * alpha, alpha)`），忽略了加法混合硬件会自动再乘一次 `src.rgb * src.a`，把 `0.2` 级弱星云气体压成 `0.04` 乃至 `0.008`，只剩孤立亮丝；同时只依赖纯加法叠层，忽略真实星云中「自发光（emission）」与「尘埃消光遮挡（extinction）」相互独立、必须用 `premultipliedAlpha` 分离计算。
2. **通用模板思维压倒物理建模**：拿同一个恒星光球着色器覆盖戴森母星、红巨星、蓝伴星与中子星/脉冲星，忽视致密天体（约 20 km 级）与恒星（百万 km 级）在角直径与表面机制（极区亮斑 + 冷赤道 vs 大尺度热对流胞）上的根本差异；又图省事把物理临边昏暗色 `uLimb` 混进正面噪声低谷，且未对远景高频细节向局部均值淡出，导致正面发白却布满暗褐斑点。
3. **急于另写降配实现，未先抽离项目已有同源场**：修改前已确认 [remnant-sky.js](../src/scene/remnant-sky.js) 的「星云深潜」品质更高，动手时却没有先抽离公共 `remnantField` 做 3D 载体投射复用，而凭记忆在奇观模块里另拼三层规则球壳，结果既露圆球边界与旋转滑移，又与深潜画面割裂。
4. **验收陷入“纵向自比偏差”，缺少缩图与同屏标杆横评**：仅把新版与更早的粗糙锥筒/管线旧版纵向对照，看到进步就提前判通过，没有把画面缩到四分之一检查大轮廓与主次，也没有将近轨 M1 直接与首页「星云深潜」、追尾主舰同框及退回 07 总览并排横评，漏掉了弱辉光消失、核球过大、磁力线抢戏和潮桥叠曝炸白。

**适用范围与 6 条光学/体积着色器红线**（覆盖主图谱与探索版全部星云、恒星光球、致密天体、喷流、吸积盘与潮桥；已同步精炼进 [视觉与性能 Skill 参考](../.agents/skills/elysanthem-cosmos-craft/references/visual-and-performance.md#体积与天体着色器红线)）：

1. **禁止加法混合亮度二次/三次自乘**：`AdditiveBlending` 片元只输出 `vec4(col, fade)`（`fade` 为纯空间包络），严禁把亮度写进 `alpha` 或重复乘 `alpha`。
2. **厚重尘埃星云必须解耦发射与消光**：需要暗尘遮挡背景与亮丝纵深时采用 `premultipliedAlpha: true`，分开计算自发光与透射遮挡，禁止仅用纯加法球壳硬叠。
3. **同题材先抽离公共辐射场**：仓库已有经实拍验证的高质场（如 [remnant-sky.js](../src/scene/remnant-sky.js) `remnantField`）时优先抽离共享、仅分离几何载体与相机时钟，禁止降配重造轮子。
4. **按天体物理类别分流尺度与着色模式**：致密核（中子星/脉冲星）压小表观尺度并独立极冠/赤道模式（`COMPACT_SOURCE`），不复用大尺度恒星对流模板；旋转体显式指定 `rotation.order`（如 `YXZ`）确保磁轴扫掠而非绕喷流空转。
5. **隔离临边昏暗色并做远距高频收敛**：`uLimb` 仅受视角临边因子驱动、禁入正面噪点低谷；高频颗粒随距离向局部均值衰减，且次级参考线（如偶极磁力线）和交汇热斑须收低权重，避免压过主景或叠曝成死白团。
6. **横向同屏与缩图双验收**：天体美术改动禁止仅和旧版自比，须与项目内同题材标杆同屏对照、缩图审大轮廓与明暗主次，并覆核近轨第一视角、V 追尾同框与 X 返回总览及 [check-wonder-expedition.mjs](../tools/check-wonder-expedition.mjs) 断言。

**证据与遗留**：基线与重修对照见 `D:/SolarAtlasLogs/frost-ship-20261215/` 下 `wonder-review/sheet.jpg`、`base-wonder/report.json`（`9490d8d8bb7d`）、`look1-wonder/report.json`（`1f772bd0a811`）、`form2-wonder/report.json`（`d759a9769510`）、`atlas-wonder/report.json`（`6fea08752229`）及 `wonder-verified.json`。4 大奇观重修已落地，黑洞吸积盘高亮侧白斑与前后遮挡仍为下一轮优先排查遗留项。

## 主舰与巨物天体同框

**2026-12-15 · 霜珠星格。** [星舰造型与生成参数](art-direction/ELYSANTHEM_FORM_STUDY.md#霜珠星格与十二芒主舰) · [换舰前后对照](file:///D:/SolarAtlasLogs/frost-ship-20261215/compare/sheet.jpg) · [实景选图](file:///D:/SolarAtlasLogs/frost-ship-20261215/gallery/sheet.jpg)。本轮保留母星角直径、卫星地平线、驾驶镜头和全局曝光。用前景星舰提供尺度参照，在同一落点依次检查暗背景、亮冰面和环影。

| 场景与操作 | 观察和处理 |
| --- | --- |
| 银河环游，滚轮推近，左右拖动 | 先用[侧视问题图](file:///D:/SolarAtlasLogs/frost-ship-20261215/final-close/side.jpg)检查星核是否比环带单独亮一层。图谱投影尘带在实体之后、透明晶壳之前绘制，导致部分角度只压暗环面。将三条带和雕花骨架放在尘带之后、晶壳之前，仍然写入并测试深度。材质共用，绘制顺序必须逐件设定。[复拍](file:///D:/SolarAtlasLogs/frost-ship-20261215/v4-close/sheet.jpg)包括两种俯仰和自由驾驶。 |
| 木卫二、土卫六、天狼星 III 的卫星 | [首轮木卫二](file:///D:/SolarAtlasLogs/frost-ship-20261215/v1-main/europa-arrival.jpg)中晶壳几乎融入冰面。仅加深飞行版晶体谷面和扭带侧壁。与[跃迁和抵达](file:///D:/SolarAtlasLogs/frost-ship-20261215/v4-main/sheet.jpg)对照，检查星舰占幅、前方信标和母星轮廓。按 V 切换时必须同时收起尾迹。 |
| 首页「驾驶飞船」与「星云深潜」 | [五个自由航区和蟹状星云](file:///D:/SolarAtlasLogs/frost-ship-20261215/v4-field/sheet.jpg)分别提供亮极光、双光源、颗粒密集、近距离遮挡、星门及高对比星云背景。核对跟随、推进、切舷窗和返回时的舰体方向与尾流起点。 |
| 探索版「环带与特写」 | 用[全景、缎带和星核](file:///D:/SolarAtlasLogs/frost-ship-20261215/v4-explore/sheet.jpg)检查近景镶纹，切到旧方案再切回。GLB 遍历包含组与按材质拆开的子网格，`ringCount` 为 12 不能直接当成带数。确认三条实体带、雕花核可见、形变权重、纹样与转速。检查[手机面板](file:///D:/SolarAtlasLogs/frost-ship-20261215/v4-explore/narrow.jpg)的 8 个标签与对应控件逐行对齐。 |

[本轮复查记录](file:///D:/SolarAtlasLogs/frost-ship-20261215/verified.json)收录两端哈希、5 组场景和 37 张实拍的文件名。相同来源的跨页检查还要在测试服务根目录保留 `assets/solar/earth-epic.glb` 与 `assets/solar/asteroid-pack.glb`。只复制两个 HTML 后通过 HTTP 访问会出现 404。补齐后已用[同一对 HTML 复测](file:///D:/SolarAtlasLogs/frost-ship-20261215/v4b-bridge/report.json)月球命名、基地访问、印章与返回。

### 星舰联测中仍可复现的长帧

主图谱 `5174c39b381b`、探索版 `cf9b0c600421`。同一 GTX 1060、隔离 Edge D3D11、1280 × 800，每版新进程各跑一趟，不截图。计时从点击目标前到跃迁条隐藏，采集页面的动画帧间隔和主线程长任务。两个版本之间还有航区与首页更新。本表用于定位下一轮的复现位置，单趟数据无法把差异归因于星舰。

| 路段 | [旧版耗时](file:///D:/SolarAtlasLogs/frost-ship-20261215/cold0-timed/report.json) | [本版耗时](file:///D:/SolarAtlasLogs/frost-ship-20261215/cold1-timed/report.json) | 本版帧间隔 P95 | 本版最长主线程任务 |
| --- | ---: | ---: | ---: | ---: |
| 太阳系 → 木卫二 | 3.29 s | 4.15 s | 169 ms | 348 ms |
| 木卫二 → 土卫六 | 2.51 s | 3.32 s | 117 ms | 1,012 ms |
| 土卫六 → 天狼星 | 4.83 s | 5.19 s | 38 ms | 1,938 ms |
| 天狼星 → Canis I | 2.61 s | 3.34 s | 75 ms | 382 ms |

天狼星的最长任务在旧版点击后 1,890 ms 开始，在本版 1,844 ms 开始，两者均在「超空间流光」中发生，结束时位置栏刚切到天狼星。下一轮固定同一源码与航线，对照第一人称和追尾，分别标记新星系创建、材质准备、首次提交和旧舞台释放。长任务与渲染帧间隔分开看，保留峰值。构图与交互通过不代表跃迁已流畅。

### 天狼星抵达时的首帧与预热

2026-12-15。复测路线为银河环游 → 太阳系 → V 追尾 → 木卫二 → 土卫六 → 天狼星 → Canis I。以土卫六出发的这段为准。先用插桩副本拆开星系构建、场景交接、首次绘制和材质队列，再用未加探针的单文件独立计时。前者用于定位，后者反映这台机器上玩家实际等待的时间。

**定位。** [原始探针](file:///D:/SolarAtlasLogs/frost-ship-20261215/v4-probe/report.json)中，构建天狼星舞台用时 37 ms，首次 `renderSolarFrame` 用时 2,859 ms，其中 2,858 ms 在渲染调用内。原来的分帧材质队列只覆盖 08 太阳系。07 系外恒星系在交接帧集中提交完整材质。仅提前创建物体仍会留下这次集中提交。

**处理。** [场景交接](../src/scene.js)在充能期间先画完出发地，再用独立场景和拾取数组准备目的地。支持并行编译时，`warmSystemFrame` 按最终输出类型预热材质。经过后处理的画面用 1 × 1 线性目标，直出画布的路径保留画布色彩空间。[材质队列](../src/scene/solar-materials.js)在每次预热后恢复原材质。只有星系预设、种子和画质都匹配时才移交一次。中止或改选时释放临时目标、预览材质和舞台。无并行扩展时跳过后台舞台，抵达后分帧补齐细节。

[优化后探针](file:///D:/SolarAtlasLogs/frost-ship-20261215/fast1-probe/report.json)测得构建 62 ms，首次绘制 149 ms。切入时还有 9 项材质等待完成，后续采样降至 0。该快照预热时每帧最多提交两项新编译。后续如更动配额，要同时看帧间隔分布、队列清空时间和真实抵达图。

| 隔离 Edge，GTX 1060，1280 × 800，各新进程一趟，不截图 | 点击到跃迁条收起 | 最长主线程任务 | 最大帧间隔 | 帧间隔 P95 | 超过 50 ms 的间隔 / 总样本 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [原主舰版](file:///D:/SolarAtlasLogs/frost-ship-20261215/cold1-timed/report.json) `5174c39b381b` | 5.19 s | 1,938 ms | 1,940 ms | 38 ms | 3 / 164 |
| [系外预热版](file:///D:/SolarAtlasLogs/frost-ship-20261215/fast2-clock/report.json) `227bc47c5afb` | 4.16 s | 323 ms | 826 ms | 93 ms | 9 / 126 |

单次最长停顿缩短，短卡顿次数上升。下一轮用同一版本交替跑第一人称与追尾，多次冷启动采样。尤其要查流光中段的帧间隔，不能用主线程任务长度代替画面间隔。录屏、截图和插桩另跑。

**给反重力的复核顺序。** [场景生命周期测试](../tools/check-grand-orbit.mjs) → [实景跃迁及双视角](file:///D:/SolarAtlasLogs/frost-ship-20261215/fast2-main/sheet.jpg) → 充能中 Esc，确认仍在太阳系，再[改选黑洞系统](file:///D:/SolarAtlasLogs/frost-ship-20261215/fast2-abort/ready.jpg) → 禁用并行扩展，确认[天狼星抵达](file:///D:/SolarAtlasLogs/frost-ship-20261215/fast2-nocompile/ready.jpg)时无后台舞台，9 个拾取对象可用 → [同源月球改名、基地访问和返回](file:///D:/SolarAtlasLogs/frost-ship-20261215/fast2-bridge/report.json)。[八组报告与哈希](file:///D:/SolarAtlasLogs/frost-ship-20261215/system-verified.json)对应 `fast2-build` 中的主图谱 `227bc47c5afb`、探索版 `fb242f3d91e8` 及表中对照版。核验表的 warnings 列出其后变化的共享输入和产物。

### 土卫六至天狼星的双视角复测

**2026-12-15 · 主图谱 `ac0d200032bb`，探索版 `9c94fa7ccc84`。** 合并太阳系渐进加载后，普通星图转场先准备预览，系外跃迁在流光中继续提交完整材质。当前并行路径每帧最多新交两项，同时在途最多三项。测试保留霜珠星舰、完整天体材质和深空背景，使用上节同一路线。每趟另开 Edge 进程，未清系统驱动缓存。截帧、插桩和跨页往返单独运行。

| 土卫六 → 天狼星 | 点击至跃迁条收起 | 最长主线程任务 | 最大帧间隔 | 帧间隔 P95 | 超过 50 ms 的间隔 / 总样本 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [追尾 1](file:///D:/SolarAtlasLogs/frost-ship-20261215/camera-clock/report.json) | 3,265 ms | 156 ms | 156 ms | 18 ms | 2 / 181 |
| [追尾 2](file:///D:/SolarAtlasLogs/frost-ship-20261215/camera-repeat/report.json) | 3,266 ms | 157 ms | 158 ms | 18 ms | 2 / 180 |
| [追尾 3](file:///D:/SolarAtlasLogs/frost-ship-20261215/camera-third/report.json) | 3,287 ms | 144 ms | 145 ms | 18 ms | 2 / 183 |
| [土卫六切第一视角](file:///D:/SolarAtlasLogs/frost-ship-20261215/camera-cockpit/report.json) | 3,262 ms | 237 ms | 237 ms | 18 ms | 1 / 181 |

前三次追尾耗时中位数 3,266 ms，仍各有两次间隔超过 50 ms。对照版、预热版和合并版的并发策略与启动负载不同，不能把多轮变化全部归于换舰或某一项优化。首帧提交、跃迁条消失、拾取可用和最后一个高精材质就绪仍须分开记录。

**复测发现的镜头问题。** [合并初版](file:///D:/SolarAtlasLogs/frost-ship-20261215/paired-cockpit/report.json)在土卫六切到第一视角，下一跳 Canis I 又恢复追尾。系外特效层还会在充能时自行绘制另一艘舰。修正方式见[跨星系时保持一艘主舰](art-direction/ELYSANTHEM_FORM_STUDY.md#跨星系时保持一艘主舰)。复测先核对 `cockpit` 与 `sir3-i` 的 `meta` 都以“第一视角 (V切追尾)”结尾，再看[追尾实拍](file:///D:/SolarAtlasLogs/frost-ship-20261215/camera-main/sheet.jpg)中木卫二冰面、土卫六环影和天狼星卫星的星舰占幅。

[跃迁实拍](file:///D:/SolarAtlasLogs/frost-ship-20261215/camera-switch/sheet.jpg)覆盖土卫六起跳、V 切第一视角、Esc 留在原近轨、再起跳、流光中换追尾、交接后换回第一视角和 Canis I 再切追尾。[镜头版九组记录](file:///D:/SolarAtlasLogs/frost-ship-20261215/camera-verified.json)中第二次起跳采集 187 帧，没有同帧双舰或第一视角出现舰体。该计时版本与后续奇观美术版本分开保存。

## 深空探索版天体大气、星环与特殊天体精修

**2026-12-14 · 本地验收，未发布。** 探索版离线单文件 `a38d137afb1c`（`dist/explore/atlas-explore.html`，`10,430,664 B`），仅修改探索版独占模块，与主图谱 `ca2da0a514af` / `0c02f4da301b` 零冲突。针对上轮《系外全目录与近轨星环》补齐 62 颗行星地貌后，深空探索**全部 11 星系**在大气边缘壳、星环着色/本影、活动现象、彗星、脉冲星、红超巨星、密近双星、蓝超巨星、红矮星与黑洞层遗留的视觉与物理短板，完成两轮全覆盖重构与逐张实拍精修：

| 优化项 | 原先短板 | 本轮修复与源码位置 |
| --- | --- | --- |
| 1. 大气色温、暗面塑料圈与真空脱壳 | `createAtmosphereLimbShell` 忽略 `baseColor` 且暗面底值高达 `0.10`，热木星套冷蓝边、冰巨星/海洋星/眼球星极边露红丝，真空碳晶星与伴生冰卫星被套蓝壳；荒漠星（`desert`）与毒雾星（`toxic`）的专属外层用 `FrontSide` 画出一圈实心硬胶套，且毒雾星叠加双重云/大气遮罩 | [planetary-atmosphere.js](../src/explore/planetary-atmosphere.js)、[celestial-phenomena.js](../src/explore/celestial-phenomena.js)、[explore-scene.js](../src/explore/explore-scene.js)：气态/浓雾行星大气按 `baseColor` 64% 权重调色，冰巨星与海洋/眼球星暮光色温偏冷清澈，暗面底值收敛至 `0.012`；移除 `obsidian` 碳晶星、伴生冰卫星与已有专属雾层的 `toxic` 毒雾星多余通用大气壳；将 `desert` 暮光大气与 `toxic` 光化学霾改为 `BackSide + AdditiveBlending + outerSoft` 外缘归零，并让毒雾高云融合星球色相、降至 `0.50` 密度 |
| 2. 冰巨星极光归一 & 灰岩卫星地形幂等 | `iceGiant` 重复挂了两块悬空平圆片 `RingGeometry` 极光；`moon` 灰岩卫星被重复调用两次 `applyMathematicalMoonRelief` 造成双倍起伏畸变 | [celestial-phenomena.js](../src/explore/celestial-phenomena.js) 与 [planetary-atmosphere.js](../src/explore/planetary-atmosphere.js)：删除平圆片极光，统一由倾斜磁轴 `uMagAxis = normalize(0.36, 0.91, 0.20)` 真球面极光壳承担；`applyMathematicalMoonRelief` 补齐 `geometry.userData.moonReliefApplied` 幂等护栏 |
| 3. 星环配色、共面轴与全层动态本影 | 所有带环行星共用单一灰米环且 `uSunDir` 公转后不更新；气态巨星的等离子环与 E 环二次叠加 `ringTilt` 歪斜交叉，热木星周围套冷蓝粗环，等离子环在本影区漏光 | [explore-scene.js](../src/explore/explore-scene.js) 与 [celestial-phenomena.js](../src/explore/celestial-phenomena.js)：主星环新增 `uRingTint` 按行星类型与主色差异化配色并每帧同步 `uSunDir`；等离子环与 E 环在带环赤道组下直接 `rotation.x = Math.PI * 0.5` 严丝合缝共面，均接入实时球体本影，热木星等离子环随主色改为轻盈炽金橙 |
| 4. 彗星丝绸双尾与实时背日 | 原 `ConeGeometry` 宽口朝彗头、无视角边缘羽化，像两根硬切面手电筒管子；彗发无 `billboard` 且公转半圈后彗尾倒指恒星 | [explore-scene.js](../src/explore/explore-scene.js) `#buildComet`：改用彗头细窄、尾端自然张开的空心散射锥配合视图法线 Fresnel 羽化与多丝流纹；彗发补 `billboard: true`，双尾接入 `planetAtmoUpdaters` 随开普勒公转每帧严格背离恒星 |
| 5. 全谱系恒星、红超巨星尘壳、密近双星与脉冲星 | 参宿四 `dustShell` 外沿画硬圆红泡泡；全宇宙恒星日珥像细白铁丝、日冕平面将全屏背景洗成泛红/泛蓝雾霾；天鹅座双星红巨星发白且吸积流桥隐身；猎户座蓝超巨星灰白；脉冲星电离晕缺 `billboard` 侧看露缝；光学主星近飞无 3D 光球 | [explore-scene.js](../src/explore/explore-scene.js) `#buildStarMesh` / `isBinaryAccretion` / `#buildPulsar`：参宿四尘壳改 `pow(vdn, 2.85)` 无边指数消散；全恒星日珥改视图 Fresnel 羽化并按色温染色，收紧日冕背景衰减还深空纯净星海；新增 `redGiant` 与高温蓝超巨星色球模式；天鹅座双星重构红沸腾巨星 + 双层 Fresnel 洛希瓣吸积流桥 + 撞击热点 Hot Spot + 螺旋吸积盘；脉冲星升级电光核球/全向晕/赤道电离盘；光学主星补 3D 对流米粒光球与零硬边日冕壳 |
| 6. 克尔黑洞 3D 纵深与喷流收敛 | 黑洞盘面绕飞视差单一；熔岩/冰喷泉粒子远景散点偏大 | [explore-scene.js](../src/explore/explore-scene.js) 与 [celestial-phenomena.js](../src/explore/celestial-phenomena.js)：克尔黑洞叠加 320 颗 3D 倾斜圆形羽化吸积星尘；收窄熔岩与冰喷泉扩散角与透明度 |

**回归与实拍证据（覆盖全部 11 星系 19 个代表天体）：** 纯 Node 探针 [check-explore-celestials.mjs](../tools/check-explore-celestials.mjs) **8/8 PASS**（已接入 `npm run check:targeted` 45/45 PASS），三端按钮审计 315/315（探索版 99/99）PASS。隔离无头 Edge（D3D11，`1280×800`，`file://`，0 控制台/页面报错）实拍全部 11 个星系 19 个核心天体并逐张亲审：
- 第一批 5 星系 8 天体（[result.json](file:///D:/SolarAtlasLogs/explore-celestials-20261214/result.json)）：[帝国主序恒星](file:///D:/SolarAtlasLogs/explore-celestials-20261214/01-imperial-star.jpg) · [帝国长尾彗星](file:///D:/SolarAtlasLogs/explore-celestials-20261214/02-imperial-comet.jpg) · [赤焰热木星](file:///D:/SolarAtlasLogs/explore-celestials-20261214/03-betelgeuse-hotjup.jpg) · [黑曜碳晶星](file:///D:/SolarAtlasLogs/explore-celestials-20261214/04-betelgeuse-carbon.jpg) · [湛蓝远轨冰巨星](file:///D:/SolarAtlasLogs/explore-celestials-20261214/05-carina-icegiant.jpg) · [船底座带环巨星](file:///D:/SolarAtlasLogs/explore-celestials-20261214/06-carina-gas.jpg) · [船帆座脉冲星](file:///D:/SolarAtlasLogs/explore-celestials-20261214/07-vela-pulsar.jpg) · [卡冈图雅黑洞](file:///D:/SolarAtlasLogs/explore-celestials-20261214/08-gargantua-bh.jpg)。
- 第二批其余 6 星系与参宿四 11 天体前后对照（[before/result.json](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/before/result.json) · [after/result.json](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/result.json)）：[参宿四红超巨星](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/01-betelgeuse-star.jpg) · [天鹅座密近双星](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/02-cygnus-binary.jpg) · [硫云温室巨星](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/03-cygnus-toxic.jpg) · [戴森阵列](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/04-dyson-array.jpg) · [猎户座蓝超巨星](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/05-orion-star.jpg) · [远古超空间星门](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/06-orion-gate.jpg) · [阿拉基斯带环荒漠星](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/07-arrakis-desert.jpg) · [TRAPPIST-1 红矮星](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/08-trappist-star.jpg) · [TRAPPIST-1 f 眼球星](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/09-trappist-1f-eyeball.jpg) · [Kepler-22b 沧溟星](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/10-kepler-22b-ocean.jpg) · [开普勒暖金带环巨星](file:///D:/SolarAtlasLogs/explore-other-systems-20261214/after/11-kepler-gas-ring.jpg)。

## 卫星地平线与母星同框

**2026-12-14 · 给反重力的交接。** 先看[追尾抵达前后对照](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/compare/sheet.jpg)，左列是初始版本，右列是本轮构图。三组试验来自主图谱 `18f8393dcdbb` 的诊断副本。此后奇观目录从 22 处扩至 30 处，两个版本的顶栏有差异。复查记录按实际产物单列。

### 先看玩家抵达时的画面

打开主图谱，进入太阳系，预选 V 追尾，依次跃迁到木卫二、土卫六和月球。交还操控后先保持零油门、零拖动，保留顶栏、任务卡和扫描信标截一张，再按 V 切第一人称。旧版[追尾与第一人称对照](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/base-vista/sheet.jpg)中，追尾时木星只剩一角，土星环和地球也几乎被前景吃掉。[竖屏追尾](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/base-vista/europa-narrow.jpg)里的木星中心还落在左边界之外。上一轮的单体图用 39° 临时镜头检查材质，不能判断驾驶视角中的遮挡。

判断尺度先找三个参照。下方的卫星弧面要延伸出画框，让观众感到自己就在表面上方。远处母星要有足够大的连续亮面，能看出云带、明暗交界或环影。小尺度参照留给追尾星舰和可交互信标。保留右上任务区，检查信标与母星轮廓是否相切，最后才调材质。两颗球都完整塞进画面会削弱低轨感。

### 用同一条航线做构图试验

[三组试验图](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/base-trial/sheet.jpg)按列展示 A、B、C，按行展示木卫二、土卫六和月球。数字仅为游戏舞台的相对比例。前景半径记为 R，母星半径记为 P，所有坐标均相对抵达点。

| 试验 | 前景中心下移 | 母星中心相对位置，单位 P | 观察 |
| --- | --- | --- | --- |
| A | 1.04 R | −1.22、0.135、−3.36 | 前景较高，母星顶部与顶栏重叠，土星环受遮挡 |
| B | 1.15 R | −1.05、0.04、−2.98 | 母星最突出，左缘和信标附近留白最紧 |
| C | 1.12 R | −0.95、0.08、−3.58 | 土星环展开，母星与前景的层次更清楚。也暴露出土卫六极区的悬空白环 |

采用接近 C 的构图，并对母星种类、画幅分别调整。实现见 [grand-orbit.js](../src/scene/grand-orbit.js) 的 `resolveGrandOrbitScale`、`createGrandOrbitStage` 和 `frameParent`，以及 [scene.js](../src/scene.js) 的 `createOrbitStage`、`resize` 与 `updateOrbit`。

- 保留 R = 580、距离 d = 1.44 R。前景中心下移从 0.52 R 调至 1.11 R，向前深度按 `sqrt(d² − 下移量²)` 重算。零油门时表面距离仍为 0.44 R。整个变化都在舞台坐标中完成，保留 V 切换、自由转向、跃迁末段拉近和起飞坐标。
- 带环母星距离取 3.68 P，其他气态巨星取 3.23 P，其余取 3.51 P。按宽高比 0.45 到 1.58 做平滑插值，水平偏角从 0.105 到 0.346 弧度。窄屏将母星向内收，宽屏让它占据左上方。只在创建和尺寸变化时重排，预热中的舞台也要同步。转动舰首时母星须留在世界坐标中。
- 星环应与母星赤道同轴。母星自转沿局部 Y 轴，避免倾斜环面跟着绕世界轴摆动。用土卫六和天狼星 III 的卫星分别核对太阳系、系外环面遮挡，另用天王星或织女星 c 的卫星核对薄冰环。

### 光照与活动现象排查

[土卫六试验近景](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/base-trial/titan-c.jpg)出现悬空白环。先数对象，再查曲面与混合方式。图谱的 `satelliteMesh` 已安装活动层，旧近轨又调用了一遍安装函数，还把返回的更新函数当作带 `.update` 的对象。复用 `userData.updatePhenomena` 和 `updateExtendedPhenomena`，裸球才补装。用同一时钟和光向更新，确认每个极涡只有一份，羽流粒子持续运动。

[ice-giants-and-moons.js](../src/scene/ice-giants-and-moons.js) 将土卫六极涡从平圆片改为贴合北极的球冠，使用常规混合、边缘渐隐和受光门限。[satellite-phenomena.js](../src/scene/satellite-phenomena.js) 管理基础羽流与土卫六雾层。已有专属雾层的卫星要避免叠加通用大气。若轮廓仍过亮，先逐层检查，保留暗面与母星环纹，避免整体降低画面曝光。

### 将这套方法用到其他天体

| 看到的现象 | 先查什么 | 本轮的处理与后续边界 |
| --- | --- | --- |
| 只有单体图好看，驾驶时只剩一面墙 | 先看 V 追尾、第一人称各自的视场角，算相机到母星中心的射线是否穿过前景球 | 维持当前半径与中心距，调天体方向。检查同一画幅改变朝向后天体是否留在原处。不要每帧朝相机重排。 |
| 冰面只剩一整片白色 | 关掉叠加层找出过曝来源，再对照近景和侧光 | `satelliteMesh` 的 `icyHorizon` 用同一组球面方向场同时控制颜色与坡度。木卫三保留古老暗区、亮色沟槽和撞击坑。土卫二突出冰缝与南极条纹。海卫一用灰粉色区域与冷蓝氮雾。细纹随屏幕覆盖率淡出。 |
| 极光像硬质圆环，转到侧面出现悬空边 | 先查几何体与球面的间距，再看暗面遮挡和透明混合 | 木卫三旧版是两片平面圆环。改用同一层球壳上的南北极光幕，弧段有断续，向阳面衰减。土卫六雾层共用球面光向，极涡使用常规混合。专属雾层标记 `hasLimbHaze`，不再同时罩一层通用大气。 |
| 手机画面中提示被任务卡截断 | 确认底部扫描区是否已经显示同一名称、距离与操作 | [styles.css](../src/styles.css) 仅在宽度不超过 700 px 且扫描区显示时收起重复浮签。保留 3D 信标、底栏与操作。横屏恢复浮签。见[窄屏修正前](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/v1-vista/europa-narrow.jpg)和[修正后](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/v2-vista/europa-narrow.jpg)。 |

**交接时区分三种证据。** 全貌和侧光图用于检查几何与材质。驾驶画面用于检查占屏、遮挡、重叠和星舰比例。实际离线包点击、转向、扫描与跨页返回才验证交互。局部测试不推断整条巡礼路线通过。新增星域时，先核对卫星的 `parentId`、母星的 `hasRing` 和对应材质，再为下面的脚本加一对有代表性的母子天体。天体排列采用电影化比例，轨道高度显示与舞台单位不能直接换算。

### 复查与交棒

1. 修改前重新核对目录和当前文件哈希。奇观入口、扫描、星海巡礼和新星域可能已在别处更新。只合并本节对应函数，避免用旧快照整文件覆盖。浏览器、构建和共享缓存继续串行使用 `D:/SolarAtlasLogs/atlas-voyage-20261213/integration.lock`。
2. [近轨检查](../tools/check-grand-orbit.mjs)覆盖 4 种母星、4 种画幅和 2 种视角，另查土卫六的球冠数量、时钟和光向。用 `npm run check:quick` 运行近轨与冰巨星检查并重编两端，分开记录执行、缓存和跳过。检查主图谱和探索版的实际文件哈希。
3. 在 1280 × 800、390 × 844 用同一落点复拍，保留正常 UI。检查 V 切换、窄屏转回横屏、切换目标、扫描入口与母星遮挡，检查刚进入、转向后和返回时的轮廓。系外优先看天狼星 III、吸积尘环巨星及新增奇观星域的卫星。复测探索版同航次与主图谱往返。
4. 试验输入、镜头记录与脚本在[本轮目录](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/)。`base-vista/report.json` 记录实际游戏视角，`base-trial/report.json` 记录诊断摆位。每次新构建另取标签，保留旧图方便追查。

### 本轮复查记录

2026-12-14 本地复查，主图谱 `ca2da0a514af`，探索版 `fe22273ecf60`。快速检查通过 48 项，其中执行 6 项、复用缓存 42 项、跳过 0 项。完整哈希、脚本输入、浏览器身份、镜头测量值和交互步骤见[复查记录](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/verified.json)。

| 证据 | 复查范围与结论 |
| --- | --- |
| [抵达构图精选](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/view/sheet.jpg) · [双视角全表](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/matrix/sheet.jpg) | 从本轮主图谱生成可读取相机坐标的诊断副本，沿游戏航线抵达，未替换镜头。太阳系 6 颗卫星，另在 11 个系外恒星系各取 1 颗。桌面两种视角 34 帧，另对木卫二与 `sir3-i` 做竖屏两种视角 4 帧。38 帧母星中心均在画幅内，视线到前景球心的最小距离为 1.095 R，超过遮挡临界值 1 R。该指标只保证中心可见，环影、光照和 UI 遮挡仍需看图。 |
| [冰面与极光前后对照](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/surface/sheet.jpg) | 左列为首轮构图通过后的画面，右列为材质复修后。木卫三检查硬环消失与暗区撞击坑，土卫二看亮面冰缝，海卫一看不同色温的冰区。保留浅色冰面的高亮，不要求每条细缝从远处都可见。 |
| [木卫二扫描面板](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/v2-ui/choice.jpg) · [月球往返](file:///D:/SolarAtlasLogs/orbit-vistas-20261214/v2-bridge/report.json) | 使用未插桩离线包。主图谱跃迁到木卫二，390 px 收起重复浮签，恢复 1280 px 后浮签重新出现，转向后按 Q 打开对应面板。另用同源服务从主图谱进入探索版月球地表，访问基地并返回。四组浏览器记录均无报错。未覆盖所有卫星和整条星海巡礼。 |

**反重力复用步骤。** 在项目根目录运行 `& D:/SolarAtlasLogs/orbit-vistas-20261214/run.ps1 新标签 'quick,vista,atlas,bridge,ui'`，每轮使用不同标签。脚本会申请并释放共享锁。镜头读取依赖构建产物中的代码结构，若首次读取失败，先核对诊断副本是否仍能定位舞台。目录中的 `verify.cjs`、`present.ps1` 固定引用本轮 v2 数据，复用时另存并改标签、基准哈希和目标清单，避免把旧图作为新版本证据。

## 系外全目录与近轨星环

2026-12-14 本地版本，主图谱 `c724612dfce3`，探索版 `60f6d395ea3b`。[远星图册](file:///D:/SolarAtlasLogs/outer-worlds-20261214/index.html)可按星域筛选，左右键换天体。图册包含本轮检查的主图谱 36 个条目和探索版 62 个条目，两个入口有同名世界。这里的行星地貌、风暴、卫星构成和环系均为程序示意或科幻创作。白矮星伴星 Sirius B 按自发光光球绘制，计入原目录条目，保留原有导航和降落限制。

| 范围 | 设计与检查方法 |
| --- | --- |
| 主图谱 5 个系外恒星系 | 上轮 10 个条目继续使用[海陆、熔岩与冰盖材质](../src/scene/exoplanet-surfaces.js)。本轮补 14 个条目及 22 颗卫星。用恒星系目录区分 TRAPPIST-1c 浓云、织女星 b 热巨星、天狼星 I 碳晶岩壳等。卫星以目录颜色作为岩质与冰质的美术分配依据。 |
| 探索版 11 个星域 | 上轮 21 个条目保持原貌，[外星材质](../src/scene/outer-worlds.js)补齐余下 41 个。每颗星球按 ID 固定地貌和风带相位。帝国都市星的夜灯沿低地与海岸聚集。热木星保留背光余辉，冰巨星用冷色极区、细亮风丝及局部暗涡，浓雾世界用连续卷曲云层。 |
| 从航道切入近轨 | [同航次目录](../src/explore/session-catalog.js)携带行星类型、变体和有无星环。两个入口复用材质，保留各自的距离压缩、轨道和灯光。沿用既有巨行星半径与追尾星舰作为尺度参照。看[追尾图](file:///D:/SolarAtlasLogs/outer-worlds-20261214/orbits/sheet.jpg)时确认行星占据大部分视野，观察环带在画外延伸、卫星掠过及阴影遮挡。 |

### 容易漏掉的三种问题

1. **星图有环，近轨丢环。** 目录用 `hasRing`，原先近轨仅读取 `ring` 和 `rings`。核对主图谱 6 个带环条目与探索版 16 个带环条目。主星、卫星视角里的母星、云层和环影使用对应的赤道面。用[同目标对照](file:///D:/SolarAtlasLogs/outer-worlds-20261214/rings/sheet.jpg)和[追尾抵达](file:///D:/SolarAtlasLogs/outer-worlds-20261214/main-arrive/sheet.jpg)分别看形状和占屏比例。带环全貌机位后移以容纳环面，前后图不用于量测半径。
2. **细环铺成实心圆盘。** 计算窄带亮度时，安全幂函数会把负输入钳到接近零，导致内侧一半都接近峰值。先取到环中心的绝对距离再平方。薄冰环的阴影也按世界缩放和当前恒星方向计算。切换到卫星再核查母星投影。
3. **近处岩壁出现黑三角。** 不规则卫星已有几何凹坑，直接对弯折的顶点法线求导容易翻转。改用球心径向建立坡度基底，再叠加到原几何法线上。用侧光查看陨坑内缘和外轮廓。云带的差速扭曲保持有界，长时间巡航后仍保留大块风暴。

### 本地复查

先跑 `node tools/check-grand-orbit.mjs` 检查各条目仅命中一种材质，同航次映射保留变体与环标记，太阳系保持独立。再运行 `npm run check:quick`。隔离 Edge 使用 GTX 1060、D3D11、1280 × 800。诊断副本在页面入口暴露场景读取引用，从银河节点或跃迁菜单进入各星系。全貌、近景和侧光用 39° 临时取景，探索版拍单体时隐藏其他奇观。主图谱的“追尾抵达”保留实际游戏镜头与界面。不同系统的明暗相位和自转角度不固定。

实拍按[探索版全貌](file:///D:/SolarAtlasLogs/outer-worlds-20261214/all-disc/sheet.jpg)、[近景](file:///D:/SolarAtlasLogs/outer-worlds-20261214/all-close/sheet.jpg)、[侧光](file:///D:/SolarAtlasLogs/outer-worlds-20261214/all-side/sheet.jpg)、[主图谱全貌](file:///D:/SolarAtlasLogs/outer-worlds-20261214/main-disc/sheet.jpg)归档。查看[版本与联测记录](file:///D:/SolarAtlasLogs/outer-worlds-20261214/verified.json)核对输入哈希、覆盖数及跨页回航。图册和证据在本机日志目录中，离线游戏不依赖这些文件。

## 系外星球与巨行星近轨

2026-12-14 本地版本，主图谱 `9c260b427ef1`、探索版 `e118aaa9d52c`。以天体剪影、海陆或大气的大尺度分区辨认世界，靠近后才显出海岸、断层和云团。系外海洋、冰盖和火山均为创作假设。地球陆块也由程序生成，不能拿来辨认真实大陆。此次保留原目录的天体分类、轨道、可降落性和存档。

### 从太阳系扩展到系外

[共享材质](../src/scene/exoplanet-surfaces.js)按目录解析主图谱 4 个系外恒星系的 10 个条目，以及独立探索版 10 个星域的 21 个条目。两边有 7 对共用地貌种子和气候参数，计数有重叠。TRAPPIST-1c 沿用原云层。探索版带环荒漠保留专用环影，其他行星也不强制套用五种地貌。

| 世界 | 全貌上的区别 | 贴近后的检查点 |
| --- | --- | --- |
| TRAPPIST-1b、船底座 b | 暗色玄武岩占主导，船底座的灰壳覆盖更多 | 热区沿断层时断时续，保留局部熔池，避免满球发光线圈 |
| TRAPPIST-1d、天狼星 II、船底座 c | 风蚀高地与裂谷取代等宽纬线 | 谷底、坡面亮度和沙丘共用高度变化，侧光下能认出坡向 |
| TRAPPIST-1e、1g、开普勒 22b | 从洲际浅海到大片深海，分别改变大陆覆盖与海盆位置 | 岛链、浅滩和深水有先后层次，海面高光受云遮挡 |
| TRAPPIST-1f、比邻星 b | 朝向恒星的融水区大小不同 | 冰缘跟随光照方向，核对明暗交界和冰陆过渡 |
| TRAPPIST-1h | 连续冰壳上的蓝灰裂谷 | 近处显现冰缝，远处淡出高频纹理 |

**先看实际抵达，再看固定机位。** 在主图谱太阳系按 V 切到追尾，用跃迁菜单进入 TRAPPIST-1，再分别抵近 e 和 h。旧版 e 与 f 看起来像同一颗地球。第一版分出了海洋与冰盖，但追尾抵达时浅海仍与云层糊在一起。收窄海陆混合范围，用球面方向固定地貌，让云系独立转动，按屏幕像素覆盖率淡出细节。对照[近景迭代](file:///D:/SolarAtlasLogs/planet-worlds-20261214/coast/sheet.jpg)、[追尾抵达](file:///D:/SolarAtlasLogs/planet-worlds-20261214/flight/sheet.jpg)、[六颗系外行星](file:///D:/SolarAtlasLogs/planet-worlds-20261214/worlds/sheet.jpg)和[侧光与近景](file:///D:/SolarAtlasLogs/planet-worlds-20261214/near/sheet.jpg)。

**巨行星先查材质。** 木星近轨一度透出背景星云。大气工厂返回的是控制对象，直接赋给球体会漏绘实体。[近轨舞台](../src/scene/grand-orbit.js)改为取其 `.material`，释放重复预览几何与旧材质，主星和卫星视角里的母星都同步光向和时间。木星保留暖色错速风带，天王星用低反差极区，海王星用深蓝层云和亮风丝。核对[改造前后](file:///D:/SolarAtlasLogs/planet-worlds-20261214/compare/sheet.jpg)与[太阳系样张](file:///D:/SolarAtlasLogs/planet-worlds-20261214/solar/sheet.jpg)。

**复查条件。** 隔离无头 Edge，GTX 1060、D3D11、1280 × 800。主图谱和探索版的诊断副本只增加场景读取入口，分别从跃迁菜单与银河节点进入目标系统，再临时使用 39° 镜头拍全貌、近景和侧向。探索版单体取景时隐藏其他奇观。两端光源和自转相位有别，核对相对地貌，不要求逐像素一致。另用未改动的离线文件验证追尾抵达，同源 HTTP 检查月球往返。固定机位样图不能替代交互或性能验收。完整记录见[版本与证据清单](file:///D:/SolarAtlasLogs/planet-worlds-20261214/verified.json)。

## 火星、土星与木卫二的近轨设计

2026-12-14 本地样板，主图谱 `d2c2708050a7`、探索版 `03c35396841f`。覆盖主图谱和探索版内嵌图谱使用的天体材质。地貌、色彩和大气运动都是程序示意，未使用实测地形栅格。独立科幻星域沿用各自的行星。

| 目标 | 远处辨认 | 靠近后观察 | 侧向检查 |
| --- | --- | --- | --- |
| 火星 | 赤褐矿区、浅色尘原和极冠 | 分支峡谷、盾状火山、南部两档大小的撞击坑 | 颜色与法线使用同一组地貌参数，日夜交界处保留岩壁起伏，远处分辨不出的坑缘淡出 |
| 土星 | 暖沙金赤道向灰蓝极区过渡 | 不同纬度的风带错速漂移，冰块缩小到图谱相对尺寸的 22% | 环与赤道同轴，核对本影方向、环缝和极区六边形。主星与卫星视角里的母星都要检查 |
| 木卫二 | 冷白冰板与稀疏锈色破碎区 | 四组倾斜弧形断裂，暗槽两侧隆起，粗细和长度有别 | 旧噪声阈值生成封闭等高线。改用球面交线，在接近相切处淡出，避免断裂突然扩成色斑 |

**复查方法。** 在太阳系预选 V 追尾，抵近火星，按 X 回到星图，再通过系内跃迁分别抵近土星和木卫二。先看[交还操控时的画面](file:///D:/SolarAtlasLogs/planet-design-20261214/final-arrival.jpg)，再看[改前、改后、近景](file:///D:/SolarAtlasLogs/planet-design-20261214/final-compare/sheet.jpg)和[三种角度](file:///D:/SolarAtlasLogs/planet-design-20261214/final-art/sheet.jpg)。固定机位取自隔离诊断副本，1280×800、垂直视场 39°，正面距离为 3.44 倍半径（土星 4.6），近景 1.91，斜侧 3.63。自转相位有小幅差异。原包另测第一视角进入火星及 V 切换。

**工程复核。** [地貌和大气](../src/scene/planet-surfaces.js)只使用球面局部方向和已有着色器噪声。旧近轨环系在行星下额外倾斜，更新时也传错了时间与光照参数。[近轨舞台](../src/scene/grand-orbit.js)现在把倾角施加给行星整体，沿本地轴自转，环系接收帧间隔、光源和相机位置。[回归测试](../tools/check-grand-orbit.mjs)分 20 步检验轴线、半径、太阳方向及天气时间。验收记录见[本地结果](file:///D:/SolarAtlasLogs/planet-design-20261214/verified.json)。

## 探索版银河与主图谱系统内飞行

2026-12-14 本地离线版。主图谱 `433dd1ee29e1`，探索版 `8ac737b15618`。图像由程序生成，形态为示意，科幻航线和星标位置不表示实测天体坐标。

- **看银河。** 两端复用 [createMilkyWayDisk](../src/scene.js)。[与旧版对照](file:///D:/SolarAtlasLogs/atlas-glide-20261214/comparison/sheet.jpg)，探索版用 ATLAS-7 的 6200 条目录采样，叠加棒、核球、主臂、分支、发射结点与体积尘带。[探索版](../src/explore/explore-scene.js)保留 11 处可选目的地，单独控制航线、航标与更大的点击区域。**3** 看银河，**U** 看无航线画面。下文的目录拾取和缩放参数适用于主图谱。
- **看星空。** 从盘外观察时，蓝色亮结点沿旋臂断续分布。从盘内观察时，用前景吸收把暖银核和冷色星云分开。M31 有倾斜盘与暗带，大小麦哲伦云保留不对称亮团，猎户座有暗尘分叉，面纱保留两侧细丝。[天空程序](../src/scene/solar-deep-backdrop.js)用于图谱恒星系和近轨。探索版自由飞行保留原有景深与操作，单独调整星云的上下层次和遮光。[六景对照](file:///D:/SolarAtlasLogs/atlas-glide-20261214/showcase/sheet.jpg)固定观察方向以检查纹理，不表示这些天象在游戏中同等明亮或具有真实视直径。
- **返回路径。** 左上角 **← 主图谱** 与设置内返回共用[一个处理函数](../src/explore/explore-app.js)。离线和 standalone 回主单文件，普通网页回 index.html，有 atlas 书签时恢复上下文。“宇宙图谱”仍在当前会话内切换。隔离 Edge 在 1280×800 与 390×844 两个视口均显示 11 个目的地，页面无横向溢出。实测触摸帝国核心、跳转天鹅座双星和返回 TRAPPIST-1，另测[同源月球往返](file:///D:/SolarAtlasLogs/atlas-glide-20261214/glide-bridge/report.json)。[探索版记录](file:///D:/SolarAtlasLogs/atlas-glide-20261214/glide-gal/report.json)含模拟触控，未覆盖手机真机。
- **检查接缝。** 星图最后一帧与近轨首帧分别投影目标中心，在 1280×800 画面上比较两轴的绝对位移。火星、土星、木卫二各轴最大值分别为 4.99、6.30、3.79 像素。三段星图航程中，相邻帧距离增加超过 0.005 单位的次数均为零。[诊断截图](file:///D:/SolarAtlasLogs/atlas-glide-20261214/sheet.jpg)会影响帧间隔，不用于计时。设计方法见[沿航线加速](art-direction/ELYSANTHEM_FORM_STUDY.md#从镜头锁定改为沿航线加速)。
- **检查首次停顿。** 两次诊断发现相同天空在切入近轨时仍需等待约 1 秒。现在使用同一份 RawShaderMaterial，按渲染目标选择线性输出或在直出画布时做 ACES 和 sRGB 转换。保留轻量预览程序。单击时预热选中天体，命中同一个目标就沿用已准备的近轨资源，取消时释放未接管部分。[着色器追踪](file:///D:/SolarAtlasLogs/atlas-glide-20261214/glide-stall/report.json)用于定位编译，计时使用未注入追踪的离线包。

[三组交替计时](file:///D:/SolarAtlasLogs/atlas-glide-20261214/metrics.json)采用 GTX 1060、隔离无头 Edge。每轮新启浏览器，不清驱动和磁盘缓存。时间单位为毫秒，表内为三次中位数。点火计时从按钮点击到动画帧同时读到近轨位置和跃迁横幅隐藏。最长任务按开始时间落入这段区间统计。选中到点火含脚本交互等待，单列以区分预热时段。记录不代表物理显示器出帧时刻。

| 主图谱版本 | 太阳系切换 | 选中到点火 | 首次火星跃迁 | 最长主线程任务 | 最长帧间隔 |
| --- | ---: | ---: | ---: | ---: | ---: |
| `c0852ec37b03` | 2143 | 127 | 2953 | 415 | 620 |
| `433dd1ee29e1` | 2429 | 160 | 2545 | 88 | 475 |

三轮新版最长间隔分别为 515、442、475 毫秒，均在充能阶段。太阳系切换中位数增加 286 毫秒，单独跟踪。不能仅凭主线程任务缩短推断画面已经流畅。
另做[停留对照](file:///D:/SolarAtlasLogs/atlas-glide-20261214/gaps.json)。进入太阳系或选中火星后分别等待 3.5 秒再继续，各测一次，充能时仍有 325 和 446 毫秒的帧间隔。游戏未添加等待。后续优先测起跳首批绘制、GPU 队列与呈现耗时，现有数据无法归因到某一项。

## 银河显示与交互

- 银河使用程序化的恒星目录与示意形态。当前画面以两条较强棒旋主臂、较弱分支、核球/棒、发射结点和尘埃消光表现；这些结构仅参考观测特征，不是银河系实测三维星图。真实恒星样本可选，装饰点不可选。
- 缩放范围为 0.32–12 倍。滚轮按浏览器 deltaMode 归一；每次缩放幅度和锚点平移均有限幅。鼠标单击先在银河内选中，显式进入按钮或双击才进入恒星系；返回后保留银河缩放和选中对象。
- 触控板滚轮与双指缩放共用锚点逻辑；拖动超过 5 CSS 像素才旋转，不会误判为点击。银河点选使用屏幕空间网格缓存，只在命中检测和相机版本变化时更新。
- 银河 LOD 在 zoom 1.3–2.2 间平滑保留约 32% 的稳定点样本，单点尺寸上限 2.5 CSS 像素；当前选中星始终可见，拾取遵守同一可见性阈值。
- 银河稳定后停止排入渲染帧；镜头缓动、输入、resize 或状态变更会唤醒下一帧。太阳系、恒星系、地表、轨道等持续动画仍运行连续更新。

## 加载边界

- `AtlasScene.setState` 只为当前 view/scale 构建 Three.js 场景，切换后销毁旧场景资源。未显示视图的 GPU 天体几何不会同时留在场景中。
- esbuild 使用 ESM splitting。引力波视图、地表 EncounterModel、程序恒星系生成器在各自功能触发时才下载；首屏保留轻量星表生成器和银河场景所需依赖。
- `scene.js` 仍是共享静态模块，包含各视图构造器；银河布局和装饰层仍同步生成，没有 Worker 或逐批几何构建。后续是否拆分取决于目标设备冷启动和长任务测量。
- 原版单 HTML 本身也使用 Three.js/WebGL。DOM/SVG 为数千颗星建立独立元素不会自动更快；当前选择保留 WebGL 批绘制和 HTML/CSS 控件。

## 本轮测量

- 本地 Edge 页面 `http://127.0.0.1:4188/`，视口截图 1680×760。单次前台银河旋转基线：p50 16.7 ms、p95 16.8 ms，0 个间隔超过 33 ms。4× CPU 节流下旋转样本 p50/p95 均约 16.7 ms；此节流不模拟低端 GPU 或移动设备。
- 页面 reload 后在 4× CPU 节流下，浏览器 Performance API 的 FirstMeaningfulPaint 相对 NavigationStart 约 174 ms、DOMContentLoaded 约 975 ms；当时未显式清除浏览器缓存，因此不作为冷缓存网络启动数据。WebGL 实际绘制成本需在目标设备另测。
- Node.js 七次生成测量：`buildStarCatalog(seed, 6200)` 中位约 16.0 ms，`buildGalaxyLayout` 中位约 29.2 ms；不是浏览器长任务或 GPU 测量。
- Phase 3 构建的初始 `app.js` 为 613,626 B，两个首屏共享 chunk 分别为 2,960 B 和 361 B。引力波、程序恒星系与 Encounter 动态模块分别为 3,576 B、6,652 B、4,114 B；浏览器确认这些模块仅在功能触发后请求。主入口旧版为 628,290 B。

## 复核与证据

- 滚轮放大两次后银河保持在视野内，缩小可以返回；在银河中选星、显式进入恒星系、返回并保留状态均已在 Edge 页面走通。
- 本轮未取得 WebGL GPU timer、真实低性能设备或手机触控的帧时间；双指手势未在桌面模拟器实际触发。没有证据证明所有设备均不会掉帧。
- 分阶段研究和实现记录在 `D:\SolarAtlasLogs\univee-remake-20261119\galaxy_visual_audit` 与 `D:\SolarAtlasLogs\univee-remake-20261119\luna_galaxy_controls`；最终集成测量在 `D:\SolarAtlasLogs\univee-remake-20261119\root-integration`。

## 2026-11-20 后台 Edge 复测

- 按 `docs/PROJECT_COMPLETION.md` 的隔离方式启动独立 Microsoft Edge headless + Playwright。离线产物从 `file://` 打开；分块版使用脚本创建的临时 localhost 只读静态服务器，本轮地址 `http://localhost:28482/`、PID 5460、根目录 `dist/`。没有连接或操作用户的前台浏览器。Playwright 从 `D:\Projects\solar-atlas\node_modules\playwright` 复用，没有下载或安装浏览器。
- 最新主路线结果 `D:\SolarAtlasLogs\univee-remake-20261120\root-integration\browser-acceptance-result.json` 记录源码哈希与 HTML/JS/CSS 构建哈希。科学文案改动后的单文件完整旅程 10 项 PASS，包含十级导航、太阳系/月球选择、火星扫描/中继、登舰/轨道、档案、战斗和 390×844 模拟触控；页面异常、控制台错误、请求失败均为 0。专项太阳系单位/程序来源标注及 POI 奖励幂等与档案 provenance 结果分别在 `science-label-acceptance-result.json`、`resource-reward-acceptance-result.json`。
- ANGLE D3D11 Intel UHD 630 无头采样：分块启动 navigation wall 约 1368 ms、DOMContentLoaded 约 1343 ms、首个 WebGL draw hook 约 1451 ms、首次交互开放约 2104 ms；单文件对应约 219、210、229、394 ms。浏览器磁盘缓存、Edge 进程顺序与 context 初始化显著影响样本，两个格式的运行不是严格同冷启动条件，不能据此断言单文件快多少。draw hook 是 JS 发出绘制调用的时间点，不代表 GPU 完成或显示器已呈现。
- 分块模块按交互后加载：程序星表模块传输约 7.4 KB、观察时长约 2.4 ms；引力波模块约 3.9 KB、观察时长约 6.7 ms。离线 HTML 内嵌模块，不产生这两条网络请求。大小为浏览器报告的该次传输统计，未测慢网条件。
- 银河拖动活动帧间隔 p95 约 16.8 ms、最大 19.3 ms；地表行走 p95 约 16.8 ms、最大 16.9 ms；样本未见 >33 ms 间隔。不同动作帧数分别为 46/48 与 79，测试只代表该工作站无头 Edge 的这段活动采样，不是帧率保证或真实手机数据。
- 另一个隔离启动探针中，context-only 的 WebGL2 `getContext` 用时约 1042 ms，context+简单 shader 路径的 context 用时约 445 ms、shader compile/link/upload/draw 约 33 ms；可见样本有很大进程/驱动初始化波动。应用路径首 draw hook 约 890 ms。探针使用单次独立进程测量，不足以把应用剩余启动长任务归因到某一层，亦不作定量性能结论。完整结构化结果为 `startup-phase-probe-result.json`。
- Sol 先前通过源码对照定位并消除了初始 `setState` 重建同一银河星表的问题。改动由 Luna 实现；无代码前后同条件的受控重复性能数据，因此仅记录已去除一次冗余构建，不报告节省时长或比例。测量主结果 `performance-d3d11-split-first-result.json`；此前 SwiftShader 仿真数据仅作模拟环境参考。

### 2026-11-20 银河视觉重做

- 用户不接受此前规则的蓝橙光带版本。GPT-6.2 Sol 直接改写 `src/scene.js`：添加固定种子的 512×512 盘面纹理，以局部云团和纹理噪声表达断续主臂/支流、尘埃消光、暖色核球和棒；降低均匀描边与外缘连续亮度，添加稀疏蓝白结点。纹理像素缓冲按 seed 缓存，重建时另建 GPU DataTexture。没有改变银河目录身份、点选索引、LOD、相机或输入逻辑。
- Terra 复核最终截图为 PASS（较前版有明显改善、达到可保留最低线）。暖核、棒、暗尘沟、局部冷蓝结点与不均匀断续臂可辨。尚存：棒端与旋臂连接偏弱，亮弧仍局部显得分离/外缘成环，盘面和蓝结点偏暗；手机提示卡遮挡部分尺度导航。报告 `D:\SolarAtlasLogs\univee-remake-20261120\terra-galaxy-final\review.md`。截图 `D:\SolarAtlasLogs\univee-remake-20261120\sol-galaxy-implementation\galaxy-desktop-1280x800.png`、`galaxy-mobile-390x844.png`。
- 最新源码 Scene SHA-256 为 `4E069734C4D45698439E9393010E9113BC4EBE2A3B9907578CD2F1CD6B0E7D23`。`verification-result.json` 16/16 静态检查/探针/两种构建通过；`browser-acceptance-result.json` 10/10 主路线通过且页面/控制台/请求异常为 0；`galaxy-input-result.json` 确认滚轮缩放、拖动改变画面，并点选 `Morrow Reach 6063` 后成功进入恒星系。
- 同一轮 ANGLE D3D11 采样：分块版 navigation 1178 ms、DOMContentLoaded 1147 ms、首 draw hook 1186 ms、交互开放 1917 ms；单文件分别约 435、421、447、676 ms。分块与单文件由不同顺序/进程采样，不可用于格式优劣对照。分块最久启动长任务 995 ms、单文件 349 ms；应用首屏的绘图/JS/驱动耗时仍未进一步归因。银河拖动活动帧 p95 16.9 ms（最大 17.3），地表行走 p95 16.8 ms（最大 17.7）；样本中均无 >33 ms 间隔。当前结构化测量 `D:\SolarAtlasLogs\univee-remake-20261120\root-integration\performance-d3d11-split-first-result.json`，前一版本采样另存为 `performance-d3d11-split-first-before-galaxy-revision2.json`。不能由这些不同顺序的样本声称性能提升或回退。
- 生成纹理 Node 探针：首次构造约 224 ms、同 seed 像素缓存约 23 ms、异 seed 约 225 ms；这是 Node 场景探针，不等于浏览器首屏或 GPU 耗时。详见 `D:\SolarAtlasLogs\univee-remake-20261120\sol-galaxy-implementation\result.md`、`scene-probe-r2.log`。

### 限制

这些结果是本地、无头浏览器、指定工作站/视口的阶段和交互采样。没有真实手机、低端 GPU、慢网、长期内存压力或线上部署证据。用户前台浏览器与窗口不受本流程影响；若需要前台真实设备体验验收，应另行明确记录其设备和交互路径。

## 2026-11-20 银河色彩、天体层次与交互参数

- 05 新视觉按观测结构提示组织：偏暖的旧星核球/棒、蓝白年轻星点、少量低饱和粉色恒星形成云、炭黑/紫灰尘带；两条强主臂连接棒端，次臂较弱且更碎，盘外稀疏星团提示恒星晕。NASA 将银河描述为棒旋结构，较老核球偏黄、旋臂包含年轻恒星和暗尘带；NGC 1300 的棒端主臂、蓝色星团、粉色造星云和尘带提供形态参照；ESA 示意还区分薄盘、厚盘、翘曲盘、棒/核球及恒星晕。[NASA Our Galaxy](https://science.nasa.gov/asset/webb/our-galaxy/)、[NASA NGC 1300](https://science.nasa.gov/asset/hubble/spiral-galaxy-ngc-1300/)、[ESA Anatomy of the Milky Way](https://www.esa.int/media/anatomy-of-the-milky-way)。以上只是生成式教学表达：星云/星团没有实测坐标和编号，也没有独立厚盘、真实翘曲或太阳位置标记；没有把多波段假彩色说成肉眼色彩。
- 05 仅在银河尺度显示默认收起的「银河显示设置」：旋臂亮度 45–150%、尘带浓度 0–170%、银核光晕 50–155%、目录星亮度 55–145%、恒星形成云 0–180%，默认皆为 100%。面板可复位并支持 Escape 关闭/焦点返回；设置只改现有 GPU uniforms 和独立云层可见性，不重建 6200 星目录/场景，也不改点选 ID 或投影索引。尘带 0% 只关闭独立尘层，底图内的基本消光仍存在。
- Luna 最新构建验收：05 五项滑杆极值均改变对应 uniform，复位均回 100%；拖动期间 scene revision 保持 3、目录点 6200。Escape 后 summary 获焦；在真实投影星点上单击显示进入按钮、进入尺度 07 后面板收起、返回 05 面板仍收起；滚轮缩放回到原倍率。390×844 上五项控件可触达且不与尺度导航/顶栏重叠。逐项结果和图像在 `D:\SolarAtlasLogs\univee-remake-20261120\galaxy-parameter-polish\luna-acceptance\galaxy-result.json` 与同目录 `latest-*.png`。每项 uniform 结果证明输入接线，不等于真实用户主观偏好。
- 同一最终构建中，桌面 1440×900 08 可读轨道保留可辨但收敛的椭圆和倾角，最大离心率 .24、倾角 15°；AU 模式八颗行星的半长轴与 `semiMajorAxisKm / AU_KM` 最大绝对误差为 0，轨道均可见。金星 zoom 12 的画框未裁切，未与目录面板相交；页面/console 错误 0。结果在 `luna-acceptance\solar-design-result.json`，截图 `latest-desktop-08-readable.png`、`latest-desktop-08-au.png`、`latest-desktop-venus-zoom12.png`。
- 最新源哈希见 `D:\SolarAtlasLogs\univee-remake-20261120\lighting-polish\sol-integration-verification-result.json`。`sol-integration-verification.ps1` 9 项通过（语法、银河布局、程序目录、远征档案、遭遇与 Web/HTML 构建）；离线 HTML 717371 bytes、无外部资源。运行时使用独立 Edge headless / Playwright 与只读预览 PID 34620、端口 21310；本地构建/验收，未发布。新增云层与星团的持续帧成本未单独测量；也未在真实手机/低端 GPU 上验证。
# 2026-11-20 银河系静态贴图感修正：差速运动

- 根因：银河 05 原空闲帧主要只对少数目录星做弱亮度闪烁（幅度 .19）；旋臂、棒、星云、尘带、晕星团位置固定，因此整体读作静态贴图。修正后目录星、棒/旋臂、气尘、造星云和晕星团共用银河时钟但各有半径/相位速度；不是全盘僵硬同速旋转。界面说明其为“生成恒星样本与加速运动示意”，不代表真实银河动力学。
- 绘制与目录星拾取/选中使用相同漂移函数和时钟；星表 ID、原始坐标、五项显示控制及太阳系轨道数据保留。Escape 暂停、页面隐藏和系统减少动态时冻结动画；恢复不追赶隐藏期间的时钟。数学推导及科学边界见 `D:\SolarAtlasLogs\univee-remake-20261120\galaxy-parameter-polish\sol-implementation.md`。
- 集成验证 9/9 PASS，含语法、四项既有探针、Web 和独立 HTML 构建。构建文件 `dist\atlas-drift.html` SHA-256 `BDDCFFF4A60D1DDD9B84FC6885B5C9E9FA8E7138E18FF32BE3E150E7E1EA0B38`；结构化结果 `D:\SolarAtlasLogs\univee-remake-20261120\lighting-polish\sol-integration-verification-result.json`。
- 独立 Edge headless 实测页面标题正确、HTTP 200，页面/控制台错误均为 0。2.8 秒采样的银河时钟实际增加 2.9992 秒、银河绘制计数增加 49；同一外盘样本按当前帧投影移动约 95.46 CSS px，内盘样本约 0.40 px，差速效果可见。Escape 暂停时钟增量为 0，解除后继续推进。两帧及暂停/恢复截图、脚本和 JSON 在 `D:\SolarAtlasLogs\univee-remake-20261120\galaxy-parameter-polish\motion-acceptance\`。
- 验收脚本随后因 Playwright 对折叠设置面板中隐藏的“恢复默认”按钮执行可见性点击而超时；移动星点拾取与 reduced-motion 独立上下文段未运行。故这两项仍未验证，不能把脚本定位超时当成产品行为失败。外盘像素位移是用当前目录坐标/动态公式投影计算，并由相隔截图交叉确认，不是逐像素差分或物理精度测量。没有 GPU 性能、低端设备或真实手机结论。
