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

## 当前开发线隔离重放

以开发提交 `79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3` 为基线，校验了 266 个主图谱源文件、构建输入及相关测试的 Git 对象哈希，另校验了水星测试所用的独立 worker。把本专线 6 个目标文件与**下述新版提案**带入该基线的干净隔离副本后运行（**不要叠加旧提案**）：

```sh
git apply --check docs/ceres-development-wiring.proposal.patch
git apply docs/ceres-development-wiring.proposal.patch
node tools/check-ceres-natural-stage.mjs
node build.mjs
```

- 新版接线保留伴星标签、冰卫星路由与着色器预热区分；不替换八行星常量，额外目标只进太阳系图谱。
- 新增测试执行实际的目录选择、近轨按钮、跃迁回调、离开与再入；八颗行星和谷神星逐一从目录跃迁再返回，检查目标与选中状态。新旧两套接线各自运行该测试均通过。Node 使用真实导航函数、Three.js 舞台和射线，DOM、编译器与部分外围回调由替身提供。
- 当前开发线隔离副本主图谱构建通过（生成独立高程块）；另跑 `tools/check-*.mjs` 的 grand-orbit、io-natural-stage、titan-visible-orbit、mercury-natural-stage、venus-cloud-orbit、enceladus-natural-stage、saturn-main-rings、triton-natural-stage、celestial-showcase，9 项均通过。
- 仅限以上可复核的候选级验收；尚无整程浏览器、移动端或正式集成验收。未修改开发分支。开发线如继续推进，先重新检查三个入口的增量冲突。

| 共享文件 | 重放前 Git SHA-256 | 重放后 Git SHA-256 |
| --- | --- | --- |
| `src/main.js` | `eedc57ba76beb9df02c02c0f2b4c39956ec88bfe3467ceef455e66386a5c64ef` | `bd400182d4b81a415563c5b70ec8abc4db65e310c91234c3238398c9e3111288` |
| `src/scene.js` | `c203053c24eb6f306da5ca0ceb87289838876908ec7510dc17b4687f85116fd3` | `25fedbf5b80eeabf8277f87ac526c85889e3593a212d8b1a863b6c0d8cbacf82` |
| `src/atlas-destinations.js` | `5f9ecefff379502d84d30ba6d9ef42d411959a699ba7473bfa9fd9ff12a4b797` | `8e141cc7e56e37700ceadd80fb98201e3f1aad11451336898ae204b5d921ec09` |
