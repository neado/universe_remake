# 羽流冰火山卫星 · 原生候选，待独立重放

[图注总览](contact-sheet.jpg) · [清单](native-proof.json) · [飞行报告](trial.json) · [仪器报告](instrument-trial.json)。

8 张是实际 Explore 飞行主景。四对定格镜头的世界位置、姿态和 FOV 前后相同；切换冰幕改变实际绘制粒子（0→16,512），真实星空与母星背景不由仪器接管。82% 机位中心对照区 161,990 像素变化超过阈值。记录三个原生旧喷头对象的显隐，不把背景粒子概括成「全图无羽流」。

另两张是正式飞近打开的原生仪器同机位对照：158°→90°，模型亮度因子 12.89→1.00，源线投影路径逐字不变；540,000 像素的测试区 180,875 像素至少一通道变化超过 16。这是仪器内模拟角度和对照，不是飞行材质的相位按钮，更不是实测天文值。没有声明逐镜头复刻旧组件所有近景。

从清单 `sourceCommit` 重建 `node build-html.mjs && node tools/build-explore.mjs`，将原样 HTML 放到清单旁 `products/atlas-drift.html` 和 `products/explore/atlas-explore.html` 后，运行 `node tools/celestial-native-proof.mjs docs/celestial/kep-gas-moon/evidence/native/native-proof.json`。候选已通过本地原件核验；独立游戏复跑和原版 guard 尚待完成。
