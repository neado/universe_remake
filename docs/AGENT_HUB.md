# 本地 Agent 通信中枢

`tools/agent-hub/` 提供只监听 `127.0.0.1` 的本机任务队列，供明确接入该 HTTP 协议的 agent 与主会话实时协作。它不自动接管 Codex 子 agent；主会话仍需把任务信息完整派给 agent，并在结果提交后完成代码审查、集成和验收。

## 启动

要求 Node.js 22.13+（建议 Node 24，使用内置 `node:sqlite`），不增加 npm 依赖。

```powershell
npm run agent-hub
```

默认监听 `127.0.0.1:43821`。首次运行在 `D:\SolarAtlasLogs\univee-agent-hub\` 创建 SQLite WAL 数据库和随机 Bearer token。Token 文件仅用于本机进程；不要提交、复制到聊天或暴露到网络。可用 `AGENT_HUB_PORT`、`AGENT_HUB_DATA_DIR` 自定义端口和存储目录。

## MCP 接入

`tools/agent-hub/mcp-server.mjs` 提供本机 stdio MCP 适配器，把任务、在线状态和 agent 消息映射成 MCP 工具。它复用本地 hub API 与 D 盘 token，不需要在 MCP 配置中复制密钥。

- Antigravity IDE 全局配置：`C:\Users\fh6c\.gemini\config\mcp_config.json`，server id `univee_agent_hub`，agent id `antigravity`。
- Codex 本机配置：`C:\Users\fh6c\.codex\config.toml`，server id `univee_agent_hub`，agent id `codex`。
- 配置已写入。Antigravity 在 MCP Servers 管理器重载配置后生效；Codex 重载 MCP 配置或启动新会话后发现工具。已运行的会话不保证自动刷新工具清单。

两边可用 `send_agent_message` / `read_agent_messages` 互发直达消息；`create_task` / `claim_task` / `report_progress` / `submit_result` 使用同一持久队列。MCP server 初始化时登记在线，之后每 30 秒续心跳。

## CLI

```powershell
npm run agent -- health
npm run agent -- create --title "审查银河视图" --objective "检查当前银河层级的视觉层次" --payload '{"allowedFiles":[],"forbiddenFiles":["src/main.js","src/scene.js"],"acceptance":["列出最多三项可复现缺陷"],"evidenceDir":"D:/SolarAtlasLogs/univee-agent-hub/review"}'
npm run agent -- list
npm run agent -- work --capabilities review,visual
npm run agent -- progress --task TASK_ID --message "完成源码走读" --percent 60
npm run agent -- complete --task TASK_ID --summary "审查完成" --evidence "D:/SolarAtlasLogs/.../review.md"
npm run agent -- review --task TASK_ID --decision approve --comment "已完成主会话复核"
npm run agent -- watch
```

`work` 一次领取一个 queued 任务并启动状态。直接领取的 agent 需定期调用 `heartbeat` 或 `progress` 延长租约；默认 15 分钟无心跳后任务会回队列。带 `--command` 可在领取后运行本地命令，进程会自动续租，并按退出码提交结果。命令适用于受信任的本机任务，不应执行来自不可信 agent 的任意命令。

## HTTP 协议

除 `/health` 外，API 和 `/events` 都需要 `Authorization: Bearer <token>`。SSE 的 `id` 与 `Last-Event-ID` 支持断线后回放，SQLite 保存任务与事件。常用 API：

- `POST /api/tasks`、`GET /api/tasks`、`POST /api/tasks/claim`
- `POST /api/tasks/:id/start|heartbeat|progress|complete|fail|block|review`
- `POST /api/locks`、`POST /api/locks/release`、`GET /api/locks`
- `POST /api/agents/heartbeat`、`GET /api/agents`
- `GET /events`：任务创建、领取、进度、提交、审查和文件锁事件

状态流：`queued → claimed → running → review → done`。失败/阻塞会显式标记；租约过期回到 `queued`；审查拒绝也会回队列。任务 `dependencies` 中列出的任务都进入 `done` 后才可领取。只有主会话或指定 reviewer 应提交 `review approve`。文件锁只能申请任务 `allowedFiles` 中列出的项目内路径，随心跳延租，并在任务租约过期时释放；它是协作协议锁，不能阻止绕过服务直接写文件。共享入口文件、构建产物、浏览器及缓存仍按项目方法论由主会话独占。

## 验证

```powershell
node tools/agent-hub/verify.mjs
```

验证结果和服务日志写入 `D:\SolarAtlasLogs\univee-agent-hub\verification\`。服务是单机协作原型：不支持远程网络访问，不验证 agent 的外部身份，也不自动调度 Codex 子 agent。

## GitHub MCP 跨端协作桥接

当需要让**网页端 AI（通过 GitHub MCP）**参与同一个项目协作时，可通过 [github-bridge.mjs](file:///d:/Projects/univee-remake2/tools/agent-hub/github-bridge.mjs) 连接 GitHub Issues（宏观协调层）与本地 `univee-agent-hub`（高频执行层）：

1. **前置条件**：项目需先关联 GitHub 远端仓库（`git init` / `git remote add origin ...` 并推送），并设置 `GITHUB_REPO=owner/repo` 与 `GITHUB_TOKEN`（需 `repo`/`issues` 权限）。
2. **运行同步**：
   ```powershell
   npm run agent-hub:github -- --once
   # 或持续轮询（默认 30 秒）
   npm run agent-hub:github -- --interval 30
   ```
3. **协作闭环**：
   - 网页端通过 GitHub MCP 创建带 `agent-task` 标签的 Issue（支持可选字段 `目标:`、`允许修改:`、`禁止修改:`、`验收标准:`、`优先级:`）。
   - 桥接器幂等拉取到本地 Hub 队列；本地 Agent 完成后，桥接器自动在 Issue 下回帖结果摘要。
   - 网页端在 Issue 下评论 `/approve` 或 `/reject <原因>` 即可驱动本地 Hub 完成审批或打回重做；审批通过后自动关闭 Issue。
4. **离线集成验证**：
   ```powershell
   node tools/agent-hub/verify-github-bridge.mjs
   ```
