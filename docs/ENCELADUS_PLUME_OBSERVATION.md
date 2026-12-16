# 土卫二：把南极冰羽和冰面分开看

主图谱进入太阳系，按 G 前往土卫二近轨。把视线转向南极，尽量从背光侧看，便于找到月缘外的冰羽。切换「冰羽＋冰面」与「仅冰面」，固定飞船姿态对照：消失的是月缘以外的散射颗粒，不是月体轮廓或裂谷。切换只隐藏或显示现有冰羽层，不移动太阳，不改变几何，不停喷也不暂停游戏钟。按 X 返回，重入恢复默认。土星近轨的陪景不出现此控件。

[卡西尼高相角观测](https://science.nasa.gov/photojournal/high-phase-plumes/)显示背光时的南极冰羽，[多角度影像与红外热点](https://www.jpl.nasa.gov/images/pia08385-enceladus-jet-sources/)把发射区与南极裂谷联系起来。程序模型不还原实际喷口坐标、亮度、持续时间或单个冰粒轨迹。某些看似独立的喷流可能来自[沿裂谷喷出的幕状冰羽](https://www.jpl.nasa.gov/news/saturn-moons-activity-could-be-curtain-eruptions/)，不能用模拟里的八束计数推断真实喷口。原有形态与深度方法见 [土卫二近轨底层说明](ENCELADUS_NATURAL_ORBIT.md)。

定向回归：`node tools/check-enceladus-observation.mjs` 校验真实主近轨与母星陪景区分、仅切换冰羽层、光照材质几何不变、离开恢复默认和陈旧按钮失效。原有冰面和冰羽遮蔽回归见 `node tools/check-enceladus-natural-stage.mjs`。
