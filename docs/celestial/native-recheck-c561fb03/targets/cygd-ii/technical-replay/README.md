# Cygnus M2 · 独立技术复跑

**正式协调员验收、远端放行均未确认。** 原生观测仪，不是飞行主景；不代表 Windows 硬件验证。

源提交：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`。
冻结构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`。实际 Atlas／Explore 与 SHA-256 见清单。

登记路线 `atlas-orbit:cygd-ii`：独立逆序复跑：主图谱 → 航行搜索直接选中 cygd-ii → 4 近轨 → 点击「Cygnus M2 · 外环掩星台 · 虚构」。Esc 回近轨；G 往返重开后点「返回近轨」；X 回系统图 → 4 重入同一目标 → 再次 X 返回；两次 X 实际可见并选中 ↳ Cygnus M2，抵近第一视角 · Cygnus M2。
重开和邻居隔离：G → cygc-i → 开合相邻仪器 → G → cygd-ii，重开后与初始完全一致：{"kind":"环粒子衰减","transmit":"17.6%","depth":"0.971","radius":"1.48 R","percent":"25","mode":"light","angle":"34","clean":"false","wide":"false","play":"false"}；cygc-i 近轨可见入口 cygc-i；打开对应仪器「Swan I：同一颗月亮，两边都能看见它凌过吗？」，未遗留 cygd-ii 对话框。 焦点：初开 BUTTON#.，重开 BUTTON#.，Esc 和返回按钮均将焦点归还 cygd-ii 入口。

固定 34°，狭缝→密环；透过率 98.1%→17.6%，光深 0.011→0.971。 同帧区 RGB MAE 15.53146/255，ROI `[478, 231, 108, 62]`；A→B→A 复位 MAE 0。9 张全视口原图、86 条可信输入、错误和警告均为 0。
读值与画面：`report.json`，图注和原图索引：`native-proof.json`。

在本目录用 `sha256sum -c SHA256SUMS`、`node tools/celestial-native-proof.mjs native-proof.json` 和 `python3 test/verify-independent-instrument.py` 分别复核文件、清单和实测记录（Python 需 Pillow）。三者都不能替代协调员在同一构建的实际复跑。
