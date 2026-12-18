# 星门守望气态巨星 · 暗眼风墙（#58，槽 4）

**原生飞行主景候选，不是观测仪或开发线签收。** 开发线已有 #56 原版，本版从可玩版增量修订，保留原认领与旧验收。画质和原生功能须协调员分别复评。

[游戏全视口原图](frames/) · [带图注总览](overview.jpg) · [同机位旧/新三组](matched/matched.jpg) · [未剪切/未插帧的默认进场录像](no-g-flight.mp4) · [机器清单与逐图摘要](native-proof.json) · [主景 ROI 数值](measured.json) · [逐操作、位姿和焦点](replay.json) · [性能时间线](performance/) · [源码 bundle](source.bundle)

**路线**：Explore → ancient-gate → 天体导览 → 星门守望气态巨星。**不按第二次 G** 就在飞行主景看到风墙。G 打开测风，点“切换实景对照”切换 0 / 12 / 36 h；“定格机位”及巡飞滑块用于固定曝光与相机。关闭对照回 0 h 但保留主景；Esc 或返回飞行可接管。

## 实现与科学边界

不是把证据贴回球面。[bake-deck.py](../../../../../src/celestial-observers/ori-gas/bake-deck.py) 用可重复的坐标扭曲、离轴涡心、纬向流线和不连续丝带，生成 2048×1024 三通道**系数**（深云颜料、卷云厚薄、高层薄云覆盖），不包含天空、相机、照明或成品画面。[实时材质](../../../../../src/celestial-observers/ori-gas/shaders.mjs) 按各纬度分别平流，逐片元计算方向光、环影与高层视差。固定镜头时只改历元 uniform；环面几何、经度、照明与摄像机都不依赖历元。环反光在整个航线上以同一系数衰减，不在 A/B 间改色、挪环或隐藏环。暗眼、断续高云、纬度带及两个方向的漂移是**本虚构天体的示意模型**，不是实测大气。

**观察参考**：[NASA/JunoCam PIA25729](https://science.nasa.gov/photojournal/nasas-juno-mission-captures-the-colorful-and-chaotic-clouds-of-jupiter/) 是 Juno 于 2024-05-12 拍摄的木星北半球增强色图。本项借鉴不同尺度的折叠云带，不使用该图的像素，也不从木星图直接推断本目标的风速、颜色、云高或环。

## 冻结与复现

- 开发基线 dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0，从 #56 合并后的可玩版增量修订；历史起点 87d32f470f36d56995c298415da923c91d8e7f78ff31198df64232270c10a38f 仅作参考。
- 官方账本保留原 worker/slot 4；不另认领。隔离试用源码 93fde24fff848a184ec9996ae05b8d154a0e636990436fbef608dd695633f48c。已有该基线的 SHA-256 全历史克隆中执行 git fetch <source.bundle的绝对路径> refs/heads/private-ori-gas-v2-source，再在独立工作树检出该 SHA。Node 24、仓库依赖，运行 node build-html.mjs 与 node tools/build-explore.mjs；或直接读取[冻结 Atlas](products/atlas-drift.html) 与[冻结 Explore](products/explore/atlas-explore.html)。
- Atlas SHA-256：09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625；Explore SHA-256：bafeb07980f2b34a946df93e98be6a334c6241486e9ff1912a48e579baf82bf9。
- 只提交目标目录内的源码、证据与测试。协调员参照 [integration.patch](integration.patch) 对照最新共享文件逐项接线：默认开主景、按需定格重绘、模板云层隔离、巡飞时追踪同一云界。补丁只相对上述基线，**请勿覆盖共享文件**。
- [旧/新摄影机位](matched/camera.json)：旧渲染器用原 #56 material 与 shader，搭配新机位/曝光/冻结控制以隔离材质差异，不冒充 #56 原版路线。三组旧材质复拍采用新版真实控件定格时记下的绝对相机眼位、四元数和 FOV；小数后六位逐项相等，相同渲染曝光 1.0。航迹外不可输入这些对照照片，只在旧材质诊断冻结构建的 12/33/50% 三个玩家可选刻度锁定机位；不改旧 shader、几何或新候选游戏。可从基线应用 [optical-strict-control.patch](optical-strict-control.patch) 复建，Explore 摘要 2ee5f5c8ebd511a52bb926e5490fdbd046d95c487b73ede6a16a51d05b033a5b。性能诊断另用[相对航迹补丁](optical-control.patch)，Explore 摘要 4e4e202d7683be1ed8c0032e6192e6bf717c643ff61d43c476644a121cc73a51。未经该摄影补丁的开发基线另单独实测，未修改的 Explore SHA 为 279046b5abddb0489e300e8238d56c9758e4293b5743b6db01aec3d48471fba5。摄影对照图不计入新版证据张数。

## 本轮原生实测（不是协调员签收）

10 张完整 1280×800 PNG 同构建。另存的 A 回图不重复计数。窗中测风只提供操作和数值，云的外观与相位在主场景 Three.js 球面上真正变化。机位、曝光与几何均锁定：560×300 云面对照 0→12 h 平均 Δ51.189/255；160965/168000 像素的最大色差大于 8；36 h Δ55.182；回到 0 h 的 168000 像素全部恢复。北纬 18°、南纬 28° 在 +12 h 模型角位移分别为 +20.54°、−19.07°。全窗口录屏 56.95 秒/140 个真实浏览器输出帧；软件渲染录像，不是实时高帧率宣称。G 重开复位、Esc/按钮退出、焦点、W 实测位移 65.810 世界单位、相邻 ori-icegiant 均见逐操作记录；观察期间未收到页面或 GL 错误。

本轮功能证据可独立复验；精确绝对机位光学复拍及三版本共18轮的冷、热首屏复测已完成。软件渲染仍有明显长帧，未做 Windows GPU 实测；不宣称流畅度整体通过。最终画质和原生签收由协调员分别独立复跑。

[远景独立环/云 A/B/A 原图及探针](ring-invariance/)：同一锁定机位，裸环 210×60 区域逐通道最大差 0；同画面北部风墙平均 Δ50.635/255，向南云带 Δ31.650。两处云 ROI 回 0 h 均精确复原。裸环样本证明环面本身未随按钮变化；云面投影阴影的恒定另由同一光向、环半径和不读取历元的遮挡公式及单元测试保证，不把裸环探针误报为直接测得整个环影。

**流畅度取舍**：[逐帧时间线、全部分位数及 18 次独立首屏实验](performance/README.md)。旧→本版：三次冷启动选目标中位 4.766→4.699 s；热 4.482→3.779 s。真实 click→路线可用冷 2.674→2.275 s，冷 click→两 RAF 2.704→2.820 s（略慢）。主动飞行 P95 渲染间隔冷 1333→650 ms、热 1183→733 ms，软件渲染仍有长帧，未做硬件签收。另一个预上传候选把等待挪到系统开局，实测导航总成本反而更高，不采用。

**独立复核指引**：在干净克隆中使用冻结源码/两个冻结 HTML，先跑本目标模型测试，再用 Playwright + 独立 Chromium 打开相同 Explore。执行 tools/celestial-tests/ori-gas/replay-windwall.mjs <冻结Explore绝对路径> <私有输出目录> new；必要时等待默认巡飞结束并用游戏目录重新进入。校验本套文件：node tools/celestial-native-proof.mjs <本目录/native-proof.json>。主景变化和连续飞行仍须真人/协调员在同构建独立复跑，不能用清单通过冒充画质或运行验收。
