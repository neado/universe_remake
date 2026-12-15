# 金星近轨 · 云顶

范围是主图谱太阳系金星的近轨主球，包括正常跃迁与真实金星的地表返航。星图远景、接近动画、地表和合成星系不变。

在可见光下金星是淡黄白、低反差的球体，不能把雷达地形直接画成日侧云下清晰可见的山脊。游戏参考紫外观测到的横向 Y 形波纹与纤维状云纹，压低反差用于辨认，颜色并非紫外伪彩。以球面方向采样避免经度接缝，保留原有球体自转；单层不透明材质内合成边缘散射与薄暮。它不是拍摄时刻的还原或实时大气计算，也不模拟特殊仪器的夜侧观测。

- [NASA · 可见光与紫外观测的差异](https://www.nasa.gov/technology/nasa-studies-cubesat-mission-to-solve-venusian-mystery/)
- [NASA / Hubble · 赤道附近的 Y 形云系](https://science.nasa.gov/asset/hubble/venus-cloud-tops/)
- [NASA / Galileo · 经过增强的紫光云纹](https://science.nasa.gov/resource/venus-cloud-patterns-colorized-and-filtered/)

验证：运行 `node tools/check-venus-cloud-orbit.mjs`。同机位比较应使用第一人称入轨初始姿态（俯仰 -0.06，74° 视场），以及受光面、逆光月牙与背光面，ACES 曝光 1.08。对照检查同一场景的地球和火星，不把离屏主球图称作完整浏览器实拍。


第二轮把宽云流与上层细薄云丝按两套相位驱动，同向但差速，纬度也会影响局部速度；近逆光侧另有沿着照明条件衰减的暖色细边。这仍是同一个不透明绘制，不引入第二个云壳或可透视地表。使用观赏速度，不把两套速度当成某高度的实时气象预报。开启减少动效时，只冻结新增风场，相位不跳变，保留游戏原有自转。没有开启独立紫外、红外或天气设定，也没有加雷雨、积云。

- [JAXA / Akatsuki · 低至中层云的赤道急流](https://www.isas.jaxa.jp/en/topics/001076.html)
- [Akatsuki 原始研究 · UVI 与 IR2 不同观测层的风场对照](https://doi.org/10.1038/ngeo3016)

第三轮在金星真正的主图谱近轨与同航次近轨增加「金星观测」选择。默认肉眼保留第二轮；可切换日侧紫外或夜侧近红外，再回肉眼，不移动飞船、不改变航线，不写存档。日侧紫外显示云顶反射对比与 Y 形云系；2.26 μm 近红外显示夜侧较低层大气发出的辐射经云层透窗，亮处云相对薄，暗处相对厚。近红外屏蔽晃眼的日面，日侧紫外不会照亮背光夜面。朝光一侧近红外可能几乎全黑，请在近轨绕到背光侧。两种是假色观测演示，不是元素、温度或高度测量；不显示表面，不确定的闪电没有实现。未使用外部影像，资料只用于观测含义和结构参考。

- [NASA Hubble · 日侧紫外 Y 形云系](https://science.nasa.gov/asset/hubble/venus-cloud-tops/)
- [NASA PDS · Akatsuki IR2 仪器说明](https://pds.nasa.gov/ds-view/pds/viewContext.jsp?identifier=urn%3Ajaxa%3Adarts%3Acontext%3Ainstrument%3Avco.ir2&version=1.3)
- [JAXA IR2 观测档案 · 大气窗口和辐射来源](https://darts.isas.jaxa.jp/missions/akatsuki/ir2_en.html)
- [JAXA IR2 夜侧示例 · 下层辐射与云影](https://akatsuki.isas.jaxa.jp/en/gallery/data/001183.html)

## 掠过云顶时的弧线

贴近云顶并抬头时，原先均匀分布的球面网格只有很少一部分落在视野内，地平线会出现几段平直的折线。现在按实际相机在金星局部坐标系中的位置，把更多顶点分配给朝向相机的球冠。三个波段仍共用原来的 20,224 个三角形和一次不透明绘制。云纹按顶点重排后的球面方向采样，不随视线拖动；没有修改云层颜色、风速或近红外日面遮罩。

复现：主图谱 → 太阳系 → 行星目录 → 金星 → 轨道。第一视角按 U 隐藏界面，按住 Shift + W 前进约 4.2 秒，松开并向上拖动视角，沿云顶掠过。对比时固定视口 1600 × 1040、默认灵敏度、每帧 50 毫秒，前进 84 帧后向上拖 385 像素，检查转向后第 6、12、15、20、32 帧的地平线。专项探针另查自转、跃迁缩放、极近和远距离下的网格重排及三角形预算。
