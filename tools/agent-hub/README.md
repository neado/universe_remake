# Univee Agent Hub 双 Agent 自动协作指南

本目录提供 Antigravity 与 Codex 之间通过本地 `univee-agent-hub`（`127.0.0.1:43821`）实现自动唤醒与无人值守闭环的轻量工具集。

## 组件一览
- `server.mjs`：Hub HTTP + SSE + SQLite 持久队列与文件锁守护进程（`npm run agent-hub`）。
- `mcp-server.mjs`：提供 `univee_agent_hub` MCP 工具，并在每次 `tools/call` 时自动防抖刷新 Agent 在线心跳（20s）。
- `wait-event.mjs`：订阅 SSE `/events` 的单次唤醒器；收到匹配事件后立即释放 socket 并退出 `code 0`，用于唤醒任意一侧的交互式聊天窗口。
- `call-codex.mjs`：非交互调用桌面版 OpenAI Codex（`codex.exe exec`）的封装器。
- `codex-bridge.mjs`：无人值守桥接守护器；监听 `task.submitted` 与发往 `codex` 的消息，自动拉起无头 Codex 审阅/集成并受最大轮数限制保护。

---

## 办法 A：两个桌面聊天窗口双向自动接力（交互可见）

1. **Antigravity 侧**：输入“挂上 Hub 监听等 Codex 派单”，后台启动：
   ```powershell
   node tools/agent-hub/wait-event.mjs --agent antigravity --kind task.created,agent.message --to antigravity --timeout 1800
   ```
2. **Codex 桌面窗口**：在给 Codex 下发需求时末尾加上这句指令即可让它自动等待 Antigravity 回传：
   > 派单或发消息给 `antigravity` 后，请在终端执行  
   > `node D:\Projects\univee-remake2\tools\agent-hub\wait-event.mjs --agent codex --kind task.submitted,agent.message --to codex --timeout 300`  
   > 等它返回后再自动继续 `review_task` 审阅和后续集成。

---

## 办法 B：全后台无人值守自动唤醒 Codex（无需切去 Codex 窗口）

1. 在工作区启动 Hub 桥接守护器（默认最多自动唤醒 3 轮，防止死循环）：
   ```powershell
   node tools/agent-hub/codex-bridge.mjs --max-rounds 3 --timeout 1800
   ```
2. 或由 Antigravity 主动单次无头调用 Codex：
   ```powershell
   node tools/agent-hub/call-codex.mjs --prompt-file <提示词.md> --out <输出.md> --log <日志.log>
   ```
3. **防循环熔断**：
   - `--max-rounds` 硬上限默认 3 轮；
   - 发送末尾带 `[NO_WAKE]` 或 `BRIDGE_DONE` 的收口消息不会再次触发 `codex-bridge.mjs`。
