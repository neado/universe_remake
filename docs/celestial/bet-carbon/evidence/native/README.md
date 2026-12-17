# bet-carbon · 原生候选证据，待独立游戏复跑

[图注总览](contact-sheet.jpg) · [清单](native-proof.json) · [主景报告](trial.json) · [仪器报告](instrument-trial.json)

飞行中同景直接切石墨原色与模拟偏振，实际原球着色、几何层理边缘和金色裂隙改变。原生仪器固定第 5 站单独测试反光与热脉；另外实际绘制高程通道。不是拿旧星面或掩星图代替原生验证。

11 张直接从同一冻结游戏全视口截取的独立 PNG；其中 8 张是飞行主景同机位成对图，其他为实际入口内的观测仪，均在清单中分渠道。本地原件判定脚本已通过。旧组件截图没有计入；旧相机艺术构图不据此声称完全复刻。原版 Git guard 与协调方独立复跑仍待验收，不改变原认领、队列和旧记录。

按清单固定源码执行 `node build-html.mjs && node tools/build-explore.mjs`，将两产物分别复制到清单目录下的 `products/atlas-drift.html` 和 `products/explore/atlas-explore.html`；用 `node tools/celestial-native-proof.mjs docs/celestial/bet-carbon/evidence/native/native-proof.json` 实际核对。大 HTML 在同一源码重建，不在仓库重复四套字节。
