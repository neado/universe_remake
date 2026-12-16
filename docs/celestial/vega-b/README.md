# Vega b（虚构）：矿物云怎样改变边缘透过光？

从主图谱按 G 进入「织女星 · Vega 碎屑盘系」，在系内菜单选「Vega b · 虚构热巨行星」。入轨后打开「Vega b · 矿物云光路」。先将波长设为 8.6 μm，交替选「无特征」「弱石英」「强石英」；再用 7.5 或 9.9 μm 对照，或连续拖动两支滑杆。星光局部经过行星边缘的假设光路；实体遮挡与波段特征不等价。关闭后再开，恢复 8.6 μm / 40 任意强度。X 返回，织女星原有的独立观测台和本项目其他行星不变。

- **真实织女星：** [NASA / STScI，Hubble 与 Webb 的碎屑盘](https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/)。图像没有显示嵌于盘中的大型行星证据，这不表示可以排除所有行星。游戏里的 Vega b、其轨道、色彩、约 1180°C 的目录设定、云和卫星并非观测。
- **另一颗真实行星：** [NASA / ESA / CSA 的 WASP-17 b JWST MIRI 光谱](https://science.nasa.gov/asset/webb/exoplanet-wasp-17-b-miri-transmission-spectrum/)，以及 [Grant 等 (2023), ApJL, DOI 10.3847/2041-8213/acfc3b](https://doi.org/10.3847/2041-8213/acfc3b)。他们测到约 8.6 μm 的额外不透明度，结合光谱和大气模型解释为石英。没有把 WASP-17 b 的光谱、粒子或铁含量转嫁到 Vega b。
- **本实验：** `1 − exp(−τ)` 是一束光在指定模型路径的遮光率。平滑背景、任意线宽和强度的高斯吸收项只为说明概念；采用真实类比特征的位置，其他数值不是测量或拟合。光路图不是比例图，两纤细曲线不表示温度、粒子粒径或全盘凌星深度，不包括凌星几何、恒星临边变暗和大气反演。界面无需访问网络即可渲染；链接只供自行查阅。
- **运行：** `node tools/celestial-tests/vega-b/check.mjs`；用隔离发布 HTML 核对真实 G 系外 / 系内入轨、按钮和两支滑杆、原生 Escape / 重开复位、关闭返回与 X 返航。组件图仅说明控件；游戏截图另外标明来源。
