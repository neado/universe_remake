# Eos · 修复后实际网格观测证据

[图注总览](contact-sheet.jpg) · [双构建清单](native-proof.json) · [试验报告](trial.json)。

真实 Atlas 原生入口先复现按钮可动却出现黑帧或旧帧，修复后保持原球面高程、网格深度和轨道观察器；显式读出实际 GPU 缓冲并合成画面。本组不是把黑截图筛掉以后另拍：代码改变了真正从渲染程序进入主画布的成像路径。录制确认每个对照都是网格模式，不接受低配简化画面。

8 张全视口 PNG 为同一 Eos 冻结构建；四个固定经度分别改光向，两帧镜头不变。验证 Esc 回真按钮焦点、G 重开默认、同星系 Glacies 不串入 Eos。该仪器不是飞行主景升级，读数为游戏模型，软件 GPU 的回读可能有性能开销，未测硬件帧率。

按清单源码提交重建 `node build-html.mjs && node tools/build-explore.mjs`，将两个实物复制到清单旁 `products/atlas-drift.html` 和 `products/explore/atlas-explore.html`。运行 `node tools/celestial-native-proof.mjs docs/celestial/t1e-i/evidence/native-atlas/native-proof.json`。已实际本地脚本核验，协调员用同一构建独立复跑与原版 Git guard 仍待。不要把其他 Atlas 目标的旧冻结版本混进本清单。
