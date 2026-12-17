# 阿拉基斯大峡谷：候选冻结构建

当前为构建检查点，不是原生验收结论。产品为同一源码树构建的原生完整游戏，不是组件预览。主线和开发线未被此候选改写。

| 项目 | 值 |
|---|---|
| 注册路线 | `deep-approach:arr-desert` |
| 原始开发基线 | `29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb` |
| 目标实现提交 | `e3f280bfec01cc20afa1145db190987f813762007f6899abe9385ecefd434908` |
| 试验源码 | `a6072aaeda16a0e6d40a8e5131ff8e56f815ca06be7277d99a1183cf52cb7436` |
| [Atlas](products/atlas-drift.html) SHA-256 | `5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1` |
| [Explore](products/explore/atlas-explore.html) SHA-256 | `11cddb5d04b046f842edde5949114e22a56e2fcc3366774c4d6d2dc6980b80ef` |

## 精确还原试验源码

在本候选的单独临时工作树中检出上述目标实现提交。另存本目录的 [两行共享注册补丁](attach-native.patch) 和 [原始 commit 对象内容](trial-commit.txt) 至工作树外。执行 `git apply --index /path/attach-native.patch`，`git write-tree` 应得 `c21e72db34b488fdd2dc300d63bb98c9ab1b9813adbfef2412609cb8f88e9c30`。执行 `git hash-object -w -t commit /path/trial-commit.txt` 应得上表试验源码，`git checkout --detach <试验源码>`；这仅还原独立工作树，不修改队列。按锁文件安装依赖，执行 `node build-html.mjs` 与 `node tools/build-explore.mjs`。两个完整产品均已附在 products，核对摘要后可以直接离线重放。
