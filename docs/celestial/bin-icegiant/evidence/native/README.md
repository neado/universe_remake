# bin-icegiant · 原生候选证据，待独立游戏复跑

[图注总览](contact-sheet.jpg) · [清单](native-proof.json) · [主景报告](trial.json) · [仪器报告](instrument-trial.json)

切换真实飞行主场景的双星灯和环影。同一姿态的冰巨星仪器复现原图同一点：纬度 −10.9°，蓝 0.84、穿环 1.56R；红 0.66、不相交。局部量为虚构应用模型，仪器与飞行主景不混报。

10 张直接从同一冻结游戏全视口截取的独立 PNG；其中 8 张是飞行主景同机位成对图，其他为实际入口内的观测仪，均在清单中分渠道。本地原件判定脚本已通过。旧组件截图没有计入；旧相机艺术构图不据此声称完全复刻。原版 Git guard 与协调方独立复跑仍待验收，不改变原认领、队列和旧记录。

按清单固定源码执行 `node build-html.mjs && node tools/build-explore.mjs`，将两产物分别复制到清单目录下的 `products/atlas-drift.html` 和 `products/explore/atlas-explore.html`；用 `node tools/celestial-native-proof.mjs docs/celestial/bin-icegiant/evidence/native/native-proof.json` 实际核对。大 HTML 在同一源码重建，不在仓库重复四套字节。
