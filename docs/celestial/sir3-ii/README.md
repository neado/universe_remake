# Canis II · 断阶弧轨道观测（候选组件）

- 物理 ID：sir3-ii；显示名：Canis II；宿主：虚构的天狼星 III。目录别名：moon:sirius:sir3-ii。
- 唯一登记入口：atlas-orbit:sir3-ii。当前候选只提供观测组件，不改动主图谱的路线或选中逻辑。
- 基准：b420d0c695a64c41194bb7972dc4c515c1a326442059b548ef0c39cfbf899a7a。v2 槽 6 领单：94af9f96c3cfb1d0f46e16058e6e1a1d79725ce39cb43b553eb137770ed61a9a。

## 观测、推演、虚构

**观测（真实系统）**：[NASA 哈勃：天狼星与其伴星](https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/)显示天狼星 A 和白矮星 B；该影像没有确认 Sirius III 或 Canis II。

**推演（形态参考）**：[NASA/JPL 卡西尼：土卫四的冰崖](https://science.nasa.gov/resource/chasms-on-dione/)确认被误认为霜沉积的亮线来自裂谷冰崖。以受光岩壁、暗槽、交切关系来组织虚构月面。组件比较不同灯位下的形态和反照率，不用「亮＝冰」「暗＝成分」作判据，也不套用土卫四的尺寸、组成、年代或构造历史。

**虚构（本场景）**：行星、卫星、断阶弧、构造与坑位、虚拟光向、反照率、环面和相对视尺寸均为游戏设定。高程模式是归一化程序高程伪色，不是光谱测定、真实地形或实测海拔。实景没有按比例绘制；没有落地承诺。

## 观察与判读

先以进近和全貌建立参照；在低太阳与反向照明之间切换，看断阶两侧阴影交换而位置不动。通过高程伪色检查断阶与坑缘的空间关系，再转至高纬或背面，避免把主断阶误读为贯穿整个月球的全球系统。经纬、太阳方位和视距可调；所有渲染在输入或视口变化时按需刷新，不做无数据依据的脉冲。

## 交接给协调员

- 目标匹配时将目标自己的主机容器传给 src/celestial-observers/sir3-ii/index.mjs 导出的 mountCanisII(container, { onExit })。模块导出 ID 和 ROUTE。回调接收 { id, route, lastPreset }；由主机恢复原星图状态、原镜头和原焦点。
- 主机切换目标、销毁或退出场景时调用返回的 destroy()（可重复调用）。组件只绑定自身事件；组件内 Escape 拦截后退出，并且只触发一次退出回调。不拦截星图中的全局键盘。在接线时将游戏导向已存在的目标，不新增量化地形或落地数据。
- 需在候选原生构建接线后，实测由天狼星进到 Canis II、打开并完成观测、退出并回到原视图，再换相邻目标，确认不泄漏资源，也不把基线原生实拍当作新组件的结果。未做真机移动端验收。

## 复验

- 单元测试：node --test tools/celestial-tests/sir3-ii/model.test.mjs。
- 隔离浏览器测试与采图：CHROMIUM_BIN 指向隔离 Chromium 可执行文件后，运行 python tools/celestial-tests/sir3-ii/verify.py --capture。需要 Playwright；只启动本机回环临时静态服务器。
- [组件证据索引](evidence/README.md)。截图记录的是候选组件，不是原生游戏。批准前须复查接线后的构建。
- 官方 guard 已尝试：本机没有能 fetch 该私有仓库的 Git 工作树，git rev-parse / Git 鉴权失败，未通过。远端候选提交用 GitHub 连接器单独查验父提交、领单及文件增量；该验核不替代 guard。


## 连接器、Git 与浏览器故障排查

先只读验证，不因设置显示已连接就假定终端有权。GitHub 连接器的授权与终端 Git/gh 分开。终端未登录时，让维护者在浏览器完成 GitHub 设备授权；授权完成后回到同一终端检查：

    gh auth status --hostname github.com
    GIT_TERMINAL_PROMPT=0 git ls-remote https://github.com/neado/universe_remake.git refs/heads/atlas/development refs/heads/atlas/dot-claims-v2

不要记录令牌、设备码或帐号细节。只有远端读取实际成功，才从完整的独立 Git 工作树运行仓库工具：

    node tools/dot-coordination.mjs status
    node tools/dot-coordination.mjs next --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 6
    node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 6 --id sir3-ii

没有已登录 Git 则按协调手册走同一 v2 GitHub 账本：只读开发线 READY 和队列，验证初始提交、逐笔单父/同树、旧锁和槽状态；新记录以最新账本头为唯一父提交，禁止强制更新，必须读回。若跳过 Git 工作树，连接器只能额外核对远端父提交、领单与文件范围，不能把该核查算作本地 guard 通过。

浏览器使用独立进程和缓存。先运行配置的 Chromium 可执行文件的 --version；如果系统只有无法启动的包装脚本，使用单独安装的 headless Chromium，并将 CHROMIUM_BIN 指向实际可执行文件。必要时给 Fontconfig 单独配置可读系统字体与可写缓存，不能用空白标签截图充数。证据应检查字体可见、画面无裁剪、各机位独立，再核对 SHA。

