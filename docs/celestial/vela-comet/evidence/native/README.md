# Vela 彗星 · 原生候选证据，待独立复跑

[图注总览](contact-sheet.jpg) · [冻结双构建清单](native-proof.json) · [飞行报告](trial.json) · [仪器报告](instrument-trial.json)。

4 对原生全视口图来自 Explore 正式巡飞主景。以 12% 机位为例，主渲染切到离子尾时，暖色尘粒数 7,600→0，离子增益 1→2.65，540,000 像素的测试区中 122,586 像素差超过 16。G 重开、Esc 返回、W/D 接管、同系统 Vela 熔岩星隔离均有单次初验报告。

单独的三张游戏内观测仪图记录原组件测角在实际正式入口复现。同一机位把取样距离从 8 U 切到 12 U，仪器绘制的投影角 31.6°→41.3°（模型值，不是实测天文角度）；另附增强气尘。仪器不算飞行主景改造；旧预览图、单尘尾尚未逐项核验的模式、旧 2048² 自阴影和所有旧机位不据此算通过。

从清单固定源码执行 `node build-html.mjs && node tools/build-explore.mjs`，把两个原样产物分别复制到清单旁 `products/atlas-drift.html` 与 `products/explore/atlas-explore.html`。再运行 `node tools/celestial-native-proof.mjs docs/celestial/vela-comet/evidence/native/native-proof.json`。候选已对真实文件通过脚本检查，正式独立重放与 Git guard 仍待完成，不改旧记录。
