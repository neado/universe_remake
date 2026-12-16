# 铁砧星：轨道伽马测绘与真实蟹状星云对照

**铁砧星是游戏虚构的岩星**。唯一入口是主图谱原生近轨 `crab-nebula / crab-anvil`；它不是蟹状星云 M1、本身的脉冲星，也没有深空探索别名。行星现有岩面材质、熔炉任务、地表和跃迁保持不变。

## 虚构地表模式

选择余烬高地、铁辉裂谷或暗壳盆地，改变相对足迹宽度。仪器以归一化的二维高斯足迹对地图求加权平均。窄足迹保留局地反差；宽足迹则更容易混入不同地表。足迹百分比是教学平面上的高斯标准差比例，不是某一轨道高度、角直径或实际仪器分辨率。图中的连续背景、线宽、强度、位置、矿物和地貌都是合成的，不推断矿石品位或可开采性。

借用 [NASA 月球勘探者伽马谱仪](https://pds.nasa.gov/ds-view/pds/viewContext.jsp?identifier=urn%3Anasa%3Apds%3Acontext%3Ainstrument%3Alp.grs&version=1.0) 地表遥感类比。钾的 1.46 MeV 和钍衰变系列的 2.61 MeV 为真实示例线能量（[仪器论文](https://doi.org/10.1029/2003JE002206)、[初始全球月面元素图](https://doi.org/10.1126/science.281.5382.1484)）。它们不能证明铁砧星或金铂矿脉存在，也未用来预测铁砧星的岩石、黄金、铂、元素质量分数或宇宙重元素起源。

## 真实蟹状星云模式

[JWST/MIRI MRS 论文](https://doi.org/10.3847/2041-8213/ad50d1)的表 2 列出蟹状星云两个喷出物位置内的四个速度分量。用表中 [Fe II] 5.3403 μm、[Ni II] 6.636 μm 的地球接收积分通量及所列误差原值，以共同纵尺度对照（单位 10⁻¹⁵ erg cm⁻² s⁻¹）。原表的测量值不用于重绘线型或反推金属丰度；波长标记不表示通量。喷出气体不是另一个行星的地面遥测，Ni/Fe 丰度还需要温度、密度及电离建模，爆发机制仍存不确定性。[NASA 科学任务说明](https://science.nasa.gov/missions/webb/investigating-the-origins-of-the-crab-nebula-with-nasas-webb/)给出观测背景。

运行 `node tools/celestial-tests/crab-anvil/observer.test.mjs` 验证目标、混合模型、线能量、真实数据和原生接线。不以模拟视口代替真机测试。
