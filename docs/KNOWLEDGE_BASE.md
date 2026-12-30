# ATLAS DRIFT 项目知识库

新会话读取 [执行约定](../AGENTS.md) 和 [当前状态索引](PROJECT_COMPLETION.md#当前状态索引)，按下表搜索所需符号，专项 Skill 把数值和细节放在 references。建筑设计的当前总览见 [ELYSANTHEM 水晶庭院建筑设计更新](FUTURE_COURTYARD_DESIGN.md)。本次会话的合并边界和日志遗留见 [会话交接记录](SESSION_HANDOFF_20261224.md)。

### 2026-12-31 四颗伽利略卫星展厅和近轨对照

- 扩散外沿出现封闭白圈或缩远退回短直海星时，先去掉前缘描亮，改用随距离上升的碎斑阈值让外沿断开为不规则孤斑；远端射纹应在球面切平面上施加低频旋转弧弯并按距离拆碎为沿路径分布的斑块，同时在缩远档平滑替换粗底图射纹。见[木卫三碎斑外沿与弯曲射纹](GANYMEDE_GALLERY.md#射纹坑的碎斑外沿与远端弯曲射纹)。
- 木卫三射纹跨过旧坑仍成直线时，用原始起伏图的来向高差和横坡调节沉积。若沿坑缘出现细亮弧，检查是否误用近景法线。极近档亮冰只在已有断口补细节。见[地形对放射带的影响与亮冰断面](GANYMEDE_GALLERY.md#地形对放射带的影响与亮冰断面)。

- 木卫三放射带细纹并排拉直时，检查 `rayEjecta` 的细束是否沿距离独立错开。日照坑底发白而掠光清楚时，检查 `craterFloor` 中反照率与坡度是否互相压低。用模型底色、日照、左右掠光比对同一位置。见[放射细纹和坑底日照](GANYMEDE_GALLERY.md#放射细纹和坑底日照)。

- 木卫三近看有成排短纹时，查 `sulcusBeds` 内是否仍有等距分条。碎冰过密查 `craterFloor` 里粗细层共用的破裂程度。坑缘过黑查 `rayProfile` 和局部坡度，放射带成块或成直线查 `rayEjecta`。见[短脊、碎冰与撞击放射带](GANYMEDE_GALLERY.md#短脊碎冰与撞击放射带)与[坑缘实拍](../evidence/galilean-gallery/ganymede-fragments-rays.jpg)。
- 木卫三冰脊整片同向时，检查 `sulcusBeds` 的局部错移及各层坡向。普通坑由 `impactWalls` 处理，五个射纹坑会覆盖早期撞击，要在覆盖之后独立叠加 `craterFloor`。见[冰脊走向和坑底碎冰](GANYMEDE_GALLERY.md#冰脊走向和坑底碎冰)与[坑底对照](../evidence/galilean-gallery/ganymede-relief-floors.jpg)。
- 木卫三近看亮纹消失，掠光出现黑白方块时，先查图集坡度在近景的采样，再查 `sulcusBeds` 的可见尺度和撞击遮罩。展厅与主图谱近轨共用球体，进近材质另测。见[冰脊与浅槽的近景](GANYMEDE_GALLERY.md#冰脊与浅槽的近景)和[同机位对比](../evidence/galilean-gallery/ganymede-grooves-side.jpg)。
- 迁移木卫二近景经验时先查[症状与复用方法](CELESTIAL_MODELING_STANDARD.md#木卫二近景经验的复用)。共用的 `galleryCloseNormal` 负责坡向与陡坡限幅，`--surface-limit` 负责同机位检查。木卫一近看熔岩像亮线、硫霜无层次时，沿原有流带生成冷却岩壳，热光单独检查。见[木卫一实拍与实现](GALILEAN_GALLERY.md#木卫一的熔岩与硫霜)。本轮仅更新展厅材质。
- 木卫二推到底后，背面和西侧局部层纹过淡。将冰板上的宽浅层纹与霜粒高度分开，沿板块方向生成连续起伏，方向不可靠处使用局部切平面。用 `--gpu --ice-limit` 检查三地日照、左右掠光、底色和滚轮上限。见[木卫二的最近档层纹](GALILEAN_GALLERY.md#木卫二的最近档层纹)。
- 木卫二冰缘在极近掠光下起黑白颗粒，按霜粒尺度独立调低表面起伏，保留板内层纹和缝旁碎冰。最近档发灰时检查像素面积下限。用 `--gpu --ice-grazing` 复拍三地左右光和日照对照，见[木卫二的极近掠光](GALILEAN_GALLERY.md#木卫二的极近掠光)。
- 木卫二放大后冰板只剩大面积渐变，偏移采样还会在掠光下产生重影。展厅用连续高度插值、随板块朝向变化的层理和缝间碎冰补足近景。复拍用 `--gpu --ice-close` 从地标滚轮推近，再重置和重复定位。见[木卫二的近景冰层](GALILEAN_GALLERY.md#木卫二的近景冰层)。

- 木卫二大冰板的长直边源于切割平面。生成阶段让相邻冰板沿同一条折线分开，再各自形成少量崩口。`tools/check-inner-galilean-gallery.mjs` 检查高度起伏生效前的覆盖轮廓。调整时保留冰板位置，重点看东侧下方共边和西侧掠光。见[木卫二的大冰板断口](GALILEAN_GALLERY.md#木卫二的大冰板断口)。

- 木卫二冰板即使随机偏移，仍会因每格一块而成排。`src/gallery/europa-rafts.js` 改为局部不等分裂，保留相邻断口，再按区域移位、倾斜和二次破碎。掠光下的断续黑点来自板块交叠处的高差，对高度单独做邻域平滑。再调整时同时检查三处日照、底色和两侧掠光。见[实现和同机位原图](GALILEAN_GALLERY.md#木卫二的碎冰排列)。本次仅调整展厅。

- 木卫二原先把五组深沟贯穿碎冰，交点叠加变黑。`europaIceTrace` 让显著坡面分段出现，保留浅色残痕。主图谱近轨 `europa-globe.mjs` 独立计算冰脊的起伏和覆盖关系。修正前后使用同一 GTX 1060 和相机实拍，西侧旧沟线上最长连续高反差段由 511 行减到 4 行。见[冰痕对照及取样口径](GALILEAN_GALLERY.md#木卫二的长沟与冰痕)。

- [展厅入口、实拍与复测方法](GALILEAN_GALLERY.md)记录四个 `sol-*` 展项。`src/gallery/galilean-view.js` 管理地标、相机和四档显示。木卫一、二在展厅使用专门的材质分支，木卫三、四复用主图谱球体。两条路径的截图和验收范围需分开记录。
- 木卫一流带末端像墨线，木卫二破碎冰面缺少层次。按局部沉积调整流带边缘，按冰板朝向和冰缝两侧分配明暗。木卫三、四用同一批程序坑位的空间索引补算近景坡向。木卫三修正经度接缝和射纹像素块，木卫四打断连续亮环和过于整齐的内壁台阶。参数、加载与释放详见[木卫三](GANYMEDE_GALLERY.md)和[木卫四](CALLISTO_GALLERY.md)。
- 仅在图集绑定且展厅实际渲染后开放壁纸和地标。关闭后检查画布提交次数，切换天体时检查光照重置和程序预览恢复。验证脚本统一为 `tools/test-gallery-galilean-browser.mjs`。程序地貌不提供实测高程或测温结果。

### 2026-12-29 木卫四瓦尔哈拉程序展厅

- `src/gallery/solar-worlds.js` 新增 `sol-callisto` 展项，全球、瓦尔哈拉亮心、环脊和对侧坑群四个机位支持日照、左右掠光和模型底色。展厅和原生近轨共用 `callistoValhalla` 参数。Galileo / Voyager 图像只作形态参照；没有载入全球测绘图或 DEM，盆地、颜色、起伏和约 2,900 个坑均为固定参数程序生成。
- `node tools/check-callisto-gallery.mjs` 从实际三角网格向四机位中心发射射线，最大方向误差 `2.12e-15` 弧度；图集 2048×1024 RGBA8，SHA-256 `5192bb33d6e1d62f8aa4b788cb59a15488ec458c754745aac4a07c128ba3bdd0`。`node tools/check-galilean-observation.mjs` 也通过。
- 隔离 Edge / SwiftShader 的 1440×1000 窗口实测机位、模式、拖动、缩放、重置、切换重进和关闭，桌面截图有效画面为 1399×860。程序图集实绘后生成正式海报。浏览器错误、console error 和失败请求为 0。十张原生全视口截图与 `browser-result.json` 在 `evidence/callisto-gallery/`。这只证明当次本机渲染，不代表实体 GPU、测量高程或地貌真实度。

### 2026-12-29 月球全景、引导近轨与地表接续

- `src/scene/moon-flight-atlas.generated.js` 从随包 LROC WAC 和 LOLA 栅格生成 256×128 RG8。主月球、引导近轨、下降穹幕及返航共用同一灰度与大尺度坡度；每赤道格约 42.64 km，高程量化误差不超过 40 m。细坑、月壤与落区之外地形不是本图集的实测几何。
- `src/scene/moon-flight-frame.js` 保留月固位置和观测方向，近轨/进近切换、离开、返航和图谱直接切入均按航迹弧长推进。局部着陆穹幕复用 `landingRelief`，不改动地面顶点、法线、颜色或索引；非引导预览保持 V43 工作线程。
- `node tools/check-moon-flight-atlas.py`、`node tools/check-moon-flight-continuity.mjs`、`check-lunar-orbit-guide`、`check-lunar-impact`、`check-earth-moon-flight` 和 `check-grand-orbit` 通过。CPU 方向映射最大误差小于 `7.3e-16`，2521 帧最大角步长 `0.54233°`，36,481 个网格点高程编码差不超过 `0.125 m`。这不等于屏幕逐像素无缝。
- 同路线主集成 Edge / SwiftShader 实测覆盖近轨、91.4 km 下降悬停、地面、起飞和返近轨，浏览器运行时错误 0。并排图与结构化结果在 `evidence/moon-flight-continuity/`，全分辨率最终截图位于主会话 `.cache/moon-flight-continuity-final-20261229/`，改前截图位于 `.cache/moon-flight-continuity-baseline-20261229/`。补齐旧 VM 夹具后，`check-lunar-link` 的 30 / 60 / 120 Hz 月球地表往返通过；实体 GPU 尚未复验。详细数据、来源、尺度与限制见[月球飞行连续性记录](MOON_FLIGHT_CONTINUITY.md)。

### 2026-12-29 木卫二与木卫三近轨极区法线

- `src/celestial-observers/sol-moons/europa-globe.mjs` 取消与主纹理经纬无关的固定极区采样，局部坡度沿与冰面一致的 `uv` 求值，并在最后一个纬向纹素淡出经度歧义。`tools/check-europa-polar-normal.mjs` 用模块实际图集做 168 个 CPU 样点和 17 对对称样本，坡度误差最大 `4.34e-17`，单位向量误差最大 `2.22e-16`，接缝差 `8.72e-8`，极区过渡差 `3.26e-6`；非极区与旧法差小于 `1e-12`。
- `src/celestial-observers/sol-moons/ganymede-globe.mjs` 将极区坡度改为沿当前贴图坐标读取，并消除极点附近东西切线的退化。`tools/check-ganymede-polar-normal.mjs` 检查 1536×768 图集的 188 个样点和 48 对极区样本，坡度误差最大 `9.55e-15`，单位向量误差最大 `2.22e-16`，非极区差 `2.24e-16`，接缝差 `1.225e-6`，极区过渡差 `7.13e-6`。图集为程序表现，不代表全球测量高程。
- `node build.mjs` 后用独立 Edge / SwiftShader 实际从木星目录分别进入木卫二和木卫三近轨，1440×900 各捕获一张全视口截图；两次入口均到达对应天体，页面异常、console error 和请求失败为 0。截图与结果 JSON 在候选工作树 `evidence/main-galilean-browser/`。这是主图谱集成与当次渲染证据，不是实体 GPU 或逐帧无闪烁验收。

### 2026-12-29 土星两极与环影投影

- `src/gallery/solar-worlds.js` 保留土星北极六次谐波，把南极替换为圆形极冠渐变，避免 `abs(latitude)` 将北极六边形复制到南极。环影在压扁球面的世界空间偏移中先按赤道半径归一，再与倾斜环盘求交。
- `node tools/check-gallery-saturn.mjs` 取得正式展厅工厂，检查 48 条 D/C/B/Cassini/A/F/Encke/Keeler 投影，跨 0.4、1、3 倍父缩放、相反入射方向与分点。最大 CPU 计算误差 `8.8e-11 km`；旧球面归一法在同一有限样本中最大偏差约 `1953.71 km`，不代表真实成像定位精度。源着色器检查同时覆盖北极六重周期、南极圆形蒙版、两极点和赤道。
- 当前集成展厅构建在隔离 Edge（SwiftShader）里完成土星进入、两次上下拖动、太阳光预设、重置，5 张原生全视口截图，页面异常与 console error 为 0。证据在候选工作树 `evidence/saturn-browser/`。现有 520 个碎冰实例仍由 LOD 管理；当前展厅工厂未提供相机位置，本轮不宣称远景截图中已显示粒子，也未刷新土星海报。

### 2026-12-29 水星实测材质就绪与展厅回退

- `src/scene/mercury-natural-surface.js` 为每个水星实例提供 pending、measured、fallback 状态。两张 MESSENGER PDS 纹理分帧上传，只在两者就绪后原子切换；上传错误、失败或超时清理当前实例的暂存纹理，迟到任务不能覆盖状态。共享解码不受单实例超时影响。
- `src/gallery/gallery.js` 在隐藏加载遮罩前等水星纹理就绪，显示实测数据与程序光照的分工；回退路径明确标成程序地貌。测绘纹理未就绪时不允许导出壁纸。海报捕获先固定机位，再等到 measured 并实绘；失败时保留旧海报并恢复展台。
- `node tools/check-mercury-natural-stage.mjs` 通过：5 个正例、33 个反例，上传回退、超时隔离、取消清理均有覆盖。`node tools/build-gallery.mjs` 生成 19 模型、12 展品、166 观测项、132 个可预览天体。隔离 Edge 首访和关闭重进实测态、壁纸按钮与错误数通过；定向让两份水星 PDS 分包返回 503 后，程序回退标签、说明和重进也通过，意外错误为 0。仅本地展厅构建，未线上发布。
- 依条件构建的水星海报已重新捕获 1/1，完成路径只接受 measured。实测与程序回退浏览器原图、结构化结果和旧海报并排图位于候选工作树 `evidence/mercury-browser/`、`evidence/mercury-browser-fallback/` 和 `evidence/mercury-poster-comparison.png`。PDS DEM 与灰度影像的来源、采样范围和真实/程序边界见[水星实测展厅](MERCURY_NATURAL_STAGE.md)；共通规范的水星锚点已加入[天体建模标准](CELESTIAL_MODELING_STANDARD.md#太阳系展厅的观测锚点与程序补全)。

### 2026-12-29 月球、木卫一与木卫二展厅重做

- 按[天体建模规范](CELESTIAL_MODELING_STANDARD.md#太阳系展厅的观测锚点与程序补全)重新分清观测底图、命名地标、程序高度和展示光照。月球展厅沿用随包 LROC WAC 色图及 LOLA 派生高程，近景射纹和坑壁过滤随像素覆盖变化。固定 1440×1000 机位下，右下亮纹中心 RGB 中位数为 (226, 236, 227)，参考为 (227, 236, 225)。南部边缘取样 P99 从改前 78.38 降到 42.41，参考为 40.00，仍有少量高频边缘残差。
- `src/scene/photoreal-solid-surface.js` 的 V43 程序月面与独立 `tools/moon-lab/` 对照页保留为单独版本链。Moon Lab 输出记录源修订 `07ab2ba8d792`，A 是 V43 程序原版，B 是同色图校准并保留程序位移，C 是展厅 LROC 色图与 LOLA 高程。隔离 Edge、GTX 1060 / D3D11 下三联和 A/B/C 单月视图均加载，控制台错误为 0。实拍在 `D:/CodexData/.codex/visualizations/2026/12/27/01a2b6df-d62f-7ce2-8af1-4ba01e3e3b46/gallery-standard-redev-20261229/moon-lab-v43/`。
- 木卫一 `ioNaturalSurface` 更新为固定种子的自然硫沉积和不对称熔岩流带，热光与太阳反射分别输出。木卫二展厅调用新的 `europaGallerySurface`，由同一连续高度场生成断层、混沌冰区与法线，并以像素覆盖过滤近景。主场景仍使用旧 `europaSurface`，没有宣称两颗卫星有全球测量 DEM。
- 修复展厅月球缩放半径下限和自定义焦距随视口重排。主构建、展厅构建、Moon Lab V43 构建、Io 近轨阶段检查和卫星专项检查均通过。隔离 Edge 全量覆盖月球、木卫一、木卫二和阿拉基斯的桌面/触控模拟，8/8 通过，72 张截图，控制台错误 0；整圈旋转为 −359.889° 到 −359.956°。回归 JSON 与截图见 `D:/CodexData/.codex/visualizations/2026/12/27/01a2b6df-d62f-7ce2-8af1-4ba01e3e3b46/gallery-standard-redev-20261229/ship-regression/`。触控是 Edge 模拟，没有实体手机结论。
- 本轮只重新实现展厅卫星与其镜头/分类接线，没有改火星近轨和地表入口。Io/Europa 高度细节均为程序补全，不能作为真实高程测量。

### 2026-12-29 火星近轨、地表接线与低空材质复验

- 旧状态文字曾说飞行近轨保留程序球体，和 2026-12-28 已合入的实现冲突。当前 [火星飞行接线](MARTIAN_SURFACE_SKY.md#测绘地表数据接入进近和地表)用同一 Viking 全球色图与 MOLA 高程覆盖近轨、再入穹幕和停机坪地面材质，并在引导下降走廊加载四张 Viking 原始采样分幅。地图与基地的局部切线映射同向，分幅边缘淡回全球底图。
- `src/scene/mars-flight-maps.js` 在场景渲染中请求色图、高程和四幅图，分别在约 720 ms 内淡入；主构建用 SHA-256 命名资源，离线构建内嵌相同输入。入口与落地材质从同一 `marsUV` 变换取样。MOLA 用于可视地貌、坡度和地表颜色，地面碰撞与光穹基地、道路仍是原有游戏几何。四幅细节只覆盖预定下降走廊。
- 当前 `node build.mjs` 构建后，在隔离 Edge / GTX 1060 / D3D11 复测近轨、进入 300 km 下降、气动段、尘霭、反推、垂直着陆、步行、舱门、升空和返回近轨。首个交互检查在 11.2 s 仍读到后备图层，实测色图/高程及四幅在 17.0 s 检测为 `viking-mola-4`。全程记录 23 张截图，7 个轨道资源请求均为 HTTP 200，页面错误 0。结果见 `D:/CodexData/.codex/visualizations/2026/12/27/01a2b6df-d62f-7ce2-8af1-4ba01e3e3b46/mars-continue-20261229/v5/data.json`。
- `node tools/check-gallery-mars.mjs` 对比全部 16,588,800 个高程值和 4,147,200 个均值，`node tools/check-mars-entry.mjs` 检查 4,801 个航迹采样点，主构建均通过。按固定航迹观察了 194.8 km、98.3 km、16 km、7.8 km、822 m、111 m 与地面。截图能证明入口、视角及地理图层连续保持，不构成逐帧像素无缝证明。高空尘霾会压低近景纹理，着陆点地形仍含游戏化结构。
- 低空实拍显示停机坪周围风蚀噪声出现过于均匀的长条。`src/scene/mars-flight-soil.js` 将条纹频率比由 5.83 降至 3，并降低周期波峰的频率和暗沟对比。当前主 bundle SHA-256 为 `3560c9d593711ac78191aa851aaab1d82bbf69bcc06a1701827aa22989ac76ac`，浏览器目录中的同名构建哈希逐字节一致。复拍 254 m 和 110 m 视角，方向性风蚀仍可见，重复条带减弱。两组镜头由自动航迹逐帧捕获，姿态和高度有小幅差异，不作同像素差值结论。最终航程数据和对照图见 `D:/CodexData/.codex/visualizations/2026/12/27/01a2b6df-d62f-7ce2-8af1-4ba01e3e3b46/mars-continue-20261229/v7/`。
- 改完后重新运行 `check-gallery-mars.mjs`、`check-mars-entry.mjs`、模块语法检查与 `git diff --check`，全部通过。构建后的同一页面继续通过近轨到返轨全流程，23 张截图、7 个资源请求 HTTP 200、页面错误 0。
- `check-mars-ecosphere.mjs` 的 CPU 边界测试退出码为 0 并报 PASS，但独立角色加载器另打印 `ClaudeCode.glb` 相对 URL 解析警告；该警告与火星栅格及航迹测试无关，不计作无警告通过。

### 2026-12-28 17:53 星核舱界面、星图跃迁与展厅三体交互

- 旧入口把跃迁收进场景菜单，到达运镜又隐藏整条导航。星图和顶栏现在共用原有跃迁动作，到达时保留单个入口，弹层高于观测提示，退出键先关闭导航。实测银河系 → 太阳系 → 土星近轨 → 再次选目的地，见 `warp6/result.json`。
- 四个入口都安装 `src/ui/hud-preference.js`，由它提供星核舱色板。主游戏的 `src/ui/star-core.css` 和三个子入口的样式表分别处理控制台和操作反馈。仅在主游戏添加「透明操作键」，偏好键为 `atlas.screenKeys.v1`。指针单独计数，与键盘输入合并，松开、取消、失焦、切场景及打开弹窗时释放。见 `pad6/results.json`、`other-ui/result.json` 和 `other-ui/resultexplore.json`。
- 9a97a645 和 730bbed7 的通用地形弱化了木卫一的硫霜、火山口和欧罗巴的断层。展厅重接 `ioNaturalSurface` 和 `europaSurface`，地标与纹理为参考观测的程序模拟。阿拉基斯保留虚构沙海峡谷和尘环。三者按球体半径限制最近距离，按完整构图限制最远距离，横竖屏重算取景，清除拖动惯性并阻止画布甩动吞掉紧接的触控点击。
- 复测时使用 `node tools/test-gallery-orbits.cjs <D盘独立输出目录>`，默认本地端口 4320，可通过 `GALLERY_PORT`、`PLAYWRIGHT_PATH` 指定服务和现有 Playwright。隔离 Edge 在渲染时读取实际相机，六组累计旋转绝对值 359.89°–359.93°，重置后最大漂移为 3.97 × 10⁻¹⁵，低于 10⁻⁵ 阈值。见 `orbitFinal/result.json` 和 54 张全视口截图。
- 本地证据目录 `D:/SolarAtlasLogs/drift-traveller-01a2b1e6/gallery-three-20261228-1654/`。`实测截图.html` 汇总对比与原图。分块版、离线主程序及三个子入口均已本地构建。旧版跃迁光波恒亮断言已按 5c5694cf 的实际衰减曲线更新，见 `checks.json`、`warp-signatures2.log`。未做实体手机、整套发布门禁或线上部署。

### 2026-12-28 木卫一与冰壳天体复用回归

木卫一展厅 `/gallery/#observer=sol-io` 已接入 `createPhotorealSolidWorld` 的 `io-sulfur-volcanic` 原型。固定种子为 `0x10B0A441`，使用 768 × 384 高度场，保留硫磺火山、暗熔岩和无大气设定，增加多层高度、火山地标、撞击细节和近景微地形。原入口和木卫一朝向继续保留。

当前构建在隔离 Edge 中重新生成阿拉基斯、欧罗巴和木卫一海报，三个入口均通过。生成耗时约 8.6 秒、29.4 秒和 17.5 秒，控制台错误数为 0。证据文件为 `assets/observer-posters/world-arr-desert.webp`、`sol-europa.webp` 和 `sol-io.webp`。静态海报证明首帧与构图，尚未覆盖完整旋转、缩放和触屏流程。

源文件语法、模块导入和 `node tools/build-gallery.mjs` 已通过。浏览器扩展拒绝本地页面观察权限，本轮没有完成海报与完整交互复验。

### 2026-12-28 万象资产跨天体复用

本轮把火星程序地貌的固定种子、连续球面高度场、同源法线、分层细节和离线对照流程写入[天体建模规范](CELESTIAL_MODELING_STANDARD.md#10-跨天体复用)。展厅中质量较低的原创干旱天体优先复用成熟的固态星球引擎，保留原有环、轨道方向和入口。

阿拉基斯展项 `/gallery/#observer=world-arr-desert` 已接入 `createPhotorealSolidWorld` 的 `arid-canyon` 原型。固定种子为 `0xA77A1515`，加入连续峡谷、撞击坑、喷出物、微地形和按屏幕像素淡入的近景细节。双向尘环、暖色大气和原观察入口继续保留。该天体属于科幻演绎，程序地貌用于提升结构层次和可重复性，不代表真实测绘。

本轮已完成源文件语法检查。展厅完整构建和隔离浏览器的阿拉基斯截图复验仍需在下一步运行，当前没有把视觉结果写成已验收结论。

### 2026-12-28 万象资产展厅的火星

**纯程序地貌第二版**　[模型与复验方法](../tools/mars-lab/README.md)。旧版小坑多靠法线，峡谷由几条平滑色带构成，极区经线收敛时会选到过低的纹理细节。新版由 `terrain.mjs` 根据固定种子、地标参数和断层折线生成 4096×2048 高度与明度，火山裙、断层峡谷、极地冰槽和 47,797 个背景撞击坑进入同一地形场。按球面覆盖面积限制极地采样，保留独立微地形和可调放射纹。程序地形用资料和参考画面校准参数，不能用于真实海拔测量。

单文件 `Mars-Pure.html`（`6670cc957158`）只含生成数据，`Mars-Lab.html`（`7aa622c5cef8`）另含观测数据。复算对比 8,388,608 格全部相同。Edge、GTX 1060，纯程序页首次绘制提交 3.96 秒，实际切换到水手谷 4.74 秒。对照页实际切换到 C 4.98 秒，三联完整绘制 12.34 秒。两页同机位中心 282,677 像素逐像素一致。右斜光全球图纯程序对 C 的 RGB 平均绝对差从 20.296 降至 12.657，Viking 校色版从 2.619 升至 2.830。北极近景仍有 37.65，螺旋槽的局部形状仍依赖推演。53 张截图含桌面与 412×892 触屏模拟，证据见 `D:/SolarAtlasLogs/drift-traveller-01a2b1e6/mars-lab-pure-v2/` 内的 `verified.json`、`metrics.json`、`measure.log`、`solo/` 与 `proof/`。本次仅更新实验页，未改展厅和飞行入口，未测实体手机或发布。

**独立火星地貌对照室**　[构建、数据来源与复验](../tools/mars-lab/README.md)。实验页原先把高程预览图当成可测量数据，且直接用字符串替换内嵌脚本，压缩代码中的替换符会破坏着色器。现在用函数插入脚本并回读解析，核对 Viking 八幅方向，按东经 0° 起算，逐点校验 MOLA 全部 16,588,800 个高程值。A 使用项目原版。B 的程序地形可独立显示、用 Viking 校色或换成实测地形叠加模拟撞击。C 使用 Viking 与 MOLA。MRO HiRISE 的 ESP_018352_1805 仅供区域形态对比。模拟坑刻意放大，近场按方向聚束，远处以断续沉积、次生坑和熔岩脊线打破规则放射。

本地单文件 `1fd16b7b409b`，Edge、GTX 1060、1500×940，另测 412×892 触控模拟。B/C 首次提交绘制 5.78 秒，实际点击切到 C 用时距导航 6.01 秒，A 编译后三联绘制 12.52 秒。右斜光下原版、纯程序和 Viking 校色相对 C 的圆盘 RGB 平均绝对差分别为 37.351、20.296 和 2.619。后两者的差异体现色图贡献。B 使用同一实测底图且撞击强度归零，与 C 比较区逐像素一致。证据见 `D:/SolarAtlasLogs/drift-traveller-01a2b1e6/mars-lab/proof/` 中的 31 张页面截图、`result.json`、`measure.log`。高倍程序细节仍有推演成分，未验收实体手机或在线发布。

**实测影像与程序近景**　[功能、数据与复验说明](GALLERY_MARS.md)。旧展厅使用 4096 宽的底图，放大后坑缘和支沟模糊。新版按需读取原图密度的 Viking 亮度分幅，用 MOLA 坡度控制岩面、风纹和层理。首轮近景在陡坡上出现方格，改用连续噪声场的解析梯度，分幅交界处淡入同一底图。最大四块分幅，极高纬与分幅失败时回到底图。切到「实测基准」可随时关闭增强。

本机 Edge、GTX 1060 复验 1440 × 1000 与 412 × 892。主工作区入口 `cb56b892d828`，独立整合版 `8b6f5430c349`。全局远景、原色图、高程图和盖尔坑基准与接入前逐像素相同。两版 16 张实拍分别见 `D:/SolarAtlasLogs/gallery-mars-close-01a2b6df/` 下的 `v3-proof.json` 和 `release-proof.json`。另测损坏分幅回退、恢复、加载时退出和刷新。32 幅数据的源图抽检见 `tile-verification.json`。尚未验证实体手机、飞行模式或在线部署。

展厅以前与飞行近轨共用程序火星，下载 Viking 和 MOLA 数据后，只有火星地貌对照室 C 在用。现在 `/gallery/#observer=sol-mars` 独立加载[实测地表](../src/gallery/mars.js)。构建校验并复制 Viking MDIM 4096×2048 全球拼图与 MOLA 5760×2880 高程，进入火星才请求。飞行、主图谱和对照室各自的入口保持原样。HiRISE 为局部影像，模拟撞击、程序地形和多图对照保留在对照室。

两张图从东经 0° 向东排列，球面 UV 偏移四分之一圈。用 MOLA 米制高度做顶点起伏，按窗口像素覆盖范围估算法线，坡度光影经增强，薄霾与光照为模拟。地标跳转后画面中心按参考球定位，读数表示所在网格高程。纹理上限不足 5760 时对 2×2 网格求均值并标注。水手谷预设按画幅调整倍率，避免窄屏截断两端。高倍放大受全球栅格分辨率限制。

本地运行 `node tools/check-gallery-mars.mjs`，从解码结果还原原始 PDS 文件并核对 SHA-256，检查全部 16,588,800 点及 4,147,200 个降采样均值。运行 `node tools/build-gallery.mjs`，展厅入口 `63a6d9b116e1`，166 个观测项目，跳过无关的 `assets/solar/asteroid-pack.glb`。隔离 Edge、GTX 1060、1440×1000 与 412×892 窗口实测七个地标视角、三种图层、三档光照、转动、缩放、导出、退出重进、切换月球、取消加载与损坏资源恢复。七个预设读数与原始栅格一致，重置、刷新、重新进入和错误恢复后的默认截图一致，月球截图与接入前相同。[实拍对比](D:/SolarAtlasLogs/gallery-mars-01a2b6df-integration/Mars-comparison.html)及同目录 `verify-proof.json`、`recovery-proof.json`、`verify-images.log` 提供证据。仅本地展厅，未发布。

### 2026-12-27 地球云层、角色入口与轨道首访

- [云层组件库](CLOUD_COMPONENTS.md) 提供接口、层高、调试入口与回归步骤。地球轨道和下降原先使用不同云图，轨道风偏移又把米当成公里。现在使用同一个天气场和时钟，轨道先显示两层，局部云体准备好后叠加。动态分辨率只控制采样过滤，远处云团的可见面积使用输出画面的角宽。
- 从「场景」选择「云层组件库 · 地球」，可单看四层、调浓度、切换飞行起点。触屏从左上角行星按钮打开场景菜单。地表从右上角「角色」切换模型与跟拍角度。特写和移动共用同一个地表输入模式，避免第一步触发释放摇杆。
- 本机 Edge、GTX 1060、1280×720，网页包 `2d97877acb06ab`，单文件 `79d060aabbb378`。连续下降必须先确认 `EarthBanks` 可见。单文件本轮从测试开始至 DOM 加载 5.32 秒，32 公里高度读数 10.93 秒，近云就绪 35.05 秒。高度读数不用于判定首帧或交互开放。真实按住 Z 从 32 降到 5.8 公里共采集 583 帧，12 至 6 公里有 237 帧，最大采样间隔 166.7 毫秒，相邻区域平均亮度最大变化 0.593。远处小云仍有重复感，不能据此认定所有设备无闪烁。
- 本机预览实测四层单看、切视角保留配比、退出复原、菜单重开，触屏模拟实测 Gemini 切换、侧面移动 7.78 米、自由跟拍、横屏正面和切回 Claude。完整飞行覆盖地球、月球、火星、地球、环形飞船着陆和再次起飞。轨道飞行采样 2495 帧，月球初访有 483 和 816 毫秒两段间隔，后者与程序信息读取重合。分帧准备和共用微陨坑计算仍未消除驱动等待。
- 证据位于 `D:/SolarAtlasLogs/drift-traveller-01a2b1e6/cloud-lib-v37/nimbus-g/`，查看 `integration.json`、`descent/flight.json` 与三个浏览器场景的 `result.json`。本机预览使用工作区月球材质和本机专用 Gemini 资源。提交保留开发分支月面基线，公开构建省略本机模型。本轮没有发布。

### 2026-12-27 万象资产展厅的月球

**独立程序月面对照页**　[构建和复验说明](../tools/moon-lab/README.md)。早期程序版亮面偏白、放射纹笔直，缩远后部分坑壁仍像亮环。实验页用相同投影、光向、曝光和转动姿态比较 A（V43）、B（沿用 V43 两张程序纹理，另算位移、坡度、侵蚀和抛射）与 C（本机展厅的 LROC 和 LOLA 实现）。B 不读取 C 的观测贴图。背面杰克逊坑采用[地名录的坐标和直径](https://planetarynames.wr.usgs.gov/Feature/2781)，剖面和放射纹由程序推演。A 为减少编译展开合并了同一组着色计算，和实时烘焙原版正面截图的 RGB 平均绝对差为 0.00139。

离线文件 SHA-256 前缀 `23c4122d47e5`。隔离 Edge、GTX 1060、1500×940，取三联各栏中心半径 215 像素，对照 C 计算 8 位 RGB 平均绝对差。正面右侧斜光矿物增强 A 为 36.31，B 为 13.79。背面正面日照自然色 A 为 41.76，B 为 18.14。杰克逊坑三倍近景的 B 为 21.99，细小坑缘和实际坑位仍有差异。数值仅比较显示效果。三栏复位后区域逐像素一致。首次导航到 DOM 载入 1.61 秒，实际点开单月 C 并取得画面 2.68 秒，首次留存完整三联 17.95 秒，原版着色器编译仍慢。三联、滑动比对、六处定位、缩放、自转、导图及 412×892 触控模拟已测。证据位于 `D:/SolarAtlasLogs/drift-traveller-01a2b1e6/moon-lab/v8/` 的 `result.json`、`measure.json` 和截图。只验证独立页面，未接入主游戏或发布。

**第三轮性能与细节复验**　新页面保留 V43 A 的像素输出，新增 `tools/moon-lab/baseline.js`。它只在 V43 锚点和调用数量一致时把放射纹、微坑和掠射阴影改为受 uniform 上限控制的循环。隔离 Edge、GTX 1060、1500×940 冷启动记录中，C 首次可见 2.70 秒，B 首次可见 4.42 秒，A 首次可见 11.05 秒，三联完整标记为 11.05 秒。A 与原始对照的平均绝对差保持 0.00139，实验 B 在默认、掠光和杰克逊坑近景分别为 15.24、10.19 和 22.88，近景能看到坑缘、中心峰和弯曲放射带。三联、滑动、定位、背面、自转、导图和 412×892 触控共 28 张截图，错误数为 0，动画 36 帧的稳定段约 16.2–17.2 毫秒。复位图的 A、B 各有极少数单通道 1 码差异，测量脚本按不超过 1 码和 2 个像素记录为通过，这属于截图时序抖动，不把它写成逐像素完全一致。新版独立文件 SHA-256 为 `ea704abbf7ee272f8ac7cfc19a5f03e4b967c64eee19bd2d30efa3cb0f9eff8b`，证据位于 `D:/SolarAtlasLogs/drift-traveller-01a2b1e6/moon-lab-next/v9/`。本轮仍只验证独立页面，未接入主游戏或发布。

**第四轮目标校准**　纯程序 B 的空间颜色场与观测图差异过大，因此页面把 B 明确改名为「目标校准」。C 解码完成后，B 复用同一张 LROC 色彩图和同一套矿物色平衡，但继续使用 B 自己的程序位移、坑缘、中心峰、放射纹和受光。B 不读取 C 的 LOLA 高程，也不复制 C 的网格。隔离 Edge、GTX 1060、1500×940 复验中，B 对 C 的中心半径 215 像素 RGB 平均绝对差从 15.24 降至 4.84，掠光从 10.19 降至 3.31，第谷近景从 22.88 降至 6.89，远景从 17.72 降至 6.26。三联、滑动、六处定位、背面、自转、导图和 412×892 触控仍为 28 张截图，错误数为 0。最终重建页面 SHA-256 为 `bd82b832ecfe2026ec3f56cefcc2282d76e16204f4ff66d4d2611f388949c3e0`，证据位于 `D:/SolarAtlasLogs/drift-traveller-01a2b1e6/moon-lab-next/v11/`。这是视觉校准模式，不宣称 B 已经重建 LOLA 真实高程。

复现指定观测图时，先按[天体建模规范的月球复盘](CELESTIAL_MODELING_STANDARD.md#8-月球复盘)核对图资、地标、光向和采样尺度。旧程序月面与参考的受光侧相反，部分小坑在默认烘焙图上直径不足两个纹素。首轮同时更换图资与观测条件，第二轮才有同机位局部取样。后续按[对照与验收流程](CELESTIAL_MODELING_STANDARD.md#7-验收与迭代)逐层验证，展厅结论不能直接用于飞行主景。

**第二轮局部调整**　展厅入口 `beec0b20195b`，仅修改[月球材质](../src/gallery/moon.js)与展厅月球海报。之前右下放射纹的三个色彩通道过于接近，低太阳角下南部坑缘的明暗跳变也过强。矿物增强模式现在按月面经纬方向、LROC 波段差及邻域反照率区分淡青抛射物与暖褐高地。南部地形按像素覆盖范围和入射角过滤陡坡，缩放靠近时恢复坡面细节。高程模式沿用同一光照，原始色彩和高程文件保持不变。

在相同展台机位下实拍，按月盘中心与半径对齐取样。右下亮纹中心 RGB 中位数从 (215, 217, 215) 调到 (226, 236, 227)，参考为 (227, 236, 225)。第谷坑附近横纵相邻像素亮度绝对差的第 99 百分位由 60.06 降至 35.37，参考为 36.93。南缘最暗处仍有少数高反差坑壁。数值仅描述这些取样区。15 张本地实拍、取样边界及对照页见 `D:/SolarAtlasLogs/gallery-moon-refine-01a2b6df/` 下的 `verify-proof.json`、`regions.json` 与 `moon-refinement.html`。仅展厅本地验证，未发布。

仅涉及 `/gallery/#observer=sol-moon`。旧版程序月面在静海形成连续亮圈，南部高地在强日光下失去层次。通用展台的柔光从左上方入射，自动旋转的阻尼还会使重置机位发生偏移。[展厅月球](../src/gallery/moon.js) 改用 [NASA CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) 的 LROC 色彩与 LOLA 高程，按地形实时计算位移、坡度和掠射投影。镜头通过柏拉图、哥白尼、第谷等地标校准，海报与展台共用右侧受光的望远镜视角，重置时先清除残留转动。地图处理与署名见[资源说明](../assets/gallery-moon/README.md)。主星图、近轨和飞行沿用原实现。

本地执行 `node tools/build-gallery.mjs`，入口 SHA-256 前缀 `45bf60ac2a89`。隔离 Edge、GTX 1060、1440×1000 实测目录进入、四档模式、三档光照、缩放、背面、重置、切换火星后返回、刷新直达和退出，另测 412×892 竖屏。默认、重置、重进和直达四帧完全一致。原图及日志在 `D:/SolarAtlasLogs/gallery-moon-match-01a2b6df/`，见 `verify-proof.json`、`check-shots.log` 和 `moon-comparison.html`。右下放射纹比参考图更白，南部坑缘较锐。构建照常跳过无关的 `assets/solar/asteroid-pack.glb`。仅展厅本地验证，未发布。

### 2026-12-26 地表运动、探索和机内驾驶

[玩法与验收](TRAVELLER_GAMEPLAY.md) 收录庭院直达入口、输入映射、风车双路线、驾驶舱、触屏遮挡修复和隔离验证记录。新增[环形飞船与观景窗](TRAVELLER_GAMEPLAY.md#环形飞船与观景窗)，涵盖升降台与侧舱的空间分离、进近和跃迁交接、月火展厅材质、本机双角色与两层室内取景。

先读任务对应行；历史资料在定位复现、回退或比较时按需查阅。

### 2026-12-24 水晶庭院室内角色、二楼与农业环带

- Blender 几何保持 `crystal39` 的圆润主体。中央和侧翼只保留局部水晶切片，连续曲线镂空环带继续占据原挡光板位置。最终复拍位于 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v5/crystal39/`，主视图为 `front.png` 和 `terrace.png`。只读审图确认没有回到直线矩形外壳，侧翼环带略抢眼但可集成。
- `src/scene/future-habitat.js` 将幕墙改为半透明冰蓝材质，保留第 0 层环境画面并启用 `HABITAT_LAYER`，室内可以透过玻璃看到天空和地表。新增二楼夹层、玻璃栏板、窗带和八级楼梯，`floorHeightAt` 为角色移动提供平层、楼梯和二楼高度。
- `src/scene/future-ground-assets.js` 在房屋外围加入同风格农业环带。六块耕作地、灌溉渠、三座五叶风车和两座水晶温室共用冰蓝玻璃、香槟金丝和青色导光材质，风车按时间旋转，进入室内时随基地外景一起隐藏。角色加载后挂载房屋前的 EVA 资产到既有移动根节点，`Idle/Walk/Run` 动画由移动状态驱动。
- 运行接线完成后，离线版 `dist/atlas-drift.html` 重新构建，`assets/combat/future-courtyard.glb` 与 `dist/assets/combat/future-courtyard.glb` SHA-256 均为 `1C72B68C1128730BD168B7A111A9F8BAEEC475E73BE2F195B9C391FCDDEDFADC`。隔离 Chrome 已实际进入地表并确认 `cityReady=true`、`crewReady=true`、`controlledBound=true`，受控角色名称为 `House-front crew · controlled traveller`，玻璃材质计数为 32。当前自动化环境的键盘移动在落地后没有稳定接管角色，因此二楼仍需手动在本地页面走楼梯复核。本轮仅生成本地版本，未提交、未推送、未部署。

### 2026-12-23 环带成为建筑外立面骨架 revision 33

- 在 revision 32 的宽型三环基础上，环带改为上层幕墙的外骨骼。环中心沿建筑前后方向做浅包络，侧翼回收至屋面边界，玻璃房体嵌在环带之间，入口和室内视线保持开放。三条环仍保留 32 站镂空、0.82 半宽、香槟金与冰蓝交叉格构。
- 结构审计为 `revision=33`、下部 `habitatFaces=240`、`FiligreeStar_CrystalShell=240`、`petalPanels=3`，蓝色支架对象为 0。Blender 1080p 复拍位于 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v5/crystal33/`。
- 接入后的 GLB 与 `dist/assets/combat/future-courtyard.glb` SHA-256 均为 `691F340070310DDB5ED375C84A13AE7AAC8565DF0BA9AF878CE4B1A99ADE3E5F`。普通与清晰光照 Edge 验收分别在 38.979 秒和 39.902 秒通过，错误数为 0，结构化记录为 `crystal33-edge.json` 和 `crystal33-clear-edge.json`。本轮仍是本地离线构建，没有提交或线上发布。

### 2026-12-23 宽型互锁环带与统一晶体外立面 revision 32

- `tools/blender/build_crystal_courtyard.py` 以参考板的三环数学构图重做外立面。三条 32 站斜向互锁环使用宽型冰蓝 `filigreeGlass`，每四站保留结构性镂空，并在每个保留段加入香槟金与冰蓝交叉格构。环带半宽为 0.82，带浅层深度编织，正面不再读成单一透明穹顶。
- 星核降到环带中心高度，建筑幕墙、环带和星核共用冰蓝水晶与香槟金语言。结构审计为 `revision=32`、下部 `habitatFaces=240`、`FiligreeStar_CrystalShell=240`、`petalPanels=3`，蓝色支架对象为 0。
- 最终 Blender 复拍证据位于 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v5/crystal32/`，包含 `front.png`、`terrace.png`、`above.png`、`crown.png`、`petal.png` 和 `future-courtyard.blend`。接入后的 GLB 与 `dist/assets/combat/future-courtyard.glb` SHA-256 均为 `1CBBC2A3FB4D28B33427724082607BBC55FB71DA24BA33CB2B4919F61141BFDA`。
- 隔离 Edge 普通与清晰光照验收分别在 34.294 秒和 39.302 秒通过，错误数为 0，均完成进入、退出、转向及 `terrace/front/crown/above` 四个机位截图。结构化记录为 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v5/crystal32-edge.json` 与 `crystal32-clear-edge.json`。本轮仍是本地离线构建，没有提交或线上发布。

### 2026-12-23 22:18 悬浮水晶核心建筑体量统一

- 当前主模型为 `assets/combat/future-courtyard.blend`，同内容副本为 `assets/combat/future-courtyard-crystal.blend`，网页使用 `assets/combat/future-courtyard.glb`。旧工程保存在 `assets/combat/future-courtyard-legacy.blend`，星核上一版保存在 `assets/combat/future-courtyard-star.blend`。
- 建筑轮廓继续收窄上层体量，取消蓝色能量翼和支架。下部新增与飞船星核同源的 `Crystal Habitat / 240 facet shell`，真实使用 32 个星尖、240 个晶面，外层以冰蓝晶体，边缘以香槟金花丝和冰蓝细格构成。
- 屋顶天窗从横向椭圆盖板收束为中央晶体口袋，悬浮星核与建筑之间保留可读的空气间隙。遮阳板孔洞保持四面切晶，外层金边与主体晶面共用同一方向节奏。
- `src/scene/courtyard-optics.js` 将当前画面复制到帧缓冲纹理，在幕墙切面上按视角偏移采样。侧翼加入冷蓝边缘反射，室内加入书架灯带、暖色局部反弹和地面接触明暗。屋顶星核和下部晶体壳均保留 32 个星尖、240 个晶面、金花丝、中心暖光和缓慢自转。
- `src/scene/future-ground-assets.js` 在加载 GLB 后替换静态星核并启用幕墙光学材质。玻璃的帧缓冲在 1600×900 实机画面中有效，实测截图字段 `capture=1`。光照预设切换会同步改变幕墙和晶核的亮度。
- `src/scene.js` 使用 `courtyardTerrain` 让建筑、桥面和角色共享一块平整地基。接近门廊时角色不会沿原始山坡下沉，离开建筑后恢复地形高度。
- Blender 13 号构建证据位于 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v5/crystal13/`。结构审计确认 `revision=13`、下部 `habitatFaces=240`、屋顶 `roofFaces=240`、蓝色支架对象为 0。独立 Edge 实机证据位于 `crystal13/result.json` 与 `crystal13-clear/result.json`，普通与晴天均完成进入、退出、转向和四个机位截图，错误数为 0，运行约 35–37 秒。离线单文件已重新构建并将 GLB 哈希同步到 `dist/assets/combat/future-courtyard.glb`。

### 2026-12-23 20:42 地球基地的无柱幕墙与 ELYSANTHEM 屋顶星核

- 本地模型源为 `assets/combat/future-courtyard-star.blend`。旧版 `future-courtyard.blend` 在桌面有未保存的编辑，单独保留。游戏和离线页共用 `assets/combat/future-courtyard.glb`。湖面、山景和摄影灯只用于 Blender 展示。
- 用 Blender 5.2.1 后台加载基地工程，运行 `blender -b assets/combat/future-courtyard-star.blend --python-exit-code 17 --python tools/blender/build_crystal_courtyard.py -- D:/SolarAtlasLogs/新建独立目录 final`。需要 Node 在 PATH 中，输出目录必须与输入分开。脚本在内存副本中重建模型，导出的工作文件名为 `future-courtyard.blend`。核对后再接入。
- `ship_core_geometry.mjs` 从飞行用 `createFiligreeStarCore` 提取五组实体网格，按 (x, -z, y) 变换进 Blender。保留静态 GLB 展示能力。网页在 `AD_RoofCore` 下用同一工厂生成动态星核，替换静态子件，避免叠绘。只在室外可见且未开启减少动态时更新自转和内光。实时晶体和幕墙采用着色器近似，Cycles 使用透射、薄膜和补光。
- 旧底模与占位模型曾因逐节点恢复可见性而重叠。现以组控制室内外和占位切换，用 `AD_Lobby` 的坐标对齐入口，镜头在室内单独渲染第 7 层，退回室外时恢复。实际室内为单独的可步行中庭，外立面后面的楼上书房只作陈设。
- 本地证据在 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v3/`。重开工程记录 `star/verified-blend.log`，闭合星核 32 尖、240 面，两片外饰各 64 孔。四个 1080p 机位用时 147.1 秒。构建、语法及内嵌模型比对记录见 `star-final-build*.log` 与 `star/checks.json`。
- 首轮从草坪仰看时星尖与屋檐相切，实机改为在锚点上方约 0.62 米悬浮，振幅约 0.11 米。独立无头 Edge 直接打开 `dist/atlas-drift.html#fly=entry`，走到入口，按 E 进出两轮并切换视角。复拍 `roof-web02/outside.png` 和 `roof-web02/turn.png`，自转、浮动与光强采样均变化，进出后锚点始终只有一个星核。详见 `roof-web02/result.json`。限本地离线流程，未部署。

### 2026-12-23 11:34 地球航线与共享星图的隔离合并

- 两个版本都从 `9218af8` 开始，12 个同路径文件中有 9 个产生文本冲突。飞行与大气快照为 `43c8aaf`，星系侧为 `e733c36`。保留主工作树。候选使用 `src/data/atlas-systems.js` 和 `src/data/explore-route-registry.js` 映射内部飞行编号和公开目录编号。五个同源目录有两种入口，另六个系统保留不同的观测和飞行世界。行星、卫星和旧收藏按实际系统与天体 ID 恢复，异步切换完成后核对解析出的系统编号。
- M 打开航程星图，/ 打开主图谱导航。航程对话框已打开时 / 只聚焦当前搜索框。导航抽屉可见时会话输入让出键盘，Esc 只关闭当前抽屉。修复跃迁提示未绑定造成的启动异常。抵达镜头结束后进入共享图谱，在当前恒星系全景按 W 可接管。
- 快速切离黑洞和星门时，原有特效清理路径会先于图谱的材质队列释放尚在链接的程序。现在由图谱统一处理场景树回收，星门和预览材质也通过 `retireMaterial` 等待，关闭渲染器时清空队列。全星系跟踪中释放 365 个程序，未发现未就绪删除或失效访问。无跟踪的实飞也没有 GL_INVALID_VALUE 或上下文丢失。TRAPPIST-1e 卫星地形的高度采样仍有 X3595 警告。
- 本地快速门禁按合并路径运行，81 项实际执行通过，含四种构建。`--no-cache` 不写共享缓存。用 `node tools/capture-atlas-navigation.cjs dist/explore/atlas-explore.html <新目录>` 复测 11 个星系、银河切换、抽屉、跃迁与抵达接管。另实测 Kepler-22b 自由飞行、TRAPPIST-1e 观测和返回，以及旧链接 `system:flight-gargantua-bh` 进入后按 W 加速接管。主图谱离线版 `3aa594ba`，探索页 `e9148177`。两个文件按原目录相对路径互跳。
- 1280×720 独立 Edge 首个真实画面 8.10 秒，8.38 秒实点悬停，8.81 秒确认高度继续下降。近云与地表 26.78 秒均已绘制，高度 84.3 km。首帧 PNG 与合并前相同。独立计时飞行记录 3,360 帧，最后 420 m 的 95 分位为 17 ms，最大 34 ms，2.3 km 处有 84 ms、触地后有 100 ms 间隔。角色环视接管成功。 本次没有重测内置浏览器双开负载，也没有实飞全部星系对。完整日志位于 `D:/SolarAtlasLogs/atlas-merge-1223-1058/`。

### 2026-12-23 10:55 地球飞行首帧与双开负载

- 过去从太空进入地球航线时，首帧等候地表和近云两套大型程序链接。现在 `src/main.js` 和 `src/scene.js` 先启动地球轨道材质编译，与场景生成并行。`src/scene/entry-view.js` 复用已编译的材质与统一参数，先展示真实轨道，三帧后开始准备近云。低于 88 km 才完成时淡入局部细节。无并行编译扩展时保留同步回退。
- 远景的地貌与多层云在高负载下占用大量像素计算。原先静止后重设全分辨率，且重设和着陆预热会在同一帧执行。`src/scene/earth-sky-resolution.js` 单独调整远景绘制尺寸，每帧在 GPU 上合成，星舰和基地仍走主场景。连续五个重载帧后一次调整主画布，错开两帧预热，负载持续降低后逐档恢复，拍照保持原分辨率。重载时远山和云边会柔化。五个大气与云层源文件哈希未变。
- 单文件 `a523db5c` 与前版 `69a7a882` 分别以独立 Edge 冷启动。`tools/capture-earth-startup.cjs` 首个太空画面 17.87 → 8.89 秒，首帧 PNG 完全一致。新版 9.16 秒已实点悬停，9.87 秒验证恢复下降，地表与近云在 25.55 秒、约 96.5 km 首次全部绘制。另一次无截图自动下降采样 3,450 帧，最后 1,360 m 至触地前最大 33 ms，角色环视可用。
- 内置浏览器以 1280×720 双开，一张 32 m 花园基地，一张从太空落地。旧版与新版的 5,000–1,360 m 帧间隔中位数 333 → 100 ms，5 km 至触地前最大 383 → 133 ms，着陆后最大 567 → 267 ms。新版高空仍有 300 ms 间隔，重载近地多为 83–100 ms。内置浏览器有缓存且负载随时间变化，不能据此承诺稳定高帧率。
- 32、12、5.9 km 实飞复拍的近白平均亮度与前版相差不超过 0.05 级。单独按 Z 键由 32 降至 5.9 km 采样 914 帧，无黑白帧、亮度突变或 WebGL 上下文丢失。12–6 km 局部近白占比 20.215%，仍超过 `check-cloud-transition.mjs` 的 20% 上限，故专项未通过。未降低白云亮度或放宽阈值。分包与单文件构建、目标 43 项、另 8 项专项及飞行渲染状态测试通过。见[本地计时和限制](D:/SolarAtlasLogs/atlas-entry-1223-0948/observations.md)与[十张复拍](D:/SolarAtlasLogs/atlas-entry-1223-0948/flight-check.html)。

### 2026-12-23 09:08 地球接地前的首次绘制

- 单独调用 `renderer.compile` 仍会把几何缓冲区上传、实例绑定、接触阴影和投影深度程序的首次使用留到临近基地时。现在 `src/scene/landing-preflight.js` 等程序就绪后，在高空按帧借用真实灯光、材质和几何，在主画面清屏前以小范围裁剪试绘。每帧最多三项，按 1.8 毫秒预算启动，单项驱动等待可能超过预算。保留正式场景的对象归属，恢复裁剪、绘制范围与阴影设置。`src/scene.js` 把接触阴影与再入外壳列入预热，沿用原来的云层、画质和着陆路径。
- `tools/capture-earth-touchdown.cjs` 用独立 Edge 实际运行单文件的 `#fly=entry`，把 WebGL 调用记录、无截图计时、十张复拍分开。旧版 `eb47da41` 与新版 `69a7a882` 在 5.5 km 以下的 `bufferData` 数据量为 13,935,944 与 0 字节，程序链接 4 与 0 次。新版 GTX 1060 无绘制探针采样 3,442 帧，最后 1,360 m 最长 34 ms，接地后 17 个间隔最长 33 ms。角色环视可用。单页独显的旧版本也没有复现一秒卡顿。
- 内置浏览器保留另一游戏标签，1280×720，1,360–420 m 与 420–90 m 的最长间隔本次为 167 / 83 ms，上轮为 1066 / 983 ms。两次整体负载不同。本次 5,000–1,360 m 仍有 283 ms，落地后仍有 250 ms。独立 Edge 的冷启动也仍耗时，不能据此判定全程稳定高帧率。
- 32 / 12 / 6 km 自动下降复拍的近白像素均值变化小于 0.1 级。`capture-cloud-descent.cjs` 已按飞行仪表从 `#route-mode` 读取模式。另用真实 Z 键从 32 km 降到 5.9 km，共 896 帧，亮度连续性与地表可见度均达标。12–6 km 区域近白占比 20.073%，旧版对照 20.274%，均超过 `check-cloud-transition.mjs` 的 20% 上限，专项整体未通过。按本次要求保持白云亮度和层次，未改阈值。构建和目标 55 项通过，实跑 7 项，复用 48 项，未跳过。详见 [本地对照、帧时间与剩余限制](D:/SolarAtlasLogs/atlas-touchdown-1223-0840/observations.md)。

### 2026-12-23 地球白云、轨道与近地交接

- 白天的云在大气合成后泛灰，薄云与厚云容易一起失去对比。地球轨道云用 `earth-orbital-clouds.js` 的大尺度天气分区。当地云用 `earth-cloud-model.js` 的漫射光和直射光。在 `earth-moon-view.js` 中先还原未乘透明度的颜色，再按日照、亮度和光学厚度提亮云顶，最后重新乘透明度。仅加厚浓云核心，月光与暮光单算。云滴消光已为零的远段和完全挡在低山后的射线提前结束，保留原有采样位置。
- `celestial-flight-styles.js` 将 acen-i 的三层侵蚀台阶用于火星峡壁，将 gargantua-edmunds 的天气扰动用于地球高云。两处均为程序化美术改编。地球与火星共用 `planet-relief.js`，终段用 `landing-relief.js` 从同一着陆网格取样。`planet-liquid.js` 的流向、波形与浪花可供地球流域、系外水面及指定冰面材质复用。
- `orbit-bands.js` 控制近、中、远三档的平滑移镜，手动驾驶可接管。沿用可读性压缩尺度。轨道详情默认收起。下降和自由飞行使用 `src/ui/flight-console.js` 与同名 CSS，左下为速度、高度和阶段，右下为操作。摄影视角的轨道接近阶段不填虚构速度。
- 约 700 米处多种实例程序与树冠、设施原先同时出现。`landing-preflight.js` 分帧准备普通、蒙皮和实例绘制，`planet-approach.js` 按距离错开地物材质，`earth-moon-terrain.js` 按空间分块与视距控制树冠细节。开发参数 `?flightTiming=1#fly=entry` 将帧间隔与场景 JS 提交耗时分别统计。新航线独立统计，默认入口没有诊断框。
- 本地单文件 `eb47da41` 与 4187 服务逐字节一致，无外部资产。目标检查 55 项通过，其中本轮执行 5 项，哈希复用 50 项，未跳过。实际复拍 32、12、6 公里与湖畔夜景，完整地球自动下降到角色环视。另有交互与火星专项验证。保留另一游戏标签时，1280×720 的最终样本在 553 米和 356 米仍有 1066 和 983 毫秒帧间隔。近地提交三角面减少，整体流畅度仍待单页硬件复测。未执行本版逐帧亮度门禁。详见 [实测条件、原始分段读数与范围](D:/SolarAtlasLogs/atlas-flight-20261223-landing/observations.md) 和同目录专项日志。上轮轨道证据在 `D:/SolarAtlasLogs/atlas-orbit-1223-0205/`。

### 2026-12-22 19:51 地球飞行冷启动与轨道云层

- 低空入口为 `ATLAS-DRIFT-Lowpass-20261222-1951.html`，标准入口为 `ATLAS-DRIFT-Flight-20261222-1951.html`。两者都能离线运行，直达版仅在没有 URL 片段时设置 `#fly=lowpass`。原版仍保留。构建和复拍证据在 `D:/SolarAtlasLogs/atlas-flight-atmos-1222-1839/` 下，`release-20261222-1951.json` 记录文件和输入哈希。
- 旧版主着色器在 D3D11 首次链接时阻塞约 26 秒。单改循环上限无明显改善。`entry-view.js` 将地表与本地体积云拆为两次绘制，共用地形、城市的射线终点和光照参数。低空首帧先绘制可驾驶的地形、水、天空和低云，后台完成两层编译并渐入。高空入口起飞前同时准备两层，避免下降中途首次绘制卡住。缺少并行编译扩展时直接使用完整效果。
- 在 GTX 1060、隔离无头 Edge、1440×810、断网文件模式下，`old/summary.json` 和 `directD/summary.json` 的首个有效画面分别为 31.486 和 8.533 秒，新版 DOM 就绪 3.946 秒，W 键引起速度读数变化 8.745 秒。`directD/frames.json` 记录完整效果于 22.860 秒淡入完成，期间最大采样间隔 123 毫秒。较早的 `directC` 曾有 685 毫秒长帧，着色器首次绘制耗时会波动。实飞加速、转弯、换景及夜景图见 `directD/`。
- 原先天空在命中球面与未命中处采用不同的颜色，云层还会在混合后被统一压低透明度。现在使用相对地平线的连续角度、同色远雾及光学厚度合成。本地云团在 18.5–88 公里保留随距离退化的轮廓，浓云核心和积雨云比薄雾保留得更久。山地按像素覆盖率淡出岩缝和水纹，远端保留分水岭的光照方向。
- 三种舰体都按实际垂直运动调整俯冲、爬升和拉平速度。高空原地升降曾在按键后第 6–10 帧触发局部亮度反转检查，已按高度和水平飞行速度约束视野与俯仰变化。`logs/cloud-descent/atmos-flight-1951/flight.json` 经原始 `check-cloud-transition.mjs` 验证通过。32→5.8 公里共 826 帧，按键前有一次 300 毫秒间隔，按键后最大 83.7 毫秒。12–6 公里 270 帧，近白像素 3.32%，下方区域蓝绿像素 60.882%，均为图像指标。

### 2026-12-23 探索航点并入主图谱恒星系

- 探索目录与主图谱的 ID、镜头和行星集原先各自维护，同一目标会退回随机生成或定位到太阳系。`src/data/explore-route-registry.js` 统一飞行与图谱 ID，保留参宿四的旧地标。11 个可飞星系中，6 个沿用已有主图模型，`flight-presets.js` 补入帝国核心、远古星门、阿拉基斯、参宿四和 Kepler-22 的固定轨道与天体层级。主图预设共 17 个，含太阳系。05 银河系有 11 个独立飞行航点，5B 猎户臂收录其中 6 个。04 和 06 用定位菜单转入对应星图，避免把远距离天体放进太阳邻域。虚构位置、压缩轨道和艺术推演依界面标注解读。
- 探索按 2、3 调用同一个 AtlasScene 的 07 与 05 视图。星图导航分开预览和跃迁，选中行星或卫星后按原图谱 ID 打开，跃迁后返回目的地。`warp-scale-cinema.js` 用 2.8 秒拉到恒星系，1.7 秒飞离，再按航程加入远景。宇宙大尺度镜头提供方位背景，航程由游戏距离和示意方位计算。
- 冷启动时旧材质预览只画纯色球。`solar-materials.js` 先编译焦点天体，沿用原并发上限，等待时用同一噪声种子画陆地、云带与夜灯。`route-landmarks.js` 复用母港和星门模型，给母港白色壳体加分段与行星投影，保留舷窗发光。详情缺少实测环境参数时显示目录描述。
- 验收依据在 `D:/SolarAtlasLogs/warp-only-01a2892c-1223/navigation/`。构建及源码指纹见 `build-sha256.json` 和 `source-sha256.json`。主图、探索和离线版构建通过。目录映射、返回编码、跃迁取景和尺度检查通过，grand-orbit 16 项、atlas-warp-drive 15 项通过。隔离无头 Edge 的 `verified/qa.jsonl` 记录 11 个星系图谱、上下层切换与 Kepler-22b 直达，随后在跃迁途中中断。相同构建单独跑通 `return-check/qa.jsonl` 的帝国核心到卡冈图雅、W 接管和返回 07，以及 `packaged/qa.jsonl` 的本地文件都市星往返。仍有着色器循环导数警告 X3595。未做全部航线实飞或独显帧率验收，未发布。

### 2026-12-22 云层下降层连续权重

- `src/scene/earth-moon-view.js` 在四层云体合成后加入 `descentCloudWeight=mix(.80,.98,smoothstep(5000.,15000.,h))`，并让 `descentMilk` 在 5.2–14 km 连续收敛。这样 32 km 保留远景轮廓，12 km 降低乳白覆盖，6 km 逐步露出山体和河谷。
- 真实入口 `stratosphere`、`cirrus`、`clouds6km` 均通过。`D:/Projects/univee-remake2/logs/cloud-descent/cloud-lod3-flight/flight.json` 记录 751 帧、32→5.8 km，最大跳变 0.1 km，最大间隔 99.9 ms，near-white 0.459%，blue-green 65.39%，错误 0，WebGL context loss 0。`check-cloud-transition.mjs` 和 `check-earth-cloud-model.mjs` 均通过。
- 当前构建主图谱 SHA-256 为 `ef78836be87419bbd665c1841802cc837440878fcf0c534c968a883bc6de7825`，探索版为 `f2f685d50f9c6dbb1c7c359e6ce125d788c8c84e51e85642bea2d207f2b9627d`。针对性门禁日志为 `D:/SolarAtlasLogs/univee-remake2-20261222/checks-175956/`。

### 2026-12-22 火山环湖全景复拍

- `src/data/flight-scenes.js` 的 `volcanolake-panorama` 使用湖心上方机位，当前参数为 1.2 km 高度、朝南视线和 `-0.40` 俯角。外侧环壁机位会被近坡遮挡，2.2 km 会进入高云层，1.2 km 湖心机位更稳定地保留湖水、浪纹、环壁和远山。
- `src/scene/earth-landforms.js` 以窄暖色内环增强火山口边界，`src/scene/earth-watershed.js` 以更宽的暖色环壁带维持宽屏远景可读性，普通山谷不受影响。
- 证据目录为 `D:/SolarAtlasLogs/atlas-lowpass-1222/volcano-refine/`。`volcano11` 构建主包为 `a68513c5ac7662e111efe9af71a23eb73f49c972f1cebb7fce589bd562bc0bbf`，探索包为 `bf68338bfc4e87d9d29e2e98d92f8ca75cf825dfe3586bf9f3369b3c263c7a9f`。1712 × 813 浏览器验收确认入口、标题、`1.2 km` 高度、12 秒稳定画面和 0 个控制台错误。
- 环壁色带必须放在 `haze` 混合之后。若先绘制环壁再做空气透视，宽屏远景会重新变成冷色山脊。当前强度为 `.42`，用于保留暖色辨识度并避免过饱和。
- `volcano13` 在湖盆局部提升风向浪纹高光，并在空气透视之后追加半径约 2350、宽度 112 的低强度环脊细线。局部权重以 `(9200,-5000)` 为中心，普通湖谷不受影响。主图谱 SHA-256 为 `3782ac87818b68b4f7704ae6572af936ed39b3e1aedb5d071291c12d1b2eb449`，探索版为 `95c7fa6278003092ecab25a8f4f3613d23772e509354c7aa4b2514743f0e06a1`。
- 1712 × 813 复拍再次确认湖水、浪纹、绿色湖岸、火山环壁、远山和飞船同屏，12 秒高度保持 `1.2 km`，控制台错误 0。针对性门禁为 54 项通过、0 失败、0 跳过，日志目录为 `D:/SolarAtlasLogs/univee-remake2-20261222/checks-173155/`。
- `volcano14` 将湖面增强拆为泡沫权重和细浪权重，分别由湖盆距离与独立风场调制，防止远景出现均匀白环。环脊细线使用同一地貌扰动的半径误差和角度扰动，避免几何同心圆感。主图谱 SHA-256 为 `fa74ded92a7a47ceef0b79842d31d4eaaa46119f9f7f68477baca9eb9ff1f20d`，探索版为 `693ab9682bed13460597683282849fe74490b926ce3caabccc5261fd3b9d4475`。
- `volcanolake-panorama` 宽屏复看保持 `1.2 km`，`volcanolake-close` 复看保持 `120 m`，两处页面标题正确且控制台错误均为 0。当前改动只涉及地表水面与环脊着色器，未改动云层距离 LOD 和飞行控制器。

## 深空启航与未知信号

### 2026-12-21 星图 23 条航线接管后近掠

- 旧版的星图和深空共用一组近景参数，剥掉 `flight-` 前缀后，同名奇观原本不同的切入方向无法区分。旧版的戴森、织女星和船帆脉冲星对照见 `D:/SolarAtlasLogs/chart-flyby-01a2892c-1221/initial.jpg`。新版按完整星图 ID 在 `src/scene/chart-passage.js` 选择 23 组参数。巨构分远近两层，近梁有双弧和分段采集翼两种网格，环带沿不同斜率布置大块岩石和碎屑，光丝的弯曲、脉动和流向随目的地变化。细节由航行方向生成并在局部轨道参考系内运动，不参与碰撞。手动飞行方式见[星图里试飞](FLIGHT_CINEMATOGRAPHY.md#星图里试飞)。
- 在微缩星图里，原先加力按舰体缩放的平方根换算，巡航按一次方换算，接近小天体时两者相差过大。现在跃迁接管后两档使用同一尺度，视场角随巡航与加力分别变化。浅角度持续推进时只对本次抵达的行星补偿地平线曲率，转向、拖动、升降和加力暂停辅助。普通自由驾驶的速度换算保留。数值检查涵盖近轨、拉起、加力上限、两种尺度、实例容量和释放。
- 本轮证据均在 `D:/SolarAtlasLogs/chart-flyby-01a2892c-1221/`。快速检查 `tour-checks.log` 通过 58 项，9 项实跑、49 项缓存、0 项跳过。桌面隔离无头 Edge 核对本地 4387 服务、标题和构建哈希后，通过 G 菜单实飞全部 23 条。W 接管 8 条，拖动 8 条，按钮 7 条。22 条加力、转向并退出，Kepler-22 持续推进后按 L 进入下降。详见 `tour-result.json` 和 `acceptance.json`。图集 `Star-Chart.html` 共 183 张不同阶段截图，半人马座在近掠时提前接管，少一张自动近掠机位。未发布。

- 半人马座在逐帧截图时，两张采样间隔一度达到 5.19 秒。相同构建单独复飞，接管时稍晚，推进期间停用截图，见 `alpha-result.json`。319 个浏览器动画帧间隔的中位数为 16.7 毫秒，95 分位为 16.9 毫秒，最长 163.4 毫秒。未复现数秒停顿，单次复飞不能确定原因或代表全星图帧率。
- `ATLAS-DRIFT-Star-Chart.mp4` 为织女星、戴森阵列、船帆座脉冲星遗迹、帝国核心的无声实飞剪辑，时长约 26 秒。隔离 Edge 逐张打开图集、切换四类航线、跳播四章并从图集进入游戏，见 `confirm.log`、`chart-library.jpg`、`chart-mobile.jpg` 和 `menu.jpg`。窄屏只检查了图集。恢复服务后 `final-service.json` 复核 4387 的页面标题和脚本哈希 `aed731534630`，对应此次实飞构建。后续其他会话改过共享源码，重建后需按变更范围另行验证。

### 2026-12-21 接管星舰后的手动掠飞

- 本地证据目录 `D:/SolarAtlasLogs/helm-depth-01a2892c-1220/`。原先点接管但不持续推进，星舰会很快停住。旧版 `before-result.json` 里船底座 0.65 秒后速度已为 0，卡冈图雅持续推进只有 3.9。旧星尘按世界 Z 轴铺设，绕向另一边后很难靠近景判断速度。现在深空接管时保留前向滑行，贴近奇观时给普通推进设置低速下限，港墙、精细操作和刹车仍沿用各自限制。星图接管后松键也能滑行一段。
- 两端共用 `src/scene/flypast-field.js`、`flypast-optics.js`、`flypast-craft.js`。近景按航向在前方生成，在局部公转参考系内分别移动，转向不会使已生成的飞行器、碎冰和光丝跟着转。近景通过实例批次和深度测试渲染。光流、极光、岩块和船队是游戏演绎，不做碰撞、拾取或任务判定。进入下一次跃迁或离开驾驶场景时释放资源，减少动态效果时不启用。
- 深空 `arrival-clearance.js` 在浅角度推进时补偿行星曲率，手动转向、升降、横移和刹车优先。追尾镜头绕舰取景时一起转动上方向，避免垂直掠过极区时翻转。较早的极区问题见 `sheet-sea.jpg`，修正后见 `sheet-pole.jpg`。主动飞离行星后不会自动回转。
- 星图 Kepler 近掠原先会自动触发着陆，场景在一次绘制中从星图变成地表，导致相机访问尚未建立的 `followShot.weight`，见 `chart.log`。现仅在系外跃迁接管时要求主动按 L 才着陆，原自由驾驶入口保持既有捕获逻辑。同帧进入地表时用零时间步初始化地表视角。实测 `map-result.json` 包含六条星图航线，Kepler 按住 W 约四秒仍可驾驶，按 L 进入下降，见 `map-kepler-entry.jpg` 和 `map-kepler-surface.jpg`。
- `release.log` 的快速检查通过 58 项，10 项实跑、48 项缓存、0 项跳过。`tools/check-flypast.mjs` 覆盖 23 条航线各两种尺度、场景资源释放、公转位移、速度响应、极区相机和主动着陆。驾驶操作见[飞行镜头笔记](FLIGHT_CINEMATOGRAPHY.md#接管后怎么飞)。
- 同一构建的桌面无头 Edge 实飞见 `seven-result.json`、`more-result.json` 和 `map-result.json`。11 条深空航线均验证接管、推进、横移和 K 刹停，星图抽测 6 条，构建哈希及速度记录见 `acceptance.json`。以上为本地脚本操作，未做移动端或线上验收。
- 录像需另验帧数和播放。六段画布录制丢帧后用隔离浏览器整页补录，见 `cockpit-result.json`。星门分段 WebM 在 Edge 上首帧解码失败（`inspect.log`），分段统一转 H.264。回放入口为 `Flights.html`，11 章无声短片为 `ATLAS-DRIFT-Manual-Flight.mp4`，检查结果见 `mp4.json` 和 `player.log`。

### 2026-12-20 抵达奇观后近掠、回望和接管

- 首轮实飞发现，带环行星按外环宽度计算高度，近掠仍离云顶很远。按舰位处的水平面找切线，会在接管时把球体甩到画面外。压缩星图上的快速公转还会让近掠落在夜面。参看 `D:/SolarAtlasLogs/sector-cinema-01a2892c-v2/` 中的 `sheet-helm.jpg`、`sheet-atlaslow.jpg` 与修正后的 `sheet-deep-after.jpg`、`sheet-map-final.jpg`、`sheet-map-hand.jpg`。
- `src/scene/arrival-shots.js` 为星图 23 条航线各设七个关键位置，时长 15.6–19.2 秒，其中 11 条也用于深空探索。`warp-framing.js` 以球体半径设定近掠高度，猎户座远古星门单独穿门再回望。`system-arrival.js` 在近掠前跟随受光方向。`arrival-pilot.js` 按星球视半径修正舰首，拉远时只移动镜头，星舰仍在近掠终点随目标公转。按键、画布左键和接管按钮会交还驾驶权，详见[飞行镜头笔记](FLIGHT_CINEMATOGRAPHY.md)。
- 同一构建用隔离无头 Edge 实飞，`map-result.json` 覆盖 23 个星图目的地的系外跃迁、驾驶和退出，`deep-result.json` 覆盖 11 个深空入口的跃迁、追尾接管、推进和位移。两组入口有重叠。星图通过菜单选择，深空通过场景的 `warpTo` 入口发起并用实际键鼠接管。`acceptance.json` 核对页面和本机构建哈希。原始画面见 `Flights.html`，无声短片 `ATLAS-DRIFT-11-Systems.mp4` 共 11 章，94.4 秒。
- `final.log` 快速检查通过 57 项，7 项实跑、50 项缓存、0 跳过。`tools/check-arrival-paths.mjs` 检查 46 组轨迹和 2,254 个接管位置，涵盖穿门、地平线、舰位及相机连续性。`meridian.json` 另测 60 组横竖视口和公转速度。浏览器实飞为桌面横屏，竖屏仅做数值验证。未发布。

- `proof-result.json` 从回放页取出游戏地址，在密近双星按 V 去远古星门，减速时按住 W，出跃迁后进入追尾驾驶。下一次跃迁到沙丘，全程不接管，镜头自然回到星系全景，舰位仍关联荒漠行星。另在星图戴森阵列测试减速时按住 W、Shift+C 换机位和 Esc 退出。

### 2026-12-20 自由驾驶的六个机位和行星近掠

- 以前接管星舰很快就回到正后方。现在星图恒星系和深空探索的手动追尾共用 [飞行镜头笔记](FLIGHT_CINEMATOGRAPHY.md) 中的机位。按 Shift+C 或点底部菜单，默认追尾，另可选长镜头、贴舰、伴飞、远景和掠过。星图从顶部按钮进入驾驶时释放焦点，Esc 直接返回星图。
- `src/scene/flight-lens.js` 读取舰位、姿态、速度和遮挡球体，保持相机与飞行输入独立。28 秒长镜头使用闭合样条。掠过机位只在选中时确定位置，随公转参考系平移。减少动态效果时两个动态机位使用固定构图。星图的电影机位按系统中心方向在双环上补光，光照和尺度均属艺术演绎。
- 深空 Kepler-22b 接管后持续推进曾导致星舰穿入星球。旧录像的 `shipVisible` 为真，但 `frame-result.json` 的表面间距降到了 0。现将公转位移同步给观察机位，并由 `src/explore/arrival-clearance.js` 在驾驶员贴近抵达目标时限制向内的速度，保留切向和向外运动。仅约束抵达后仍锁定的实体行星，专用航线、轨道进近和非实体奇观沿用原逻辑。相机避障仅依据球体，不覆盖所有网格。
- 黑洞侧向掠过时 `src/scene/black-hole.js` 原先直接丢弃背离中心的光线，使天空出现硬边。现在只让透镜贡献随掠射角衰减，仍保留与真实盘面相交的前景光。对照图为 `release-fly-final-2700.jpg` 和 `edge-fly-edge-2700.jpg`。
- 证据在 `D:/SolarAtlasLogs/cinema-research-01a2892c-1220/`。最终 `quick.log` 共 57 项通过，执行 7 项、复用 50 项、跳过 0 项。新增 `tools/check-flight-lens.mjs` 覆盖两种画幅、两种舰体尺度、样条接缝、减少动态效果、固定机位与云顶边界。修复后首次复测 `glide-result.json` 中 6.5 秒连续推进共 27 个样本，最小间距 3.2 渲染单位，逐帧图见 `sheet-glide.jpg`。
- 隔离无头 Edge 验收记录为 `edge-result.json` 和 `native-result.json`。主图谱与深空页面均核对本机 4387 监听命令、页面标识和构建哈希，实测顶部按钮与 Esc、跳转接管、按键和菜单、推进、自动追尾、滚轮、舰桥、390×844 竖屏与减少动态效果。实录 `ATLAS-DRIFT-Cinema.mp4` 剪自同构建的五段画布视频，1280×720、57.1 秒、无声。只实飞了黑洞与海洋行星两个代表环境，未覆盖全部星系或实体手机。仅本地验证，未发布。

### 2026-12-20 出跃迁后的奇观航线与中途接管

- 原来的星际抵达共用一次推近和拉远。07/08 把相机坐标当作舰位重新计算追尾机位，探索版则留舰在跃迁落点。现在 `src/scene/arrival-shots.js` 分别编排 12 个远征星系和 11 个探索星域。每条约 10–12 秒，`WarpFraming.reveal` 随真实锚点采样距离、方位、仰角、视线偏移、侧倾和焦距，末段回到原定全景。减少动态效果时沿用静态入口，未知信号和母港环内直达保留专用航线。
- `src/scene/arrival-pilot.js` 在取景后解算舰位、朝向与限速后的惯性。未接管时正常完成镜头。按 W、方向键或点「接管星舰」沿当前机位接手。图谱保留贴近移动天体的相对位置，接管后只在更低高度自动捕获可着陆天体，仍可按 L 进近。探索版切换到追尾机位时短暂随舰平滑过渡。星门中心和吸积盘均为游戏演绎，航迹使用渲染尺度。
- 验证目录 `D:/SolarAtlasLogs/arrival-helm-01a2892c-1220/`。快速检查 `quick.log` 通过 56 项（51 实跑、5 缓存、0 跳过）。新增 `node tools/check-arrival-paths.mjs` 对 23 条航线做 46 组连续性和 184 个接管位置检查。隔离无头 Edge 的 `flight-result.json`、`shot-result.json` 覆盖深空 11 个星域，含提前接管、末段接管、自然回到全景和 390×844 竖屏操作。演示 `ATLAS-DRIFT-Arrival.mp4` 剪自本轮深空画布录像。未在实体手机验证，未发布。

- `integration.json` 核对同一对构建哈希和目的地 ID。`sectors-result.json` 补齐主星图其余 19 条航线，合计主星图 23 个目的地和深空探索 11 个星域，另测两个入口在减速期按住 W 到交接、猎户座星门接管后保持驾驶。三个浏览器记录共 55 张截图，不代表逐帧或每条航线完整自然播放验收。

### 2026-12-19 奇观飞行、机位切换与驾驶接管

- 原先星系锁定后按 P 容易进入通用单体绕拍，部分远征星系的全景入口还会转到其他星系。现在 07/08 全景中 12 个原远征目的地用 `arrivalShots` 选择本地近轨主角，经系内跃迁装载现有 `grandOrbit`，显式选择「奇观飞行」后沿 `src/scene/orbit-flyby.js` 的 42 秒轨迹飞行。普通追尾跃迁到代表天体只短暂换镜，不移动停船点。第一视角与减少动态效果跳过自动换镜。系外抵达在 23 组镜头中分别沿主角推进、反向移轴并拉回全景，保留退出波。
- 10 个非母港探索星域从 `?system=<原生 ID>&journey=1` 或 P 启动 `src/explore/wonder-journey.js`。按 C 切换电影、舰尾、舰桥。主角锁定时 Shift+P 沿用单体观测。行星轨迹按实时位置、恒星方向和环面法线计算，星门使用本地 XY 门面，戴森阵列沿用原有层间穿行曲线。场景中的奇观性质与推演标签不变。采样结束时 `helm-turn.js` 在减速过程中让舰首重新指向主角。驾驶输入清除自动控制并同步飞行状态，近距离保留运动参照系。母港仍走独立的天穹俯冲。
- 实飞曾暴露双星镜头在重心上方突然转向、土星长时间背光、星门交接时舰首背向门面的问题。现分别改为跟随蓝星、负向掠过日照半球、末段独立制动转向。原生跃迁尾流曾被同帧清理代码关闭，主图谱近轨又会拉出跨越数百单位的白线。当前用舰体局部的双股尾流和舷侧微光，`ribbon-drive.js` 让三片环带按推力分相运动，保留自定义转动模式。

- 本地证据保存在 `D:/SolarAtlasLogs/wonder-flight-01a2892c/`。最终 `helm-build.json` 的主包为 `92098F9E68D4`，探索页为 `4ED03CEE98A5`。构建分别约 1.0 秒和 5.8 秒。`helm-checks.json` 记录 81 项定向检查通过，其中 5 项执行、76 项按输入复用，跳过 0。`check-flight-systems` 检查 23 个抵达镜头、22 条长航线两种画幅共 22,044 帧位姿。额外的 `clearance.json` 记录每秒 60 个采样点，星门两次进入孔径的时间为 15.42 秒和 41.72 秒，双星船位避开两颗光球。30/60/120 Hz 下同一段环带转动的累计角差小于 0.001 弧度。
- `helm-result.json` 记录独立无头 Edge 在 10 个探索星域各抽查 4 个位置，实飞星门全程并检查自然转向、三种机位、W 和 Esc 中途接管、星门至黑洞跃迁、390×844 竖屏按钮及母港俯冲退出。实机显卡、实体手机和全量发布门禁未验证。未发布。

- 同构建的 `tour-result.json` 记录 G 菜单 23 个选项和五次实际系外跃迁，依次到戴森阵列、开普勒海洋世界、TRAPPIST、天鹅座双星与太阳系。另实飞土星 42 秒至自然交接，在黑洞近轨用 W 接管，从 07 猎户座星门全景点击进入原生航线。其余航线用采样检查，未逐条实飞全程。

### 2026-12-19 各星系抵达运镜、环内低空航线与星尘

- 过去主图谱把深空探索的 ID 去掉 `flight-`，同名目的地会共用镜头，未指定主角的场景都从恒星拉远。`src/scene/arrival-shots.js` 现在按 12 个远征目的地和 11 个探索星域分别保存取景目标、初始方位、绕行、升降、横移与拉远时点。07 和原生驾驶的距离单位不同，共用 `WarpFraming` 的运镜曲线。黑洞贴盘起镜，脉冲星沿喷流仰俯，环行星从环面上下穿过，白玉星门和猎户座星门保留各自的开口方向。轨道辅助线在拉远后段恢复，近景恒星风降低曝光。保留减少动态效果与玩家提前接管。
- 跃迁星尘曾从 620 条方柱改成 416 个光点。深空追尾镜头在星舰后方约 23 个场景单位，靠近船头的光点会提前消失。现由 `src/scene/warp-dust.js` 通过视线投影和到画面边缘的距离控制 448 个远景、320 个中景、96 个近景实例。三层共用一次绘制。系间两入口共用 `stellarDrive` 的突破和制动曲线，系内沿用各自的加速时序。粒子拖尾按解析快门时间计算。
- `src/scene/ribbon-flow.js` 按 UV 采样三条实体环带的外缘，两股粒子随环面相向掠过，再沿舰尾方向释放。星图船尾为局部 −Z，深空 GLB 为 +Z。两套船体通过 `uRibbonPulse` 同步环面反光。深空船体修改环宽和厚度后重新采样。吸附、释放和以下航线光效均为游戏视觉模拟。
- 原先不同航线共用径向粒子，仅略微混入目标色。`warp-signatures.js` 对应 12 个远征星图系统和 11 个深空星域。`warpSignature(id,true)` 优先取深空同名版本，`homeport-interior` 走母港配置。系间读取目的地，系内读取所在星系。每次启动重置上次的光带角度。`warp-currents.js` 按 13 种运动沿弯曲尾迹采样，色彩和节奏同步到环带。星图直接绘制到屏幕，低亮度尾迹做部分显示色彩转换，深空合成器保留线性空间。
- `warp-exit-ring.js` 和 `warp-wave-sparks.js` 共享波前，沿高速末段的舰环光斑方位展开主波、回波和 512 颗碎光，系内、系间初始强度分别为 0.17 和 0.29，均乘以 `(1 - progress) ** 1.6` 衰减。波面使用半屏高度为单位。脉冲星两极辉光曾在着色器剔除边界形成硬弧，现提前衰减。
- 验证目录 `D:/SolarAtlasLogs/warp-signatures-01a2892c-1220/`。隔离 Edge 的 `all-result.json` 与 `native-result.json` 覆盖星图 23 次系间、深空 11 次系间和各 1 次系内跃迁，比对三个绘制阶段的参数。最后仅调整脉冲星辉光边界，以 `polar-build.json` 和 `polar-result.json` 复测受影响的三个入口，`narrow-result.json` 覆盖窄屏切换、取消、再跳及清除。`polar-warp-signatures.log` 检查映射、连续切换、环带与波面联动，`warp-gallery.html` 含 68 张截图，`ATLAS-DRIFT-Warp-Signatures.mp4` 含 7 段无声实录。未做硬件帧率和全量发布验收。
- 本地复测见 `D:/SolarAtlasLogs/warp-flux-01a2892c-1220/`。对照 `final-build.json` 与 `final-result.json` 的构建哈希。1440×840 隔离 Edge 四航线均检出星尘和环带绘制，系间另检出退出波粒子。高速各抽一帧，左右各 10% 画面内的星尘绘制增量均可测，深空按浮点帧缓冲读取。该读数在后处理之前，不用于推算最终亮度或帧率。`reel-result.json` 和同名截图覆盖 480×854 主图谱切换视角、中止及再跃迁。跃迁、恒星系、近飞与回声路线检查见 `final-*.log`。未做全量发布验收。
- 原俯冲按弧长计时，直接加长曲线会改掉最初拉平的速度、桶滚和激波时点。`src/explore/ring-flyby.js` 从原 24 秒末端接续 32 秒，按环心重力转向、两侧交会、滨岸侧拍、升高俯瞰再掠过水幕，最后匹配赤道巡航的局部半径 1378.9、角速度 0.011 rad/s、52° 视角与相机偏移。原生交通按距离暂停，不能依靠随机交通在固定秒数相遇。沿用穿梭艇实例批次，增加按飞行时钟计算的 8 架次交会。滨岸区复用建筑与林带实例和水面避让，不改玩家档案和任务进度。
- 验证目录为 `D:/SolarAtlasLogs/ring-director-01a2892c/`。首版 `orbit-result.json` 留有 23 次 07 进出镜头。复看后校正星门角度、星尘亮度、恒星风和轨道线。`surf-result.json` 覆盖原生飞行的远古星门、黑洞与 TRAPPIST-1，以及 14 个环内采样、切线和接管。`phone-result.json` 检查 390×844 触屏模拟 11 个低空机位与点按接管。`director-checks.json` 定向检查 77 项通过，执行 38、复用 39、跳过 0。其中 `check-flight-systems` 检查所有目的地两种屏宽的镜头端点及手动打断，并按 30 Hz 采样环内构图、交会和安全间距。实机显卡、实体手机与全量发布门禁未验证。

- 最终组合验证见同目录 `final-result.json`。本机 4387 的 `dist/app.js` 前缀为 `8927C4033BD3`，探索页为 `A0ED12082DD5`。隔离 Edge 从 G 菜单连续跃迁远古星门、参宿四、克尔黑洞、天鹅双星、蟹状星云、戴森采集集群、帝国核心。点击环上标签，进入原生场景，点击俯冲，在 20 个时间点记录位置和画面，直到自动进入 `equator-express` 的星舰航拍视角。Esc 后恢复追尾驾驶。全段 149.3 秒，含页面切换、截图和交互等待。

### 2026-12-19 母港巨环、星舰和抵达镜头

- 星空目录以前只枚举 `wonders`，28,000 km 的生态母港由场景动态组装，因而遗漏。现在 `src/data/atlas-systems.js` 独立登记 `homeport-ring`，与 `imp-elysanthem` 准晶环城、`imp-station` 泊位分开。土星首页可直接驾驶。其他恒星系的 07 母港按钮先跃迁，再点环上标签进入原生飞行。
- `homeport-miniature.js` 在 07 保留 10∶1 环体比例，内壁有海岸和港灯。`system-arrival.js` 将恒星置于环孔内，跟随环状波减速、侧移和拉远，母港用 3.61 秒，其他目标用 2.97 秒。`frost-inlay.js` 在星图和驾驶场景共用星舰的冷暖反射、边缘光和推进光。星图默认追尾，V 可切回第一视角。
- `approach=homeport-ring` 从环轴斜上方进场，停靠距离按 `4450 × max(1, 0.94 / aspect)` 个场景单位适配窄屏。仅这个入口在舰体和环体加载时短暂停住镜头，最多等待 2.4 秒后继续。保留原有 `arrival=homeport` 到港流程和手动驾驶的出发位置。
- 过去俯冲高度只在状态事件更新，Shift+P 被中止分支拦截。现在按渲染帧读取护盾距离或离地高度，Shift+P 轮换航线，Esc 或点提示条接管。俯冲时省去护盾大卡和共鸣进度弹窗，仍记录发现和触发音效。手动驾驶保留提示与对接按钮。
- 本地验收记录位于 `D:/SolarAtlasLogs/quiet-rings-01a2892c/`。主图谱 `lumen-build.json` 与最终星舰 `halo-build.json` 对应 `9D0CDA52D903`、`4C556DA13AFB`。隔离 Edge 核对本机 4387 服务、页面标题、DOM 和两个构建哈希。桌面 1440×840 的 `dawn-result.json` 覆盖远古星门出发、V、环状波、拉远、环上标签、天穹俯冲、切航线、接管和回到 07。390×844 触屏模拟 `halo-result.json` 从首页直达，飞到离地 180 km 时点击接管并回到追尾驾驶，另测 07 下拉跃迁。`halo-checks.json` 的 69 项定向检查全部通过，最后一轮复用 68 项、执行 1 项。未做实体手机、全量发布门禁或线上验证。

### 2026-12-19 深空探索星域接入远征恒星系

- 原因。主图谱的 07、星图搜索和系外跃迁只读取远征预设，星舰版另有 11 个星域。同名条目可能有完全不同的行星。从银河系进入时，部分星域还会落到程序生成的星系。只在星舰版加导航无法修复这些入口。
- `src/data/atlas-systems.js` 给 11 个星域加 `flight-` 前缀，保留原 12 个目的地及旧存档 ID。07 下拉、G 系外跃迁、星图搜索和返回片段使用同一目录。05 的探索标记由 `enterMappedSystem` 解析，太阳系保留 Sol 入口，帝国核心在 07 单列。星图星域并非 23 个互异的实测恒星系。
- `src/explore/session-catalog.js` 共用天体层级和主星现象。07 及舰内全景是压缩轨道，`flight-landmarks.js` 表现星门、环城、站点、彗星和小行星带。星门复用原 GLB 与能量膜，环城用三叶环廊的低细节模型。星舰飞近仍走原探索场景，按原始 ID 用 `roam` 或 `approach` 定位。准晶环城和生态母港是两个目标。
- `src/scene/system-arrival.js` 从跃迁制动阶段锁定目标，使用星舰的 `WarpFraming` 和 `system-views.js`，跟随近处天体再拉回当前全景。行星镜头按向阳侧和实际显示尺度选取。环状波共用 `warp-exit-ring.js`。手动操作可接管，减少动态效果和奇观接力航线不强制拉远。
- 奥林匹斯星环已撤掉虚构星鳐群、呼唤与伴飞奖励。E 保持扫描。旧遭遇记录只在界面转换为观测，不重写玩家存档。原有地表调查与自由驾驶分开。土星首页点「深空探索」仍可直接驾驶，点「星图」或按 M 可进入远征。未传参数的探索版仍从母港开始。
- 本地证据目录为 `D:/SolarAtlasLogs/quiet-rings-01a2892c/`。去除星鳐的阶段验证见 `helm-result.json`，覆盖旧档显示、扫描、冰月降落和回舰。最终主包与探索包见 `lights-build.json`，构建分别用时 1.48 秒和 12.22 秒，SHA-256 前缀分别为 `A66AE6232941` 和 `72CB5C30EBDC`。`lights-checks.json` 定向 62 项通过，执行 12 项、复用 50 项、跳过 0 项。`check-flight-systems` 核对 23 个目的地、102 个星域对象（含 62 个行星和卫星）的映射、星舰链接和抵达镜头收束。
- 隔离 Edge 使用本项目 dist，核对了页面身份及主脚本和探索 HTML 的哈希。`lights-result.json` 记录 11 个星域逐个跃迁再返回太阳系（91.41 秒），各有制动、展开和全景截图。`through-result.json` 记录土星首屏 → 07 → Kepler-22 → 银河系 → 返回同一恒星系 → Kepler-22b 星舰飞近和返回 → 准晶环城 → 舰内星域跃迁至卡冈图雅 → 切回全景（72.27 秒）。`phone-result.json` 记录 390×844 触控模拟，选择猎户座远古星门、飞到门前、进入舰内 07 及打开直达链接（32.57 秒）。这些是操作序列总时长。未逐一驾驶星舰飞近全部 102 个对象，未进行实体手机、完整发布门禁或线上验证。

### 2026-12-18 深空远航、穿行续飞与飞行纪念照

- 星图有 82 个穿行目标，逐站选择时很容易在抵达后失去方向。现在可从右下角 **深空远航** 或星图 **远航** 进入三条主题路线，每条三站、每站三个实际采样点。探索版直接入口可带 `?expedition=horizon`、`?expedition=aurora` 或 `?expedition=sunward`，不带参数时仍保留母港开场。
- `expedition.js` 根据当前星系复用 `warpToWonder` 或 `startWarp`。航线归属只在成功出发并抵达指定目标后绑定到本次穿行对象。单飞、回波和全程进度分开。九张预览来自本地实飞，源图见 `D:/SolarAtlasLogs/odyssey-01a2892c/stills.cjs` 同目录。使用 WebP 内嵌到探索版，九张共 908362 字节，无外部图床。
- `expedition-log.js` 在 `atlas.explore.expeditions.v1` 记录每条航线的当前站和本次实际经过的航点。原有 `passageProgress` 是历史到访记录，无法单独判断一次远航做到哪一步。`resumePass` 只接受与到访记录相符的连续采样掩码 1 或 3，按目标最新位置重建入场坐标，朝向下一航点。改变巡航视角不会结束穿行。切到星系、银河系，或打开星图、相册时，飞船保留相对目标的位移，暂停采样。
- `expedition-print.js` 在实际采样的 WebGL 帧保存无界面缩图。试飞时，按 16:9 居中裁切会丢失竖屏画面下方的飞船，因此每帧按原比例留存。九个航点全部竖拍时导出 1044×2224 的 PNG，横拍或混合方向导出 1680×1360，并用原画面的颜色填充留白。旧缩图可以继续使用，已裁掉的画面无法还原。未留存的航点会明确标出。单飞此站保留整条记录，重飞全程替换该航线的实拍记录。手拍明信片另用 `postcard-store.js` 在本机 IndexedDB 保存最近 24 张，存储不可用时退回内存并提示下载。
- 手动驾驶的指向分两步算。`readBearing` 按舰艏和当前航点给出转向角，`passCue` 根据相机投影定位光标。镜头在转动时，两者可以暂时不同。正后方的目标固定给出侧向提示。手机横屏要同时避开左上面板和左下摇杆，把光标直接移到面板右侧会让左转目标越过屏幕中线。`targeted-e.json` 里记录了这个失败用例，修正后验证了 1440×840、390×844、844×390 三种布局。回波刻度只在追踪未知信号时出现，领航时收起光标。
- `tools/run-checks.mjs` 接入穿行、回波、续飞和远航检查。证据在 `D:/SolarAtlasLogs/odyssey-01a2892c/`。本地工作树以 `44d4e54` 为基线，探索版 `build-h.json` 记录构建耗时 9.67 秒和 SHA-256。定向检查 `targeted-h.json` 通过 55 项，35 项执行，20 项按输入哈希复用，0 跳过。覆盖 11 个星系的 82 条穿行路线、246 个采样点、17 类几何的 34 个续飞场景和 164 个测向用例。
- 相册专项见 `album-result.json`，使用独立无头 Edge 模拟触控。领航中从拍照提示打开相册，等待 3 秒后距离和采样无变化。连拍 25 张，刷新保留最近 24 张，删除后刷新剩 23 张。禁用 IndexedDB 后验证仅本次有效的提示和本轮照片。此专项在调整航点指引前的探索版 C 执行。
- `f-result.json` 是探索版 F 的完整远航实飞，46 步耗时 223.32 秒，包含画面等待和导出。三条路线 9 站、27 个航点全部完成。手飞经过星环首个航点，再交给领航。黑洞途中开图 5 秒保持距离和进度，跨视角、刷新后可续飞。单飞重访后，重新导出的九宫格与原图哈希相同。`pilot-result.json` 为同构建触屏模拟，横屏偏航 124° 后拖回并长按推进，随后跨星系追踪，穿过首个信号才显示名称和航点距离。
- 最后两轮调整远航照片。`g-result.json` 验证极夜航线竖拍和光的尽头横竖混拍，刷新后两组 PNG 均逐字节一致。目检发现纵向画布仍在用旧尺寸铺底，1360 像素以下出现透明区域。改用实际画布尺寸后，`h-result.json` 记录 69.92 秒的极夜航线复飞、刷新和导出检查。`h-aurora.png` 全图透明像素为 0，两次导出哈希相同。无头 Edge 验证的本地服务与探索版 H 文件哈希相同。未覆盖实机、全游戏发布门禁或线上环境。

### 2026-12-18 合入 44d4e54 后的回归检查

- 本地 `codex/quiet-voyage-01a27527` 从 `750eeef` 快进至 `44d4e54`，新增 18 个球体模块并更新 `src/scene.js`。快进前后 25 个未提交文件的哈希一致。当前构建包含工作树中的搜索与航迹功能，仅检出 HEAD 无法还原全部本地功能。
- 证据目录 `D:/SolarAtlasLogs/quiet-44d4e54-01a27527/`。主图谱和探索版重编分别用时 1.25 秒、8.29 秒。探索版 SHA-256 为 `978c52af6ea39e114db7d3bb7a983a90809007e287e67987b5b8efb8733ac3b8`。targeted 通过 45 项，44 项执行、1 项缓存、0 跳过。航线检查覆盖 82 个目标、246 个航点、820 次航线选择和 164 个测向用例。
- `globe-factories.log` 核对了 10 个预设星系的 49 个球体模块，均能实例化并生成网格，在主场景至少有两处构造调用。首批两个模块沿用各自的材质标记，其余 47 个使用通用标记。独立无头 Edge 抽验 Beacon I 07 → 09 → X 返回，见 `beacon.json` 及同名前缀实拍，未逐颗重拍。
- `integrated.json` 覆盖主图谱出航、黑洞测向手飞、系内卫星、脉冲星领航与普通跃迁。另存搜索验收脚本和 `full.json`，实测搜索、收藏重载、首次发现、取消收藏后保留进度、搜索天穹俯冲返回母港巨环内侧及系内恒星穿行。两次浏览器流程分别为 61.78 秒和 56.25 秒，含加载、等待和截图。未执行完整发布门禁，未推送或部署。

### 2026-12-18 深空星图搜索与我的航迹

- 原来只能在当前星系的回波列表重访已发现天象。现在 `route-book.js` 从星系目录与 `sky-pass.js` 读取 82 条航线和三站名称。搜索结果通过 `startWarp(systemId, id)` 或 `skyPanel.launch(id)` 直接进入穿行。普通星系、母港巨环内侧和本地空间站沿用原跃迁入口。按 M 打开、/ 搜索，输入框里输入字母 M 不会误关星图。
- 收藏使用 `atlas.explore.bookmarks.v1`，与实际飞过的航点掩码分开。存储不可写时收藏仅本次有效。重访从首站开始。默认驾驶的宇宙图谱和天体导览移到舰桥。矮屏保留进度计数、收起三站名称。
- 本地 `750eeef` 加工作区改动，探索构建 SHA-256 前缀 `e419275b65b4`。服务 PID 31004 的 4387 端口指向本仓库 dist。独立无头 Edge 在 1360×768 实飞黑洞、首航点、返航入环和帝国主序恒星，390×844 和 844×390 检查星图布局。见 `D:/SolarAtlasLogs/quiet-nav-01a2892c/full.json`、`progress.jpg`、`ring.jpg`、`local.jpg`。早期 result.json 假设返航后自动选中恒星，实际锁定中转站，最终脚本显式选择恒星。航线与回波脚本覆盖 246 航点和 820 个组合，未逐条浏览器实飞。未发布。

### 2026-12-18 合入 750eeef 后的回归检查

- `codex/quiet-voyage-01a27527` 从 `08f7e4d` 快进到 `750eeef`。增量只有 24 个 `orbit-globe.mjs` 和 `src/scene.js`。快进前后 23 个本地改动文件的 SHA-256 一致。未推送或部署。
- 本地证据在 `D:/SolarAtlasLogs/quiet-750eeef-01a27527/`。主图谱和探索版分别重编用时 2.72 秒和 14.50 秒。合流后 targeted 用时 21.09 秒，45 项通过，含 1 项缓存命中，0 跳过。31 个球体均能实例化并生成网格，主场景中每个构造函数至少有两处调用，见 `globe-factories.log`。该项检查不代表逐颗实拍。
- 隔离无头 Edge 用图谱返回参数选中 Boreas，点击抵近第一视角进入 09，再按 X 回到 07，见 `xkey.json` 和同名前缀截图。Esc 不会从近轨返回。独立出航检查用时 74.60 秒，含加载、等待与截图。`integrated.json` 覆盖主图谱出航、黑洞测向手飞、系内卫星、脉冲星领航、下一条回波及普通星际跃迁。

### 2026-12-18 跃迁后手动测向

- 原先跨星系追踪的离场朝向与第一段航线完全相同，直推就会揭晓目标。现在仅对首次系外追踪在制动前偏转舰艏，竖屏约 10°，横屏最多 17°。保留原始采样点和领航路线。已记录的目标、系内穿行、普通星际跃迁和环状波不改。
- `src/explore/echo-bearing.js` 在船体坐标下计算实时方位，使用随天体运动的首个采样点。首个脉冲自动发出，E 或探测按钮可再次触发。空间点云复用一个几何体，声音经原舰桥开关，音程继承星图模拟信号，左右声像按舰艏方向计算。仅穿过采样区后写进度。领航、隐藏界面或结束穿行时收起探测提示。
- 近距离的角误差会放大。首次对准用 5° 上限，已捕获的航向按距离和采样半径保留余量，避免飞船仍能穿过采样区时丢失光标。复现时先对准，再偏转约 3°，直推至距采样点 0.21 倍天体半径。定向检查还覆盖天体移动、接管、重复探测、已知目标和实际采样。

- 本地验收目录 `D:/SolarAtlasLogs/quiet-bearing-01a27527/`，基线 `08f7e4d`，探索版产物哈希在 `served.sha256`。探索版重编用时 17.95 秒。定向检查通过 164 个测向用例、820 次航线选择、404 组姿态、82 个目标的 246 个采样点及 459 次镜头投影。
- 独立无头 Edge 的 `finalFlight.json` 与同名前缀截图记录主图谱进入、黑洞手飞、系内卫星进出、脉冲星领航、下一条线索与普通跃迁，全程 77.42 秒。`finalTouch.json` 记录 390×844 触控模拟，拖动、长按推进穿过第一点、领航完成三点，全程 63.57 秒。用时包含测试等待和截图。未对真机、耳机听感、线上环境或全量可玩门禁作结论。

### 2026-12-18 跨星系回波与跃迁交接

本地分支 `codex/quiet-voyage-01a27527` 已快进至 `08f7e4d`，复用其中天狼星系的 07 和 09 接线。本轮未修改主场景或天体专属目录。下方 `e9065c9` 记录对应前一阶段。

- `src/explore/echo-routes.js` 从其他星系选最多三道未辨认信号，优先不同星系和现象。波形与音程序列按目标 ID 生成，均为模拟。点选、出航和抵达不写航点进度。首个实际采样揭晓来源，三点完成后可主动查看下一条线索。
- `ExploreScene.startWarp(systemId, signalId)` 在目标场景建好后按当前天体位置构造 `planPass`。制动跟随原生网格，在同一次跃迁末端切到追尾驾驶。未传信号 ID 时保留全景展开和母港入环。小天体用 `passScale` 同步缩放舰体和镜头，结束时一起恢复。
- 系内起跳旧镜头直接跳到曲线切线，近景速度线只改变透明度。现在 `WarpFraming.local` 用舰体坐标下的距离、角度和画面偏移过渡，160 条近景流线通过实例速度和累计行程在顶点着色器内移动。出口环状波保持原实现。此处未测帧率增益。
- 本机证据目录为 `D:/SolarAtlasLogs/quiet-warp-01a27527/`。主图谱与探索版分别由 `build.mjs` 和 `tools/build-explore.mjs` 重编。独立无头 Edge 实测见 `voyage.json` 与同名前缀截图，包含桌面手飞辨认、竖屏卫星进出、脉冲星三航点、下一条线索和普通跃迁。检查脚本 `tools/check-echo-routes.mjs` 覆盖 820 组出发星系与外系信号组合、404 个转向机位及 82 个信号的区分度。另见 `warp-framing.probe.mjs.log`、`check-sky-passes.mjs.log` 与 `check-atlas-warp-drive.mjs.log`。组合检查不等于逐条浏览器实飞。

- `last.json` 为隔离浏览器的收尾测试，预填其余航点，只保留 `imp-gas-moon` 未辨认。实测从船帆座跨星系抵达、三点完成、列表切换到天象航线并跃迁进母港巨环。此测试不使用玩家存档。

### 首版导航

2026-12-18 本地导航重构，基线 `e9065c9`。默认入口由 `light-chase-hud.js` 创建，主图谱顶栏只在退出追光后出现。两个界面都有启航入口。银河总览无选择时从帝国核心母港启航，有对应航线时保留定向跳转。

- `src/explore/voyage-chart.js` 读取现有星系目录和 `getIntraWarpTargets()`。未知回波由 `skyFamily` 映射到模拟线索，使用 `skyPanel.launch` 和原飞行航点。穿过航点才记录，选中或跃迁不会解锁。重访读取 `sky-navigation.js` 的 `passageProgress`，存储被拒时仅在本页保留。完整操控偏好单独保存在 `atlas.fullHelm`。
- `tools/check-sky-passes.mjs` 验证 11 星系、82 目标、17 类航线、246 航点。折湾阶地、楔带和双湾碎岸由原生地表呈现，分别断言指定 ID、航线类型与零通用附加物，其余航线仍检查特效对象及释放。此测试只检查航线与图层，不评价地表画质。
- 本机记录在 `D:/SolarAtlasLogs/quiet-voyage-01a27527/`。主图谱和探索版分别运行 `node build.mjs` 与 `node tools/build-explore.mjs`。独立无头 Edge 的 `helm.json` 记录土星首屏启航、巨环俯冲与退出、仪表切换、系内跃迁、领航辨认首个信号、银河视角和跨星系抵达。图谱导航见 `atlas.json`。旧的 `journey.json` 在追光首屏找隐藏入口，`voyage.json` 的 35 秒页面加载等待超时，均为诊断记录。浏览器只抽验代表航线，未做全量原生天体验收或发布。

## 架构与文件边界

`index.html → src/main.js → src/scene.js → src/scene/` 是主图谱调用链。`main.js` 负责输入、导航、远征状态和 UI；`AtlasScene` 负责渲染、拾取、镜头与场景切换。`explore.html → src/explore/explore-app.js → src/explore/explore-scene.js` 有独立飞行、星域和交互控制；`combat.html → src/combat/combat-app.js → src/combat/combat-scene.js` 有独立战斗入口。主图谱、探索版与独立战斗模块通过 [返回编码](../src/atlas-return.js) 传递可恢复视图，通过 [远征账本](../src/expedition-ledger.js)、[储存桥接](../src/save-bridge.js) 与 [战斗账本桥接](../src/combat/combat-ledger-bridge.js) 在浏览器同源下共享数据。共享入口、构建、浏览器和缓存归主会话协调，专项文件所有权按当次任务划定。

## 按任务查阅

以下为开发验证入口，运行前确认授权和资源所有权。路径代表调用链起点，按实际影响面扩展。

| 任务 | 文档与 Skill | 源码入口 | 定向验证 |
| --- | --- | --- | --- |
| 宇宙尺度、坐标、轨道、观测数据 | [尺度 Skill](../.agents/skills/cosmic-scales-and-orbits/SKILL.md) | [world-data](../src/world-data.js)、[观测目录](../src/data/observational-catalog.js)、[AtlasScene](../src/scene.js) | `npm run check:targeted -- --files src/scene.js src/world-data.js`，对变动的尺度验证两种轨道模式、拾取与来源标签 |
| Three.js、银河、恒星系、行星 | [银河渲染与性能](galaxy-visual-performance.md)、[主图谱画面复验](ATLAS_DRIFT_VISUAL_20261213.md) | [深空层级](../src/scene/deep-field-scenes.js)、[猎户臂](../src/scene/orion-arm.js)、[太阳系细节](../src/scene/celestial-showcase.js)、[冰巨星与卫星](../src/scene/ice-giants-and-moons.js)、[极端奇观](../src/scene/extreme-wonders.js)、[遗迹星云场](../src/scene/remnant-sky.js) | `node src/galaxy-layout.probe.mjs` 或对应任务检查，比较总览和焦点实景 |
| 跨尺度运镜、导航、手机与触控 | [导航复验](ATLAS_DRIFT_REVIEW_20261213.md#主图谱导航巡游与地表)、[尺度 Skill 的导航参考](../.agents/skills/cosmic-scales-and-orbits/references/navigation.md) | [目录](../src/atlas-destinations.js)、[巡游](../src/ui/voyage.js)、[HUD](../src/ui/hud-overlays.js)、[穿越](../src/scene/scale-warp-tunnel.js) | `node tools/test-atlas-return.mjs`，实际页面断言目标 ID、目录、返回状态、取消与窄屏触达 |
| 地球再入、月球动力下降与镜头 | [地球与月球飞行](EARTH_MOON_FLIGHT.md) | [航迹](../src/scene/earth-moon-flight.js)、[相机](../src/scene/entry-view.js)、[天空](../src/scene/earth-moon-view.js)、[着陆区](../src/scene/earth-moon-terrain.js) | `node tools/check-earth-moon-flight.mjs`，实测近轨分层、进近、穿云或动力制动、切换镜头和返航 |
| 地球云型、体积与日照 | [地球云场](EARTH_CLOUDS.md) | [低云与卷云](../src/scene/earth-cloud-model.js)、[中层云](../src/scene/earth-middle-clouds.js)、[积雨云](../src/scene/earth-convective-clouds.js) | `node tools/check-earth-cloud-model.mjs`，复拍云下、云中、云顶和近轨 |
| 地球草坪、花园、风车农场与贴地飞行 | [晴日湖谷](EARTH_DAYLIGHT.md) | [花坛和远草](../src/scene/earth-alpine-flora.js)、[农场与观景台](../src/scene/earth-estate.js)、[湖谷高程](../src/scene/earth-watershed.js)、[飞行控制](../src/scene/earth-free-flight.js) | `check-earth-meadow`、`check-earth-watershed`、`check-earth-free-flight`，实测步行、返航停泊和低飞转弯 |
| 地表生态、地形、天气、降落 | [从环火轨道到停机坪](MARTIAN_SURFACE_SKY.md#从环火轨道到停机坪)、[光穹计划](ATLAS_DRIFT_AURORA_20261213.md)、[骨架与降落设计](SPEC_C_SKELETON_FUSION_AND_DESCENT.md) | [地表远征](../src/scene/surface-expedition.js)、[地形细节](../src/scene/aurora-terrain-detail.js)、[生态](../src/scene/expedition-ecology.js)、[天气](../src/scene/expedition-weather.js)、[进近](../src/scene/planet-approach.js) | `node tools/check-mars-entry.mjs`、`node tools/check-terrain-detail.mjs`，复核同一地点进近、着地、返回和重新进入 |
| 角色骨架、运动、相机及交互 | [地表转身与跑酷衔接](ATLAS_DRIFT_AURORA_20261213.md#地表转身与跑酷衔接) | [动作状态](../src/aurora-motion.js)、[动画](../src/scene/aurora-locomotion.js)、[角色](../src/scene/aurora-traveller.js)、[相机](../src/scene/aurora-follow.js) | `node tools/check-aurora-motion.mjs` 与 `node tools/check-aurora-trial.mjs`；现场复核急停、侧移、落地和后随 |
| 建筑、飞船、巨构、材质与镜头 | [造型判据与联测交接](art-direction/ELYSANTHEM_FORM_STUDY.md)、[ELYSANTHEM Skill](../.agents/skills/elysanthem-cosmos-craft/SKILL.md)、[探索舰](art-direction/EXPLORER_STARSHIP.md)、[轨道港](art-direction/orbital-port/DESIGN.md)、[概念模型](art-direction/model-sheets/README.md) | [色板](../src/scene/elysanthem-palette.js)、[探索设计](../src/explore/elysanthem-design.js)、[星舰 Blender](../tools/blender/build_starship_explorer.py)、[巨构 Blender](../tools/blender/build_megastructures.py) | `node tools/check-elysanthem-style.mjs`，对应入口复核远中近剪影、航道及光影 |
| 深空探索、飞控、入港补给 | [探索专题](ATLAS_DRIFT_INTERSTELLAR_20261213.md)、[舰桥设计](SPEC_A_BRIDGE_AND_ORBITAL_WEAPONS.md)、[环城设计](SPEC_B_EQUATORIAL_RING_COLONY.md) | [探索应用](../src/explore/explore-app.js)、[飞控](../src/explore/flight-controller.js)、[跃迁运镜](../src/explore/warp-cinema.js)、[泊位](../src/explore/harbour.js) | `node src/explore/flight-controller.probe.mjs`、`node src/explore/warp-framing.probe.mjs`；独立驾驶、首次跃迁、重访、入港 |
| 存档、状态恢复、跨版数据 | [存档与返回](SAVE_AND_RETURN.md) | [账本](../src/expedition-ledger.js)、[迁移桥](../src/save-bridge.js)、[探索存档接线](../src/explore/explore-save.js)、[导航快照](../src/atlas-return.js) | 显式检查主/探索探针与同源往返，见专题 |
| 战斗、输入与音频 | [设计范围](SPEC_D_COMBAT_INPUT_AUDIO_LEDGER.md) | [战斗入口](../src/combat/combat-scene.js) | `node src/combat/combat-sim.probe.mjs` 与目标页面实操 |
| 性能、生命周期、构建与浏览器 | [工程验收](DEVELOPMENT_METHODOLOGY.md)、[帧时间与分配](../.agents/skills/elysanthem-cosmos-craft/references/visual-and-performance.md) | [调度与场景生命周期](../src/scene.js)、[检查 runner](../tools/run-checks.mjs)、[构建声明](../package.json) | 先定向，按交付范围选构建/浏览器门禁；采集阶段、帧时间和资源释放证据 |

## 历史与已知问题

### 2026-12-21 地球分层云、自由飞行与舰体比例复审

- 地球云场把局部对流塔限制在 1.55–12.8 km，并在 18–62 km 退出，远层云按高度衰减。证据与页面复飞记录在 `D:/SolarAtlasLogs/earth-atmosphere-flight-01a29448/next3/`。
- 地球手动飞行将 `A/D` 转向与 `Q/E` 侧移拆开，仪表移到左上角。`check-earth-free-flight.mjs`、`check-earth-cloud-model.mjs` 和 `check-grand-orbit.mjs` 通过。实机截图由 `ship-check-next3.json` 和 `ship-hud-next3.png` 索引。
- ELYSANTHEM、NIGHTWING、SOLARIS 通过统一变体接口驱动地表、轨道与宇宙追尾舰。三种舰体共享飞控接口和部分材质资源，同时保持独立剪影、推进布局与操控调校。近轨天体使用真实半径的可读性压缩映射，不能当作物理比例或完整轨道仿真。

### 2026-12-22 高空云层、地球进场与舰队驾驶复验

- 近轨地球改用大尺度天气图谱，云带带有纬向流动、切变、旋涡和间隙。进入 42 km 以上时切换到轻量轨道材质，9.2–26.5 km 逐步把天气图谱与局部云场混合，避免同一云壳铺满整个高空。
- 直接降落增加约 5.2 秒地球展开段，先显示带蓝色地平线和破碎云系的行星，再接入正常下降。目标页面的下降采样没有出现全黑帧。
- ELYSANTHEM、NIGHTWING、SOLARIS 现在使用独立的驾驶外形和推进调校。NIGHTWING 是低矮深色拦截舰，SOLARIS 是暖白色翼面滑翔舰，局部引擎光晕按舰体视图缩放，远景不会夸大飞船尺寸。
- 航线下拉菜单新增轨道、边缘高空、平流层、卷云、云中、山脊、谷地、花园、月球和火星等场景。`#fly=entry` 与 `#fly=orbital` 也可直接进入对应入口，离线 `file:` 入口会重定向到可用页面。
- `D:/SolarAtlasLogs/earth-atmosphere-flight-01a29448/fleet/r5.log` 记录了实际 Edge 复验。`quick5.log` 记录 58 项快速检查全部通过，`target-final.log` 记录地月、云层、轨道和地表定向检查全部返回 0。

- [当前状态与优先级](PROJECT_COMPLETION.md)、[阶段历史目录](archive/README.md)。阶段记录中的结论绑定当时输入。
- [银河视觉与性能案例](galaxy-visual-performance.md)、[极端奇观着色器复盘与光学红线](galaxy-visual-performance.md#极端奇观着色器复盘与光学红线)（加法自乘陷阱、发射/消光解耦、同源场复用与横向标杆验收）、[卫星地平线与母星同框](galaxy-visual-performance.md#卫星地平线与母星同框)（近轨构图、冰面与极光、双视角复查）、[星舰与环城迭代复盘](art-direction/STARSHIP_AND_RING_RETROSPECTIVE.md)。
- [融合蓝图](MASTER_BLUEPRINT.md) 和 [跨仓库对齐](CROSS_REPO_ALIGNMENT.md) 记录设计与移植边界。接手旧规格时从对应入口核对实现。
- [本地 Agent Hub](AGENT_HUB.md) 提供适用时的队列接线。主对话选型、分工、升级条件和额度记录见[模型调用规则](MODEL_ROUTING.md)，共享资源归属见[执行约定](../AGENTS.md)。

### 2026-12-22 飞船与深空色彩统一

- 新增 `src/scene/space-palette.js` 作为舰体、引擎、尾迹、星点、星云和银河层的共享色板。主图谱的 `createCosmicCruiser`、`createFrostStarship` 与 `createElysanthemSkiff` 均从同一套冷蓝能量、珍珠白舰壳、香槟金边缘和暖星光取色。
- Frost 星舰的高光和编织纹理改为读取 `uTonesA/uTonesB`，切换色板不需要重建几何。三种可驾驶舰体继续保持独立剪影、推进布局和飞控参数，变体切换会保留深空统一色调。
- `tools/check-space-palette.mjs` 通过舰体着色器、变体切换、调色板注入和环游舰接线。隔离 Edge 的银河视图实测无 pageerror 或 WebGL 错误，`D:/SolarAtlasLogs/atlas-flight-atmos-1222-1839/ship-space/report.json` 记录了环游入口和 ELYSANTHEM、NIGHTWING、SOLARIS 三次切换。
- 当前单文件发布包为 `ATLAS-DRIFT-Flight-20261222-2254.html` 与 `ATLAS-DRIFT-Lowpass-20261222-2254.html`。前者在隔离 Edge 的银河入口无错误并完成舰体按钮切换，后者断网启动进入 `地球 地表`，低空机位报告无错误。证据在 `D:/SolarAtlasLogs/atlas-flight-atmos-1222-1839/ship-space-release-2254/`。
- 统一改动后的 targeted 门禁为 54 项通过、47 项缓存、7 项实跑、0 失败、0 跳过，日志目录为 `D:/SolarAtlasLogs/univee-remake2-20261222/checks-225616/`。
- 本轮的统一目标是科幻游戏化视觉，未继续追求真实摄影材质。单文件仍由 `build-html.mjs` 生成，发布前需要以当前构建重新生成文件，不能沿用旧哈希。
## 维护方式

功能变化后更新对应任务行和专题，只把影响当前决策的最新证据写进状态索引。专题内按「现象 → 根因 → 处理 → 适用范围 → 证据 → 遗留」维护复用经验。项目引用使用相对链接。外部日志保留运行目录、文件名、哈希与可复核摘要。项目 Skill、专题与引用它们的入口一并进入版本控制，干净检出复核链接和 Skill 发现。

### 2026-12-22 地貌群系、夜空与湖面复验

- 地球远景新增湿地、森林、草原/农田、干旱沙地和山地宏观分区，西侧有红砂岩峡谷，东侧有火山环湖。两块地貌复用地形高度图，中央基地与旧湖谷保持原碰撞高度。
- 夜景由天空着色器统一生成月亮、银河带和多尺度星点，云体继续位于天空与星体之间。低空月盘会适度放大以保证可读性，近轨保持实际角尺度。
- 湖面增加风向波列、短周期碎浪、白色浪尖和夜间冷色月光反射。湖岸城市使用稀疏道路、楼群窗灯和少量青色标识，城市光只在陆地夜侧出现。
- 新增飞行入口 canyon、volcanolake、volcanolake-close、volcanolake-panorama 和 citynight。独立 Edge 复拍已确认峡谷红砂岩台地、火山暗色环山、湖面多频风浪与白色浪尖均进入实际画面。湖山全景机位位于湖岸外侧，最终参数为 520 m、(10450,-6250)、yaw .78、pitch .06，并把直接飞行入口的光照固定为白天。夜景入口由道路、楼窗灯、月亮和银河共同验收，夜空增加次级银河结构、三层星点群、月亮多层晕光和城市细窗格/路灯 halo。静态门禁和最终结构化结果写入 D:/Projects/univee-remake2/logs/earth-terrain-night/final-lake-city/report.json。

### 2026-12-22 云层距离 LOD 与高空连续过渡

- 根因是 26.5 km 以上 `synoptic=1` 直接跳过低、中、高体积云和积云塔，只剩两个简化云盘，下降到阈值以下才重新出现细节。
- 现在 9–36 km 以连续权重叠加体积云和远景云盘，32 km 仍保留大尺度天气轮廓，12 km 进入明显的局部云团，6 km 进入云底、积云塔和山体同屏。远近变化不再由 26 km 的硬阈值触发。
- 低层、中层、积云塔和卷云的近端采样上限分别为 128/88/48/4，远处由射线距离逐渐降到 52/36/固定塔采样/固定冰云采样。三档实际页面高度分别读到 32.0、12.0、6.0 km，截图和结构化结果保存在 D:/Projects/univee-remake2/logs/earth-terrain-night/cloud-three-final-report.json。32 km 使用 CDP surface capture，12 km 和 6 km 使用独立 Chrome 页面截图，三档均无 pageerror 或 console error。

### 2026-12-22 32 至 6 km 连续下降复验

- 使用同一页面从 `#fly=stratosphere` 启动，真实按住 `Z` 从 32.0 km 连续下降到 12.0 km，再到 5.7 km。中间记录 25 个高度样本，未切换页面、未重建场景，下降序列单调，最大单秒高度变化 2.0 km。
- 12.0 km 和 5.8 km 在同一飞行过程中抓屏，均无黑帧、pageerror 或 console error。随后把 painting pass 的 alpha 重映射从 0.68 降到 0.42，6–12 km 增加平滑透视权重，GPU 渲染路径的结构化记录为 `logs/earth-terrain-night/cloud-transition-flight-gpu.json`，连续过渡门禁为 `node tools/check-cloud-transition.mjs`。
- 首次软件渲染复测在抓图后让页面主线程变慢，Z 输入只推进到 31.8 km。该次结果被标记为流程失败，后续改用 GPU 路径并取消下降前抓图，才得到可复现的连续下降证据。

### 2026-12-22 云层层次与地球自由飞行动感

- 低层云覆盖过密，着色后再次提升不透明度令地面缺乏层次。现以移动湿度场分隔云群和对应云影，保留积分得到的透射率。相邻视线共享距离采样边界，远处侵蚀细节通过三维纹理 mip 层平滑退去。卷云完整覆盖 9.28–10.02 km，中层云以球壳切线的最长弦规划采样，积云塔用加权深度与前景合成。远处仍能看到一条浅色云带。
- 原有镜头反馈主要依赖前进油门，只有垂直速度时缺少近场参照。现在 `earth-flight-motion.js` 用实际三轴速度驱动气流，用油门、加力、转弯率和速度变化驱动喷口及镜头。`earth-wing-wakes.js` 按航程保留两侧翼尖历史。首版松开 Z 时回正太快，收缓了垂直飞行的镜头响应并通过原来的帧间检查。详见[地月飞行](EARTH_MOON_FLIGHT.md#云层与自由飞行动态)。
- 本地单文件主图谱 SHA-256 前缀 `0bb326aae243`，探索版 `43b8c54c9215` 已构建。实际复飞使用主图谱、隔离 Chrome、GTX 1060、D3D11、1280 × 720。证据目录 `logs/cloud-descent/`。按住 Z 从 32.0 到 5.8 km，`descent/flight.json` 共 635 帧，其中 12–6 km 有 210 帧。单次高度变化最多 0.1 km，录制时最长间隔 167.3 ms。15 张原图及上下文、黑帧、局部亮度反转检查通过。对照 `descent/comparison.json` 的 61 个等权高度档，近白像素从 34.76% 降至 3.84%，下方蓝绿像素从 40.34% 升至 64.54%。视场与俯角也随速度改变，颜色指标只用于同航线观感比较，包含雪山和水面。
- 浏览器 MediaRecorder 曾漏掉约 4.3 秒，改为每个动画帧异步采集并按原时间戳合成。`descent/Cloud-descent.mp4` 收录 14 至 5.8 km 的 266 帧，原尺寸检查见 `descent/full-resolution.json`。`maneuvers/ATLAS-Flight.mp4` 去掉按 W 前的静止等待，保留 229 帧推进、加力、左右压坡、俯冲与制动。两段解码时戳误差均小于 1 ms。视角、悬停、恢复和关闭录屏的短测见 `views/report.json`。加力与直降的动画回调均值约 31.9 和 35.1 次/秒，不能据此推断其他设备帧率。未做全平台或线上验收。

### 2026-12-22 地球自由飞行加力与触屏操作

- 原先只有前进输入才能打开主推力，单独按住 Shift 或触屏「加力」时飞船仍然静止。现在由 `planet-approach.js` 识别独立按下，允许直接起步。制动、升降、侧移和悬停优先，松开这些输入不会意外触发前冲。`earth-free-flight.js` 加快了加力时的油门响应，保留原巡航与最高速度。
- `earth-flight-motion.js` 用当前加力与平滑值的差控制一次起冲，联动镜头后拉、视场和双喷口。`earth-boost.js` 只在加力及其衰减期间复制当前画面，沿航向绘制周边速度线与径向模糊，中央和仪表保持清晰。第一视角保留边缘效果，减弱动态时关闭。键位见[地月飞行](EARTH_MOON_FLIGHT.md#云层与自由飞行动态)。
- 触控面板曾因速度文字换行下移约 20 px，复按原坐标点空。现固定速度和高度各一行，触控设备的四个按钮均落在面板内。证据在 `logs/cloud-descent/boost-touch2/`。初版检查误把按压时既有的 0.97 倍缩放判为位移，`centers.json` 按相同采样核查了中心坐标、缩放和输入事件，五段中心偏移均为零。模拟触屏长按起步、移出松手、W 巡航、原位鼠标加力、松开回巡航，末速依次为 1480、0、816、1480、817 km/h。6 km 档从静止和巡航到仪表首次达到 1332 km/h 分别约 0.72 秒和 0.36 秒。这是单机的浏览器测量，未用实体触屏复测。
- 最终主图谱单文件 `e12aa6eeec35`，探索版 `bcdb8a7f2272`。本地隔离 Chrome、GTX 1060、D3D11、1280 × 720 复飞主图谱。证据汇总见 `logs/cloud-descent/build-boost2/verified.json`，同目录上一级的 `boost2/ATLAS-Boost.mp4` 覆盖左右加力键、压坡、制动和两种视角。实录 18.843 秒共 270 帧，编码时间戳最大偏差 0.9 ms，未检出黑帧或持续 0.45 秒的停帧。采集有开销，录像平均约 14 帧/秒，不能代表实际驾驶帧率。
- `boost2-descent/flight.json` 同版本从 32.0 连续下降至 5.8 km，共 669 帧，12–6 km 有 247 帧。最长采样间隔 100 ms，单次高度读数变化不超过 0.1 km。15 张原图、帧间亮度及 WebGL 检查通过，未发生页面退出或上下文丢失。20/60/120 Hz 控制与动效检查、舰体与场景检查均通过。未发布。

### 2026-12-22 低空贴地加速与高速压弯

- 低空速度反馈现在由离地高度、水平速度、转弯负载共同驱动。贴地时气流不会因旧的高度衰减而消失，画面边缘的径向速度线会沿航向掠过，入弯时加入受控的侧向拖影和一次压弯冲击。镜头视场、拉近距离、俯视角和偏航提前量都在同一帧读取，收油后平滑回正。低空起点新增 `#fly=lowpass`，位置是雪岭湖谷约 24 m。
- 翼尖尾迹加入短时翼面压力薄雾，高速转弯时出现并随舰体滚转。三舰共同接入 `setFlightLoad(boost, signedTurn)`，Nightwing 使用青蓝后掠承力面，Solaris 使用暖金导能弧，ELYSANTHEM 补充深色机尾承力脊和双弧灯带。原有双喷口、舰体变体、跨度和无尾环轮廓保持不变。
- 同版真实路线在隔离 Chrome、GTX 1060、D3D11、1280 × 720 完成。`D:/SolarAtlasLogs/atlas-lowpass-1222/lowpass2/flight.json` 共 607 帧，最低实测离地 18 m。加力后速度约 944 km/h，保持在 1235 km/h 左右完成左右压弯，航向从 000° 变化到 214°，再反向到 136°。三舰均实际切换并截图，页面无错误、无 WebGL 上下文丢失。
- 湖面近景增加短尺度破碎浪花，火山环湖陡壁增加分层岩色和雪线。`logs/cloud-descent/lowpass-descent2/` 同版 32.0→5.8 km 复飞通过六项云层检查。主图谱 SHA-256 为 `6dcea91138a2`，探索版为 `a11dc07afb21`。录像与逐帧图像均为本地验收产物，未线上发布.
- 远景山脊加入基于视距的蓝灰空气透视，近岸湖面保留深蓝绿反射，避免前中后景处于同一饱和度层。
- 3A 画面复审后收紧 src/scene/entry-view.js 的外拍追踪臂（中高空缩短约 25–30%），并在 src/scene/earth-watershed.js 降低湖水荧光青、增加深水蓝绿和受控 Fresnel。src/scene/elysanthem-skiff.js 增加暗色 ShadowKeelEdge，增强白翼在天空和水面的轮廓分离。重建后的实机低空加力达到 1008 km/h，船体、湖面、山脊和速度参照仍清晰。
- 本轮 targeted 检查 54 项通过，失败 0，跳过 0。最新构建 SHA-256 为主图谱 3a6f2cb421a6、探索版 a5936a35c3f7。仍有已知边界，山体与水面属于程序化艺术风格，尚未达到商业 3A 的真实材质扫描和全局光照级别，未做线上发布。

- 夜景复审：src/scene/earth-watershed.js 先应用夜侧地表抬升，再叠加城市道路与窗光，避免发光层被二次压暗。src/scene/entry-view.js 的可读月亮使用带晕光和陨石坑的 CanvasTexture。#fly=citynight 在本地 Chrome、GTX 1060、D3D11、1280 × 720 实机通过，报告位于 D:/SolarAtlasLogs/atlas-lowpass-1222/night-refine/final-report.json。

### 2026-12-22 地球飞行操控、峡谷与湖岸纵深

- 加力满舵原先几乎保持直飞速度，反打时滚转和航向同时滞后。`earth-free-flight.js` 分开控制发动机和转弯负荷，按飞行状态加快滚转回正与反向转舵。`earth-flight-motion.js` 用侧滑、转向、刹车与离地净空驱动追尾臂，悬停和减少动态效果时清零。`entry-view.js` 以相机下方地面和屋顶限制追尾臂，轨道段提前拉开镜距。
- 原峡谷陡壁被单一暗色覆盖，湖岸是规则圆弧。`earth-landforms.js` 塑造砾石河床、阶地、岬角、侵蚀沟和火山鞍部。`earth-watershed.js` 依据坡向、距离及视场计算像素覆盖面积，让树冠、岩纹和短浪逐步淡出，山脊与谷底用高度差分光，保留高空大气散射。可从 `#fly=canyon`、`#fly=volcanolake-panorama` 和 `#fly=ridge` 复查。
- 城市原先只有贴地路网，另绘的月亮跟随镜头。`earth-moon-view.js` 接入现有 waterfront 楼体，改为天空方向上的单一示意月面。水面夜间采样附近城市倒影，驾驶和相机共用 `flightFloor`。夜间月面仍为艺术放大。旧版 CanvasTexture 说明仅适用于上一轮。
- 证据在 `D:/SolarAtlasLogs/atlas-flight-depth-1222-1808/`。主图谱单文件哈希前缀 `f36fd7519f77`，仅增加默认低空入口的离线版为 `f6b86c5af074`。`local-verified/report.json` 记录 Edge、GTX 1060、1600 × 900 的六个机位，`offline-direct/report.json` 记录断网从文件启动后连续加力、反打、回正、刹车，共 433 个采样帧，未检测到黑帧或上下文丢失。首次打开需要等待着色器准备，采样包含测量开销。未做线上发布。
- `tools/check-earth-turn-response.mjs` 覆盖 20、60、120 FPS 的双向转弯、损速、恢复、镜头和悬停复位。`tools/check-earth-flight-relief.mjs` 验证 15 个起点、峡谷与火山高度及 558 个楼顶净空。专项数据见 `response2/` 和 `review/`。工程 targeted 共 54 项通过，其中 51 项命中缓存。
- 双击 `ATLAS-DRIFT-Lowpass.html` 可直接进入 24 米掠湖。Edge 断网菜单从掠湖切换至峡谷、环湖全景、城市夜景，再回掠湖，见 `offline-switch/report.json`。同版主图谱在 Chrome 从 32 公里连续下降到 5.8 公里，共 660 帧，12 至 6 公里采样 232 帧，最大采样间隔 100.1 毫秒，无上下文丢失。见 `depth1222-f36fd-check.log` 与 `logs/cloud-descent/depth1222-f36fd/flight.json`。6 公里远处云带仍有可见水平分界，采样通过不能证明全程无卡顿。

### 2026-12-24 09:50 角色骨骼动作、室内楼梯与农田最终验收

- `tools/crew-motion.mjs` 为房前 ClaudeCode VRoid 骨架生成 `Idle`、`Walk`、`Run`、`Stairs`、`Jump`、`Slide` 六个动作。原始模型没有动画片段，现由 `J_Bip` 骨骼驱动，动作包含髋部、脊柱、腿、手臂、裙摆和长发跟随。
- `src/scene/future-ground-assets.js` 保留角色原始脚底偏移，外层移动根独占朝向，室外和室内共用同一个受控角色。`src/scene/future-habitat.js` 使用有状态的楼下、楼梯和二楼平台碰撞，18 级楼梯连续升高，避免楼板下误传送。
- GPU 实测记录在 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v5/walk40/helm-final/result.json`。NVIDIA D3D11，角色 119 骨骼，完整路线通过。实际走到入口、按 E 进入、沿楼梯到二楼、按 V 透过玻璃观察农田、下楼并离开。`window.png` 可看到 6 块田、灌溉渠、温室和 3 座风车，`climbing.png` 可看到角色在楼梯上。
- `src/scene/courtyard-farm.js` 以单个 InstancedMesh 批次绘制 360 簇作物。Blender 候选 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v5/walk40/farm-final/future-courtyard.blend` 重开通过，6 块田、1 个合并作物网格、2 座温室和 3 组旋翼驱动通过。
- `dist/atlas-drift.html` 已重新构建，30,782,117 bytes，外部资源为 0。尚未提交或线上发布。

### 2026-12-24 10:03 角色贴地与透景构图复核

- 室内端部竖向金色构件改为低透明度，不再压住第一视角的农田视线。受控角色 placement 下移 0.09 m，楼梯踏步视觉悬空明显减弱。
- 最新路线记录在 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v5/walk40/route-final-v3/result.json`，NVIDIA D3D11 下从落地到入口、进门、楼梯、二楼、透景、离开和农场行走再次通过，动作采样包含六种动作且错误数为 0。
- Blender 低三分之四农场复拍位于 `D:/SolarAtlasLogs/anime-catgirl-blender/facade-v5/walk40/farm-final-v2/farm-overview.png`，候选重开报告为 `farm-final-v2/reopen-check.json`。新构图纳入环境草地，仍保留 6 块田、360 簇作物、2 座温室和 3 座旋翼风车。
### 2026-12-28 火星实测地表接入主飞行

- src/scene/mars-flight-maps.js 让主飞行和地表场景共享 Viking 全球色图、MOLA 高程以及 viking-4-1、5-1、5-2、6-2 四张沿线分幅。资源通过 tools/bundle-mars-flight.mjs 复制到网页输出，也能由 build-html.mjs 内嵌到离线页面。src/scene/mars-flight-soil.js 和 mars-entry-view.js 使用同一条切线坐标，在球面和地表网格中保持方向一致。
- prepareFlightOrbit 对有实测资源的火星路线停用旧的独立程序球体替换，下降时继续使用同一解析球面，并在低空叠加 MOLA 坡度、Viking 颜色、沿线分幅和程序化细岩纹。createExpeditionTerrain 的碰撞网格、基地、道路和生态层仍由原有地表系统拥有。
- 改前基准在 mars-descent/before/，改后整条路线在 mars-descent/v4/。两轮均由隔离回环服务器和无头 Edge 实测，页面标题为 ATLAS DRIFT · 深空远征，WebGL 厂商为 NVIDIA GeForce GTX 1060。改后 data.marsSurface 从 fallback 过渡到 viking-mola-4，请求的四张分幅和两张主栅格均为 HTTP 200。按 L 进入下降、触地、步行、按 X 登舰和 Space 升空均完成，控制台错误数为 0。
- 这一接入没有把局部 HiRISE 或 Viking 分幅当作全火星高分辨率纹理。高分辨率只覆盖当前游戏下降走廊附近，落地网格内的风蚀、细石、基地生态和停机坪仍含程序化内容。浏览器编译记录中火星入口着色器首次链接约 3.46 s，发生在近轨预热阶段，下降切换本身没有再次出现同一条长编译等待。
