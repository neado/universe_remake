# Boreas / 北风 · 比邻星 c-I

**交接状态：独立候选组件，不是原生入口集成或成品验收。** 项目目标 ID：`proxima-c-i`。唯一登记入口：`atlas-orbit:proxima-c-i`（比邻星系 → Proxima c → Boreas → 近轨）。冻结开发基准：`e922ede603b417fd64eebad4d2e659b00566bafdb38081ad1c800c1092cf21df`。槽 2 的领单记录：`cf42fac17255e354ee22b7f453394e7737c7ec4997830ccb5597cb70ac18046d`。

## 模型边界

- Boreas 是本项目虚构的卫星；来源为固定基准的 [星系目录](../../../src/data/star-systems-catalog.js#L67-L74)。它不是确认的天体，也没有可用于此场景的真实地形、颜色、掩星、尺寸或轨道约束。母星的外观及环系采用游戏约定。
- 可见光使用正交投影、自遮日照和程序生成冰壳；蓝白霜地、弧形冲击盆地及暗裂隙都是合成视觉，不是观测地图。测绘通道是同一合成地形的伪彩色，不显示真实辐射或光谱。图内比例只用于构图。
- 相位角 α 控制几何亮面比例 (1 + cos α)/2；它与亮度模型分开。掩星通道把近 88° 的太阳光乘以一个连续的合成遮光系数，不声称预测真实事件。圆周标记演示母星方位，不是星历。

## 集成交接

- 候选只提供 `src/celestial-observers/proxima-c-i/index.mjs`。它无依赖、无网络请求、无共享状态与循环帧；Shadow DOM 隔离样式。入口依赖 `isBoreasOrbit({view, systemId, body})` 检查精确 ID、系统和母星并要求 `isMoon === true`。
- 原生 `src/main.js` 的 [enterOrbitMode](../../../src/main.js#L1393-L1417) 在选中卫星时构建 `orbitBody`；在 HUD 层由集成方匹配 `{view:state.view,systemId:state.selectedSystemId ?? state.systemSpec?.id,body:state.orbitBody}`，并将观察入口挂在该目标上。匹配后调用 `mountBoreas(host,{onExit,returnFocus})`；已打开应复用自己的控制柄，不再挂载第二份。宿主快捷键若使用捕获阶段监听，打开时由宿主禁用。
- 组件自己的退出和 Escape 恢复入口焦点、一次性回调 `onExit`。宿主视图切换、路由失配或卸载时调用返回的 `dispose()`；它不回调并可安全重复调用。退出后由宿主决定继续近轨或走 [returnToObservation](../../../src/main.js#L2624-L2635)，不能自己重建原生状态。
- 原生验收请用同一冻结构建，从半人马座 α 系选择 Proxima c → Boreas，进入近轨后打开组件，验证可见光、测绘、掩星、滑杆、键盘和退出回到原视图；再从 Notus 或 Proxima b-I 进入，确认不误匹配。原生端测试前不要将候选标成已合入或已验收。

## 自测和证据

- 在仓库根运行 `node --test tools/celestial-tests/proxima-c-i/probe.mjs`。涵盖精确路由、半月/满相判定、几何与遮光分离、确定性像素以及测绘不随照明变化。
- 静态服务仓库根目录后访问 `/tools/celestial-tests/proxima-c-i/component.html`，点「进入 Boreas 组件」。此入口只用来验收组件，不是原生游戏入口。
- 云端 Node 探针 5/5；[离屏 Canvas 索引](./evidence/INDEX.md) 含 8 张实际组件渲染 PNG。[Chromium 组件实测与图集](./evidence/browser/INDEX.md) 含另 8 张未裁剪浏览器原图和每张 SHA-256。Chromium 158 的 5 组交互均通过，0 页面异常：进入组件、相位控制、通道切换、复位、Escape/按钮退出、焦点恢复和 390px 窄屏均通过。390px 是浏览器模拟，不是真机。原生游戏入口尚未接线或验收。
- 可选复现离屏画面：`node tools/celestial-tests/proxima-c-i/capture.mjs NEW_OUTPUT_DIR`（运行环境须已有 `@napi-rs/canvas`，不修改仓库依赖）。

### 输入与渲染回归

- 已修复宿主先把焦点交给新页面、再销毁组件时旧入口会抢回焦点的问题。显式关闭和 Escape 仍归还入口焦点；组件内有焦点时宿主销毁也能恢复。测绘移动相位时复用伪彩图层，母星几何仍更新；普通着色不再逐像素创建临时数组。
- `node tools/celestial-tests/proxima-c-i/interaction.mjs [旧版模块文件]` 用 Chromium 检查焦点、键盘、减弱动态与画面一致性（运行环境需有 `playwright`；可设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE`）。[两轮实测](./evidence/interaction-performance.json) 共比较 10 个画面状态，浏览器输出 PNG 全部逐字节相同。两轮自然色 p50 分别为 7.7→4.5 ms 和 9.4→5.6 ms，测绘重复相位变化均降至约 0.1 ms。是独立组件测量，不代表原生帧率；保留上一次真实截图。

### 候选文件范围

- `src/celestial-observers/proxima-c-i/index.mjs`
- `tools/celestial-tests/proxima-c-i/probe.mjs` 、`interaction.mjs` 与独立 `component.html`
- `docs/celestial/proxima-c-i/` 下的交接索引与组件证据（如有）
