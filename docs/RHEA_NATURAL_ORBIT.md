# 土卫五近轨：撞击平原与 Inktomi 亮射纹

在主图谱进入太阳系，按 `G` 选“土卫五”，按 `U` 隐藏仪表。朝土星环方向的地平线应只有一条冰面边缘。近处的新鲜撞击坑有明显的坑沿、下陷的坑底和中央峰；浅亮的溅射物盖过周边旧坑，向外断续变淡。切换 `V` 或再次进入，射纹应随冰面转动。与土卫四对照，主要区别是密集的撞击坑和放射状亮斑，而非成组的线状冰崖。

## 参照与边界

- [NASA 土卫五概况](https://science.nasa.gov/saturn/moons/rhea/) 记录了土卫五比土卫四、土卫三更密集的撞击坑，以及极稀薄的外逸层。因此不绘制通用的厚散射壳。这里只处理外观，不更改大气数据或着陆条件。
- [IAU / USGS 的 Inktomi 条目](https://planetarynames.wr.usgs.gov/Feature/14671) 给出的坑径为 47.2 千米。按 [Cassini PIA08402](https://www.jpl.nasa.gov/images/pia08402-rheas-pop-up-crater/) 的土卫五直径 1,528 千米换算坑沿在球面上的角距离。参照 [PIA09841](https://www.jpl.nasa.gov/images/pia09841-the-rays-of-rhea/) 用反照率差表现溅射物，不增加发光线或悬浮贴片。
- 只对主图谱太阳系土星的土卫五直接近轨生效。地标朝向、起伏、其他坑位、色调和射纹分布均为程序示意，并非实测经纬度、高程或航天器原片。保留原球体半径、自转、光源及 10,384 个三角形；不改土卫四、土星环、进近或地表。

## 验证

运行 `node tools/check-rhea-natural-stage.mjs` 与 `node tools/check-dione-natural-stage.mjs`，分别检查目标身份、地标可见性、邻星隔离、预热与资源释放。结构检查不替代实机验证：用相同视角、时序和分辨率分别比较土卫五、土卫四，返回星图后再次跃迁到土卫五。
