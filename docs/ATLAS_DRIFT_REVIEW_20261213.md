# ATLAS DRIFT 离线主图谱体验复核 · 2026-12-13

建议先打通「找到太阳系 → 选择行星 → 登陆 → 继续探索」这条路线。前半部分保留初测发现，文末记录后续修复与[主图谱导航、巡游和地表更新](#主图谱导航巡游与地表)。

[本机证据目录](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/) · [主文件及源码哈希](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/hashes.json) · [探索版及附加源码哈希](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/more-hashes.json)

## 1　首要问题是点名称可能选错星系

在 390 × 844 模拟触屏上，两次点击首屏「太阳系」文字中心均锁定 TRAPPIST-1。独立复测中，文字中心约为 (241, 508)，重载后点击标签小圆点约 (211, 508) 正确锁定太阳系。1366 × 768 鼠标点击文字未触发选中，点小圆点出现「进入太阳系 · Sol」。星体运动会改变坐标，需实时定位文字。

[点击前](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/confirm-before-span.jpg) · [点文字后](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/confirm-sol-span.jpg) · [点圆点后](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/confirm-sol-i.jpg) · [触屏记录](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/confirm-input.json) · [鼠标记录](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/mouse-input.json)

- 原因线索见 `src/styles.css:1269`、`src/scene.js:3289,3560` 和 `src/ui/hud-overlays.js:88`。标签层允许指针穿透，排版后文字偏离星体。画布优先在投影点附近 24 像素内找最近的太阳或探索星系，还会回退到星表拾取。
- 建议把稳定的目标 ID 传给标签，在现有点击判定中优先使用点下时的标签 ID，空白区域再执行三维拾取。拖动、双指缩放和双击仍走原手势判定。
- 验收时在初始、旋转和缩放后的视图分别点名称、圆点、星体，核对高亮、进入按钮和探索目的地。拖动标签不能误选邻星。

## 2　给手机目录留出选星空间

[目录截图](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/mobile-catalog.jpg)中，行星列表高 50 px，单行高 44 px，内容高 1378 px。面板内部高 268 px，内容高 368 px 且外层裁切，目录内登陆按钮顶部在 y=881，超出 844 px 的屏幕。实测仍能从顶部地表入口进入[地球地表](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/mobile-ground.jpg)。

建议调整 `src/styles.css:507` 一带的窄屏布局。目录用可展开底部面板，轨道间距、比例和时间合并进「显示设置」，选中项和登陆按钮固定在底部。验收目标为竖屏初次打开至少展示四颗行星，能滚到海王星并触达登陆按钮，横屏另验。

## 3　让任务提示随目的地更新

[选择地球后](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/desktop-earth.jpg)，顶部显示「地球地表」，任务卡仍引导去火星。随后实际进入地球，[扫描后](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/desktop-scan.jpg)任务卡也正确显示地球。`src/main.js:407,614` 在进入太阳系时写入火星提示，选星函数只更新详情等状态。

建议让任务卡、目录和地表按钮共享当前目标，统一使用「地球 Earth」等名称。未选择时保留推荐火星的引导。验收覆盖地球、月球、火星及取消选择，检查三处名称和实际落点。

## 4　返回主图谱时保留出发位置

[出发前](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/before-trip.jpg) → [深空探索](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/bridge-menu.jpg) → [返回后](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/after-trip.jpg)。从 07 的 TRAPPIST-1 进入探索版，实际抵达 trappist-seven。舰桥设置内「返回主图谱」回到 05 银河系，原选择丢失。[往返记录](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/bridge-report.json)

`src/explore/explore-app.js:980` 仅跳转主文件。建议将来源尺度、星系和天体 ID 作为经过白名单校验的返回参数传递，按需恢复镜头。用离线文件和分块版分别验证。直接打开探索版、参数缺失或失效时保留银河系默认入口。

## 5　让星图更容易读懂

- [银河总览](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/desktop-galaxy.jpg)默认优先展示当前目标和少量邻近地标。将臂名、距离放到悬停或点选详情，窄屏标签靠右时向左排版。观测资料、程序示意和虚构地点分别标明来源，尤其是太阳系与帝国核心之间的跳转。
- `src/ui/hud-overlays.js:75` 按层级选比例尺文字，`src/styles.css:1420` 线长固定 68 px。可读模式改为「尺度参考」，有物理映射的视图按相机与焦点深度动态计算。保留轨道压缩和天体大小的说明。

## 验证范围

用独立 Edge 158 无头进程与 SwiftShader 直接打开 `dist/atlas-drift.html`，核对标题、画布、网址及截图。桌面覆盖 1440 × 900、1366 × 768、1280 × 800 的不同操作，触控模拟为 390 × 844。首次按顺序测试时误选后太阳系标签离开视野，下一步等待超时，见 [首次记录](file:///D:/SolarAtlasLogs/atlas-drift-review-20261213-000529/touch-input.json)。复测改为重载后独立点按两处。部分运行出现 ReadPixels 警告。本次未测真实手机帧率、完整任务通关或线上版本。运行脚本、进程记录和原始日志均在证据目录。

## 2026-12-13 本地复验与实现

本节记录诊断后的修复。前文截图保留为修改前的对照。主文件 `dist/atlas-drift.html`、分块网页和 `dist/explore/atlas-explore.html` 已在本地重新构建。工作目录 [atlas-drift-fix-20261213-004154](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/) 包含改前备份、脚本和运行日志。

| 问题 | 实现与实测 |
|---|---|
| 文字选错目标 | `src/scene.js` 传递天体 ID，`src/ui/hud-overlays.js` 按标签实际边界拾取。按下时记录 ID，松开后仅在满足点按条件时选中。390 × 844 点文字、圆点均锁定太阳系。桌面拖动未触发选择，旋转并放大后点击名称进入 Sol。太阳邻域和猎户臂也验证了标签。 |
| 手机目录 | `index.html` 与 `src/styles.css` 改为竖屏底部面板和低高度双栏。390 × 844 初次打开列表高 276 px，可见 6 个完整条目，登陆按钮在面板内。可切换 AU 与时间流速，滚到海王星。844 × 390 横屏可选，360 × 640 实际点击登陆并进入地球地表。部分导航仍需横向滑动。 |
| 目标提示 | `src/main.js` 按选中天体更新目的地，目录同步中英文名称。地球、月球、火星和取消选择已复核。预设星系原来读取程序生成对象的 `gravityEarth` 和 `water`，现按其实际的 `gravityG` 和环境说明展示，并标注模拟性质。 |
| 探索往返 | 出站点击时用 `src/atlas-return.js` 编码出发位置，探索版通过固定的主图谱入口带回 URL 片段。主图谱按星表校验后恢复目标和相对镜头。离线 TRAPPIST-1e、分块网页月球往返均比对了目标、缩放、旋转和显示选项。网页另验证 AU 模式与 0.25 倍流速。未保存轨道时钟或逐帧画面，从地表和轨道入口返回对应天体的观测视图。 |
| 动态比例尺 | 按相机焦平面距离、投影矩阵和 CSS 视口高度计算。06 用 4.6 模型单位每光年，08 的 AU 模式用 39 模型单位每 AU。其他视图明确标为模型单位 u。实测银河缩放由 20 u / 76 px 变为 10 u / 51 px。仅表示焦平面投影间距，不能用来测量示意行星的直径。 |

### 验证边界

- [汇总](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/verified.json) · [输入与产物哈希](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/compiled.json) · [触控模拟](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/mobile-report.json) · [选星与取消选择](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/selection-report.json) · [离线往返](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/offline-report.json) · [网页往返](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/web-report.json)
- [手机目录](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/mobile-catalog.jpg) · [横屏目录](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/landscape.jpg) · [地球任务卡](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/desktop-earth.jpg) · [返回 TRAPPIST-1e](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/offline-return.jpg)
- 运行 `node tools/test-atlas-return.mjs` 与定向检查，另对 24 颗预设天体做往返参数检查、对刻度函数做 145 组检查。定向检查复用了依赖哈希未变的项目。构建和测试耗时均为本机运行时间，不能代替真实设备的性能测量。
- 桌面首次取消选择的固定坐标未解除火星焦点，保留 [原始失败](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/desktop-report.json)。补测先确认画布空白位置再点击，已返回总览。网页首次往返出现 404，独立记录确定为 [favicon.ico](file:///D:/SolarAtlasLogs/atlas-drift-fix-20261213-004154/http-diagnosis.json)，已在探索页补齐图标声明并复验。部分截图时有 SwiftShader ReadPixels 警告。
- 使用独立 Edge 无头进程和临时回环服务。未验证真实手机、独显性能、完整任务通关或线上发布。

## 主图谱导航、巡游与地表

### 入口和范围

- 顶栏「导航」或 `/`、`Ctrl+K` 打开星图。输入中文、英文、编号或本机保存的名字。上下键选结果，回车前往，Esc 关闭。星图按星表提供 6,329 条目的地记录，其中含 6,200 颗程序星。尺度入口、同一天体在不同图层的记录也计入总数。结果最多显示前 48 条。
- 「宇宙网 → 地球 · 巡游」串联宇宙网、拉尼亚凯亚、本超星系团、本星系群、银河系、猎户臂、太阳邻域、太阳系、地球、近轨道和进近着陆。巨引源作为独立观测入口保留。可以选择下一站、接管，或用画布拖动、滚轮、Esc 接管。下降中接管会先悬停。
- 选择行星或卫星后，详情页的观测对象写入本机发现档案。打开「我的发现」或点击档案里的对应条目可返回天体详情。地表扫描共用航点和发现记录，`Q` 扫描后显示目标名称、方向与距离。地表位置、动作进度和轨道时钟不做逐帧存档。
- 导航中可拍摄无界面 PNG。地表预览可切换自动、白昼、日落和夜空。手动时间保留至离开地表，自动周期按游戏时间压缩，减少动态效果时停止自动推进。影像和发现仅在本地处理。

### 实现与问题定位

- `src/atlas-destinations.js` 整合星图层级、程序星、太阳邻域、预设系统、行星与卫星。首次搜索缓存标准化字段。导航、巡游和档案都调用 `src/main.js` 的目标选择逻辑，避免将系外行星当作太阳系行星处理。自动巡游使用独立的镜头参数，手动接管才写回对应观测位置。
- `src/scene.js` 先按源场景中本地超星系团、银河系或太阳的实时位置推进镜头，过渡遮罩峰值处释放旧场景，随后拉近新场景。进入地球时复用进近通道。各层坐标系独立，使用压缩尺度和过渡遮罩，无法任意指定地表经纬度。巡游隐藏辅助线和标签，日常观测按窗口和焦点限制标签数量，调整曝光及辉光。行星高度改用屏幕导数计算法线，月球增加程序环坑与斜射光明暗，未引入实测高程数据。
- 原地形只在出生点附近细分。新增 `src/scene/landing-grid.js` 在 760 米见方的局部区域内使用 4、2、0.5 米嵌套网格，近景每 40 米重定位。边界共用顶点，避免高度裂缝。第一轮测试发现西北角的取整会留下共线三角形，改为朝两端角点对称取整。换区时复用重叠高度，在私有数组分帧生成法线、颜色和索引，完整后再交给显示和拾取。初次生成仍同步执行。
- `src/scene/aurora-terrain-detail.js` 按生态、种子、高度和画质复用三组九格实例池，避开停机坪、出生点和跑酷路线。天空、阴影、主光和雾色共用一个模拟太阳方向。地表光照和植物为探索玩法中的示意效果。
- 本次仅维护主图谱。星际探索会话单独维护双弧港、跃迁场景、探索版构建和项目索引。两端沿用 `atlas` 片段和 `standalone` 返回标识，串行使用共享检查缓存与浏览器。主图谱构建前后比对探索版离线文件哈希。

### 可复核记录

- [搜索检查](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/catalog/check-destinations.json)覆盖自定义名、层级和预设星系。[实例检查](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/detail.log)验证地表接触、回收、生态差异、低档减载和高空隐藏。
- [网格接缝与分帧记录](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/grid-sliced.json)覆盖中心、相邻分块、斜向移动、边界和返回，检查三角形方向、总面积、内部边的共享情况及法线。一次 40 米移动只重采 22,770 个高度，拆分测试共 13 次，最长 3.2 毫秒。这是 Node 中的一次地形计算记录，不代表整帧耗时。

### 实测与协作边界

- [模拟触屏记录](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/mobile-report.json)在 390 × 844 复测「太阳系」文字和圆点，均选中太阳系。行星目录首屏完整显示 6 条，列表高 276 px。844 × 390 横屏验证海王星，360 × 640 完成地球降落，再经导航返回月球目录。见[竖屏导航](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/mobile-map.jpg)、[小屏地表](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/mobile-landed.jpg)。
- 第一次[档案回访](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/visits-report.json)失败，截图显示任务卡遮住保存按钮。打开档案时收起任务卡，新增关闭按钮，桌面目录独立滚动。[复测](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/visitsPass-report.json)验证详情、登陆和关闭按钮的实际命中。给地球取名后刷新，用新名字搜索，在「我的发现」和档案中分别返回地球、TRAPPIST-1e。程序星 Nerith Drift 0201、11 个尺度入口、巡游手动接管和缩放后尺长从 76 变为 54 px 也通过。见[行星目录](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/catalog-desktop.jpg)和[我的发现](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/logbook.jpg)。
- 首次巡游在最后一步[超时](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/tour-report.json)。替换高度法线算法并为单星地表特化着色器，增加分阶段观察时间上限。[完整巡游](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/tourFinal-report.json)记录 10 个步骤，地球着陆后扫描出 12 米外的星纱鳐，跑离后目标变为左侧 37 米。检查日落、夜空、自动光照及无界面 PNG，实存 1,442,379 字节。见[地球](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/final-8.jpg)、[近轨道](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/final-9.jpg)、[地表移动](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/grid-run.jpg)、[夜景预览](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/light-night.jpg)。
- [独立 Edge 进程](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/tourFinal-proc.json)报告 ANGLE / NVIDIA GTX 1060 / D3D11。1280 × 800 带截图巡游约 86.2 秒，太阳邻域到太阳系、地球特写到近轨道两段分别间隔约 23.6 和 19.3 秒，包含驻留、过渡、场景初始化与截图开销。仍有首入停顿，不能把整段计时视为纯 GPU 编译时间。桌面档案复测中 DOMContentLoaded 约 3.00 秒，首帧就绪标志后的下一次动画帧约 3.96 秒，实点导航且输入框获得焦点约 4.27 秒。未单独测量后台完整就绪，未用真实手机验证，未发布上线。
- [主图谱功能构建](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/buildFinal.json)对应完整触屏和巡游测量。[面板修正构建](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/buildRelease.json)仅修改样式与 HTML，分块主脚本哈希相同。档案复验后将「到访」统一计为恒星系及登陆地点，进入太阳系也记一次，无目标时停用改名。各阶段证据按实际变更范围区分。
- 双会话最新产物已完成联合验收。[输入、构建及哈希](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/integrated.json)记录主图谱离线文件 `48bbae1281c7` 与探索版 `75767b6a0465`。主图谱构建前后探索版哈希未变。[最后一次定向检查](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/integrated-checks.log)通过 14 项，其中 13 项复用缓存、1 项重新执行，无跳过。前一阶段启动检查还包括探索版会话归属的三项探针，无需重复统计。
- [离线 TRAPPIST-1e 往返](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/linked-offline-report.json)与[网页月球往返](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/linked-web-report.json)使用导航搜索后实际拖动和滚轮缩放，点击「深空探索」，再从探索版设置返回。两轮对比完整返回参数数组均一致，缩放约 1.310，后者还保持 AU 模式和 0.25 倍流速。无选中时改名禁用，进入太阳系并选月球显示「到访 1 处」。见[返回实拍](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/linked-offline-return.jpg)、[临时监听身份](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/linked-listener.json)、[独占与释放记录](file:///D:/SolarAtlasLogs/atlas-voyage-20261213/cooperate.log)。临时回环服务已关闭。
