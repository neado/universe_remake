# 飞行主景候选：赤焰热木星的逸散尾

[四组同机位完整对照](contact-sheet.jpg) · [8 张原图及哈希](native-proof.json) · [实测数据](trial.json) · [基线、代码范围及复现](../../README.md)

已有气态巨行星本体与极光保留，新增背星气体分布的几何对照。模型下风端 1.8→5.4 Rₚ；确实改变的是游戏中的网格，不是 HUD 数字。四对帧冻结机位、相位和无关场景时间；对照按钮在区域之外。59% 机位的固定框 [150, 270, 1480, 735] 中，314,776 个像素的最大 RGB 通道差超过 12/255，平均显示亮度 33.56739→45.89236；复位后同一阈值变化像素 0 个。这是屏幕像素，不是天文亮度或质量损失率。

同一冻结构建走过目录进入、G 开关与还原、巡飞机位前进和 W 接管、Esc 退回并聚焦画布、同系统邻居 bet-icegiant 隔离；控制台记录见 trial.json。原生全视口 PNG 不含后期标注；汇总板仅为索引。

固定源码 `fb2cec3c7c06bc31158f58d3202b8c3646a35e298b821ea63345b3cd0cec41cb`，基线 `29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb`。按上级说明在隔离工作树应用目标代码和共享建议接线、重建两个 HTML，将 dist 下对应 HTML 复制到本证据目录 products/ 同名路径，再运行 `node tools/celestial-native-proof.mjs docs/celestial/bet-hotjup/evidence/native/native-proof.json`。构建文件不重复入库。

**待验收**：候选在隔离的实际 Explore 游戏入口自测，不代表已推开发线、完成协调员独立复跑或验证真实 GPU/手机性能。Git 命令行没有私库登录及已认证 Git 工作树，原版 status、next、guard 未通过；连接器只核验领单、旧锁和范围。
