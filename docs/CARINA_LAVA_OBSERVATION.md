# 船底座 b：热边和冷壳

Atlas `carina-b` 和 Explore `car-lava` 是一个**虚构**目标。原来的暗岩壳、裂谷、确定性共用球面材质、两套着陆场景与飞掠保留。目录的温度和任务气象是游戏参数，不改写为天文实测。两入口的着陆场景仍由各自程序预设决定，仪器不跨越这条世界设定边界。

## 游戏扫描

同一块虚构局部塌陷湖用程序固定地形表现，包括斜照坡壁、冷却裂片及较热湖缘。玩家切换地形、3.5 µm、4.8 µm，扫动虚线、比较相同位置的粗／细像元和不同模拟冷却阶段。阶段没有映射成天数或重复周期；这不是模拟整颗星的大气或热预算，不由虚构的行星参数推断大气尘光、硅酸盐凝结、压力、潮汐锁定或供热机制。

- 在两个中心波长按普朗克黑体辐亮度取样，各自除以相同波长 1,450 K 黑体的值。没有真实仪器的带通积分、发射率变化、日照反射、噪声、大气传播或表面温度反演。颜色是显示映射，两个波长有不同的图例配色，定量只读画面下方归一化剖面；1,450 K 是归一化参考，不是天体平均温度。
- 正演温度是人为选定的局部热湖模型。粗档对 18×18 模型样点做**辐亮度**平均，而不是平均温度；因此窄热缘在同一像元内混入大量冷壳会变暗。这些不是实际公里/像元值，真正观测也受点扩散函数、几何和曝光影响。

## 独立真实对照

[Mura et al. 2024，Fig. 5 B/C](https://doi.org/10.1038/s43247-024-01486-5) 记录的是木卫一的 **Chors Patera**。两幅为 Juno/JIRAM 的 M 波段辐亮度（4.5–5.0 µm），B 为 2023-05-16、约 10 km/像元，C 为 2023-10-15、约 3 km/像元。日期与视角也不同，不是只控制模拟像元一步。以图中低亮度的湖心和窄亮边为对照，不把论文的热湖物理解释或 [木卫一的潮汐供热](https://science.nasa.gov/jupiter/jupiter-moons/io/facts/) 套到虚构行星。[NASA Photojournal PIA26371](https://science.nasa.gov/photojournal/juno-captures-lava-lake-chors-patera-on-io/) 是另一个官方展示；[de Kleer et al. 2017](https://doi.org/10.1038/nature22339) 是独立的 Loki Patera 重铺研究，不是 Chors 拍摄或模型年代。

图像署名 **Mura et al. (2024), Fig. 5 B/C · Juno/JIRAM (NASA/ASI)**；[作者论文 PDF](https://orbi.uliege.be/bitstream/2268/338793/1/s43247-024-01486-5.pdf) 第 4 页 Fig. 5 无额外版权例外，第 6 页声明 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)；Crossref 的 version-of-record 记录一致。以 [出版社 Fig. 5 源 PNG](https://media.springernature.com/full/springer-static/image/art%3A10.1038%2Fs43247-024-01486-5/MediaObjects/43247_2024_1486_Fig5_HTML.png) 裁掉 A（可见光面板），保留 B/C 与原始辐亮度色标；将 (591,0,1750,747) 裁片等比缩为 950×612 并重压为 JPEG。未重上色、未补画。原图 SHA-256 `402dc0b4988ea11151a38277450db4c6b1c5daa7eac024e40d42d90a0dbdb0e9`；离线 JPEG SHA-256 `fd8b46b9cc502782c8636aa860bc8983ae1bc0922379fbb25197b9153d7cfb63`。

## 验证入口

- `node tools/check-carina-lava-observation.mjs`：精确 ID、普朗克归一化、降温、未解析像元混合、图片摘要、既有位置和目录。
- `node src/scene/carina-b-landing.probe.mjs`：原来的 Atlas / Explore 共用熔岩地表与各自的近地、落地规则。
- 独立渲染证据与真实两入口的浏览器验证须使用对应的离线构建和源版本，组件截图不是飞行场景实录。
