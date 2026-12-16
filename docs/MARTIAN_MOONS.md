# 火星双卫星：辨别坡向和材质

只在太阳系火星的两颗卫星**直接近轨**启用。原先已有三轴外形、火卫一的斯蒂克尼坑凹陷与接缝修复、火卫二的稳定径向微地形。本次沿用顶点、法线、索引和光向，替换近轨通用表面，不为星图、接近阶段、母星旁的伴飞小球或同名程序天体增加细节开销。

## 看什么

- **火卫一**：进入时先看斯蒂克尼大坑中的小坑 Limtoc，向下看坑壁的滑移条纹；坑外是断续、走向不同的沟槽。切换「左照」「右照」，凹陷的明暗会翻转；换到「反照率」，坑缘较浅、偏灰的区域仍然可见。依据 [NASA / MRO HiRISE](https://science.nasa.gov/resource/mars-moon-phobos/) 与 [ESA / Mars Express](https://www.esa.int/nl/articles/about-us/directorates/science/mars-express/mars-express-acquires-sharpest-images-of-martian-moon-phobos)。[沟槽成因](https://science.nasa.gov/resource/stickney-crater-phobos/)不作定论。
- **火卫二**：Voltaire 在入场画面偏左，轮廓宽缓，右侧较小的是 Swift。比较尘土覆盖下的圆钝坑缘与相对较亮的高处，不套用火卫一的成组沟槽。依据 [NASA / MRO HiRISE](https://science.nasa.gov/resource/martian-moon-deimos-in-high-resolution/) 与 [NASA 火卫二概览](https://science.nasa.gov/mars/moons/deimos/)。

「日照」是默认场景光。「左照」「右照」用相反方向的低角度光照显示模型坡度；「反照率」只显示模型材质并保留边缘衰减。这些是**程序重建的对照视图**，不是探测器波段、实测反射率或高程数据。HiRISE 增强色里的相对色差只用于指导明暗和偏红程度；沟槽位置、尘层厚薄、次级撞击与坑深是示意，不据此推断撞击年代或物质成分。

## 尺度与取向

IAU / USGS 名录采用西经；在单位球上保留每对坑心的夹角，再整体旋入展示姿态，不声称经纬网或自转极已配准。

| 名称 | 纬度 | 西经 | 直径 |
| --- | ---: | ---: | ---: |
| [Stickney](https://planetarynames.wr.usgs.gov/Feature/5707) | 1° | 49° | 9 km |
| [Limtoc](https://planetarynames.wr.usgs.gov/Feature/14262) | −11° | 54° | 2 km |
| [Voltaire](https://planetarynames.wr.usgs.gov/Feature/6431) | 22° | 3.5° | 1.9 km |
| [Swift](https://planetarynames.wr.usgs.gov/Feature/5789) | 12.5° | 358.2° | 1 km |

Stickney 保留原网格夸张尺度，不二次挖坑。另三坑按 [JPL 平均半径](https://ssd.jpl.nasa.gov/sats/phys_par/)（火卫一 11.08 km、火卫二 6.2 km）估算，单位球的坑心至坑缘弦长为 `2 sin(直径 / (4 × 平均半径))`。三轴拉伸与轮廓扰动会改变投影尺寸。

## 回归

```sh
node tools/check-martian-moons.mjs
node tools/check-phobos-normal-seams.mjs
node tools/check-deimos-relief.mjs
```

首项从真实近轨入口创建场景，检查四个坑心的角距、入场可见性和受光、原网格一致性、近轨范围、对照模式默认值与资源释放。另两项覆盖法线接缝及切线基的稳定性。人工复核时切换四种视图，再按 U 隐藏界面检查坑口、轮廓和昼夜线。
