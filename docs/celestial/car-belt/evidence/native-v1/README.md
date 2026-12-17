# 船底座主小行星带 · 双站测距

**待验收。** 仅原生观测仪候选，非飞行主景升级。尚未完成整机实测、全视口证据采集、协调员复验或开发线合入。旧组件截图及旧版原生记录均不计入。

## 审查与复建

- 原候选 f01ee2f037f971f904cf8a71c257bb2901ec9c767340d5b49854377c9acaf3e6 的八个视场由 field.js、relief.js 现场生成：每场 460 块有深度的岩体和固定远景。原生开发线无对应入口，不能从游戏重现旧截图。原读数独立使用理论投影；本轮改为在实际绘制岩心时回传其屏幕坐标，双方采样后才解算；增设「差分」按实际渲染的两站像素逐通道作绝对差，再画标尺。不是图像识别，也不是实测天文数据。[观测依据、模型及虚构边界](../../README.md#哪些是真实知识哪些是模型)。
- 唯一路由 deep-approach:car-belt。建议在 Explore → 船底座星域 → G 导览 → 天文现象下，与原「跃迁」及标题巡礼并列提供「船底座主带 · 双站测距」。仅在 carina-pillars / car-belt / phenomena 同时满足时显示。弹窗暂停飞行，拦截快捷键，退出回原按钮。
- [共享接线建议](explore.patch) 仅供协调员审阅，在 80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088 的 src/explore/explore-app.js（原字节 SHA-256 0fc122ca2fa552706d0af3504c6a4415cb80e3c5c18574b41e38dcd782fa7e1a）增加导入、并列按钮、会话前绑定及循环暂停条件。与其他目标合并时保留所有暂停条件，避免重复替换循环。原候选分支不改共享活文件、锁与队列。
- [source.bundle](source.bundle) 是基于上述开发提交的单提交 Git 增量包，仅含本目标源码、测试和同一份接线建议应用后的试验源码。它不是提交到开发线的授权，也不是原生验收证明。试验提交与候选提交不同，便于复建、不自引用。

在具备上述开发提交的私有完整仓库中，E 指向本目录绝对路径，TRIAL 与 OUT 设为互不相同且不存在的新目录。独立安装构建/测试依赖，避免写入其他槽位。Node 24，esbuild 0.24.2、three 0.160.1、Playwright 1.62.1，Python 3 + Pillow、NumPy，Noto Sans CJK SC；CHROMIUM 指向独立可用浏览器，缓存和临时目录分槽。最多两套完整游戏浏览器。

```sh
git bundle verify "$E/source.bundle"
git bundle unbundle "$E/source.bundle"
git worktree add --detach "$TRIAL" 91e63b04200e38dbff50561684179b7a72858d75094667771095d6acd2dbdf1e
cd "$TRIAL"
git diff HEAD^ HEAD --stat
node tools/celestial-tests/car-belt/check.mjs
node tools/check-carina-belt-warp.mjs
node tools/check-explore-guide.mjs
node build-html.mjs
node tools/build-explore.mjs
sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
node tools/celestial-tests/car-belt/native-proof.mjs "$(git rev-parse HEAD)" dist "$OUT"
node tools/celestial-native-proof.mjs "$OUT/native-proof.json"
```

试验构建 SHA-256：Atlas d70f2bf55e896ad7fee202cce20ac10a1630adbc2e222f6bfc37ce96b5e07c6a，Explore efa3f57558fdd3a7500b314d3861041fb89c30c17752a8e321d641701b412a6d。仅报告构建和三项 Node 检查已通过；缺原生运行与独立复验。
