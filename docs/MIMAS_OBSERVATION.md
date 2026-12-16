# 土卫一近轨 · 赫歇尔撞击坑

太阳系星图按 2 后按 G，选 **土卫一**。原有路线、母星与土星环背景、卫星自转、抵达姿态和昼夜光向不变。只在太阳系土卫一的直接近轨中增加程序化坑壁、中央峰与周边小坑；星图、下降和土星旁的小伴飞卫星保持原版。没有更换球体，也未加第二层网格。

- **日照**：看坑缘围住的宽阔坑底和坑中的中央峰。
- **左照／右照**：用同机位反向低角度光突出模型坡向。中央峰和内坑壁各自朝向光的部位会互换亮暗。这不是由 Cassini 照片反演的实测高程或阴影。
- **反照率**：只看模型底色，不把照得亮的坡面误认为材质更亮。此面板不提供成分或定标后的反射率。

## 资料与构图

- [NASA/JPL/SSI：Cassini，Herschel: Dead-On](https://science.nasa.gov/photojournal/herschel-dead-on/)。图中大坑横跨约 130 千米，有显著中央峰。成像的太阳相位角约 84°，坑几乎在昼夜线，适合看形状。
- [NASA/JPL/SSI：2016 年 Mimas’ Mountain](https://science.nasa.gov/photojournal/mimas-mountain/)。低角度阴影显示高坑壁和中央峰；该页近似直径为 139 千米，取 135 千米作模型名义尺度，而不是宣称精确直径。[NASA Mimas 概览](https://science.nasa.gov/saturn/moons/mimas/)的约 5 千米坑壁与 6 千米中央峰，只用作相对起伏提示。
- 采用 [JPL 平均半径 198.20 千米](https://ssd.jpl.nasa.gov/sats/phys_par/)，将直径换为单位球坑心至坑缘的弦长 `2 sin(直径 / (4 × 平均半径))`。实际游戏效果用材质坡向显示，不代表凹坑挤压了轮廓、真实阴影测高或姿态坐标配准。抵达机位是展示姿态，坡形、周围小坑、峰体尺寸和纹理均为程序示意。

`node tools/check-mimas-observation.mjs` 验证原姿态及光向、近轨对照和回归范围。已有 `node tools/check-mimas-arrival.mjs` 核对横屏、竖屏、第一视角与追尾镜头入场及自转。
