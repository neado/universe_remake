# 赭石小行星采矿带 · Ochre Quarry

**#57 第三版（待协调员独立复验）**：[近掠碎岩 v2/v3 原生对照与连续巡飞](evidence/native-v3/README.md) · [构建和重放](CLOSEPASS.md)。此前 v2 与 v1 的数据继续保留。

**#57 画质返工（新候选，尚待协调员签收）**：[远/中/近原生实拍、匹配旧材质与连续飞行](evidence/native-v2/README.md) · [新版接线及复跑](REWORK.md)。下文仅为保留的 v1 历史，不代表新版结果。

范围：`arrakis-dune / deep-approach:arr-belt`，**真实飞行主景**。开发基线 `29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb` 已有 460 个散布的环带实例和深潜轨迹，但没有剖面，也未注册该目标的实景比较。本候选不替换原有碎岩或轨迹；在既有飞行 WebGL 场景中增添十个固定空间位置的岩体和 125 个碎屑。在四个不同机位可看见壳面条带与掀开外壳后的不规则角砾、基质和细脉。

**一次玩家操作实际改变什么。** G 深潜目录选中本带 → G 开启实景 → 调「巡飞机位」 → 点击「切换实景对照」。[本体](../../../src/celestial-observers/arr-belt/native.mjs)挂到 `body.userData.rockInst` 所在的同一真实天体对象上；`shell(seed)` 的三组网格（后体、壳盖、剖面）共享截断边界。`setMode` 隐藏十个壳盖并显示十个材料不同的闭合面，不改摄像机、星光或 HUD 色彩。纹理是实际片元着色器生成的模型表面，不是贴图截图；散布的小碎屑不作为对照开关的证据。解挂时释放自有几何、材质和实例资源；同星系其他星球不接入。没有单独仪器，不承诺望远镜或近轨路线。

**科学边界。** [NASA OSIRIS-REx：Bennu 的明亮碎片](https://www.nasa.gov/solar-system/nasas-osiris-rex-to-asteroid-bennu-youve-got-a-little-vesta-on-you/)：明亮碎块与周围暗表面之间的对比有真实影像依据；可能来自灶神星等玄武岩质母体是依据光谱所作的解释，不是本带的成分鉴定。游戏内的赭色、风化壳/夹杂结构、浅脉、几何截面、空间站位和尺度都是虚构模型。此对照是数码剖切而非采样或实地开采，显示值不是物理反射率或矿量。

### 协调员接线与同构建复跑

- 本候选只提交该天体三个目录。测试用唯一共享改动是 [coordinator-wiring.patch](coordinator-wiring.patch)：仅向 `src/explore/native-six-flight.js` 加一行 import 与一个 arr-belt 元组，第四项 null 代表没有仪器。隔离构建已用此接线，未经协调员正式接入开发线。可先运行 `git apply --check docs/celestial/arr-belt/coordinator-wiring.patch`；若基线因其他目标变动而冲突，仅重放该单目标注册，不覆盖已有目标。没有更改 main、开发线或队列。
- 按仓库 lockfile 安装依赖。从候选根执行 `node --test tools/celestial-tests/arr-belt/native.test.mjs`。用 `node tools/celestial-tests/arr-belt/wire-copy.mjs /绝对路径/新的空目录名` 创建一个**不存在**的独立目录、加上述两行，使用原版 Atlas/Explore 构建器。游戏本体只能来自此配方及所列源提交，临时目录路径必须在检出树外。
- 不重新构建也可重放：将 [evidence/native-v1/frozen](evidence/native-v1/frozen) 的内容放在临时目录 `stage/dist/`，使两个 html 保持相对位置。单独沙箱的无头 Chromium（具备 WebGL/SwiftShader、中文与拉丁字体，不占用前台）、Playwright Core，运行 `BROWSER_EXECUTABLE=/path/to/chromium node tools/celestial-tests/arr-belt/replay.mjs /path/to/stage /path/to/fresh-output`。等待页面加载和真实帧；不会用 JS 写入游戏状态。共享机器同时至多两套浏览器。非本目标的原版邻居可能保留天体目录：如果目录仍开，先关目录核对邻居，再通过「天体导览」按钮返回，不假定 G 始终用来打开目录。浏览器加载两份产品中的 Explore，Atlas 产物仅冻结校验，不冒充另一个已测入口。
- [索引、对照板、原图及数值](evidence/native-v1/README.md)。原版门禁：`node tools/celestial-native-proof.mjs docs/celestial/arr-belt/evidence/native-v1/native-proof.json`。用 `python3 tools/celestial-tests/arr-belt/verify-pixels.py docs/celestial/arr-belt/evidence/native-v1` 对已提交原图重算全部 ROI。证据打包程序为 `tools/celestial-tests/arr-belt/package-proof.py`。阶段：本候选隔离实测；**开发线接线和协调员对同一冻结构建的独立复跑待办**；移动端、替代图形驱动、Atlas 其它游戏路线不在本次已测范围。
