# 船底座主小行星带 · 双站测距

**原生观测仪候选：冻结游戏实测通过，待协调员独立复验与接线合入。** 不是飞行主景升级。旧组件截图及旧版原生实拍不计入。

## 审查与复建

- 原候选 f01ee2f037f971f904cf8a71c257bb2901ec9c767340d5b49854377c9acaf3e6 的八个视场由 field.js、relief.js 现场生成：每场 460 块有深度的岩体和固定远景。原生开发线无对应入口，不能从游戏重现旧截图。原读数独立使用理论投影；本轮改为在实际绘制岩心时回传其屏幕坐标，双方采样后才解算；增设「差分」按实际渲染的两站像素逐通道作绝对差，再画标尺。不是图像识别，也不是实测天文数据。[观测依据、模型及虚构边界](../../README.md#哪些是真实知识哪些是模型)。
- 唯一路由 deep-approach:car-belt。建议在 Explore → 船底座星域 → G 导览 → 天文现象下，与原「跃迁」及标题巡礼并列提供「船底座主带 · 双站测距」。仅在 carina-pillars / car-belt / phenomena 同时满足时显示。弹窗暂停飞行，拦截快捷键，退出回原按钮。
- [共享接线建议](explore.patch) 仅供协调员审阅，在 80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088 的 src/explore/explore-app.js（原字节 SHA-256 0fc122ca2fa552706d0af3504c6a4415cb80e3c5c18574b41e38dcd782fa7e1a）增加导入、并列按钮、会话前绑定及循环暂停条件。与其他目标合并时保留所有暂停条件，避免重复替换循环。原候选分支不改共享活文件、锁与队列。
- [source.bundle](source.bundle) 是基于上述开发提交的单提交 Git 增量包，仅含本目标源码、测试和同一份接线建议应用后的试验源码。它不是提交到开发线的授权，也不是原生验收证明。试验提交与候选提交不同，便于复建、不自引用。

在具备上述开发提交的私有完整仓库中，E 指向本目录绝对路径，TRIAL 与 OUT 设为互不相同且不存在的新目录。独立安装构建/测试依赖，避免写入其他槽位。Node 24，esbuild 0.24.2、three 0.160.1、Playwright 1.62.1，Python 3 + Pillow、NumPy，Noto Sans CJK SC；CHROMIUM 指向独立可用浏览器，缓存和临时目录分槽。最多两套完整游戏浏览器。

```sh
git bundle verify "$E/source.bundle"
git bundle unbundle "$E/source.bundle"
git worktree add --detach "$TRIAL" 696297413e63d75238c04b4de8c3f8cc5860df918899d650318db9b6458b3e75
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

试验构建 SHA-256：Atlas d70f2bf55e896ad7fee202cce20ac10a1630adbc2e222f6bfc37ce96b5e07c6a，Explore efa3f57558fdd3a7500b314d3861041fb89c30c17752a8e321d641701b412a6d。构建与三项 Node 检查通过。上面的浏览器命令须输出一套新的复跑结果；也可直接传入本证据目录作为 DIST，以逐字节相同的冻结 HTML 复跑，不需再次构建。


## 原生实测与原图

冻结构建：`2b7ac3234c90a8549248796e2c0a983efae555099341c4b90aab4cdaa32c6372`。独立无头 Chromium 138.0.7204.0，1280 × 850。核对 Noto Sans CJK SC / DejaVu Sans 和图中中英文、数字、单位可读。未使用前台窗口、运行时注入或游戏 API 执行动作。

- **玩家操作：** Explore 进入船底座星域 → G → 「天文现象」→ 主带「跃迁」，实际抵达带内半径 1517.8 游戏单位。重开 G →「双站测距」，飞行位置与相机保持，G、B、Shift+J 未穿透。Esc 先关原理，再返回导览按钮；重新进入复位为视场 01、A 站、12 km、无成对读数，退出按钮也归还焦点。B 舰桥、C 回系统、标题巡礼移动后 Esc 接管均实测。随后点击旁边 `car-comet` 走彗星巡礼，未打开主带仪。
- **渲染对照：** [03 A 站](frames/03-A.png)、[04 B 站](frames/04-B.png)、[05 B 站差分](frames/05-diff.png)同一固定视场、机位画幅与 12 km 基线。A→B 断脊岩心移动 视差 144.3 px · 9.53°，两站测出 72.0 km。按「差分」，固定星心（屏幕 343,273）RGB 从两站的 (254, 255, 255) / (254, 255, 255) 变成 (0, 0, 0)，岩石轮廓留下。报告对屏幕 `[340, 253, 940, 339]` 的 51,600 个像素独立从未修改的 PNG 取样，B→差分有 51,456 个像素至少一个通道绝对变化大于 8，RGB 通道平均绝对变化 62.51/255。截图是在浏览器合成整页之后量取，不能把两个 PNG 相减当作精确的画布内混合结果：本次合成后对 A/B 预期差分的残差均值 2.87/255，空间 RGB 相关 0.992；实际像素摘要、阈值及误差见报告。反例覆盖：把 B 图原样当结果，相关仅 0.206；换别的视场是 0.114；全黑图相对误差 100%，三者均不能通过。此项不报告为飞行主景变化。
- **读数对照：** 最后一处「回声」将基线调到 18 km，重新采样。12 km 为「视差 37.1 px · 2.46°」，18 km 为「视差 55.7 px · 3.68°」，读值一直为 280.0 km，符合投影比例。此读数是渲染几何推演，并非真实测量天体。

[带图注的汇总板](sheet.png) · [清单及逐图 SHA-256](native-proof.json) · [实测报告](report.json) · [交互轨迹](run-trace.json) · [原版证明检查](proof-validator.json)

| 图 | 游戏内画面 |
| --- | --- |
| [01](frames/01-arrival.png) | 跃迁抵达 · 带内追尾视角 |
| [02](frames/02-guide.png) | G 导览 · 天文现象下的双站测距 |
| [03](frames/03-A.png) | 断脊 · A 站，等待第二次采样 |
| [04](frames/04-B.png) | 断脊 · B 站，视差 144.3 px |
| [05](frames/05-diff.png) | 断脊 · 双站差分，远景抵消 |
| [06](frames/06-field-2.png) | 镜门 · 141.0 km，视差 73.7 px |
| [07](frames/07-field-3.png) | 月牙 · 46.0 km，视差 225.9 px |
| [08](frames/08-field-4.png) | 琥珀湾 · 218.0 km，视差 47.7 px |
| [09](frames/09-field-5.png) | 刻痕 · 40.0 km，视差 259.7 px |
| [10](frames/10-field-6.png) | 远帆 · 168.0 km，视差 61.8 px |
| [11](frames/11-field-7.png) | 霜桥 · 93.0 km，视差 111.7 px |
| [12](frames/12-field-8.png) | 回声 · 280.0 km，视差 37.1 px |

原版校验器只检查证据文件、哈希、原图和清单结构。协调员须在同一冻结构建独立复跑并将接线纳入开发线；尚未验证接线合并后的整体回归、手机真机、长时性能或其他入口（队列对此目标只有一条）。Atlas 双产物之一用于冻结身份；该目标路线与 12 张图片均来自 Explore。
