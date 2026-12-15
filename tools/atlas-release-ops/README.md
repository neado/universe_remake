# 私有预览、独立 JPEG 和分层验收

目的：不让图像导出等同浏览器长跑，也不再依赖临时会话内存保存画面。没有发布/部署指令，不改游戏 ZIP、默认分支或站点。

1. **快速门禁**：先跑真实引擎接线与可玩动作的有界自动检查；每个功能各一次提交、附 QA。失败保留具体命令、阶段和输入 SHA。立即按 [检查点](README-checkpoint.md)封存源码、构建和证据。
2. **轻量渲染**：仅加载冻结候选含有的 B07 makeHall 几何、相机与材质；两个视图写到独立 JPEG，校验尺寸、SHA 和可读文件。图片注明「新版 B07 场景预览，非完整实机动线」，不假装玩家已经从 A03 走通。
3. **独立端到端**：用一个版本、正常游戏入口和隔离存档，用浏览器真实操作并报告最后动作。此前云端停在 A03，不能以夹具或截图补成 B07 通过。浏览器连接、处理超时、存档/游戏失败三类分记；性能另做真实机型同条件对比。

## 运行截图命令

```sh
python3 tools/atlas-release-ops/preview_capture.py capture --candidate CANDIDATE.zip \
  --sha EXACT_SHA256 --runtime EXACT_B07_RUNTIME.js --three THREE_MODULE.js --root NEW_CAPTURE_DIR
# 按命令输出，用官方浏览器打开 http://localhost:4173/?capture=all 。
# 只需开一次页：顺序渲染大厅及线路板、通过本地 HTTP 写盘，CLI 等待并验签。
python3 tools/atlas-release-ops/preview_capture.py verify-capture --root NEW_CAPTURE_DIR --out proof.json
python3 tools/atlas-release-ops/preview_capture.py lease-info --root NEW_CAPTURE_DIR
python3 tools/atlas-release-ops/tests/preview-lock-probe.py
```

一个启动命令和一次官方浏览器导航。选择另一份码或候选须提供实际字节，工具验证引用，找不到稳定接线立即退出。截图不追踪真实航程、没有地图外景。关闭或失去浏览器不影响已经导出的独立 JPEG。只需已安装 Three.js 的模块，兼容同目录依赖，避免重复安装包。

## 共享端口与超时

- **不要抢共享 4173**。先问当前操作者，工具拒绝其他 launch、监听 socket 或锁；即使隔离 shell 中 status 看似空闲，官方启动若报告已占用就保留日志，别停未知会话。本机锁固定在同一系统用户和 4173 上，不随项目目录变化；跨工作环境仍以官方互斥为准。测试已有服务器仍可正常响应、没有被启动或停止。
- 官方 CLI 输出“running”只是启动层。如果 shell 没看到桥接监听，状态标为等待浏览器；必须由浏览器核验本轮健康令牌后导出。不得把 IP 临时绕行或普通本地 server 当官方私有预览。
- 保持前台任务直到找到正式证据；75 秒还没拿到输出就记录「预览连接或导出未完成」，不自动重启或停止别人的页面。临时锁或工具服务不是可永久修复的应用问题。官方没有原子「按 launch ID 停止」接口，所以工具不做任何 stop。`lease-info` 只观察，不能授权停止。确需释放时由当前拥有者手动协调，校验身份与无并行操作；其余情况保留现状。
- 截图写盘测试可重跑在新文件夹。不要把已发过的相同内容再上传。确认真的有新输出文件且两个画面内容不相同、分辨率匹配、可传输；证据见 `evidence/capture-smoke.json` 和 `evidence/preview-lock.json`。

每次发布前的短清单：锁定身份 → 快速门禁 → 私有封存 → 轻量场景复查 → 独立真实动线 → 带范围与结果交付。未经允许不改变站点、共享权限或推送目标。
