# 戴森内侧中继星 · 独立技术复跑

**正式协调员验收、远端放行均未确认。** 原生观测仪，不是飞行主景；不代表 Windows 硬件验证。

源提交：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。
冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。实际 Atlas／Explore 与 SHA-256 见清单。

登记路线 `atlas-orbit:dyson-relay-inner`：独立逆序复跑：主图谱 → 航行搜索直接选中 dyson-relay-inner → 4 近轨 → 点击「Inner Relay · 热像图示 · 虚构」。Esc 回近轨；G 往返重开后点「返回近轨」；X 回系统图 → 4 重入同一目标 → 再次 X 返回；两次 X 实际可见并选中 聚能熔岩前哨星，抵近第一视角 · 聚能熔岩前哨星。
重开和邻居隔离：G → dyson-garden → 开合相邻仪器 → G → dyson-relay-inner，重开后与初始完全一致：{"view":"arrival","phase":"0","display":"0%","enabled":true,"value":"0","button":"arrival"}；dyson-garden 近轨可见入口 dyson-garden；打开对应仪器「两个波段，能证明有植物吗？」，未遗留 dyson-relay-inner 对话框。 焦点：初开 BUTTON#.，重开 BUTTON#.，Esc 和返回按钮均将焦点归还 dyson-relay-inner 入口。

凌日观测仪同机位滑杆 End / Home / End：100% → 0% → 100%；固定地壳区域像素一致，两次真 Esc 从相位滑杆及默认机位按钮退出并归还焦点。热像为合成示意，不是实测温度。 同帧区 RGB MAE 11.85721/255，ROI `[834, 255, 200, 200]`；A→B→A 复位 MAE 0。11 张全视口原图、127 条可信输入、错误和警告均为 0。
读值与画面：`report.json`，图注和原图索引：`native-proof.json`。

在本目录用 `sha256sum -c SHA256SUMS`、`node tools/celestial-native-proof.mjs native-proof.json` 和 `python3 test/verify-independent-instrument.py` 分别复核文件、清单和实测记录（Python 需 Pillow）。三者都不能替代协调员在同一构建的实际复跑。
