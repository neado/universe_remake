# 金星近轨 · 云顶

范围是主图谱太阳系金星的近轨主球，包括正常跃迁与真实金星的地表返航。星图远景、接近动画、地表和合成星系不变。

在可见光下金星是淡黄白、低反差的球体，不能把雷达地形直接画成日侧云下清晰可见的山脊。游戏参考紫外观测到的横向 Y 形波纹与纤维状云纹，压低反差用于辨认，颜色并非紫外伪彩。以球面方向采样避免经度接缝，使用原有行星运动时间；单层不透明材质内合成边缘散射与薄暮。它不是拍摄时刻的还原或实时大气计算，也不模拟特殊仪器的夜侧观测。

- [NASA · 可见光与紫外观测的差异](https://www.nasa.gov/technology/nasa-studies-cubesat-mission-to-solve-venusian-mystery/)
- [NASA / Hubble · 赤道附近的 Y 形云系](https://science.nasa.gov/asset/hubble/venus-cloud-tops/)
- [NASA / Galileo · 经过增强的紫光云纹](https://science.nasa.gov/resource/venus-cloud-patterns-colorized-and-filtered/)

验证：运行 `node tools/check-venus-cloud-orbit.mjs`。同机位比较应使用第一人称入轨初始姿态（俯仰 -0.06，74° 视场），以及受光面、逆光月牙与背光面，ACES 曝光 1.08。对照检查同一场景的地球和火星，不把离屏主球图称作完整浏览器实拍。
