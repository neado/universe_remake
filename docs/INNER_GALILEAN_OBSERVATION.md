# 木卫一、木卫二：热源、地形与色带对照

从太阳系（数字键 2）按 G 选择木卫一或木卫二。在原有近轨日照基础上，可以反转低角度光照，分辨模型坡向；再切换「反照率」，查看没有昼夜阴影的模型材质。窄屏若不显示观测条，先收起任务卡片。主星背景、近轨路线、默认日照和其他位置看到的小卫星不受影响。

## 木卫一：红色沉积不等于高温

「热源」把两个地标转到当前近轨入场机位较容易辨认的一面：橙圈定位 Pele，金圈定位 Pillan。圆圈是读图标记，不是温度等值线，范围也远大于模型里真正的热光源。退出热源模式或离开近轨，会恢复选中时的卫星姿态与可见羽流。保持正常日照时可寻找红褐沉积环、深色流场和逆光羽流，比较它们与热点的位置。

- [Galileo：Pele 的热光](https://science.nasa.gov/photojournal/peles-glow/)与[近观 Pele](https://science.nasa.gov/photojournal/ios-pele-glowing-in-the-dark/)为热点与红环的区别提供依据；发亮点不代表红环整体发热。
- [Galileo：Pillan 喷发后改变的半球](https://science.nasa.gov/resource/ios-pele-hemisphere-after-pillan-changes/)与 [JPL / Voyager 伞状羽流](https://www.jpl.nasa.gov/images/pia00323-eruption-of-pele/)支持既有深色沉积和羽流形态。
- 热源颜色、亮度、轮廓和着色圆圈均为程序重建，不是热红外测温、活动预报或同时刻成像。区域尺度与地标已由原 [木卫一近轨说明](IO_NATURAL_STAGE.md)约束，这一轮不重新改变它们。

## 木卫二：不要把阴影当成色带

保留暗色长线、成对的小脊和斑驳的混沌地形。左照与右照交换后，坡向造成的阴影翻转；而「反照率」仍能看见模型本身的色差。线位、深度、碎块、着色与尺度是程序示意，不是配准地图。不能仅凭棕色推定盐、成分或地下液态水。

- [NASA / Galileo：木卫二多种地表](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/landscapes-and-features-of-europa/)。
- [Galileo：Conamara 混沌地形高分辨率观测](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/chaotic-terrain-on-europa-in-very-high-resolution/)与[极到极的线状构造拼图](https://science.nasa.gov/science-research/pole-to-pole-view-of-europa/)。

`node tools/check-inner-galilean-observation.mjs` 检查两颗卫星的真实近轨构造、作用范围、面板、日照与热源复位；`node tools/check-io-natural-stage.mjs` 验证原有足迹与羽流几何。
