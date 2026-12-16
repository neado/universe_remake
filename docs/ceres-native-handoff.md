# 谷神星 · 旧目标独立交接

本分支仅保存旧任务的 6 个专属文件和接线候选。**尚未改动共享入口，未合入开发版。** `ceres-dawn.md` 中的用户路径、表现和验收指接线后的候选版本。此任务不属于当前固定天体队列，不占用新领单。

- 旧基线：`70f92d243dc4046c9c28c222c565094b23e2daed4878df02b48077777a6dbfd0`。接入测试仅在该基线的隔离工作树应用：
```sh
git apply --check docs/ceres-native-wiring.proposal.patch
git apply docs/ceres-native-wiring.proposal.patch
node tools/check-ceres-natural-stage.mjs
npm run build:main
```
- 该提案只涉及 `src/main.js`、`src/scene.js` 和 `src/atlas-destinations.js`。后续开发线已有相邻改动，须由集成者对照最新目标集合重放，不可用旧文件覆盖。
- 专属源码为 `src/data/ceres.js`、`src/scene/ceres-surface.js`、`src/scene/ceres-occator-data.js`。派生数据为黎明号局部高程块，源图与构建产物均不入库。
- 旧候选 Node 验证包含原生搜索、系内跃迁、近轨观察、禁用登陆、解码与清理，但不是整程浏览器实测；已有六格图是组件离屏对照，仅作旧证据。
