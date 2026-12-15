# 天卫一与天卫二：平底断谷与暗色坑原

在主图谱进入太阳系，按 `G` 选择天卫一。按 `U` 隐藏界面，观察天王星前方的冰面；向下转视角，再用 `V` 切到追尾视角对照。切回第一视角并恢复界面，按 `G` 选天卫二。同一光照下，天卫一的断谷在交汇处连成平缓的槽底，天卫二则有密集的暗色撞击坑，Wunda 坑内可见一圈不均匀的亮斑。

## 依据与取舍

- [NASA/JPL 旅行者 2 号 PIA01356](https://science.nasa.gov/photojournal/ariels-transecting-valleys/) 的交叉断谷有较平整的填充面。这里先合并各段谷地再塑造两侧坡面，避免在交叉处留下贯穿谷底的假断壁。主谷的跨度参考 [USGS/IAU Kachina Chasmata](https://planetarynames.wr.usgs.gov/Feature/2879) 的 622 km。
- [旅行者 2 号拍摄的天卫二](https://science.nasa.gov/photojournal/umbriel-at-closest-approach/) 表面较暗、坑多，少见亮射纹。[USGS/IAU Wunda](https://planetarynames.wr.usgs.gov/Feature/6587) 的直径是 131 km。[坑底的亮环](https://www.sciencedirect.com/science/article/abs/pii/S0019103516303050) 用局部反照率表示，不把坑缘做成发光光圈，也不假定沉积物的成分或来源。
- 按 [JPL 平均半径](https://ssd.jpl.nasa.gov/sats/phys_par/)（天卫一 578.9 km，天卫二 584.7 km）把跨度换算为角度。断谷取一半跨度对应的切面投影，撞击坑取中心到坑缘的弦长。朝向、邻近地形、坡度与颜色为构图和辨识度作了程序化处理，不是实测地形图。

## 范围与复核

两者原先都用通用卫星的低频起伏，近轨还会随地表种子切换厚大气壳。只在太阳系天王星这两颗卫星的直接近轨使用新地形，保留单个不透明球体、10,384 个三角形、原有光源、自转与碰撞半径。星图、母星旁的伴星、地表、进近和同名程序天体不变。

运行 `node tools/check-ariel-umbriel-natural-stage.mjs` 检查身份与误匹配、种子隔离、地标投影、光照、预热失效和释放。另跑天卫五、土卫四、土卫三、海卫一及近轨通用检查。以上检查不能替代实际跃迁、切换视角和离场的画面验证。
