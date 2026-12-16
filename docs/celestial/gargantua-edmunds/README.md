# 埃德蒙兹暖岩星 · 荒漠昼夜热扫描

`gargantua-edmunds` 是卡冈图雅系统里有独立薄气层和风沙地貌的**虚构**目标，仅有 Atlas `atlas-orbit:gargantua-edmunds` 入口。Aurelia（`edmunds-i`）是另一个虚构卫星，不能并入验收。Explore 的奇观星域不含此条目。本功能不改轨道、沙漠生物与着陆场景、目录给定温度或薄气层材质。

## 可操作的荒漠调查

先打开同地对照：左固定在模拟 15:00，右可换到黎明前或入夜，再点同一个沙丘或裸岩位置。波形曲线是同一套模型的沙和岩；小时滑块推进的是教学模拟，随时可切换地貌、固定温标热像和热惯量底图。坡脚可以用预设取样，也可以点图取自由样点。附加尘盖使表面的**有效热惯量**降低，让原来夜里较暖的裸岩信号变弱；它不是涂层厚度或年代估计。

在简单一维半空间以正弦热流驱动、对 286 K 附近的辐射损失线性化时，复合阻抗是 `4 ε σ T̄³ + (1+i) I √(ω/2)`。这里设 ε=0.95、理想周期 24 小时、峰值驱动 151 W/m²，细尘／裸岩示意范围约 115–1,530 J m⁻² K⁻¹ s⁻½。增加 `I` 会降低振幅并延后峰值。程序对七彩热像使用同一 257–317 K 色标；夜晚相对更亮的地块不由此证明是某种岩石。时间、坐标、绝对温度、坡度、尘盖、太阳方向、气氛和地貌均不代表测量；不模拟黑洞时钟、辐射环境、大气传热、发射率空间变化或尘层传导。

## 真实科学对照

[Mars Odyssey THEMIS 地表热物理研究](https://doi.org/10.1029/2020JE006713) 用昼夜测温和热模型分析不同粒度、固结程度与薄尘覆盖对有效热惯量的影响。[NASA Odyssey 仪器](https://science.nasa.gov/mission/odyssey/science-instruments/) 区分可见与热红外用途。[NASA/JPL PIA06446](https://www.jpl.nasa.gov/images/pia06446-noctus-labyrinthus-by-day-and-night/) 是同一火星峡谷的白天和夜间热红外图（官方标题拼作 “Noctus Labyrinthus”），为未完全做辐射和几何校准的初步发布品，不是定量温差图，也不是埃德蒙兹。

实拍署名 **NASA/JPL/Arizona State University**，保留 [JPL 用图政策](https://www.jpl.nasa.gov/jpl-image-use-policy/) 和原图链接，不暗示背书。[原 JPEG](https://d2pn8kiwq2w21t.cloudfront.net/original_images/jpegPIA06446.jpg) 1000×1650，SHA-256 `baf336628be38e26e363e21b87001fae2f8eb7a1113311dfe263f86c113949a9`；昼、夜取相同的纵向范围 y=28–788，横幅 x=118–449、566–897，排成 710×760（SHA `68f92db712337b36313c51eb8a6a261817f2e4aaca44e7666730e644035ccb9f`），未重上色或校准。

## Atlas 接线和检查

- 在 `src/main.js` 导入 `syncEdmundsThermalObservation`，路径 `./celestial-observers/gargantua-edmunds/index.js`。
- 和现有原生近轨仪器一同同步：`syncEdmundsThermalObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);`
- `node tools/celestial-tests/gargantua-edmunds/check.mjs` 验证身份、热滞后与亮暗反转、尘盖、真实资料文件摘要。
- `node src/scene/edmunds-landing.probe.mjs` 是既有的着陆、薄大气和天气测试，不代表实机着陆过程跑过。
- 浏览器接近、换时刻、取样、实拍出处、退出和证据的来源在目标级报告里独立记录。窄屏模拟不替代手机测试。
