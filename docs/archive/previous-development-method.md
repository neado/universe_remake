# 旧版开发方法原文

> 历史快照。阶段、模型分配、操作方式与产物结论均保留原记录语境。现行规范见 [执行约定](../../AGENTS.md)，当前状态见 [项目控制台](../PROJECT_COMPLETION.md)。

# ATLAS DRIFT（univee-remake2）工程开发与验收方法论

> 本文档吸收并适配自 `D:\Projects\solar-atlas` 的工程实践体系，针对 `univee-remake2`（纯 ESM + Three.js + esbuild 分块/单文件双构建架构）进行轻量化落地，作为日常开发、视觉重构、多模块协作与验收归档的标准约定。

---

## 1. 开工基线与证据先行

1. **先核基线，再动代码**：
   - 新任务开工前先检查当前工作区状态（`git status`）与目标文件行段，明确本次修改范围、冻结接口与不可回退项。
   - 先查阅 `docs/PROJECT_COMPLETION.md` 与本文档中与任务相关的段落，复用已确认的根因和验证路径，不重复踩坑；但任何历史记录都以当前源码与最新运行态为准。
2. **禁止口头或推测验收**：
   - 不得把“已制定计划”“跳过检查”“只启动服务”或“搜索不到 ERROR”视为完成。
   - 所有结论须附带可复核的退出码、探针断言数、构建产物字节数或浏览器实测证据路径。

---

## 2. 模块化边界与单一写入者原则

1. **专责视觉/玩法模块外置到 `src/scene/`**：
   - 保持 `src/scene.js` 与 `src/main.js` 专注于场景调度、状态转换与生命周期管理。
   - 独立视觉系统、Shader 与特效拆分为高内聚模块，当前模块边界如下：
     - `src/scene/deep-field-upgrades.js`：00–04 深空宇宙网 CMB 余晖与纤维流示踪粒子。
     - `src/scene/solar-upgrades.js`：行星瑞利大气散射、土星环、哈雷彗星渐变彗尾、卫星轨道渐显。
     - `src/scene/black-hole.js`：相对论黑洞事件视界、菲涅尔光子环、多普勒吸积盘与极轴喷流。
     - `src/scene/combat-vfx.js`：地表与轨道双战场瞬态能量光束、命中冲击波与火花粒子池。
     - `src/scene/surface-nms.js`：《无人深空》风格异星地表生态（生态色板、带环巨行星天穹、坡度着色地形、荧光菌林、三色晶簇、黑曜石巨碑、悬浮孢子与扫描脉冲波）。
2. **共享入口唯一写入者**：
   - `src/main.js`、`src/scene.js`、`index.html`、`build.mjs`、`build-html.mjs` 与 `dist/` 产物由主线独占集成与验收，禁止多执行者并发写入同一共享文件。
   - 所有新增 3D 资源（几何体、材质、纹理、粒子）必须接入场景释放树 `disposeTree` 或独立 `dispose()`，防止切视图后 GPU 内存泄漏。

---

## 3. 视觉迭代与完整可见链排查

1. **追踪完整可见链**：
   - 修复渲染伪影或视觉欠佳前，必须完整检查 `几何/粒子分布 → 材质/Shader 混合模式 → 光照/雾效/色板 → 相机/FOV/LOD` 全链路，避免只调透明度或盲目叠加补丁。
2. **先定美学目标，再落地实现**：
   - 高不确定性视觉改造（如宇宙网纤维层次、相对论黑洞、无人深空风格地表）优先确立核心视觉锚点（色彩分层、构图焦距、光影对比、动态反馈），一次成型并做真实构建/画面核验。
   - 若首版在真实截图复核中不达标，先收敛 1–3 个具体可见缺陷，再做定向修正，不连续盲改堆叠。
3. **科学示意与艺术表达的清晰边界**：
   - 教学示意比例（可读轨道、宇宙网拓扑、引力波波形）与程序生成内容（程序恒星系、异星地貌）须在 UI 与数据层显式标注，不冒充实测星表或探测器原始数据。

---

## 4. 按影响面分层的检查策略

| 改动类型 | 必需检查 | 说明 |
| --- | --- | --- |
| 仅文档修改 | 差异核对、链接与内容一致性 | 无需运行 WebGL 或完整构建 |
| 局部模块 / 视觉 / 玩法迭代 | 受影响 `src/*.probe.mjs` + `npm run build` + `npm run build:html` | 确保语法、核心数值契约、分块 Web 与离线单文件 HTML 均通过 |
| 共享核心契约 / 视觉里程碑 / 交付前验收 | 上述全部 + 独立 Edge Headless Playwright 浏览器路线与代表视角截图 | 校验真实渲染、交互流程、0 `pageerror`/0 `console.error`/0 请求失败 |

- 源码或配置再次变更后，此前基于旧源码的验收结论自动失效，须针对受影响范围重跑。

---

## 5. 不打断前台的隔离浏览器验收与 D 盘日志归档

1. **隔离进程，绝不抢占用户窗口**：
   - 浏览器自动化统一通过独立 Playwright + Microsoft Edge headless 进程执行，禁止附着用户当前交互窗口的 CDP，也不切换前台焦点。
   - 复用工作站已有 `D:\Projects\solar-atlas\node_modules\playwright`，不重复下载浏览器。
2. **双重身份确认与隔离端口**：
   - 单文件离线包通过 `file:///.../dist/atlas-drift.html` 直接验收，确认零外部资源依赖。
   - 分块 Web 包由验收脚本启动只读静态服务器，绑定 `127.0.0.1` 临时空闲端口，并记录进程 PID、端口、静态根目录与页面标题/DOM 身份。
3. **D 盘日志与状态规范**：
   - 完整日志、结果 JSON 与代表截图按任务日期归档于 `D:\SolarAtlasLogs\univee-remake-YYYYMMDD\<task>\`。
   - 验收状态严格使用 `PASS / FAIL / SKIP / TIMEOUT / BLOCKED`；其中 `SKIP`、`TIMEOUT`、`BLOCKED` 均不计为通过。
   - 对外汇报严格区分：**代码实现、单元探针、双构建打包、无头浏览器验收、真实移动/低端设备覆盖**五个层次，不外推未实测环境。

## 6. 本地 Agent 协作通信

- 本地任务队列、SSE 与 stdio MCP 中枢入口见 [AGENT_HUB.md](../AGENT_HUB.md)，服务仅绑定 `127.0.0.1`，SQLite 状态与事件存放在 D 盘任务目录。
- 每个任务正文自包含，列出目标、背景、允许/禁止文件、依赖、验收条件和证据目录；领取任务带租约，agent 定期心跳，失联任务自动回队列。
- agent 的 `complete` 只进入 `review`，主会话完成复核后显式批准；文件锁补充而不替代共享入口、构建、浏览器和缓存的唯一写入者规则。
- MCP 适配器连接主动配置的 Antigravity/Codex 客户端；它不会自动发现或驱动 Codex 子 agent，不暴露到局域网，也不将 token 写入项目文件。


---

## 7. 效率与 Token 利用率规范（移植自 `D:\Projects\solar-atlas`）

1. **顶部状态索引 + `rg` 短摘录读取**：
   - 新会话开工先读 `docs/PROJECT_COMPLETION.md` 顶部 `## 当前状态索引`，再用 `rg` / `Select-String` 定位目标代码与文档行段，按需读取短摘录（≤ 150 行），不整篇通读或向子智能体转贴完整历史文档。
   - 上下文压缩或源码哈希变化后，仅重读受影响的段落并使对应旧检查失效。
2. **完整日志落 D 盘 + stdout 紧凑 JSON 摘要**：
   - 批量构建、探针测试、Blender 导出由脚本封装（如 `npm run check:targeted`、`npm run check:quick`、`npm run build:assets`）。
   - 冗长过程输出（如 Blender `Extracting primitive` 刷屏日志、完整构建输出）写入 `D:\SolarAtlasLogs\univee-remake2-YYYYMMDD\<run>\`（沙盒无 D 盘写权限时回退 `.cache/check-logs/`），对话终端只消费退出码、紧凑 JSON 结果树和失败节点的尾部报错片段。
3. **失败短路 + 基于输入哈希的增量重跑**：
   - `tools/run-checks.mjs` 已实现基于完整依赖图（含静态/动态 `import` 与 `new URL(..., import.meta.url)`）与关键输出文件尺寸校验的 SHA256 增量缓存（`D:\SolarAtlasLogs\univee-remake2-cache\check-cache.json`，沙盒回退至 `.cache/check-cache.json`）。
   - 失败节点立即中止后续依赖步骤并交回对应所有者诊断；修复后仅重跑输入哈希或输出产物发生变化的节点，已通过且输入未变的步骤直接复用并标记 `cached: true`，需强刷时可传 `--no-cache`（如 `npm run check:quick -- --no-cache`）。
4. **分层检查 Profile**：
   - **仅文档**：差异与链接核对（不跑 WebGL/构建）。
   - **`targeted`**：局部语法检查 + 受影响探针，快速返回 JSON 摘要。
   - **`quick`**：全量语法检查 + 全部 6 个探针 + `build` / `build:html` / `build:combat` 三端构建。
   - **`verify:solar:fast` / `verify:solar:full`**：太阳系两档隔离浏览器验收——中间调优跑 `fast`（`960×600` + `window.__ATLAS_SNAP_CAMERA__ = true` 4 帧即时落位，~30 秒），交付终审跑 `full`（`1440×900` 完整飞镜 + 离线 `file://` 双验）。
   - **`full`**：`quick` + 独立 Edge Headless Playwright 真实渲染与截图验收。
5. **浏览器验收 Oracle 预检与早停**：
   - 启动长浏览器旅程前，先校验页面控件、selector、`__ATLAS_COMBAT__` / DOM 就绪契约是否存在，契约漂移立刻早停，不空等数百秒超时。
   - 切视图或动画验收等待真实状态收敛（如 `aimWeight` / `cameraTransition`），不靠盲目长延时；`finally` 必关闭页面与静态服务进程。
6. **按需路由与防无效并行**：
   - 高冲突核心改造（如 `src/scene.js`、`src/main.js`）采用“设计/审查并行、实现串行”。
   - 不为形式化多智能体拆小任务；禁止多个智能体重复读同一大文件、重复跑全量构建或重复复现同一截图问题。
7. **控制 WIP 与垂直切片**：
   - 对大文件拆分坚持一次迁移一个稳定运行时边界并立即完成接线与验证，不堆积未集成模块；大体积工具下载优先国内源 + 流式 `curl.exe` + D 盘存储。
