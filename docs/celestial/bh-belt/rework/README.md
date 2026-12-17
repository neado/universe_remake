# bh-belt · 原生潮差观测仪 · 待协调员复跑

独立试验基于 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088`，READY v2 OPEN。原登记 `deep-approach:bh-belt`，锁、队列与旧证据均不变。本目录交接补丁，候选没有直接改共享入口，开发线未包含此试验。不是飞行主景升级。

在一份空闲、干净、非浅克隆的独立副本中，以原候选最新提交为当前分支。只操作下面新建的临时工作树，不覆盖当前副本。保留原组件冻结脚本与原图，因此产品版的标题与退出标签另外存为一份补丁。两份补丁应用后，源码树应与 `source.commit` 声明一致：

```sh
set -eu
base=80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088
target=2843ed7050870dcecdcdb4259906b9ced030933626ca6bce25b9191080c99cef
src=src/celestial-observers/bh-belt
testdir=tools/celestial-tests/bh-belt
patches="$PWD/docs/celestial/bh-belt/rework"
scratch=$(mktemp -d)
git worktree add --detach "$scratch/flight" "$base"
git archive HEAD "$src" "$testdir/model.test.mjs" | tar -x -C "$scratch/flight"
(
  cd "$scratch/flight"
  git apply "$patches/bh-belt-labels.patch" "$patches/bh-belt-wire.patch"
  git add "$src" "$testdir/model.test.mjs" src/explore/explore-app.js
  test "$(git write-tree)" = "$(sed -n '1s/^tree //p' "$patches/source.commit")"
  test "$(git hash-object -w -t commit "$patches/source.commit")" = "$target"
  git switch --detach "$target"
  node --test "$testdir/model.test.mjs"
  # 由外部环境提供开发线依赖（esbuild 0.24.2、three 0.160.1）。
  node build-html.mjs && node tools/build-explore.mjs
  sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
)
```

同一构建以 `?system=gargantua-bh` 开局。G → 天文现象 → 洛希碎岩陨石带原行，普通巡礼正常；巡礼按钮进入观测。另一种方式是在 G 列表直接点独立的「抵近并观测 · 碎岩潮差」。按 Esc 收起依据卡、退出仪器，下一次 Esc 才结束原巡礼。候选先于 bindAtlasSession 注册 Shift+J 捕获过滤，其他按键在对话框内正常响应，不覆盖旁边的暗物质外缘碎石带。若合并多个观测仪，各自的暂停条件须并列，不能覆盖已有的 session.frame 分支。
