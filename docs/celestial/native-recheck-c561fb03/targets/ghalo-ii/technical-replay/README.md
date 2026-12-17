# Horizon II · 独立技术复跑

**正式协调员验收、远端放行均未确认。** 原生观测仪，不是飞行主景；不代表 Windows 硬件验证。

源提交：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。
冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。实际 Atlas／Explore 与 SHA-256 见清单。

登记路线 `atlas-orbit:ghalo-ii`：独立逆序复跑：主图谱 → 航行搜索直接选中 ghalo-ii → 4 近轨 → 点击「Horizon II · 外环掠影 · 虚构」。Esc 回近轨；G 往返重开后点「返回近轨」；X 回系统图 → 4 重入同一目标 → 再次 X 返回；两次 X 实际可见并选中 ↳ Horizon II，抵近第一视角 · Horizon II。
重开和邻居隔离：G → ghalo-i → 开合相邻仪器 → G → ghalo-ii，重开后与初始完全一致：{"view":"alignment","lens":"true","mode":"定性弯光 / LENSING","gain":"1.0×","guide":"true","pass":"false","wide":"false"}；ghalo-i 近轨可见入口 ghalo-i；打开对应仪器「Horizon I · 本影与半影」，未遗留 ghalo-ii 对话框。 焦点：初开 BUTTON#.，重开 BUTTON#.，Esc 和返回按钮均将焦点归还 ghalo-ii 入口。

固定 05 透镜档、1× 增益及标线，平盘→定性弯光；另实测仪器增益 1.0×→2.4×、近掠相机和模型旋转 +0.36 rad，模型旋转复位画面精确恢复。 同帧区 RGB MAE 23.02427/255，ROI `[291, 237, 312, 292]`；A→B→A 复位 MAE 0。12 张全视口原图、117 条可信输入、错误和警告均为 0。
读值与画面：`report.json`，图注和原图索引：`native-proof.json`。

在本目录用 `sha256sum -c SHA256SUMS`、`node tools/celestial-native-proof.mjs native-proof.json` 和 `python3 test/verify-independent-instrument.py` 分别复核文件、清单和实测记录（Python 需 Pillow）。三者都不能替代协调员在同一构建的实际复跑。
