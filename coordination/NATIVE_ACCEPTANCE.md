# 天体验收：先验游戏，再验截图

本规范适用开发线的新交接和复验，不重写旧队列，也不影响现有认领。旧的 `local_verified` 只代表曾记录过本地验收，不代表已发布，也不代表旧证据符合本规范。

1. **先说明交付的是什么。** 「飞行主景」必须从真实游戏入口进入目标，操作须改变原生场景中的几何、材质、光影、粒子、轨迹等，而非只改文字或隐藏背景。用同一关注区的实际渲染差值，或主场景实际绘制程序/几何对象的可观察状态证明，并指出接线文件。「原生观测仪」在真实游戏入口中打开，必须验证控制、读值或对照真的变化，不能写成飞行主景升级。望远镜允许用科学实拍作参考，不能用参考图替代仪器操作。组件/夹具/独立预览无论多逼真，只算候选。
2. **冻结并实际走完。** 记录目标 ID、当前测试提交、构建产物双 SHA-256；按目标登记的每条实际入口进入、操作、退出，复测 G 重开时默认状态、焦点和返回路径，核对同星系邻居不串线。对飞行主景再验证实际移动或玩家接管。操作必须通过玩家可见的键/按钮/控件。NASA/JPL/ESA/原始研究与合理推演分开说明；不把虚构写成已观测。
3. **一目标一套证据。** 同一冻结构建的 8–16 张不同原生全视口 PNG 及一张带图注的汇总板。逐张记录原文件 SHA-256、镜头说明、像素尺寸、构建和路线。拒绝组件帧、仅截图、手填 pass 无原件、重复图/裁切凑数、AI 生成或混用版本。组件帧可以另附但不进验收集合。
4. **两层验收。** 第一层由下面的脚本核对真实的本地文件、内容哈希、PNG 视口、对应路线和有变化的对照记录。第二层由协调员用同一构建重放游戏、确认修改处和原生可见变化；脚本不证明提交者声明是真，也不替代重放。缺接口或原生证据一律仍是候选。源码合入后从远端重建抽查，不以队列状态代替。

在私有、独立证据目录组织文件，用 `node tools/celestial-native-proof.mjs /path/to/native-proof.json`。所有相对文件必须在清单父目录内，不能借链接指向外部。清单格式如下（各摘要都是 64 位小写十六进制）：

- `schema: "ATLAS-NATIVE-PROOF v1"`；`id`、`sourceCommit`（40 或 64 位十六进制）、`build`、`products`；两个产品键固定为 `atlas-drift.html`、`explore/atlas-explore.html`，值是 `{file, sha256}`。构建标识为按此顺序拼接两行 `产品键 + 空格 + 摘要 + 换行` 后求 SHA-256。
- `routes` 以 `atlas-orbit:<id>`、`deep-approach:<id>` 或 `telescope:<id>` 的实际登记路由为键。每条写 `kind: "flight-scene" | "native-instrument"`、`entry`、`exit`、`reset`、`neighbor`、`focus` 和 `report: {file,sha256}`，另带 `change: {action, channel, before, after}`；`channel` 对应 `main-renderer` 或 `instrument-renderer`。两值是报告可查的不同实测值/摘要，不是“通过”。
- `frames` 8–16 项，每项 `{file, sha256, caption, route, build, origin:"game-capture", captureScope:"viewport", viewport:[宽,高]}`；覆盖所有登记路由。再附 `sheet: {file,sha256}`。清单必须由协调员对照开发线真实队列，核对无遗漏路由。

`tools/celestial-acceptance.mjs` 的汇总门禁也拒绝组件帧；它只是读取摘要，不能单独作为完成依据。
