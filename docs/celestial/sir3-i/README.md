# Canis I · 天狼星 III 内侧冰月

**身份**：`sir3-i`，目录别名 **Canis I**，所属游戏星系 `sirius`，母星 `sirius-3`。固定登记入口只有 `atlas-orbit:sir3-i`。主图谱是合法原生入口，组件预览不是新原生路径。

## 科学分界

- **观测**：[Bond 等，2017，ApJ 840:70](https://doi.org/10.3847/1538-4357/aa6af8) 用 HST 等历年测量约束了真实 Sirius A、B 的双星轨道（周期约 50.13 年）。论文不是 Sirius III 或 Canis I 的探测依据。
- **类比推演**：[NASA/JPL · Cassini 拍摄的 Odysseus 盆地](https://science.nasa.gov/resource/odysseus-crater-on-tethys-moon-of-saturn/)展示了冰卫星上的环状峰带；[NASA/JPL · Herschel 坑](https://science.nasa.gov/photojournal/examining-herschel-crater/)给出坑壁和坑底反照率对比的形貌参照。两者都是土星系统的实体，不是 Canis I 的地形图。球面程序在这些现象的启发下塑造主盆地、叠加撞击坑和极区沟切。
- **类比推演**：[NASA/JPL · Saturn Rings and Shadows](https://science.nasa.gov/photojournal/rings-and-shadows/)展示了受光环带与投影；组件在前后椭圆弧和分层遮挡中示意环与卫星的视线关系，不做定量辐射传输、成分或环粒子仿真。
- **虚构**：Sirius III、Canis I、断环盆地、极区沟壑、材质、几何比例、机位和反照照度均属游戏创作。场景的环影只是固定的示意近似。无大气弦月只表明这个设定里未绘制大气；不据此声称观测、排除地下海洋或推断轨道动力学。假色仅区分程序相对起伏，不是元素丰度图、光谱或高度计产品。没有以太阳系真图充当游戏截图。

## 候选集成契约

- `src/celestial-observers/sir3-i/observer.js` 导出 `targetId`、唯一 `routes` 和 `mountCanisObserver(host, { route, onExit })`；浏览器 DOM 和 Canvas 2D 即可运行，无网络依赖。组件仅创建含 Shadow DOM 的子元素，需要可用的宿主大小（建议最小 320 × 420 CSS 像素，默认填满）。
- 共享宿主在确认 `systemId === 'sirius'`、`body.id === 'sir3-i'` 及在轨身份后，提供观察入口、填满观测区并挂载；不要按本地化显示名路由。挂载前锁定飞行键、保留相机/输入/返回上下文。组件不写存档，不接管宿主飞控。宿主负责阻止自有捕获阶段快捷键撞车。
- `onExit({route, targetId})` 只在用户主动退出时触发，回调时组件已拆除。宿主恢复之前的控制、焦点和相机。外部跳转、换天体、取消时调用返回对象的 `destroy()`，可重复调用，不反向触发回调。
- 八机位用按钮、左右键或触控切换。Esc 或退出按钮返回。宽窄窗口共享同一观测组件；窄屏测试是模拟触控，非手机真机。
- 尚未改动 `src/main.js`、`src/scene.js`、目录、队列或共享入口。协调员负责原生接线和最终验收。原生同源入口应实测：Sirius 系统 → Canis I → 近轨 → 开启组件 → 切换机位 → 关闭组件 → 退回先前观测上下文。候选目前**不宣称**该项通过，也不将基线原生观测偷换成已接入组件。
- 目录内测试见 `tools/celestial-tests/sir3-i/`。证据见 [截图索引](evidence/INDEX.md)。仅组件渲染，不是原生游戏实拍。

## Git 与验收环境排障

连接器登录与 `gh`/Git CLI 登录不互通。进入具有完整历史的独立工作树时，先做这组只读检查，不在命令或日志里写令牌、配对码、凭据：

```sh
gh auth status --hostname github.com
git remote get-url origin
GIT_TERMINAL_PROMPT=0 git ls-remote --exit-code origin refs/heads/atlas/development
GIT_TERMINAL_PROMPT=0 git ls-remote --exit-code origin refs/heads/atlas/dot-claims-v2
```

`origin` 必须指向 `https://github.com/neado/universe_remake.git` 或该仓库等价的授权 SSH 地址。两个远端引用均可读后才运行：

```sh
node tools/dot-coordination.mjs status
node tools/dot-coordination.mjs next --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 5
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 5 --id sir3-i
```

本轮首次运行官方 `guard` 时，`git fetch` 报 `could not read Username`，因此不标为通过。无已登录 Git 时，只按 [协调手册的连接器 v2 流程](../../../coordination/README.md#只有-github-连接器时)核验当前 READY、队列、旧锁、账本祖先与领单回读；候选分支再核对基准树和允许路径。连接器审计不是本地 guard。无有效信号、锁冲突或回读失败一律保持只读。

浏览器缺少可执行文件时，用独立的无头 Chromium 安装和独立临时目录，先试 `chromium --version`，再设置 `CHROMIUM_PATH`。若便携 Chromium 的默认字体配置没有系统字体，去掉错误的 `FONTCONFIG_PATH` 或令 `FONTCONFIG_FILE` 指向包含系统 CJK 字体的私有临时配置；看一张真实捕获确认中文可见，别只依靠 DOM 断言。
