# arr-lava · 原生候选证据，待独立重放

[图注总览](contact-sheet.jpg) · [清单](native-proof.json) · [飞行报告](trial.json) · [仪器报告](instrument-trial.json)

- 8 张 Explore 主景 PNG：同一冻结构建的 4 个定格机位，各有自然与短波热对照。机位 12% 的中心区域 540,000 像素中 253,452 像素有通道差值大于 16；其余姿态、相机与绘制读值逐对见报告。Esc 归还飞船、实际移动／接管、原生 G 重开默认及邻居隔离有报告。
- 另 3 张是飞近入口打开的原生热像仪，不是飞行主景升级：同一样点为模型读值约 1108 K、谱峰 2.62 μm，短波 2 μm→4.5 μm 改变画面（同区 375,243 像素超过阈值），温度和谱峰没被切换键改写；按 800→2400 K 热阈另测。
- 未声称完全复刻旧独立镜头（旧日出、掩星构图和贴地掠飞）；不计旧组件 JPG 及实验记录。未做硬件移动端测试。协调员独立复跑与原版 Git guard 待完成，本候选不改旧验收、队列或认领。

复核时从清单固定的 `sourceCommit` 构建两个产物：

```sh
node build-html.mjs
node tools/build-explore.mjs
proof_dir=docs/celestial/arr-lava/evidence/native
mkdir -p "$proof_dir/products/explore"
cp dist/atlas-drift.html "$proof_dir/products/"
cp dist/explore/atlas-explore.html "$proof_dir/products/explore/"
node tools/celestial-native-proof.mjs "$proof_dir/native-proof.json"
```

大 HTML 产物可原样从固定源码重建，提交其摘要而非重复入库。上述脚本已对实际原件和 11 张 PNG 返回通过；只验文件和结构，不替代独立游戏复跑。
