# 天卫三与天卫四：断谷切坑和暗底亮峰

在主图谱进入太阳系，按 `G` 选天卫三，抵达后按 `U` 隐藏界面。观察天王星前方被断谷切开的旧坑。用 `V` 切换追尾再切回第一视角，向下转视角观察两侧坡面。恢复界面后用 `G` 选天卫四，观察较暗的坑底和中央亮峰。按 `X` 返回。

## 造型依据

- 天卫三：[旅行者 2 号 PIA00039](https://www.jpl.nasa.gov/images/pia00039-titania-highest-resolution-voyager-picture/) 显示断谷切过旧坑，朝阳坡面较亮。[NASA 的图像说明](https://science.nasa.gov/image-article/apod-2000-september-30-titanias-trenches/) 标出了 Belmont Chasma 与 Ursula 坑。采用 [USGS/IAU 现行 Ursula 直径 135 km](https://planetarynames.wr.usgs.gov/Feature/6245)，不把早期图注的粗略估算用作精确坑径。先计算老坑起伏，再让较新的断谷错断坑沿。
- 天卫四：[旅行者 2 号 PIA00034](https://www.jpl.nasa.gov/images/pia00034-oberon-at-voyager-closest-approach/) 显示坑底部分较暗、中央峰明亮，邻近的若干撞击坑有亮色射纹。参考 [Hamlet 坑的形态](https://science.nasa.gov/image-article/apod-1999-february-27-hamlet-of-oberon/)及 [USGS/IAU 直径 206 km](https://planetarynames.wr.usgs.gov/Feature/2340)。亮色来自反照率和受光，不假定暗色物质的成分或成因。
- 依 [JPL 平均半径](https://ssd.jpl.nasa.gov/sats/phys_par/sep.html)（天卫三 788.9 km、天卫四 761.4 km）把坑径换成单位球面上中心到坑沿的弦长 `2 sin(D / 4R)`。朝向、起伏、断谷宽度、射纹分布和明暗都是便于辨认的程序示意，不是实测地形、经纬度或颜色复原。

## 范围与复查

原先两者使用同一低频灰色起伏，边缘会出现随地表种子变化的厚壳。只在这两颗太阳系天王星卫星的直接近轨替换材质，沿用现有真实卫星身份检查、单个不透明球体（10,384 个三角形）、光源、自转和碰撞半径。星图、母星、进近、地表及同名程序天体不变。

运行 `node tools/check-titania-oberon-natural-stage.mjs`，核对跃迁列表和选中入口、误匹配、跨种子稳定性、宽窄屏地标投影、预热缓存隔离和资源释放。另跑天卫一/二、天卫五、海卫八、近轨通用检查；画面需按上面的真实入口另行复核。
