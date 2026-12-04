# ATLAS DRIFT 历史阶段验收归档（2026-11）

> 本文件保存 2026-11 月份已完成的阶段性构建、视觉改造与浏览器验收明细；当前活跃基线与状态索引见 [PROJECT_COMPLETION.md](PROJECT_COMPLETION.md)。

## 阶段记录汇总

| 阶段 | 状态 | 证据 |
| --- | --- | --- |
| 银河交互/性能/按需加载阶段 | 已完成工作站范围验收 | `D:\SolarAtlasLogs\univee-remake2-20261119\root-integration\acceptance-summary.md` |
| 完整玩法闭环审查 | 主路线、POI 重复奖励/来源标签通过；辅助按钮尚未逐项枚举 | `D:\SolarAtlasLogs\univee-remake2-20261120\root-integration\browser-acceptance-result.json`、`resource-reward-acceptance-result.json` |
| 视觉与触控审查 | Sol 重做银河并达到 Terra 可保留最低线；桌面银河输入和模拟触控通过；细节欠项见 Terra 报告 | `D:\SolarAtlasLogs\univee-remake2-20261120\terra-galaxy-final\review.md`、`D:\SolarAtlasLogs\univee-remake2-20261120\root-integration\galaxy-input-result.json` |
| 性能与加载 | 银河改动后重采样；活动交互帧间隔样本稳定，首屏有 995 ms 分块/349 ms 单文件长任务，加载顺序不可比；无移动/低端设备认证 | `D:\SolarAtlasLogs\univee-remake2-20261120\root-integration\performance-d3d11-split-first-result.json`、`startup-phase-probe-result.json`、`sol-performance-review.md` |
| 本地集成验收 | 最终银河源码下构建、桌面/分块路线、银河选星、POI 奖励及来源标签、故障恢复与主要模拟触控通过；未发布。辅助按钮逐项审计仍待完成 | `D:\SolarAtlasLogs\univee-remake2-20261120\root-integration\verification-result.json`、`browser-acceptance-result.json`、`galaxy-input-result.json`、`science-label-acceptance-result.json`、`resource-reward-acceptance-result.json` |

## 2026-11-20 视觉与缩放追加修整

- 按截图针对性增强银河系选中目标的暖白核心与短晕；调整位于现有选中组内，不新增 hit/pick，不改变恒星坐标和选择 ID。05 总览实际截图中核心可见。
- 07 程序恒星系仅未聚焦行星显示尺度提高 42%，聚焦行星、08 太阳系以及轨道数据保持不变；00 主宇宙网丝流粒子尺度由 2.45 增至 2.9，02 不变。
- 实际 1280×800 Edge headless（ANGLE D3D11）页面截图检查：00 丝流、07 完整系统轨道与天体、05 选中恒星核心均可见，页面/控制台错误 0。00 自由滚轮放大/缩小画面均改变；05 目标点选后缩放进出均改变画面且选中动作保留。脚本、结果 JSON 和截图在 `D:\SolarAtlasLogs\univee-remake2-20261120\lighting-polish\`。
- 本轮 Web 与离线 HTML 构建通过，单文件 HTML 无外部资源。首次 `file://` 无头 Edge 启动阶段关闭，未进入应用；使用确认空闲 OS 分配端口 `127.0.0.1:40198` 的隔离只读预览服务后浏览器门禁通过。预览 PID/端口/静态根目录记录于 `lighting-polish\preview-server.json`。
- 仍未完成：07 轨道线在全景仍较醒目；当前视觉工作站模拟视口不等于真实设备认证。完整辅助按钮逐项审计、09 全玩法完整浏览器路线、性能压力测试和发布不属于本轮验收；未发布。

## 2026-11-20 太阳系轨道、缩放与行星材质

- 用户提供的太阳系截图作为 08 可读模式参考。GPT-6.2 Sol 调整总览俯角和可读轨道倾角/偏心率，继续保留 AU 模式的近似实际轨道要素；八颗行星 168 个采样点的轨迹误差最大 `1.14e-12` 世界单位，太阳焦点/半长轴最大误差 `1.98e-15`。数值探针及方法见 `D:\SolarAtlasLogs\univee-remake2-20261120\lighting-polish\sol-targeted-corrections.md`。
- 按视觉审查修正金星连续云带、地球较大连贯大陆和海王星独立蓝色云纹；未改木星着色器。Terra 的原始截图审查与 Luna 的后修订截图位于 `lighting-polish\terra-visual-layer-review.md` 和 `lighting-polish\luna-acceptance\`。
- Luna 使用独立 Edge headless Playwright 检查新构建预览（标题 `ATLAS DRIFT · 深空远征`、端口 `40198`、服务器 PID `2060`）。最新稳定复测中金星 zoom 12 投影边界为 x=443–967、y=50–574（1440×900），未被画布裁切或目录遮挡；首次反向滚轮退至 zoom 8.37，页面与控制台错误为 0。结果和截图见 `lighting-polish\luna-acceptance\zoom12-result.json`、`zoom12-venus-settled.png`、`zoom12-venus-first-reverse.png`。更早 zoom 8 稳定帧及 AU 切换后画布非空数据见同目录 `followup-result.json` 与 `followup-au-settled.png`；完整行星目录目标投影尚未逐一量化。
- 最新源码将太阳系和程序星系选中行星/卫星上限从 8 提高到 12；最大近景按短边 79%（目录开）/84%（目录关）取景，并考虑环外径及近平面余量。zoom 12 新构建实测通过。
- 集成验证脚本 `D:\SolarAtlasLogs\univee-remake2-20261120\lighting-polish\sol-integration-verification.ps1` 九项全部 PASS（语法、四个局部探针、Web 与单文件 HTML 构建）。最新单文件为 `dist\atlas-drift.html`，711452 bytes、无外部资源；源码和产物 SHA256 见 `lighting-polish\sol-integration-verification-result.json`。仅本地构建与隔离预览，未发布。

## 2026-11-20 银河色彩与参数面板追加

- 用户要求额外分析颜色、天体、星云及银河结构。GPT-6.2 Sol 根据 NASA/ESA 观测示意设计并实现：暖色核球/棒、蓝白年轻恒星、低饱和粉色恒星形成云、暗尘带、较弱断续次臂和稀疏盘外星团；明确标作程序示意，不冒充实测坐标/波段。设计依据与边界见 `D:\SolarAtlasLogs\univee-remake2-20261120\galaxy-parameter-polish\sol-implementation.md` 及 `docs/galaxy-visual-performance.md`。
- 银河 05 增为五个可调参数：旋臂亮度、尘带浓度、银核光晕、目录星亮度、恒星形成云；含恢复默认与 Escape 关闭/归焦。Luna 实测五项 uniform 随滑杆改变，reset 全回 100%，scene revision 保持 3、6200 目录星与选择索引未重建。银河缩放、真实投影星点选、进入尺度 07 与返回通过；390×844 面板控件可达且不盖住尺度导航。
- 最新版本 08 可读轨道比上一轮温和（离心率上限 .24、倾角上限 15°）；AU 模式八颗行星半长轴对照运行时 AU 值误差 0。金星 zoom 12 实际球体未裁切、未与目录面板重叠。浏览器页面及 console 错误均 0。图片与逐项结果见 `D:\SolarAtlasLogs\univee-remake2-20261120\galaxy-parameter-polish\luna-acceptance\POST_DESIGN.md`、`acceptance-summary.json`、`galaxy-result.json`、`solar-design-result.json` 和对应 `latest-*.png`。
- 最新 Web/单文件构建与九项集成脚本全通过；单文件 `dist\atlas-drift.html` 717371 bytes、无外部资源。本次只做本地构建和隔离无头浏览器验收，未发布。新增云层/星团未独立测持续帧成本；真实手机、低端 GPU 和长期游玩仍未覆盖。

## 2026-11-20 银河 05 差速运动补充

- 已完成 Sol 的实现、主会话 Web/独立 HTML 集成构建及独立 Edge 浏览器动态采样；构建/运行证据位于 `D:\SolarAtlasLogs\univee-remake2-20261120\lighting-polish\sol-integration-verification-result.json` 和 `D:\SolarAtlasLogs\univee-remake2-20261120\galaxy-parameter-polish\motion-acceptance\MOTION.md`。
- 可见银河时钟推进、不同半径的屏幕位移、Escape 暂停与恢复均通过；测试期间页面/控制台错误为 0。动态星点点选、设置面板滑杆以及 reduced-motion 单独上下文未验证，见 motion acceptance 记录。
- 本地构建完成，`dist\atlas-drift.html` 可离线独立打开；未发布。没有真实手机或低端 GPU 认证。

## 2026-11-22 按钮焦点按键拦截修复与构建产物清理

- 修复 `src/main.js` 全局 `keydown` 在焦点停留在 HUD `<button>` / `<a>` 时直接拦截所有非 `Escape` 按键的问题，改为仅放行 `Enter`、`Space`、`Tab` 的原生交互，确保点击 HUD 按钮后 `WASD`、`Q/E/X/V/R` 等玩法按键仍正常生效。
- 修复 `build.mjs` 构建前清理 `dist/` 中旧的 `.js`/`.css` 文件（保留 `atlas-drift.html`），避免历史带 hash 的 chunk 堆积。
- 重新安装本地依赖并完成 Web 分块与单文件离线 HTML（`dist/atlas-drift.html`，729399 bytes，无外部资源）双构建。
- 独立 Edge headless 完整浏览器主路线验收 **10/10 全绿 PASS**（含 `surface scan and relay visit`、分块动态模块加载、战斗与 390×844 模拟触控），页面/控制台异常 0、请求失败 0。结果与截图位于 `D:\SolarAtlasLogs\univee-remake2-20261122\relay-fix\browser-acceptance-result.json`。

## 2026-11-23 工程方法论沉淀、全尺度视觉升级与无人深空风格地表重构

- **工程开发方法论沉淀**：新增 [DEVELOPMENT_METHODOLOGY.md](DEVELOPMENT_METHODOLOGY.md)，明确开工基线与证据先行、专责模块外置（`src/scene/*`）与单一写入者原则、完整可见链排查、按影响面分层的检查策略，以及不打断前台的隔离 Edge Headless 浏览器验收与 D 盘归档规范。
- **全尺度宇宙模型与天文现象升级**：`src/scene/deep-field-upgrades.js` 重构 01/02 引力流示踪粒子与 00 CMB 球界；`src/scene.js` 开启抗锯齿并升级 00–04/06/08 大气微光；`src/scene/black-hole.js`、`src/scene/solar-upgrades.js`、`src/gravity-wave-view.js` 升级黑洞、哈雷彗星与引力波演示。
- **《无人深空》风格异星地表重构与战斗系统升级**：新增 `src/scene/surface-nms.js` 与 `src/scene/combat-vfx.js`，重构异星地貌、生态菌林、三色晶簇、全息扫描脉冲波及战斗系统。
- **UI 玻璃拟态升级**：`src/styles.css` 统一升级深空毛玻璃面板、渐变状态条、动态战术准星与受击边缘警示。

## 2026-11-25 本地 Agent 通信中枢与多尺度科学标注扩展

- 新增独立 `tools/agent-hub/` 本地协作服务（[AGENT_HUB.md](AGENT_HUB.md)），集成验证 **26/26 PASS**（`D:\SolarAtlasLogs\univee-agent-hub\verification\agent-hub-verification.json`）。
- 完成 00–09 科学来源标注扩展及 04 本星系群复核集成（`D:\SolarAtlasLogs\univee-remake2-20261125\cosmological-hierarchy\`）；地表装填与第一人称武器/手臂集成见 `D:\SolarAtlasLogs\univee-remake2-20261125\surface-character-gameplay\` 及 `fps-character\`。

## 2026-11-26 Blender Python (`bpy`) 精密 3D 资产管线与双端集成

- 新增 `tools/blender/` 可复现建模与绑骨管线（`pbr_textures.py`、`build_fps_viewmodel.py`、`upgrade_ex27_orion.py`、`rig_eva_explorer.py`、`inspect_glb.py`、`build_all.mjs`）并在 `package.json` 增加 `build:assets`，使用 Blender 4.2.9 LTS 产出 `fps-viewmodel.glb`（891 KB，7 骨骼 4 动画）、`ex27-orion.glb`（2.32 MB，66 网格）及 `eva-explorer.glb`（7.28 MB，16 骨骼 6 动作）。
- 集成更新：`assets/combat/manifest.json` 启用 `fps` 槽位；`src/combat/asset-pipeline.js`、`src/combat/character-rig.js`、`src/combat/combat-scene.js`、`build.mjs` 与 `src/scene/fps-viewmodel.js` 接入 GLB 异步升级。
- 验证证据：`verify-glbs.mjs` PASS；`asset-pipeline.probe.mjs` 4/4 PASS、`combat-sim.probe.mjs` 7/7 PASS；三端构建 PASS；独立无头 Edge (SwiftShader，1280×800，端口 `127.0.0.1:37507`) 实机截图验收 9/9 PASS（`D:\SolarAtlasLogs\univee-remake2-20261126\blender-pipeline\browser-acceptance-result.json`）。
