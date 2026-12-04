# 银河视觉与性能说明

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
