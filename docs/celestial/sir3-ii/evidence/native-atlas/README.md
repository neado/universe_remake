# sir3-ii · Atlas 原生观测仪候选

[图注总览](contact-sheet.jpg) · [原生清单](native-proof.json) · [路线与数值报告](trial.json)

四个近轨机位切同一地形场的高程模拟，等待真实渲染计数更新再截取。横切位置的完整比对不据此宣称已验。本项是观测仪，不是飞行主景。8 张原生全视口 PNG 均来自同一冻结构建的实际 Atlas 游戏；按正常轨道入口的玩家按钮进入、在同机位操作、退出恢复焦点、G 重开默认、同星系相邻体不串线。每对的测量区域（避开 HUD）及 8 位像素差见报告。旧组件图不计入。

从固定源码运行 `node build-html.mjs && node tools/build-explore.mjs`，将实物复制到清单旁 `products/atlas-drift.html` 及 `products/explore/atlas-explore.html`，然后 `node tools/celestial-native-proof.mjs docs/celestial/sir3-ii/evidence/native-atlas/native-proof.json`。已过本地文件与结构脚本；协调员独立同构建复跑及原版 Git guard 尚未完成，不改历史记录。
