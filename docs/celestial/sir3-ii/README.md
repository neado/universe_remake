# Canis II · 断阶冰峡（第二版候选组件）

- 物理 ID：sir3-ii；显示名：Canis II；宿主：虚构的天狼星 III。目录别名：moon:sirius:sir3-ii。
- 唯一登记入口：atlas-orbit:sir3-ii。当前候选只提供观测组件，不改动主图谱的路线或选中逻辑。
- 基准：b420d0c695a64c41194bb7972dc4c515c1a326442059b548ef0c39cfbf899a7a。v2 槽 6 领单：94af9f96c3cfb1d0f46e16058e6e1a1d79725ce39cb43b553eb137770ed61a9a。

- 本轮在同一领单、同一候选上重做，原候选提交 2f548c84f42688eba71d4ccc00efd0c20cab683f0c5b78cf32b5ef525ad6485a。复核时远端开发线为 80903c00cd71e261dad76bfbee45737e4b71437f1342a120cc36533299331552，队列中该 ID 仍为 open。
- [断阶冰峡原图](evidence/01-arrival.jpg) · [高程与剖面](evidence/05-relief.jpg) · [全套九张组件原图、构建和哈希](evidence/README.md)。

## 观测、推演、虚构

**观测（真实系统）**：[NASA 哈勃：天狼星与其伴星](https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/)显示天狼星 A 和白矮星 B；该影像没有确认 Sirius III 或 Canis II。

**推演（形态参考）**：[NASA/JPL 卡西尼：土卫四的冰崖](https://science.nasa.gov/resource/chasms-on-dione/)确认被误认为霜沉积的亮线来自裂谷冰崖。以受光岩壁、暗槽、交切关系来组织虚构月面。组件比较不同灯位下的形态和反照率，不用「亮＝冰」「暗＝成分」作判据，也不套用土卫四的尺寸、组成、年代或构造历史。

**虚构（本场景）**：行星、卫星、断阶弧、构造与坑位、虚拟光向、反照率、环面和相对视尺寸均为游戏设定。高程模式是归一化程序高程伪色，不是光谱测定、真实地形或实测海拔。实景没有按比例绘制；没有落地承诺。

## 观察与判读

第一版把近球月面缩在右侧参数栏旁，亮色线型只有表面法线变化，轮廓仍是圆。第二版沿主裂谷压低机位，以自遮挡的崖壁和远处宽环母星建立尺度。参照游戏 M1 蟹状星云的明暗层次和主体识别度，不复用星云贴图，也不把主观偏好报告成量化倍数。实际效果以同一档 1600 × 900、DPR 1 原图为准。

1. 进入时先看断阶穿过月缘的剪影。点击画面或按 H 切换净景。按 2 转向全盘，寻找切过坑缘的两组断阶。拖动转向，滚轮变焦；「调节」含经纬、光向和视半径，复位只重置当前机位。
2. 切换 03 / 04：锁定地形和同一机位，光线改从相对方向照入，比较两侧阴影；这不是后期调色，也不是两次实地天文观测。
3. 按 5，打开「剖面」并上下移动横切线。曲线沿屏幕从左向右取 201 个样点，用与 GPU 同源的位移纹理、射线与插值近似读数；天空留空，不作零高程。显示值为有效样点最高与最低之差占模拟参考半径 R 的百分比，起伏刻意放大，不是长度标定或误差估值。
4. 06、07、08 分别定位高纬、背面弧沟和南部喷出纹。虚拟机位的母星相对位置经过构图处理，不是轨道历表。数字键 1–8 可直达，Esc 和返回按钮都退出。

## 渲染与边界

- 地形在独立模块 Worker 中以固定种子生成，包含撞击、喷出纹、碎裂、错断、台地和新坑覆盖。用 3072 × 1536 RGBA8 保存相对高程、材质与切向法线。极区在取法线前重新投影地形以减弱经线收敛。自定义 WebGL 2 正射射线与地形求交，并沿光源方向采样阴影。母星使用单独的环平面、遮挡与反射光近似；不是光谱、辐射传输或 N 体模拟。
- 需要同源可加载的 ES 模块、模块 Worker、WebGL 2、纹理宽度至少 3072。主线程仅按输入或尺寸变化绘制；首次进入要等待 Worker 生成地形，退出终止 Worker 并释放纹理及图形上下文。不承诺所有移动设备的内存或帧率。
- 本候选写入范围为 src/celestial-observers/sir3-ii/ 下的 index.mjs、model.mjs、shader.mjs、terrain.mjs；tools/celestial-tests/sir3-ii/ 下的 preview.html、model.test.mjs、verify.py；docs/celestial/sir3-ii/ 下的本文和 evidence/。不含共享接线。

## 交接给协调员

- 目标匹配时将目标自己的主机容器传给 src/celestial-observers/sir3-ii/index.mjs 导出的 mountCanisII(container, { onExit })。模块导出 ID 和 ROUTE。回调接收 { id, route, lastPreset }；由主机恢复原星图状态、原镜头和原焦点。
- 宿主若不满整屏，可在父容器设 CSS 变量 --canis-height 指明高度。主机切换目标、销毁或退出场景时调用返回的 destroy()（可重复调用）。组件只绑定自身事件；组件内 Escape 拦截后退出，并且只触发一次退出回调。不拦截星图中的全局键盘。在接线时将游戏导向已存在的目标，不新增量化地形或落地数据。
- 需在候选原生构建接线后，实测由天狼星进到 Canis II、打开并完成观测、退出并回到原视图，重入同一天体，再换相邻目标，确认不泄漏资源，也不把基线原生实拍当作新组件的结果。未做真机移动端验收。

## 复验

- 单元测试：node --test tools/celestial-tests/sir3-ii/model.test.mjs。8 项通过，含同机位反打、固定地形、截面、缩放和方向边界。
- 隔离浏览器测试与采图：CHROMIUM_BIN 指向隔离 Chromium 可执行文件后，运行 python tools/celestial-tests/sir3-ii/verify.py --capture。需要 Playwright；只启动本机回环临时静态服务器。组件浏览器测试通过：三次进入、观察、逐次退出和回调及焦点复原；包括 390 × 844 窄屏模拟。
- [组件证据索引](evidence/README.md)。截图记录的是候选组件，不是原生游戏。批准前须复查接线后的构建。
- 本轮在连接器收取的独立目录中运行原版 status / next / guard 时，git rev-parse 没有找到完整 Git 工作树，此处不记通过。使用 GitHub 连接器复核开发信号、队列、完整同树单父账本、旧锁、原领单和候选头；该检查不替代正式 Git 工作树上的 guard，后者以统筹复核为准。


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
