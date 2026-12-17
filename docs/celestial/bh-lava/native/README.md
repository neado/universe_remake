# 穆斯塔法裂壳星 · 原生观测仪待独立复验

**独立试验已实测，仍是候选，未发布，不是飞行主景改造。** [完整实拍、冻结文件和操作差值](../evidence/native-proof/README.md)。 单路由 `deep-approach:bh-lava`，开发基线 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088`。旧候选 `8327abb` 的热场、两波段绘制与采样均为代码实现，旧组件截图及原版飞行基线不列入原生验收。该基线缺少调用，不能从旧截图推断游戏已有热测效果。此处保留所有旧证据。

在独立集成试验副本中将本候选的 `src/celestial-observers/bh-lava`、`tools/celestial-tests/bh-lava`、`docs/celestial/bh-lava` 叠加到上述开发基线。仅由协调员采纳 [Explore 接线建议](explore-app.patch)。共享入口不属于候选分支的直接改动。

- G → 穆斯塔法裂壳星 → 抵近并观测 · 双波段热测；或 G → 点击星名进入原巡礼 → 双波段热测。两种入口都应经过原生 `startBodyShowcase`，不改原跃迁。
- 实际变化：星面光圈按投影面积采样；固定环湖同心 5 px 对照后放至 80 px 比较双通道亮温，再只改变热图通道，测同一区域像素差。换热图不应改变光度计读数。Juno 观测只作木卫一类比；此星及热场为虚构、双色测温为理论模型。详见[旧记录的科学边界](../README.md)。
- 复跑计划：进入并键盘取样、说明及仪器分层退出、按钮退出、返回巡礼再返回追尾、G 重开复位、焦点恢复、相邻 bh-moon 不串线。

先在独立试验副本应用补丁并提交本地试验源码；安装项目依赖并备好 Playwright、Chromium、ImageMagick 和 Noto CJK。只用全新目录保存此次运行，不与组件截图混用：

```sh
git apply --check docs/celestial/bh-lava/native/explore-app.patch
git apply docs/celestial/bh-lava/native/explore-app.patch
# 本地试验副本记录源码提交后再构建；不要提交共享文件到候选分支。
node tools/celestial-tests/bh-lava/test.mjs
node tools/celestial-tests/bh-lava/gates.mjs
node build-html.mjs
node tools/build-explore.mjs
node tools/celestial-tests/bh-lava/replay.mjs dist /tmp/bh-lava-native-trial
node tools/celestial-native-proof.mjs /tmp/bh-lava-native-trial/native-proof.json
```

仅通过结构检查不代表原生验收通过。仍需协调员在同一冻结构建独立复跑，核实正式接线与可见变化。


本轮精确源码可从上面的开发基线，恢复候选 `9fcba420d1d21ac68149df43537075a4daf3c937ffdfd01ee7cd4f67e3c405d0` 的三个目标目录并应用接线补丁后得到。执行 `git add` 暂存上述三个目录及 Explore 接线，`git write-tree` 应与 [trial-commit.txt](../evidence/native-proof/trial-commit.txt) 首行一致。该对象也可用 `git hash-object -t commit` 核对，不需向共享分支写入。保留记录的构建制品用于协调员原样独立复跑。
