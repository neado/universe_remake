# 阶段历史与证据目录

先看[当前状态](../PROJECT_COMPLETION.md)，再按日期查证历史。归档保留当时的名称、模型实验、过程结论和快照。同一结论只适用于所列输入和环境。

| 时间与主题 | 历史入口 |
| --- | --- |
| 11 月阶段、旧完整路线、科学标签和性能基线 | [11 月原归档](../ARCHIVE_202611.md)、[旧控制台门禁与模型实验](2026-11-baseline-and-routing.md)、[银河专项](../galaxy-visual-performance.md)、[旧版工程方法](previous-development-method.md) |
| 12 月初探索、美术、镜头、Blender 与着色器 | [12 月阶段日志](2026-12-stage-notes.md)、[造型复盘](../art-direction/STARSHIP_AND_RING_RETROSPECTIVE.md) |
| 旧状态索引中历次实施摘要及快照证据 | [截至 12-14 的旧状态索引](2026-12-status-log.md) |
| 12-13/14 并行专题 | [主图谱操作](../ATLAS_DRIFT_REVIEW_20261213.md)、[主图谱画面](../ATLAS_DRIFT_VISUAL_20261213.md)、[地表跑酷](../ATLAS_DRIFT_AURORA_20261213.md)、[星舰探索](../ATLAS_DRIFT_INTERSTELLAR_20261213.md) |
| 设计与实验 | [融合蓝图](../MASTER_BLUEPRINT.md)、[跨仓库对齐](../CROSS_REPO_ALIGNMENT.md)、[巨构模型设定](../art-direction/model-sheets/README.md) |
| 文档体系优化 | [文档维护记录](2026-12-14-knowledge-reorganization.md) |

专题在原路径延续维护，历史结论在各节保留日期与对应产物。工作站证据路径采用带文件名的本地位置；相同路径的 `dist/` 文件可被后续构建覆盖，识别历史产物时以原记录的哈希为准。

## 证据记录模板

复制有实际内容的字段到相关专题。

- 日期、工作树、输入源码与产物 SHA-256。
- 现象 → 根因 → 处理 → 适用范围 → 遗留。
- 执行命令、阶段耗时、实际执行/缓存/失败/跳过计数与原始日志位置。
- 实测入口、浏览器/设备与视口、具体用户操作、断言与截图。
- 当前状态与下一步。回归触发条件写到能直接判断哪些文件、模型、资源或环境变更会使证据失效。
