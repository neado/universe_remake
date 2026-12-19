# 船帆座深渊冰巨星：合入后原生抽查

[#67](https://github.com/neado/universe_remake/pull/67) 合入后的制作方抽查，不替代独立验收，不变更认领、队列或槽位。三张 1600×900／DPR 1 原生全视口 PNG 与[原候选正式八张](../native/README.md)分开计。

- 开发源 `9e32b812964a3b8d38116d8afdf562ca7f028f4cf2fa535bd7a11ce650f96519`，用仓库原命令 `node build-html.mjs` 和 `node tools/build-explore.mjs`，未重新试接或替换素材。Atlas SHA-256 `6280c2c411bfb49ca58f8bf9cf9646511e6a28dbf771deac36421c214cd14bca`；Explore `3a6443d291b10e264fe226fd852ba4d4cf751c3a57427a458913ef36f95f7d9f`。Node 24.24.0／esbuild 0.24.2／three 0.160.1。
- [原回放](https://github.com/neado/universe_remake/blob/b8081d42a09f3424fea02bb970bc9c527f103c7e109a312db0a9e8bec0b8972d/tools/celestial-tests/vela-icegiant/replay.mjs)直接进入 Explore 的 Vela 星域，从真实导览选中目标；无需第二次 G，默认已显示 8 条甲烷伴云隆脊、10,088 顶点。四组同机位测试云高比 0.03496→0.00524→0.03496。
- 8／32／59／86% HUD 外区域 RGB 任一通道差 >12 分别为 21,512／59,935／111,184／119,508 像素；四次回切最大残差 0。[59% 默认](59-a.png) · [低云](59-b.png) · [恢复](59-restored.png)。同区平均亮度 110.96→94.06／255。[回放数据与逐图哈希](replay.json)另记录全部四组，其中仅 59% 原图随本次抽查归档。
- G 关闭保留默认效果，重开复位；Esc 回游戏画布，退出后用 W 实移 3.036 游戏单位。选中相邻 `vela-toxic` 后短窗口未出现冰巨星效果；重访回默认。浏览器无脚本报错，目标单测 4/4。
- 未验证从 Atlas 前台转入 Explore、默认整段无第二次 G 自然退出、自动导览仍活跃时单按 W 接管或邻体全航段隔离。云端 Chromium 147／SwiftShader，不作 Windows 真机性能结论。连接器范围核查不等于需认证完整 Git 工作树的原版 guard。
