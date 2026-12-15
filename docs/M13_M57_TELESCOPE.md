# 望远镜：武仙座球状星团 M13 与环状星云 M57

基线 `c8d942b` 上，M13 和 M57 已有各自的材质。本次只改 `#setupDeepUniverse` 中 `uKind == 2` 和 `uKind == 8` 的片元着色，不改对象编号、朝向、视尺寸、相机、曝光、辉光或目录分级。

- [哈勃观测的 M13](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-13/) 拥有密集但可辨的恒星。原来的两组噪声峰值落在规则格点上。改用三层旋转、错位的冷暖星点，保留明亮的未分辨核心，缩小时按像素覆盖衰减细节。
- [哈勃影像中的 M57](https://science.nasa.gov/image-detail/ring-nebula-full_jpg/) 中央白矮星是小白点，[周围气体中可见丝状结构与气体团块](https://science.nasa.gov/missions/hubble/hubbles-view-of-planetary-nebula-reveals-complex-structure/)。将原来的亮团收窄成点，分开蓝色内腔和外层发光气壳，在壳层上表现细丝与暗结。

画面为程序化示意，不代表真实星位、发射光谱、恒星数量或测光结果。

## 复核

1. `node tools/build-explore.mjs`，打开 `dist/explore/atlas-explore.html?system=arrakis-dune`，舰桥设置 → 深空观测 → M13、M57。分别用 U 切换界面、Esc 退出后重入。隔离 Edge 159、D3D11、1200 × 820，高画质，同步镜头时间步，约 40° 过渡与 15° 稳定视场均实测，未报页面或着色器错误。
2. 数值对照只用原生天球层，不含动态背景与界面。以同一原点相机依次朝向 14 个目标的 `dir`，15° 垂直视场、1200 × 820、像素比 1、ACES、曝光 1、原半分辨率 Bloom 和 OutputPass，导出 `layer-obs-<名称>-15.png`。将基线与候选目录交给 `python tools/check-m13-m57-telescope.py BEFORE AFTER`（NumPy、Pillow）。脚本只读图，不启动浏览器。
3. M13 在 0.16–0.78 倍投影半径内取亮度大于 45 且高于 8 邻点的局部峰。以旧主网格频率 86 计算各轴相位向量平均值的模，越接近 1 越规则。横纵值由 0.6902/0.6870 降至 0.0090/0.0118；峰数由 1,567 变为 3,391，核心亮度中位数由 233 降至 227（满值 255）。
4. M57 中心半峰亮度横宽由 36 降至 4 像素，半峰以上面积由 792 降至 16 像素；椭圆半径 0.435–0.445 的壳层亮度标准差由 3.31 增至 18.73。其余 12 个目标的 15° 天球层 RGBA 逐像素不变。未评测移动端或帧率。
