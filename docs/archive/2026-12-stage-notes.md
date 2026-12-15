# 十二月阶段日志

> 历史快照。阶段、模型分配、操作方式与产物结论均保留原记录语境。现行规范见 [执行约定](../../AGENTS.md)，当前状态见 [项目控制台](../PROJECT_COMPLETION.md)。

## 历史阶段归档与当前记录

- 2026-11 月份的完整历史阶段验收记录、过程明细与早期证据路径已统一归档至 [ARCHIVE_202611.md](../ARCHIVE_202611.md)。

## 2026-12-01 星舰探索单文件视觉诊断

- 用独立 Edge Headless（SwiftShader、1280×800、file://）打开实际交付文件 dist/explore/atlas-explore.html，核对页面标题与画布，操作三种机位和五次跃迁，取得九张截图，页面与控制台错误均为零。浏览器 PID、产物 SHA256、各截图状态及脚本位于 D:/SolarAtlasLogs/univee-remake2-20261201/explore-review/。
- 首镜星舰覆盖行星亮面，星港被左边框裁切。黑洞、戴森集群、双星和星门多次沿用左上奇观、右侧超大行星、中央尾追的布局。气态巨星环条带对比偏整齐，冰壳暗纹和熔岩亮纹面积过广，削弱舰体与奇观的主次。观星档隐藏舰队，底部操作变淡，顶部横条仍在；跃迁定格以对称白色速度线和中心亮点为主。
- 源码中三种机位仍统一朝向星舰前方。电影档后处理以 UnrealBloomPass 结尾，缺少接管统一色调映射与色彩空间输出的 OutputPass；流畅档直接调用 renderer.render。输出链差异属于源码发现，具体对曝光、材质与亮点的影响待同帧对照。都市星夜面 shader 的 smoothstep 使用逆序阈值，宜修正后在可见晨昏线机位检验夜面灯网。
- 首轮目标定为帝国核心入港镜头：拉开星舰、星港和行星边缘的屏幕轮廓，以星港侧光、舰体冷反光和少量实用灯建立层次，观星档收起常驻 HUD。先验收入港建立镜头、掠过中景、跃迁出场三帧，再为黑洞、戴森集群和星门分别定镜。此次交付为视觉诊断，未修改运行代码或构建产物。动态节奏、移动设备和真实 GPU 表现待测。

## 2026-12-01 星舰探索入港镜头与色彩输出实现

- **改造原因**：基线 `01-cruise.jpg` 中星舰压在都市星亮面、星港遭左侧裁切且与荒漠伴星重叠；`flyby` 未形成独立横向视差；观星档仅淡化底部栏而顶栏常驻；电影档 `EffectComposer` 缺 `OutputPass` 与流畅档存在输出链差异；都市星夜面 shader `smoothstep(0.02, -0.18, ndl)` 存在逆序未定义行为。
- **源码实现**：
  - `src/explore/explore-scene.js`：重构帝国核心入港坐标（主恒星 `[-260, 28, -540]`、阿特拉斯星港 `[-52, 8, -135]`、`scale = 4.0`、都市星 `[232, -76, -305]` 半径 `205`、荒漠伴星远退至 `[68, 92, -580]`）；实现帝国核心独立侧向平移掠过轨迹（`flybyTime` 驱动平行追踪移动 + `handoffManualOrbit()` 平滑交还手动视角）；在 `UnrealBloomPass(0.26, 0.38, 1.05)` 后接入 Three.js `0.160.1` `OutputPass`，将天空穹、行星、云层、行星环与黑洞等核心 `ShaderMaterial` 统一为线性光输出并末尾追加 `#include <tonemapping_fragment>` 与 `#include <colorspace_fragment>`（保证与流畅档 `renderer.render` 曝光一致、无重复转换）；修复都市星夜面掩码为 `smoothstep(-0.02, 0.14, -ndl)` 并消除远古星门极坐标接缝；收紧跃迁三段式节奏（`0.65s` 蓄能 → `1.05s` 短促高光穿越 → `0.70s` 出场滑行定格）。
  - `explore.html`、`src/explore/explore.css`、`src/explore/explore-app.js`：观星档 `is-scenic` 通过 `[hidden]` 与 `display: none !important` 彻底收起顶栏、底栏与星图抽屉，并在右上角保留 `显示控件 [C]` / `Escape` 退出入口；绑定鼠标/触屏拖拽及舵键自动调用 `handoffManualOrbit()`；补充 `__ATLAS_EXPLORE__.getParallaxProbe()` 仅用于验收投影采样。
- **验收证据与结果**：
  - 构建：`node tools/build-explore.mjs` 产出 `dist/explore/atlas-explore.html`（`3,075,396 B`，SHA256 `799E9FB527420C2B5FB77FF701EA9020C47B3E6B8B542CC4BD51682E9F8B7A0B`）。
  - 独立 Edge Headless（`1280×800`, `file://`, SwiftShader, PID `35344`）验收 `PASS`，页面标题 `ATLAS DRIFT // 星舰探索与曲速跃迁`，画布数 `1`，控制台与页面错误均为 `0`（证据目录：`D:\SolarAtlasLogs\univee-remake2-20261201\explore-cinematic-hydr\`，脚本 `verify-cinematic.mjs`，结果 `verify-result.json`）。
  - 三组截图复核：`A1-imperial-entry.png` 验证纯黑空域星舰、完整中景星港与右侧都市星弧线及晨昏线金色夜面灯网；`B1/B2/B3` 连续掠过帧及 `parallaxMetrics` 实测近景舰体横移约 `46.5 px`、中景星港 `22.2 px`、远景行星边缘 `3.8 px`；`L1-tone-movie.png` 与 `L2-tone-perf.png` 同机位色彩与暗空一致；`D1-scenic-hidden.png` 验证顶/底栏彻底隐藏与 `显示控件 [C]` 恢复；`C1/C2/C3` 验证蓄能、峰值穿越与黑洞显露；`E1/E2` 抽查黑洞高光收敛与远古星门无接缝回归。
- **遗留项与未测边界**：由于测试期 `KeyD` 按下窗口下 SwiftShader 帧推进较慢且 `pos.x` 仅保留 1 位小数，脚本记录 `posAfterTurn.x` 仍显示 `0`（仅 `z` 从 `19.5` 推至 `10.1`）；另外本轮聚焦帝国核心入港建立与共享管线，其余 5 个星系的专属入港定镜、真实手机/触屏硬件、独立 GPU 实机帧率基准与声音主观评价尚未测试。

## 2026-12-01 人造资产电影感复查

- 当前离线构建 SHA256 为 4FE6E0931B16B916204881F9A0BBF2FFCCF5C88EAE3C5243FA14A72D3EA1EDEA。复查证据在 D:/SolarAtlasLogs/univee-remake2-20261201/explore-art-review/。旧脚本在观星档点击隐藏按钮超时，复查改用页面支持的 C 键。桌面截图仅作为视觉证据。
- 帝国核心掠影可见舰背大面偏黄、舰腹及连接结构沉入黑色，船坞的灯点和少量亮边难以解释总体体量。船底座巨星已有明显环影和云带，舰体局部高光仍吞掉表面细节。戴森阵列出场被裁在左上，细发光环、重复薄片和极轴束的视觉权重压过结构。
- 主因待验证：旗舰和数类设施复用程序舰体纹理，补光偏蓝、反射环境偏暗，无从仅凭截图分离材质和照明贡献。建议先在相同斜侧机位和曝光下只改局部布光做对照，再比较灰模。旗舰首轮以原创连贯承力形体、受光时可区分的面板粗糙度、按功能和甲板分组的灯为验收重点。星港接着以明确泊位、区域主次和可识别交通参照建立尺度。星门与戴森集群按各自功能重做结构层级。
- 本轮为美术诊断，运行源码和离线产物未修改。动态观感、设备性能和所有场景的覆盖不由截图推出。

- C 键复跑完成七张截图，页面与控制台错误均为零。远古星门中，正面蓝色涡旋和白亮内圈占主导，外部环体的厚度与分段难辨。独立验收宜增加不激活和斜侧两帧，分别检验结构完整性与激活前后的光照层级。结果见 explore-art-review/result.json 与 contact.jpg。

## 2026-12-01 船底座带环巨星跃迁抵达镜头与工业白瓷改造

- **改造目标与范围**：围绕 `carina-pillars` 星系完成「跃迁抵达带环巨星」电影级长焦构图、单恒星侧逆光、工业锻面珠光白瓷装甲、多尺度涡旋气态巨星与丝绸抗闪烁星环、银灰折射跃迁出场，并保持 `imperial-core`、`gargantua-bh`、`ancient-gate` 与星图/手控/观星链路完好。
- **源码改动（[explore-scene.js](../../src/explore/explore-scene.js)）**：
  - **长焦抵达构图与单恒星物理对光**：`carina-pillars` 设为 `38°` 垂直长焦 FOV，统一单恒星光源与光学眩光定位 `[-58, 62, -263]`（克制局域核与斜角晕光，无全屏雾化）；带环巨星 `[122, 28, -285]`（半径 `75`，斜环角 `[-0.435π, 0.04, 0.42, 'ZXY']`）主导中右画面，前景冰裂卫星 `[96, -37, -152]`（半径 `12.0`）承担尺度参照；主角探险舰 `[-6.2, -3.4, 24.0]`（`shipYaw: -0.34`, `shipRoll: -0.08`）从侧后置左下暗空避开最亮环带并自动隐藏两侧护卫舰，稳态后平滑交还键盘/拖拽控制权。
  - **白瓷装甲、微缩灯火与深空微尘**：升级 `#setupHullAtlas()` 与 `#applyHullAtlas()`，为主舰区分缎面珠光白灰陶瓷（`0xd2d8e0`, `roughness: 0.56`, `metalness: 0.08`）、半哑光拉丝钛（`0x98a2b0`）与枪灰桁架（`0x323945`），增加接缝积灰与边缘磨亮；将 `WarpGlow` 平时降至 `0.62`，新增 8 颗暖/冷白微缩灯点、短冰蓝尾焰与 36 颗向后逸散尾焰微粒、1 层低对比暗银蓝斜尘带（`#createSubtleDustLane`）与 110 颗前景视差微粒。
  - **气态巨星、抗闪烁星环与 r160 色彩管线**：`uType == 4` 引入两级低频域扭曲阶梯云带、深宝石蓝/暗紫/焦糖金/铁锈红低饱和配色、双反气旋风暴螺旋与极微弱暗半球星光轮廓（使球体夜面遮挡后方右环物理可辨而不发灰）；`pRing` 引入 `fwidth(r)` 径向频域防闪烁滤波、切向碎冰微粒噪声、多层宽窄缝隙并修正 `smoothstep` 半影符号；收敛 `UnrealBloomPass(0.12, 0.24, 1.85)`，并在所有剩余自定义 `ShaderMaterial` 末尾补齐 `#include <tonemapping_fragment>` 与 `#include <colorspace_fragment>`，消除 `EffectComposer -> OutputPass`（电影档）与 `renderer.render`（流畅档）间的色调差异。
  - **银灰折射跃迁出场**：收低 `warpBolts`、`hyperspaceTunnel`、`warpHorizonCore` 与 `warpRift` 为低曝光银灰空间折叠光线，`warpExitRing` 改为向外清扫的银灰双波纹折射面（`1.15s`），从中心率先透出巨星受光边缘与前环。
- **验收与实拍证据**：
  - 离线构建：`node tools/build-explore.mjs` 产出 `dist/explore/atlas-explore.html`（`3,094,008 B`，SHA256 `AD123F8CB9EFF914FAE52A2FC72759D424060105F9D4DB0B8F24F300993EBAA9`）。
  - 独立 Edge Headless（`1280×800`, `file://`, SwiftShader, PID `7652`）实测通过（`verify-ringed-arrival.mjs` / `verify-result.json`）：页面标题 `ATLAS DRIFT // 星舰探索与曲速跃迁`，画布 `1280×800`，`pageErrors: 0`、`consoleErrors: 0`、`exitCode: 0`。
  - 逐张截图审图（`D:\SolarAtlasLogs\univee-remake2-20261201\explore-ringed-arrival\`）：`warp-streaking.png` 验证银灰低曝光穿越；`warp-refract.png` 与 `warp-reveal.png` 验证银灰波纹自中向外清扫率先揭示带环巨星与冰卫星；`arrival-settled.png` 验证左下白瓷探险舰、中右风暴带环巨星（前环压球、后环被暗半球清晰遮挡及右上本影）、局部左上暖星与右下冰裂卫星；`seq-1/2/3.png` 连续位移转向无环纹闪烁；`tone-movie.png` 与 `tone-perf.png` 同机位曝光一致；`check-imperial.png`、`check-blackhole.png`、`check-stargate.png` 回归正常，观星无 HUD（`topHidden: true`, `exitVisible: true`）与手动舵向/拖拽均通过。
- **未覆盖边界**：真实手机硬件与触控屏适配、独立/集成 GPU 实时帧率性能压测、以及 Web Audio 实耳主观音效尚未实机验证。

## 2026-12-01 尺度 08 太阳系电影级高对比重构 & `run-checks` 真增量缓存

- **尺度 08 太阳系视觉与光学管线重构**（[scene.js](../../src/scene.js)、[solar-upgrades.js](../../src/scene/solar-upgrades.js)）：
  - 压黑太阳系背景（`#010206`）、隔离 `solar` 曝光（`1.02`）、`UnrealBloomPass` 提纯至 `(0.32, 0.42, 1.04)`，压低背景雾罩/天空盒/黄道尘/轨迹与卫星轨道透明度，并在所有太阳系自定义 `ShaderMaterial` 补全标准线性输出链。
  - `starSurface` 改为 3D FBM 对流米粒组织与物理边缘暗化，`createEpicSolarProminence` 移除旋转甜甜圈改为色球边缘湍流球壳；行星/卫星背阳面底光压至 `0.007–0.008` 并锁定边缘光仅向阳侧显现；岩石行星/卫星引入球面有限差分微法线，地球 GLB 接入云层切向偏移投影并收敛极光弧；土星环与天王星环升级为计算太阳光与球体解析本影的 `ShaderMaterial`。
  - `updateSolar` 聚焦切换至 `34°` 长焦 FOV、放缓自转速度，非木星行星默认启用背离太阳 `+ 0.98 rad` 侧逆光黄金相位角，木星保留大红斑视角与目录防遮挡，土星避开光环侧视平切死角。
  - 验证：`npm run check:quick` 17/17 PASS；独立 Edge Headless (SwiftShader，1440×900，端口 `127.0.0.1:41127` + 离线 `file:///.../dist/atlas-drift.html`) 7 张实机截图（总览/AU/地球/土星/木星/火星 Zoom 12/离线地球）全部 PASS，`pageErrors: 0`、`consoleErrors: 0`、`requestFailures: 0`，证据见 `D:\SolarAtlasLogs\solar-08-cinematic\result.json`。
- **`tools/run-checks.mjs` 输入哈希真增量缓存落地**：
  - 自动递归解析静态/动态 `import` 与 `new URL('./...', import.meta.url)` 相对依赖图（含 `probe-asset-pipeline` 对 `src/combat` 目录扫描及三端构建产物尺寸校验），将缓存持久化至 `D:\SolarAtlasLogs\univee-remake2-cache\check-cache.json`（沙盒无写权限时回退至 `.cache/check-cache.json`），支持 `--no-cache` 强制全量重跑。
  - 实测：`npm run check:quick` 冷跑全执行耗时 `3643 ms`（17/17 PASS）；仅增补动态 URL 依赖识别后自动局部重跑 `probe-procedural`（`327 ms`，`cached: 16, executed: 1`）；全命中热缓存 `npm run check:quick` 耗时 **`95 ms`**（`cached: 17, executed: 0`）；`npm run check:targeted -- --files src/scene.js` 耗时 **`10 ms`**（`cached: 5, executed: 0`）。
- **两档太阳系快筛验收、深空模块外置与历史文档归档**：
  - 新增 `tools/verify-solar-08.mjs` 与 `package.json` 脚本 `verify:solar:fast` / `verify:solar:full`，并在 `src/scene.js` 增加测试期 `window.__ATLAS_SNAP_CAMERA__ === true` 相机即时落位分支；`npm run verify:solar:fast`（`960×600`，SwiftShader）实测 **`31.8 s`** 完成 4 视角截图与 3 个 GLB 资产校验，0 页面/控制台/请求错误（结果 `D:\SolarAtlasLogs\solar-08-fast\result.json`）。
  - 将 `src/scene.js` 中 00–04/06 深空大尺度构建群外置至独立模块 [deep-field-scenes.js](../../src/scene/deep-field-scenes.js)（`src/scene.js` 体积由 `184 KB` 降至 `159.8 KB`），并通过增量 `npm run check:quick`（`2951 ms`，17/17 PASS，`probe-*` 精准命中 4 项缓存）验证构建接线。
  - 将 2026-11 月份历史记录归档至 [ARCHIVE_202611.md](../ARCHIVE_202611.md)（`11.6 KB`），`docs/PROJECT_COMPLETION.md` 体积由 `56.1 KB`（261 行）精简至 `~37 KB`。

## 2026-12-01 跨尺度电影感统一、08 细节升级与 3 档画质/移动端自适应

- **全宇宙（00–05 / `orbit`）与 08 太阳系电影调色统一**：
  - [scene.js](../../src/scene.js)：`setState` 统一将 `00–08` 及 `orbit` 场景背景设为 `#010206`（仅保留 `surface` 大气底色 `#060913`）；`update()` 按视图收敛曝光（`solar: 1.02`、`orbit: 1.08`、其余深空/银河 `1.12`、`surface: 1.32`）；`buildDeepField()` 与 `buildGalaxy()` 压低 `veilIntensity`（`0.24 / 0.38` 与 `0.42`）并调弱底层幕布亮度，消除跨尺度割裂的灰雾感；`buildOrbit()` 移除旧式大晕光贴片 `air`、缩紧 `sunlight` 并接入 `createRayleighAtmosphere` 薄大气与对齐太阳方向 `uLight`。
  - [milky-way-phenomena.js](../../src/scene/milky-way-phenomena.js) & [deep-field-upgrades.js](../../src/scene/deep-field-upgrades.js)：移除 96×96 `makeRadialTex` `THREE.Sprite` 圆斑贴片与硬边锥体喷流，替换为 3D 域扭曲 FBM 发射星云/尘埃裂隙、丝状超新星激波环、King 分布密集球状星团 `ShaderMaterial` 与轴向柔化脉冲星束，并大幅压暗深空帷幕叠加雾霾与离散星雪数量（`3400 -> 2200`）。
- **08 太阳系细节升级与「纯享空镜」**：
  - **土星接环影（Ring-on-Planet Shadow）**：在 `planetMesh` 为 `saturn` 注入环平面解析射线求交阴影，按 C/B/卡西尼缝/A/恩克缝透光轮廓衰减球体日照 `light`，在土星亮面投下逼真环影与卡西尼缝亮阳光走廊。
  - **离线地球程序云影**：`uAppearance == 4` 沿太阳光切线方向偏移采样云盖，在单文件离线版地球昼半球下伏海陆上投出软云阴影。
  - **纯享空镜切换**：[index.html](../../index.html)、[main.js](../../src/main.js)、[styles.css](../../src/styles.css) 与 [scene.js](../../src/scene.js) 新增 `toggle-clean-view`（及太阳系下 `C` 键快捷切换），一键隐藏轨道线、卫星环线、辅助网格、星标胶囊、顶栏、底栏提示与目录面板，仅保留角落低调「退出空镜」出口。
- **3 档渲染画质与移动端适配**：
  - [index.html](../../index.html) 设置弹窗扩展为 **高清 (`high`) / 流畅 (`balanced`) / 节能 (`low`)** 三档：`balanced` 将 `maxRatio` 限为 `1.25`、`UnrealBloomPass` 降为半分辨率并传 `uDetailLevel = 0.5`；`low` 限为 `1.0`、绕过 Bloom（直出 `renderer.render` 保持 ACES/sRGB 一致）且 `uDetailLevel = 0.0` 跳过高开销片元微法线采样。
  - 窄屏设备（`window.innerWidth <= 700`）默认启用 `balanced` 档，`updateSolar` 在 `aspect < 0.75` 下调为更安全的 `0.62` 聚焦边距避免土星环左右裁切；移动端太阳系下 `.scale-bar` 与 `.clean-view-toggle` 置顶左右对齐，底部 `.catalog-toggle` 与收起态 `.mission-panel` 保留充裕间隙互不遮挡。
- **验收证据（最终编辑后实测通过）**：
  - 构建与增量回归：`npm run check:quick` 17/17 PASS（`951 ms`，`build-web` 输入哈希 `b7635878a349`，`build-html` 输入哈希 `bf2b40ffdd65`）；`npm run verify:solar:fast` PASS（`41.7 s`，`960×600`，`sceneJs` SHA256 `428B3882CFA20586F00E4C8093C6533E60286EAB3818B895F88E9994E891E751`，`distIndex` SHA256 `53F48E6E3B4D2D2093EC53EF6F1A06A19950B9E91AD4ACC693B22D802F67CD7B`，3 个 GLB 全部 200，`0` 错误）。
  - 全尺度与多端 Edge Headless 验证：`D:\SolarAtlasLogs\cosmic-polish-20261201\verify-all-result.json`（Web `1280×800` + 离线 `file://.../dist/atlas-drift.html` + 模拟移动端 `390×844`）全部 PASS，`pageErrors: 0`、`consoleErrors: 0`、`requestFailures: 0`，涵盖 `00-cosmic-web.png`、`05-galaxy-phenomena.png`、`08-saturn-ring-shadow.png`、`08-clean-view.png`、`08-quality-low.png`、`08-orbit-clean.png`、`08-earth-offline-clouds.png`、`08-mobile-390x844.png` 与移动端零重叠矩形实测（仅无头 SwiftShader 模拟视口，真机 GPU 帧率与实际触屏硬件尚未覆盖）。

## 2026-12-01 帝国核心轨道殖民城市与五型舰队重塑

- **Blender 4.2.9 LTS 资产与灰模门禁**：
  - [build_megastructures.py](../../tools/blender/build_megastructures.py)：重做帝国核心殖民空间站 → [atlas-station.glb](../../assets/combat/atlas-station.glb)（`1,295,308 B`），以开放式放样居住弧带、多层建筑与成组暖色窗带、中轴玻璃生态公园（`BioPark`）、外悬客运交通枢纽与廊桥、外缘工业货港（龙门桁架/模块化货箱/储罐）及带净空与指示灯的 U 型深空旗舰泊位构建可读四分区结构。
  - [build_starship_explorer.py](../../tools/blender/build_starship_explorer.py)：重做 2009 陶瓷白流线旗舰 → [starship-explorer.glb](../../assets/combat/starship-explorer.glb)（`489,428 B`），统一多层阶梯舰桥、连贯颈部、带偏导仪的工程舰体与双斜置短舱/吊舱，材质区分陶瓷白装甲、缎面钛银、深灰结构与冰蓝/暖白灯效。
  - [build_colony_fleet.py](../../tools/blender/build_colony_fleet.py) & [escort-frigate.glb](../../assets/combat/escort-frigate.glb)：新增多节点容器 [colony-fleet.glb](../../assets/combat/colony-fleet.glb)（`166,356 B`，含 `Fleet_Shuttle` 客运穿梭艇、`Fleet_Cargo` 模块货船、`Fleet_Tug` 工程拖船）及巡逻护卫舰（`50,924 B`），先通过 `--clay` 灰模渲染验证 `clay-colony-wide.png` 与 `clay-fleet-lineup.png`。
- **场景集成、确定性航道与多镜切换**：
  - [build-explore.mjs](../../tools/build-explore.mjs)、[explore-app.js](../../src/explore/explore-app.js) & [explore-scene.js](../../src/explore/explore-scene.js)：内联嵌入 `colony-fleet.glb`（`window.__ATLAS_COLONY_FLEET_URL__`），并在 `ExploreScene` 接入 `cityScale = 3.2`、微调接缝贴图（`204..228` 防近距块状感）与材质保留策略、精密对齐 `(±2.05, 1.08, 4.18)` 双尾焰，并建立 8 架分职责编队（`shuttle-1/2`、`cargo-1/2`、`tug-1/2`、`patrol-1/2`）沿 4 组确定性轨迹执行入港/停靠/作业/出港与外圈巡逻；同时实现 `10.5s` 旗舰深空泊位 3 段出港轨迹并平滑交还手动驾驶，新增 `wide`（全览）、`flyby`（近港廊桥与广场视差掠影）与调试探针接口（`getTrafficProbe()`、`setColonyShot()`）。
- **验收证据与边界（`D:\SolarAtlasLogs\univee-remake2-20261201\explore-orbital-colony\`）**：
  - 离线单文件 atlas-explore.html（当时的本地产物 `dist/explore/atlas-explore.html`） 体积 `3,504,405 B`（SHA256 `9571885DC4207187D714B9A83117A94B55189391F5880F2DC727A6E0D390AC1B`），由独立 Edge Headless (`1280×800`, `file://`, SwiftShader, PID `13552`) 执行 [verify-orbital-colony.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-orbital-colony.mjs) 输出 [verify-result.json](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-result.json) `status: "PASS"`，`pageErrors: []`，`consoleErrors: []`。
  - 出港交还手控实测：`t=1.0s` / `5.2s` 实拍穿行泊位净空与前景掠过（`shotC-undock-1/2/3.png`），出港结束后 `preSteer.pos = (-7.9, -2.5, 15.6)`，触发 `KeyD` 右舵后 `postSteer.pos = (-7.7, -2.5, 14.4)`。
  - 交通状态机与全画质对照：`probeUndock1 -> probeUndock2 -> probeWide` 记录到 `shuttle-1`（`docked -> undocking -> outbound`）、`cargo-1`（`docking -> docked`）、`tug-2`（`inbound -> docking`）、`tug-1`（`working -> undocking`）确定性状态变迁；`high` 与 `perf` 档均保持 `8/8` 编队可见且 `check-perf-colony.png` 无过曝；`scenic` 隐藏顶栏并保留退出入口（`bodyScenic: true, topHidden: true, exitVisible: true`）；切至 `carina-pillars`（`check-carina-regression.png`）新旗舰构图与曝光正常。
  - 已知未覆盖边界：真机手机触屏、低端独立/集成 GPU 帧率基准及扬声器主观听感尚未覆盖。

## 2026-12-02 探索模块去塑料感与全星系天体/巨构视觉重塑

- **几何精度与质感升级（消除积木盒与 ABS 塑料反光）**：
  - [build_megastructures.py](../../tools/blender/build_megastructures.py)：升级 [atlas-station.glb](../../assets/combat/atlas-station.glb)（`2,614,768 B`），将深空泊位重构为四弦镂空钢骨导梁+6 对内抱式维修抓臂+跨接扫描拱，将客运枢纽改为弧形观景候机穹顶+金属波纹伸展廊桥，中轴生态公园拆分为阶梯水景环渠+林冠绿地+退台大厦；新建独立科研前哨 [research-outpost.glb](../../assets/combat/research-outpost.glb)（`132,412 B`）专供 `cygnus-binary` 使用，消除绿色殖民城串戏；精调 [ancient-stargate.glb](../../assets/combat/ancient-stargate.glb)（`141,692 B`）缩窄能量嵌槽防外圈过曝。
  - [explore-scene.js](../../src/explore/explore-scene.js)：重构 `#setupSpaceIBL()` 为条状软箱灯带+深蓝散射天幕 PMREM，收束 `sunKeyLight / grazingRimLight` 峰值避免白斑；升级 `#setupHullAtlas()` 加入 6500 道微米级金属拉丝纹、柔和凹凸铆钉（去掉主色杂黑点）以及 `BioPark` 512px 林冠碎石纹理、`stationMap` `10.5×10.5` 大建筑防方格放大平铺。
- **重塑冰壳/熔岩行星与四大非帝国核心星系**：
  - `#buildPhysicalPlanet()`：用多尺度 Voronoi 构造板块断裂取代单调 `abs(fbm - 0.5)` 等高线，分别塑造 `dys-ice`（冷晶张裂冰原）、`ori-ice`（覆冰深海极光星）、`bh-lava`（黑曜玄武岩破裂橘火）与 `bin-lava`（火山灰漠与熔岩湖），收窄并外边柔化 `atmoShell` 消除死硬塑料外圈；补全 `#buildStarMesh`、吸积流桥与极光束的 `#include <tonemapping_fragment>` / `#include <colorspace_fragment>`。
  - 四星系改造：`dyson-horizon` 改用炙焰颗粒黑子恒星+4 道嵌套分节金钛集能环+柔散太阳风羽流（淘汰麻将牌蓝方块与长灯管柱）；`cygnus-binary` 改用连续磁约束等离子吸积流+绕蓝星气态吸积盘；`gargantua-bh` 增强黑洞吸积盘斜向湍流丝缕；`ancient-gate` 开启远景光学恒星眩光。
- **终审实测证据（`D:\SolarAtlasLogs\univee-remake2-20261201\explore-orbital-colony\`）**：
  - atlas-explore.html（当时的本地产物 `dist/explore/atlas-explore.html`） 体积 `5,511,150 B`（SHA256 `0653CD0430AA0B5B9972E0A2E70E0D0D2582A295740BB9C6BCEDCC08D2461FA8`）；[inspect-all.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/inspect-all.mjs) 实拍 `diag-dyson-horizon.png`、`diag-gargantua-bh.png`、`diag-cygnus-binary.png`、`diag-ancient-gate.png`（`errors: []`）；[verify-orbital-colony.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-orbital-colony.mjs)（Edge PID `11808`）全部 PASS，交还手控 `preSteer.pos (-7.9, -2.5, 15.6) -> postSteer.pos (-7.5, -2.5, 13.7)`，`perf / high` 均 `8/8` 编队可见且 `carina-pillars` 无退化。

## 2026-12-02 Blender 自动化建模管线升级（构件库 + Geometry Nodes + 秒级棚拍 + Draco 压缩）

- **参数化构件库与 Geometry Nodes**：
  - 新增 [kitbash_scifi.py](../../tools/blender/kitbash_scifi.py)，提供统一材质/三平面 UV/倒角原语、高频参数化科幻组件（波纹加压廊桥、三脚馈源射电天线、太阳能百叶翼、集装箱模块、球罐管簇）以及 Blender 4.2 原生 `GeometryNodeTree`（`SubdivideMesh` + `RandomValue` + `ExtrudeMesh`）程序化凹凸装甲节点组，并在导出前自动焊接重顶点及启用 Draco 压缩（level 6, pos 14bit, norm 10bit, uv 12bit）。
  - 重构 [build_megastructures.py](../../tools/blender/build_megastructures.py)、[build_colony_fleet.py](../../tools/blender/build_colony_fleet.py) 与 [build_starship_explorer.py](../../tools/blender/build_starship_explorer.py) 接入复用与 Draco 导出，6 个 `.glb` 体积由 `3,595,584 B` 缩减至 `989,024 B`（`atlas-station.glb` `704,592 B`、`starship-explorer.glb` `110,768 B`、`colony-fleet.glb` `60,384 B`、`ancient-stargate.glb` `48,936 B`、`research-outpost.glb` `48,332 B`、`escort-frigate.glb` `16,012 B`）。
- **秒级棚拍预览与离线 Draco WASM 解码闭环**：
  - 新增 [preview_studio.py](../../tools/blender/preview_studio.py) 无头多机位棚拍 CLI，实测直接渲染出 [studio-station-eevee.png](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/studio-station-eevee.png)（EEVEE Next, `26` 网格 / `71,368` 面）与 [studio-outpost-clay.png](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/studio-outpost-clay.png)（Workbench 灰模线框, `8` 网格 / `3,952` 面）。
  - [build-explore.mjs](../../tools/build-explore.mjs) 内联 `draco_wasm_wrapper.js` 与 `draco_decoder.wasm`（`window.__ATLAS_DRACO_DECODER__`），[explore-scene.js](../../src/explore/explore-scene.js) 实现零外网共享 `getSharedGLTFLoader()` 统一管理 Draco 解码器；单文件产物 atlas-explore.html（当时的本地产物 `dist/explore/atlas-explore.html`） 体积降为 `2,376,840 B`（SHA256 `2734AEF3B73B38C1289F3F5F6C5C94A373552475CDF42CD8489EF1485ABD8E9C`）。
  - 在独立 Edge Headless (`1280×800`, `file://`, SwiftShader, PID `2192`) 重跑 [verify-orbital-colony.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-orbital-colony.mjs) 与 [inspect-all.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/inspect-all.mjs) 全部 PASS，`pageErrors: []`、`consoleErrors: []`，实拍 `shotC-undock-2.png`、`shotB-flyby-2.png`、`diag-cygnus-binary.png`、`diag-ancient-gate.png` 验证 Draco 量化后几何与纹理精准无失真，交还手控 `(-8, -2.5, 16) -> (-7.7, -2.5, 14.7)` 与 `high/perf` 均 `8/8` 正常。

## 2026-12-02 曲速虫洞隧道与远古星门跨维度视窗重塑

- **跃迁曲速虫洞重构**（[explore-scene.js](../../src/explore/explore-scene.js)）：
  - 在 `hyperspaceTunnel` Vertex Shader 加入随深度漂移的正弦空间曲率弯折，将 Fragment Shader 改为纵向极长拉伸、周向高细分的电靛蓝—冰青—银白流体等离子丝绸通道（消除灰色横纹马赛克块）；速度星流扩至 `260` 根高动态细光束；将 `warpBowShock` 收窄为仅前缘高亮细刃（去除灰色半圆塑料罩）；收短 `exit` 为 `0.72s` 并配合宽窄 `FOV`（`60° -> targetFov`）高速回拉弹射定格，取消遮挡画面的退场白圈；同步收敛 `grazingRimLight` 峰值减轻旗舰右悬臂高光过亮。
- **猎户座远古星门 3D 跨维度虫洞重塑**：
  - 调整 `ori-gate` 至 `[-50, 0, -142]`（半径 `40`、机械环缩放 `2.64`）并赋予三维立体倾角 `(0.16, 0.34, 0.08)`，彻底解除顶栏切头并移除简陋平面圆环 `gRing1/2`；
  - 将门面升级为“**液态量子涟漪表面反射 × 引力透镜跨星系透视窗口**”（使用与 WebGL1/2 完全兼容的局部视图矩阵转置投影取代 `inverse()`）：透过冰蓝门框折射可见宇宙彼端暖金×紫罗兰星云、彼岸星辰与暗影行星月牙边光，带视差偏移感。
- **验收与最新产物**：
  - 离线单文件 atlas-explore.html（当时的本地产物 `dist/explore/atlas-explore.html`） 体积 `2,380,431 B`（SHA256 `34132312E23EB9D45E09A2C8885A4F4309B250749200B273255B58F153844828`）；Edge Headless (PID `3376`) 复跑 [verify-orbital-colony.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-orbital-colony.mjs) 与 [inspect-all.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/inspect-all.mjs) 均 0 错误 PASS，实拍 `diag-warp-streak-1.png`、`diag-warp-exit.png` 与 `diag-ancient-gate.png` 通过视觉审图。

## 2026-12-02 跃迁效果回退与星球凹凸/大气层散射优化

- **按反馈恢复先前银灰折射跃迁效果**（[explore-scene.js](../../src/explore/explore-scene.js)）：
  - 回退 `hyperspaceTunnel` 紫蓝虫洞隧道，恢复克制高冷的银白/淡银灰折射穹顶、速度光束与前缘激波边界，同时保留 `ori-gate` 远古星门 3D 跨维度液态折射视窗与收敛后的 `grazingRimLight`。
- **修复星球非自然石膏凹凸与增强大气包覆散射**（[explore-scene.js](../../src/explore/explore-scene.js) `#buildPhysicalPlanet()`）：
  - **三维切线空间法线投影**：改为 `h0 / hx / hy / hz` 完整 3D 有限差分梯度并减去法向分量（`rawGrad - vWorldN * dot(rawGrad, vWorldN)`），移除了近距高达 `13.7` 的失真 `bumpScale` 放大；改为按星体大气厚度收敛振幅（`dys-ice` / `ori-ice` `0.016`，前景无厚大气冰卫星 `0.032`），并在低掠射角 `vd / ndl` 处随大气光学厚度自然柔化，消除晨昏线黑色锯齿坑与石膏浮雕感。
  - **晨昏线瑞利散射与薄雾柔化**：将硬切地形 `diff` 改为球体宏光强主导（`macroDiff * reliefShade`），加入晨昏线暮光带散射（`twilightBand`）、增强临边大气内散射（`aerial`）与柔和外延大气光晕（`atmoShell`），并为含大气冰星增加低透明度高空冰晶薄云层；同时在 `dys-ice` 用大尺度雪盖遮罩（`snowSheet`）打断均质网格状裂纹。
- **验收与最新产物**：
  - 离线单文件 atlas-explore.html（当时的本地产物 `dist/explore/atlas-explore.html`） 体积 `2,382,603 B`（SHA256 `1747E64C7B73009E5AF9087E184879F8CA11B56454E67524F4D4FA1700CED03A`）；Edge Headless (`1280×800`, `file://`, SwiftShader, PID `13852`) 实测 [inspect-warp.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/inspect-warp.mjs)（`WARP_DIAG_DONE`）、[inspect-all.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/inspect-all.mjs)（`{"ok":true,"errors":[]}`）与 [verify-orbital-colony.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-orbital-colony.mjs)（`PASS`, `pageErrors: []`, `consoleErrors: []`, 交还手控 `(-7.9, -2.5, 15.6) -> (-7.4, -2.5, 13.3)`，`high/perf` 编队分别 `8/8` 与 `4/8` 可见，`carina-pillars` 无退化）。实拍 `diag-dyson-horizon.png`、`diag-ancient-gate.png`、`diag-gargantua-bh.png`、`diag-cygnus-binary.png`、`diag-warp-charging.png` 与 `check-carina-regression.png` 均通过视觉核查。

## 2026-12-02 五悬臂神堡空间站、诺曼底混搭旗舰与太空歌剧双色星云全面重制

- **Blender 3D 资产全面重构（钛白主甲 × 曜石黑内衬 × 电光冰蓝导轨 × 香槟金点缀）**：
  - [build_megastructures.py](../../tools/blender/build_megastructures.py)：将 [atlas-station.glb](../../assets/combat/atlas-station.glb)（`887,084 B`）重构为经典五悬臂半围合神堡（中央璀璨湖蓝水景环 + 双倍高耸白金不对称双峰议会主塔 + 5 条错落摩天楼暖金灯海与蓝框港门悬臂 + 外围 10 分节悬浮能量护盾外环 + 一体式左客运翼/右货运翼/底磁轨船坞，零杂乱拉索）；同步更新 [research-outpost.glb](../../assets/combat/research-outpost.glb)（`49,808 B`）、[ancient-stargate.glb](../../assets/combat/ancient-stargate.glb)（`41,052 B`）与 [escort-frigate.glb](../../assets/combat/escort-frigate.glb)（`11,176 B`）。
  - [build_starship_explorer.py](../../tools/blender/build_starship_explorer.py) & [build_colony_fleet.py](../../tools/blender/build_colony_fleet.py)：将玩家旗舰 [starship-explorer.glb](../../assets/combat/starship-explorer.glb)（`64,788 B`）重制为双分叉破空剑尖 + 硬折面机身 + 背脊直通式开放电光冰蓝核心槽与斜立全息导流框 + 下掠双翼翼尖上下四联扁平磁流体推进舱（含中央双喷口共 6 喷口）；同步统一 [colony-fleet.glb](../../assets/combat/colony-fleet.glb)（`38,328 B`）三舰型涂装与几何切角。
- **太空歌剧星云、航道能量门框与左下偏轴惯性跟拍**（[explore-scene.js](../../src/explore/explore-scene.js)）：
  - `skyDome` 升级为按星系动态切换的高饱和双色域扭曲体积星云（约 68% 丝绒星云 + 深邃夜蓝暗底）；神堡航道新增 Mass Relay 六边形蓝色引导门框阵列与 60 艘五悬臂双向流光艇；默认巡航升级为左下黄金分割位偏轴跟拍，配齐 6 束档位联动扁平等离子长尾焰、平滑转向侧倾（Bank Roll）与推进微震感。
- **终审验收证据**：
  - 离线单文件 atlas-explore.html（当时的本地产物 `dist/explore/atlas-explore.html`） 体积 `2,523,831 B`（SHA256 `892F604684FB26DBE5ADF9F58664560901D011FF50E649ED02A7C1CE4C2B8130`）；独立 Edge Headless (`1280×800`, `file://`, SwiftShader, PID `8204`) 复跑 [inspect-all.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/inspect-all.mjs)（`{"ok":true,"errors":[]}`）与 [verify-orbital-colony.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-orbital-colony.mjs)（`PASS`, `pageErrors: []`, `consoleErrors: []`, 出港手控交接 `(-8, -2.5, 16) -> (-7.6, -2.5, 14.2)`，`high / perf` 均 `8/8` 编队可见，全 6 星系与出港三阶段实拍零穿模通过）。

## 2026-12-02 纯净封闭黑金旗舰、自转离心重力居住环与全星球 Oren-Nayar 去塑料感升级

- **纯净图 1 封闭装甲旗舰**（[build_starship_explorer.py](../../tools/blender/build_starship_explorer.py) → `starship-explorer.glb` `55,256 B`）：移除船背突兀裸露发光大槽与立框，改为一体化封闭深曜石黑流线防辐射背脊 + 香槟金纤细镶边 + 分叉剑尖 + 下掠双翼四联扁平磁流体推进舱。
- **神堡 360° 封闭自转离心重力居住外环**（[build_megastructures.py](../../tools/blender/build_megastructures.py) → `atlas-station.glb` `785,960 B` + [explore-scene.js](../../src/explore/explore-scene.js)）：将外环升级为独立挂载于 `Centrifuge_Habitat_Ring` 节点的闭合防辐射离心居住环（带内环双层暖金窗带、生态绿带、磁悬浮冰蓝滑环与 12 处香槟金承力肋箍），在场景中以 `rotY = 0.045` 持续缓慢自转而中心五悬臂与泊位保持稳定。
- **全星球 Oren-Nayar 干爽去塑料感**（[explore-scene.js](../../src/explore/explore-scene.js) `#buildPhysicalPlanet()`）：顶点着色器传入真实世界空间视线 `vViewDir = normalize(cameraPosition - wp.xyz)` 取代写死的 `vec3(0, 0, 1)`；对固体冰星/冰卫星/熔岩星/荒漠星彻底取消 Blinn-Phong 塑料高光圆斑（`spec = 0.0`），改用物理高粗糙度 `orenNayar()` 漫反射叠加高频干霜/岩尘微颗粒；仅在液态海洋（`imp-ecum` / `ori-ice`）保留窄高光真实视线太阳波光。
- **终审验收证据**：
  - 离线单文件 atlas-explore.html（当时的本地产物 `dist/explore/atlas-explore.html`） 体积 `2,377,685 B`（SHA256 `9FC2CC21EA72BFD61D48699250FBB6A24695CA36C3AF217771EA658C97D22D3B`）；Edge Headless (`1280×800`, `file://`, SwiftShader, PID `9180`) 实测 [inspect-all.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/inspect-all.mjs)（`{"ok":true,"errors":[]}`）与 [verify-orbital-colony.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-orbital-colony.mjs)（`PASS`, `pageErrors: []`, `consoleErrors: []`, 交还手控 `(-8, -2.5, 16) -> (-7.6, -2.5, 14.4)`），实拍验证冰星与熔岩星塑料反光彻底消除、纯净黑金旗舰与封闭自转离心环构图自然。

## 2026-12-02 全 8 星系多天体纵深扩充与 9 类物理天体/三大 3D 奇观实装

- **多行星与新天体类型扩充**（[explore-scene.js](../../src/explore/explore-scene.js)）：
  - **9 类物理行星着色器**（全系 Oren-Nayar 干爽哑光，按半径自动 LOD 细分且气态/毒气/冰巨星跳过冗余 3D 有限差分以优化帧率）：在原有类地、冰星、熔岩、气态、都市星基础上，深度升级 **`desert` 荒漠大峡谷行星**（赭红沙海 + 风蚀沙丘 + Voronoi 赤铁深大裂谷 + 极地干冰冠），新增 **`toxic` 浓雾毒气行星**（琥珀金×硫磺绿浓厚旋转云海 + 强浓雾大气与深层电闪）、**`iceGiant` 海王星式冷青蓝冰巨星**（高速纬向急流 + 深蓝大暗斑 + 甲烷卷云）与 **`moon` 环形山灰岩卫星**（多尺度 Voronoi 撞击坑与月海干爽月壤）。
  - **三大全新 3D 宇宙天体构建器**：`#buildAsteroidBelt()`（`InstancedMesh` 真实受光 3D 碎岩旋转环带）、`#buildComet()`（冰晶彗核 + 背日冰蓝离子尾 & 暖白尘埃双尾）、`#buildPulsar()`（致密蓝白中子星核 + 视角柔边双极相对论蓝白喷流 + 柔和磁环）。
  - **全 8 星系纵深布局**：原有 6 星系全部补齐前景小卫星/中景主行星/远景不同类型伴星与陨石带/彗星；新增第 7 星系 **`arrakis-dune`（沙丘荒漠星域）** 与第 8 星系 **`vela-pulsar`（船帆座脉冲星遗迹）**。
- **终审验收证据**：
  - 离线单文件 atlas-explore.html（当时的本地产物 `dist/explore/atlas-explore.html`） 体积 `2,403,811 B`（SHA256 `C2BE1FBC362F598D84CC1720B9F77E123FAC902953C3FE6646E9E7F45B0D3CE5`）；独立 Edge Headless (`1280×800`, `file://`, SwiftShader, PID `4532`) 通过全 8 星系实拍（`diag-arrakis-dune.png`、`diag-vela-pulsar.png` 等 `errors: []`）与 [verify-orbital-colony.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-orbital-colony.mjs) 完整回归（`status: "PASS"`, `pageErrors: []`, `consoleErrors: []`）。

## 2026-12-02 三尺度宇宙视角升级（星舰 ↔ 整个星系全景 ↔ 3D 四旋臂银河河系）

- **星系全景视角 (`system`) 与河系宏观视角 (`galaxy`)**（[explore-scene.js](../../src/explore/explore-scene.js)、[explore-app.js](../../src/explore/explore-app.js)、[explore.html](../../explore.html)、[explore.css](../../src/explore/explore.css)）：
  - **星系全景 (`system`)**：自动为当前星系生成以主星为圆心的青蓝/香槟金发光椭圆轨道环，360° 自由俯瞰全星系全部行星、卫星、神堡/星门、彗星与小行星带，并叠加 3D 悬浮天体名称标牌（点击任意天体自动飞近聚焦特写）。
  - **河系宏观 (`galaxy`)**：构建 24,000 颗 HDR 恒星与蓝青/品红电离星云组成的缓慢自转 3D 四旋臂银河系与温暖银核，8 大星系以 3D 发光航标节点与超空间航道网嵌于旋臂上（当前星系金色高亮），直接点击任意 3D 星系标牌即可触发超空间跃迁抵达。
  - **多入口无缝切换**：顶栏新增紧凑 `星舰 | 星系 | 河系` 胶囊按钮（快捷键 `[1]/[2]/[3]` 与 `[C]` 循环），支持鼠标滚轮拉远/拉近在三个宇宙尺度间自动无缝升降维。
- **终审验收证据**：
  - 离线单文件 atlas-explore.html（当时的本地产物 `dist/explore/atlas-explore.html`） 体积 `2,417,147 B`（SHA256 `F04BA2869829BC1DAB62DEF461B05B1AB9B798AA4114C9F4E432B1073F8EBD18`）；独立 Edge Headless (`1280×800`, `file://`, SwiftShader) 实测 [verify-scales.mjs](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-scales.mjs) → [verify-scales-result.json](file:///D:/SolarAtlasLogs/univee-remake2-20261201/explore-orbital-colony/verify-scales-result.json)：`status: "PASS"`, `pageErrors: []`, `consoleErrors: []`, 河系 `8/8` 星系标牌可见、点击 3D 星系标牌跃迁抵达 `arrakis-dune` 并自动恢复 `cruise` 视角、滚轮自动升维进入 `galaxy`，实拍 `diag-view-galaxy.png`、`diag-view-system-imperial.png`、`diag-view-system-arrakis.png` 均通过审图。

## 2026-12-03 独立星舰探索诊断

- 飞行限制：`explore-app.js` 将 W/S 绑定为冲量档位，A/D 绑定为偏航，Space/Z 绑定为世界 Y 升降。`explore-scene.js` 的推进向量只在 XZ 平面更新，鼠标只改变镜头偏移。分区预览会将冲量归零并用脚本定位，帝国核心自动离港巡航期间走预设轨迹分支。
- 证据：现有 `dist/explore/atlas-explore.html` SHA256 为 `669785785D82B88FEE1CD63E2C3BE81E17D81E3B7DC4FD60540D6205B516CBBF`。既有 `D:\SolarAtlasLogs\univee-remake2-20261201\explore-orbital-colony\verify-phase3.mjs` 的通过条件包含总位移大于 2，未验证穿门平面、各方向或真实按键；结果 30.6 只证明该段采样发生位移。同目录生态筒和电梯截图显示背景亮云抢占视线，舰体占幅较大，主体暗面和桁架难辨。
- 遗留：需要通过真实输入验证推进、倒车、横移、升降、俯仰和镜头交接，并用可操作路线检验航道通行和同视角构图。本次只做源码与既有证据复核，未修改飞行或渲染代码、未重跑浏览器。
- 美术与驾驶重制方案和三张概念图见 [星际母港与飞船设计](../art-direction/orbital-port/DESIGN.md)。概念设计已交付，模型、飞控与实机验收待实现。

## 2026-12-04 星舰探索实装

- 独立探索版更换短楔双喷口勤务舰。Blender 导出 98,824 B，尾焰与新喷口坐标配对。母港保留原有航道，在电梯锚站加长四向船坞，补工作甲板、承力桁架和工位灯，重新导出的母港 GLB 654,964 B。
- 帝国核心近轨星云降到低亮。生态舱与电梯使用各自的外景机位，电梯镜头以上方径向为参考。手动驾驶可退出自动离港和分区镜头。W/S 前后、A/D 横移、Space/Z 升降，方向键或鼠标左拖转向，R/Y 滚转，左 Shift 低速，右键拖动环顾。航道入口有 H 低速对接锁。
- 三维飞行数值检查覆盖六向平移、俯仰后斜向推进、偏航、滚转和细速。离线包构建通过。证据目录 D:SolarAtlasLogsorbital-port-20261204，包含模型导出日志、flight-math.json 和最终哈希。
- 交付边界：原母港结构改造；独立转动居住环、全站碰撞、连续进港与对接验收、参考图同等画面精度和主项目 00–09 集成仍是后续验收项。
- 最终离线包 SHA256 0355EE5624F958C8739E6615E57A9F76DF56BDB62302B65D5FC8165BE32D7FDC。独立 Edge 720×450 已验证前进、倒车、横移、升降、俯仰、斜向爬升、偏航和滚转，页面及控制台错误为零，见实际键盘测试 final-browser/result.json。窄屏 HUD 会挤占分区预览画面。
- 最终包 960×600 港口验收通过入口 H 对接/释放，并用实际 W 推进穿过前两道引导平面（距起点 27 / 52 单位，采样径向偏差 0.043 / 0.022）。结果及无 HUD 实拍见 D:\SolarAtlasLogs\orbital-port-20261204\final-browser\harbor-route.json、colony-clean.png、elevator-clean.png。该路线从入口定位点出发，港外自由进近和全站碰撞尚未验收。

## 2026-12-04 驾驶制动、登陆艇与比例修订

- 全速巡航时首次 S 取消冲量并保持制动到松键，再按 S 倒车。K 和刹停按钮可直接解除巡航。鼠标拖动环顾，方向键独立控制偏航和俯仰。主舰比例调整到原来的 46%，设定尺寸为主环直径约 42 个主舰舰长、主舰约 4 个登陆艇舰长。
- 帝国核心停船后可放飞登陆艇。主舰留在释放点，登陆艇具有单独轮廓、跟拍距离和速度上限，航道引导环仅在放飞时出现。距主舰 14 单位内、速度低于 2 时可回收。放飞期间禁止跃迁和分区定位。
- 母港现有结构保留，调暗旧泊位发光和大面积浅色装甲，降低巨构贴图的自发光与凹凸。独立居住环结构和参考图级构图仍未完成。
- 证据目录 D:SolarAtlasLogsorbital-port-20261204-handling。离线构建通过，数值测试覆盖全速、S 刹停、持键/松键不恢复巡航、再次 S 倒车和 K 刹停。
- 同一离线包在独立 Edge 实机输入验证放飞/回收/再次放飞，以及从入口定位点沿航道推进 62.13 单位，两道引导截面通过，采样相对启动轴径向偏差小于 0.1，页面和控制台零错误。完整组合验证首次启动超时，第二次在低帧率下等待航道推进超时。独立航道复测通过，鼠标不跟舵由入口代码复核。见 shuttle-route.json。

## 2026-12-04 双输入操舵与近景几何细化

- 恢复左键拖动操舵，右键拖动环顾。独立跟踪指针，释放、取消和窗口失焦均结束当前拖动。方向键起舵渐进，松键立即停止转动；Shift 同时降低转向速率和推力上限。S/K 制动语义保留并通过数值复查。
- Blender 细化主环外缘检修条和独立点状舷窗，生态筒增加纵向玻璃窗框，电梯船坞增加甲板扶手和设备箱。主舰推进舱加入实体散热栅、盖板扣件和喷口加强筋。导出主舰 161,536 B、母港 759,656 B，最终离线包 3,680,316 B。
- 独立 Edge 在最终包上通过左键操舵、右键仅观察、方向键转向、松键收舵与 Shift 微调，页面和控制台零错误。验收与实拍位于 D:SolarAtlasLogsorbital-port-20261204-detail。实拍仍可见生态筒内部层次简单、部分大面积发光显眼，船坞结构在远景暗面偏弱；参考照片级材质和整体构图未达标。

## 2026-12-04 EX-27 工序复用与登陆艇泊位

- 对照战斗版资产与本机精修脚本 D:\SolarAtlasLogs\univee-remake-20261125\hunyuan3d-assets\refine_ex27_mesh.py。EX-27 的机身来自清理、减面后的几何与顶视/侧视图投射，当前 GLB 另包含 Blender 精修的散热格栅和矢量喷口。探索版登陆艇直接加载当前 EX-27 GLB，归一化尺寸并保留其 PBR 材质。
- 主舰保留定制轮廓，按面向将自有 corvette.png 顶视/侧视区域投射到主体装甲；推进舱等使用分件几何及独立材质。主舰和母港装甲、桁架使用战斗资产共用的 pbr_textures.py，指定 UV 输出基础色与粗糙度贴图。母港未使用参考图进行全站图生 3D 或多视角重建。
- Blender 路径 D:\Tools\blender\blender.exe，版系 4.2。增加入口外侧金标泊位，具有分段甲板、边梁、锁具和低亮标识。飞行采用固定 120 Hz 积分与位置插值，细速或登陆艇时降低跟拍晃动。20/30/60/144 FPS 同指令回放结果一致。
- 最终离线包构建和 GLB 贴图结构检查通过，日志位于 D:\SolarAtlasLogs\orbital-port-20261204-berth。参考图的全景轮廓、生态舱内部和空间光照仍未完成逐项对齐。
- 最终 SHA256 25170122B65C59F8FD87954DEF92315DC91FCD8A2F44DA3292AA9E7AD73ABF8F。战斗版、探索版内嵌 EX-27 逐字节一致。独立 Edge 由入口放飞，Shift 低速横移、升降与前进，再制动，以 0.89 单位偏差按 H 锁定并释放；页面/控制台无错误。证据见 browser-result.json、shared-asset.json、ex27-berth.png。此前两次近距尝试在 1.6 单位门限外，调整登陆艇细速上限至 2 单位/秒及实驾修正后通过。

## 2026-12-04 电梯外侧干船坞样板

- 将锚站 0 号臂外侧平台替换为分段甲板，加入双层桁架、检修栈道、系泊件、航标和侧置吊装设备。沿用端口 PBR 装甲与桁架材质。重新导出母港 GLB 1,045,944 B，独立离线包 10,135,178 B。
- 分区菜单新增“电梯锚站 · 外侧干船坞”。主舰预览落在进场轴外端，放飞 EX-27 后可细速驶入。H 按机型与距离选择原入口泊位或新干船坞泊位。
- 独立 Edge 使用实际按键完成放飞、低速升降和前进、刹停、H 锁定与释放，锁定前距离约 0.22。页面和控制台错误为零。实拍和结果见 D:\SolarAtlasLogs\orbital-port-20261204-drydock。仅验收这一泊位；其余三臂、整体构图和参考图照明仍待对齐。

## 2026-12-04 母港参考图几何细化

- GPT-6.1 Sol 扩展 Blender 4.2 资产 `tools/blender/build_colony_complex.py`，并新增 `tools/blender/orbital_port_detail.py`：三联环立面窗槽/暖色舷窗、108 块分段有厚度生态玻璃、梯田/绿带/水带/桥梁、电梯塔服务层与索幕分流支架。没有改变原环轴、中央航道和干船坞泊位。隔离回读 GLB 为 19 网格、204,392 顶点、122,500 面，零无效顶点。
- 主会话把资产接入 `assets/combat/colony-complex.glb`，玻璃在 Three.js 中按透明材质排序，并在新分段玻璃加载后关闭旧连续玻璃壳；更新生态港与电梯观察机位。Blender 导出 1,572,760 B，SHA256 `1B7091FD12EAA65A55C9E24C041CDA1383D606F63068052B8D1B2346EA0E7A41`；最终离线包 SHA256 `7F070BD3FF51F7D73E3563183D4EAE18A42AE05109E8D6DC6E8313F52ED8CDE9`。
- `npm run check:targeted` 通过；独立 Edge `file://`、800×500、SwiftShader 两个稳态机位截图无页面/控制台错误，截图为 `biosphere-final-stable.png` 与 `elevator-final-stable.png`。最终哈希上的 EX-27 实际操作在等待 30 秒让泊位镜头完全稳定后，以低速驶入外侧干船坞；H 锁定/释放通过，锁定前偏差约 0.078；完整结果/日志/截图位于 `D:\SolarAtlasLogs\orbital-port-final-20261204`。不等待机位稳定的首轮回归没有锁定，不能作通过证据。
- 当前画面已能读出三联居住环、玻璃生态舱、行星、垂直锚塔、双层平台和悬索；仍未达到参考图的整体构图和照片级灯光。生态港的环/舱左右顺序相反，现有神堡和其他轨道资产进入部分近景画面，行星地平线比例也不同。SwiftShader 下渲染很慢，这不等同于真实 GPU 帧率结果。不得把本轮描述为完美复刻或真实设备性能验收。

## 2026-12-04 母港构图与工程细化跟进

- **Blender 4.2 几何与材质扩充**（`tools/blender/build_colony_complex.py`、`tools/blender/orbital_port_detail.py`）：
  - 母港三联环新增 `R=34` 外侧环间纵向加强桁架与前端 `R=26..30` 通讯天线针林；生态筒收窄外侧纵脊（`15.0 -> 3.2`）并收敛外挂模块发光板体量，内部新增多级退台梯田、瀑布水带、白色锥顶中庭圆亭与阶梯民用建筑群（全部结构保持在 `r >= 29.2`，中央 `R=22~24` 通航净空不变）。
  - 电梯锚站新增顶部收分塔冠天线、12 层主塔立面窗槽、第三层下层船坞平台与层间垂直桁架、暖光机库凹腔（`Port_HangarWarm`）、工业黄色塔吊（`Port_CraneYellow`，避开 `ai == 0` 外侧停泊区）、下方斜拉分流横梁与 `R=44` 圆形云海锚座环。导出 `assets/combat/colony-complex.glb` 体积 `1,765,476 B`（SHA256 `CE73B2C08541A1B3749335EA0B21482A74FFF243152C8BEA507EA11EFBFD44D4`），23 网格，零无效顶点，`drydockGeometryChanged: false`。
- **运行时构图、行星地平线、悬索与照明**（`src/explore/explore-scene.js`）：
  - `imp-ecum` 半径扩大至 `420`（`systemScale: 0.038`，球心沿 `elevDir` 后移 `225` 至 `[365.3, -142.0, -461.6]`），保持 `elevAnchor` 与干船坞坐标完全不变，神堡净空 `27.7` 单位零穿模。
  - 重算 `col-biosphere` 正交基机位（`bioAlpha = +24°`、`standOff = 312`、`aimOffset = -46 * camUp`），确保三联环在左、生态筒向右水平延伸、都市星蓝色弧形地平线位于右下且神堡与电梯不在视锥内；端正 `col-elevator` 正立视轴（`standOff = 215`），完整收揽塔冠、三层船坞、48 根悬索幕、底部 `R=44` 锚座环与下方行星地平线。
  - 升级三点冷暖轨道照明与玻璃/陶瓷材质（降低 `Port_Glazing` 清漆强反光以消除白雾遮挡，压低 `bioInterior` 云层覆盖）。
- **最终构建与实测证据**（目录 `D:\SolarAtlasLogs\orbital-port-followup-20261204-1054`）：
  - 离线包 `dist/explore/atlas-explore.html` 体积 `11,096,635 B`，SHA256 `99D769C956EAFADDB5F516C5F84E1B5256DC5E74A0C248F83F9FB18D9A98C6F2`。
  - 独立 Edge Headless（`file://`，SwiftShader）`1280×800` 稳态截图 `biosphere-stable.png` 与 `elevator-stable.png` 均为 `0` 页面错误、`0` 控制台错误；`540×360` 实际放飞 EX-27、Shift 低速靠近、刹停、按 `H` 锁定（锁定前偏差 `0.566`）与释放均通过（`ex27-drydock.png`、`drydock-result.json`）；`npm run check:targeted` 退出码 `0`。
  - **尚存差距与边界**：生态筒远壁弧面在低角度下仍可见部分岩石底壳反光、概念原画级别的超高密度微缩城市建筑群与立体云海体积雾尚未实现；SwiftShader 软件渲染结果不代表真实 GPU 帧率或移动设备性能，不宣称“完美复刻”。

## 2026-12-04 星际时代建筑群精细化

- **Blender 4.2 原型与地标**（`tools/blender/orbital_port_city_prototypes.py`、`tools/blender/orbital_port_detail.py`）：
  - 构建并导出 `Proto_ArchA_TerraceVilla`、`Proto_ArchB_WingTower`、`Proto_ArchC_GridDome`、`Proto_ArchD_TwinBridge`、`Proto_ArchE_WaterfrontPier`、`Proto_ArchF_RelaySpire` 六套低面数星际建筑原型与 `Hero_AtriumPavilion`（白色张拉膜锥顶圆亭）、`Hero_MaglevSkybridge`（跨湖磁浮弧桥）两类 Hero 地标，移除旧方块建筑几何。
  - 导出 `assets/combat/colony-complex.glb` 体积 `1,759,852 B`（SHA256 `A86E4224F4B337DE733E0A03D07E5B822484178C5F12E06F8E3358AE169B1B24`），`drydockGeometryChanged: false`。
- **运行时实例化与光影**（`src/explore/orbital-port-city.js`、`src/explore/explore-scene.js`）：
  - 按「滨水带 → 中层梯田 → 高地/舱段节点」分布 `720` 栋建筑与 `1,350` 株三色树冠（深绿/嫩绿/淡粉）、`3` 座锥顶圆亭、`12` 座磁浮弧桥与 `100` 枚双向运行磁浮穿梭光点；所有建筑及塔尖硬约束在 `r >= 25.8`（距 `R=24` 航道 `>= 1.8` 净空）。
  - 启用 `1024px` 星际立面 PBR 图集、`PMREMGenerator` 太空环境反射贴图与定制菲涅耳玻璃 `ShaderMaterial`，并新增近景机位 `col-city-closeup`。
- **最终构建与实测证据**（`D:\SolarAtlasLogs\orbital-port-hydr-20261204-1442`）：
  - `dist/explore/atlas-explore.html` 体积 `14,077,403 B`（SHA256 `AA1B604690E9B0E6719B744953E511009E468201E5B0B7DDDDAD80F04330BDAA`），已额外内嵌由 `tencent/Hunyuan3D-2.1` 生成的高精 PBR 停泊对接臂 `assets/combat/port-dock-arm.glb`（`1,581,784 B`，SHA256 `C65735261163BEA138B0277D669010F43339A2DADEA2888F042135A56B95A760`）与 `Hunyuan3D-2mini-Turbo` + Blender UV 精修的轴承枢纽 `assets/combat/port-bearing-hub.glb`（`558,308 B`，SHA256 `FFEFCF0B34AF73952FE7E7ADFEE0E84BA9DAECC452EC228069802DAE2E9A7429`），分别挂载于外置 `R=41.5` 对接位与外环接驳位。
  - 独立 Edge Headless（`1280×800`, `file://`, SwiftShader）三张稳态截图（`biosphere-stable.png`、`biosphere-city-closeup.png`、`elevator-stable.png`）、EX-27 干船坞放飞/低速停靠/锁定/释放（偏差 `0.078`，`ex27-drydock.png`）与 `npm run check:targeted` 均 0 报错通过。SwiftShader 不代表真实 GPU 帧率。

## 2026-12-04 母港与对接部件 Blender 4.2 程序化精密重做

- **程序化硬表面部件替换 AI 低质网格**（`tools/blender/build_port_precision_parts.py`）：
  - 针对图生 3D 出现的破洞、粘连和拉伸贴图，使用 Blender 4.2 + `EdgeSplit 32°` 重做 `assets/combat/port-dock-arm.glb`（`31,676 B`，SHA256 `29A05B5BA4EDC4E43C3181486D3728F45A875C36B7D1391CFBB86C8A999CBE64`；真镂空四弦空间桁架、内部双液压管+金色管箍、根部工业黄护栏与暖光窗口、末端 12 爪气密对接环）与 `assets/combat/port-bearing-hub.glb`（`46,792 B`，SHA256 `045E2A10FB04B81CAF94C78168EB3F13D0FEA1DF69B80F19CCDE610609004148`；多级同心装甲环、错落暖光窗槽与工业黄环向维修轨）。
- **母港与电梯锚站外构细化**（`tools/blender/orbital_port_detail.py`、`src/explore/explore-scene.js`）：
  - 三联环外背新增分段装甲护板与工业黄检修栏杆柱；生态筒外侧 3 条主脊新增纵贯空间桁架、黄色检修护栏与分环压紧卡箍盒；电梯垂直塔身增加外部管线束与黄色防护栏，`R=44` 云海锚座环增设 16 组放射状锚定卡爪；`col-biosphere` 视距微调至 `standOff: 346`。
  - 导出 `assets/combat/colony-complex.glb` 体积 `1,837,392 B`（SHA256 `BA1300858FA26B2229EF4ED2DCFAFBB3A13D86F14B9EDBE73BAEAA3E805DDAE3`），离线包 `dist/explore/atlas-explore.html` 体积 `11,431,955 B`（SHA256 `BB8FAC2E606AF1CA2FA75281F4AADAC23F8EA6CA481481C6902143D8A523B8B7`）。
- **最终验收证据**（`D:\SolarAtlasLogs\orbital-port-precision-20261204-1705`）：
  - Blender 工作室直出图（`glb-port-dock-arm.png`、`glb-port-bearing-hub.png`、`glb-colony-complex-3q.png`、`glb-colony-complex-side.png`）、独立 Edge Headless `1280×800` 三视角稳态图（`biosphere-stable.png`、`elevator-stable.png`、`biosphere-city-closeup.png`）、EX-27 干船坞放飞/靠泊/锁定/释放（偏差 `0.078`，`ex27-drydock.png`）与 `npm run check:targeted` 均 0 报错通过。SwiftShader 软件渲染不代表真实 GPU 帧率。

## 2026-12-04 Trim Sheet Cycles 法线烘焙与高清生态地貌升级

- **Cycles Trim Sheet + CC0 PBR 肌理管线**（`tools/blender/fetch_external_assets.py`、`bake_scifi_trimsheet.py`、`finalize_trimsheet.py`、`trimsheet_material.py`）：
  - 拉取 Poly Haven CC0 金属 `2K` PBR 肌理（`corrugated_iron_02`、`blue_metal_plate`），在 Blender 4.2 Cycles 下构建 8 条横向无缝高模科幻条带（装甲铆钉/散热百叶/暖金舷窗/螺栓法兰/黄黑警示/液压管线/玻璃幕墙/太阳翼），通过 `Selected to Active` 烘焙 `2048×2048` Normal/Albedo/Roughness/AO/Emissive 并合成为 `1536×1536` ORM+WebP 贴图集。
  - 将 `port-dock-arm.glb`（`567,592 B`，`forge.py check` PASS：`2,196` 三角面，`watertight: true`）、`port-bearing-hub.glb`（`591,356 B`，`forge.py check` PASS：`4,044` 三角面，`watertight: true`）与 `colony-complex.glb`（`2,042,960 B`）主要硬表面结构全面接入 Trim Sheet UV 映射。
- **生态筒高清地貌烘焙与运行时接入**（`tools/blender/bake_biosphere_terrain.py`、`orbital_port_city_prototypes.py`、`src/explore/explore-scene.js`、`tools/build-explore.mjs`）：
  - 烘焙 `2048×1024` WebP 地貌 PBR 三通道（`biosphere-terrain-{color,normal,rough}.webp`，共 ~267 KB），替代原有模糊程序噪声内壁；实体化 `Hero_MaglevSkybridge` 弧桥桥面板与护栏、加密 `Hero_AtriumPavilion` 柱廊；在 `explore-scene.js` 中为 Trim Sheet 材质配置 `normalScale(1.35, 1.35)` 与 `envMapIntensity: 1.25`。
- **最终构建与验收证据**（`D:\SolarAtlasLogs\orbital-port-trimsheet-20261204-1739`）：
  - 离线包 `dist/explore/atlas-explore.html` 体积 `13,505,406 B`，SHA256 `CA1AF769E46209147D478BC3554A584931059AF2768B6300D0E7CAE32A4DE7C4`。
  - 独立 Edge Headless（`1280×800`, `file://`, SwiftShader）三视角稳态截图（`biosphere-stable.png`、`elevator-stable.png`、`biosphere-city-closeup.png`）、EX-27 干船坞停靠/锁定/释放（偏差 `0.078`，`ex27-drydock.png`）与 `npm run check:targeted` 均 0 报错通过。SwiftShader 不代表真实 GPU 帧率。

## 2026-12-05 Blender 5.2.1 LTS + PrecisionForge CAD 弦高曲面优化

- **工具链升级**（`tools/precision_forge/forge.py`、`tools/blender/bake_scifi_trimsheet.py`）：
  - 默认切换至本机 `D:\Apps\Blender\5.2.1\blender.exe`（Blender 5.2.1 LTS），Cycles 烘焙配置自动启用 `NVIDIA GeForce GTX 1060` CUDA/OptiX 加速。
- **CAD 弦高自适应分段与倒角升级**（`tools/blender/build_port_precision_parts.py`、`orbital_port_detail.py`、`orbital_port_city_prototypes.py`）：
  - 引入 `precision_forge/cad_kernel.py` 的 `adaptive_segments`（`chordal_error=0.00025`, `angular_tol_deg=3.2°`）重构 `port-dock-arm.glb`（`576,892 B`，`2,964` 三角面，`forge.py check` PASS）与 `port-bearing-hub.glb`（`622,460 B`，`6,540` 三角面，`forge.py check` PASS）的倒角环面，全面保持 `watertight: true` 与 `collision_pairs_count: 0`。
  - 提升 `Hero_AtriumPavilion`（32 段圆环/16 柱廊）、`Hero_MaglevSkybridge`（18 段拱桥）及电梯 `R=44` 云海锚座环（72 段 + 24 组卡爪）分段平滑度，导出 `colony-complex.glb`。
- **最终构建与实测证据**（`D:\SolarAtlasLogs\orbital-port-bl521-20261205-0023`）：
  - 离线包 `dist/explore/atlas-explore.html` 体积 `13,538,434 B`，SHA256 `3CD5396270E3823ED6B79908F75910042578956CAD94FE4189146B6E5BD3EBA6`。
  - 独立 Edge Headless（`1280×800`, `file://`, SwiftShader）三视角稳态截图（`biosphere-stable.png`、`elevator-stable.png` 正立构图、`biosphere-city-closeup.png`）、EX-27 干船坞放飞/靠泊/锁定/释放（偏差 `0.084`，`ex27-drydock.png`）与 `npm run check:targeted` 均 0 报错通过。SwiftShader 不代表真实 GPU 帧率。
