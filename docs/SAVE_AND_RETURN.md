# 远征账本、跨版存档与导航恢复

## 两条状态链

- [远征账本](../src/expedition-ledger.js) 中 `LEDGER_VERSION` 为 2，默认键 `atlas-drift-ledger-v2`，迁移读取 `atlas-drift-ledger-v1`。`migrateLedgerState` 严格验证核心域，并独立修复受损扩展域。关注发现、命名和库存是否保留，按 `repairedFields` 查明修复的域。
- [存档桥](../src/save-bridge.js) 的 `importLegacyExploreToLedger` 清理并幂等导入探索旧档和观光印章。`advanceSupplyRoute` 与 `mirrorLedgerToLegacyExplore` 处理补给和兼容回写。保存被拒绝时核对会话内状态、持久化状态和提示。
- [探索接线](../src/explore/explore-save.js) 的 `createExploreLedger`、`projectExploreArchive` 与 `serviceSupplyDock` 负责启动导入、兼容档案投影和补给泊位。实际抵达触发到访登记；预载目的地只准备资源。
- [导航返回](../src/atlas-return.js) 的 `encodeAtlasReturn` / `decodeAtlasReturn` 传递精简、带版本的观测快照。主图谱负责验证并恢复目标、视角和太阳系设置。账本与路由快照生命周期独立。尺度和恢复白名单见[导航参考](../.agents/skills/cosmic-scales-and-orbits/references/navigation.md)。

## 回归路径

1. 用隔离档案覆盖空档、旧档、v2 受损扩展域、截断、存储拒写、旧键镜像失败、重复刷新和连续多单。断言奖励、库存、发现、命名、访问及印章的数量和来源。
2. 同时检查 `node src/expedition-ledger.probe.mjs`、`node tools/check-save-fusion.mjs`、`node src/explore/explore-save.probe.mjs` 和 `node src/explore/delivery.probe.mjs`。只把共享文件传给 runner 的 `--files` 会漏选探索探针，见 [检查策略](DEVELOPMENT_METHODOLOGY.md#按影响面选择检查)。
3. 用同一隔离浏览器配置、同一个 origin、完整的静态根复测主图谱 → 探索 → 返回。断言交叉命名、印章和补给回写，重载后重复验证；通过按钮或真实键鼠操作，记录两个产物哈希。不同端口、独立 `file://`、并行标签页一致性与此单一 origin 路线各自验收。

## 已有复盘

旧单奖励曾有重复导入风险。现有桥采用标记与设施锚点保留跨滚动历史的幂等性。截断档案修复曾因先镜像、后创建 v2 记录失败，探索端改为先建立 v2 再处理损坏旧键。浏览器联测初次只提供 HTML 时出现资源 404，同时脚本等待了错误的名称。完整静态根和按自定义名称断言后的结果见 [探索版联测记录](ATLAS_DRIFT_INTERSTELLAR_20261213.md#构建与交互验收)。该记录绑定两份旧产物，当前复验范围见[状态页](PROJECT_COMPLETION.md)。
