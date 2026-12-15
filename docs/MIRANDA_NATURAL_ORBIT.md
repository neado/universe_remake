# 天卫五近轨：冰壳上的折纹和断崖

在太阳系按 `G` 选择“天卫五”。抵达后，天王星前方的冰壳上有一组明暗交错、转折成角的沟脊（Inverness Corona）；向下转动视角，另一侧能看到一段有端点、带坡脚碎冰的断崖（Verona Rupes）。用 `U` 收起界面，`V` 切到追尾再切回，可对照地貌是否始终贴在同一片冰壳上。

## 哪些来自观测

- [NASA/JPL 旅行者 2 号南极拼图 PIA01490](https://www.jpl.nasa.gov/images/pia01490-south-polar-view-of-miranda/)显示了两类相邻地形：密布撞击坑的古老起伏平原，以及有明暗条带、断崖和折纹的较年轻区域。这里分别用风化坑群和起伏沟脊表现它们。
- [JPL 卫星参数表](https://ssd.jpl.nasa.gov/sats/phys_par/)给出天卫五平均半径 235.8 km。[USGS/IAU 冕状地形表](https://planetarynames.wr.usgs.gov/SearchResults?Feature+Type=8_Corona%2C+coronae&Target=98_Miranda)和 [Verona Rupes 条目](https://planetarynames.wr.usgs.gov/Feature/6359)分别给出 234 km（南纬 66.9°、东经 325.7°）与 116 km（南纬 18.3°、东经 347.8°）。两者是地貌跨度，**不是断崖高度**。以跨度近似弧长，用 `sin(跨度 / (2 × 平均半径))` 估计局部切向半宽，并保留两中心的球面夹角。
- 朝向为入场构图调整，条带轮廓、走向、坡度、撞击坑位置和色彩均为程序演绎。不是实测高程图、绝对坐标配准或航天器照片贴图。

## 范围与复核

沿用太阳系直接近轨的冰卫星判定。仅天王星的天卫五使用这个不透明球体，保留 10,384 个三角形，按原光源和自转更新明暗；用片元法线表现凹凸，不移动碰撞面。近轨不再加通用大气壳和脱离球面的重复亮弧。天王星旁的远景伴星、星图、进近、地面、同名程序天体不切换材质。

`node tools/check-miranda-natural-stage.mjs` 核对本体身份、投影和光照、两地貌间距、重复附加保护、远景、预热失效及释放。另跑 `check-tethys-natural-stage.mjs`、`check-triton-natural-stage.mjs`、`check-ice-giants-and-moons.mjs` 和 `check-grand-orbit.mjs`。需另走真实浏览器入口、下看、切换视角、跳转天卫一再返回，不能用结构检查代替画面验收。
