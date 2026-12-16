# Nebula M2（虚构）· 冰筏混沌区
精确入口：`crab-nebula / crab-titan / ctitan-ii`，主图谱 G → 蟹状星云星域 → G → Nebula M2。玩家看见的是当前目录里的固体冰卫星模型，不是气态星云、蟹状星云遗迹或梅西耶 M2。阴影和光源几何供演示，母星只是画面中的比例关系参照；相对尺寸和距离是艺术构图。

A/B 掠射照明改变同一实体球面明暗，近察只改变镜头。关闭观测面板回到西侧照明，其他操控保持不变。反照率模式关闭方向性的起伏光照，仍保留合成的亮冰块与暗填隙。区域角度、色彩、亮度、表面高度和矿物分布不是测量或地下海洋证据。

科学类比：[NASA/JPL 的高分辨率 Galileo 木卫二观测](https://science.nasa.gov/photojournal/pj-chaotic-terrain-on-europa-in-very-high-resolution/) 和 [Conamara 混沌区系列图](https://www.jpl.nasa.gov/images/pia01403-a-closer-look-at-chaos-on-europa/)显示破碎并改变方向的冰板和复杂的块间地表。这里使用程序地貌，没有复制探测图像，不把木卫二的外观或形成机制归给这颗虚构卫星。

`node --test tools/celestial-tests/ctitan-ii/check.test.mjs` 检查精确身份、光照恢复及独立近察配置；另用冻结版实际 G、入轨近察、控制和返回检查，保留每帧散列及来源。
