# 望远镜：三角座 M33 与仙女座 M31

基线 `ba374b2` 里，两者都走 `scope-0`。关掉标签后只有尺寸和背景不同：M33 也呈暖白、细长、核球明亮的椭圆。现在只把 `obs-m33` 拆为 `scope-11`，用较宽的星盘、断续的蓝色旋臂、暗尘和离心的粉红电离氢区区分。星团按像素尺度过滤；没有外部纹理或逐帧随机数。M31、天球位置、视尺寸、相机和操作逻辑不变。

## 依据与边界

[ESA/Hubble](https://esahubble.org/news/heic1901/) 指出 M33 没有明亮核球，拥有活跃的恒星形成区；[NASA/Hubble](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-33/) 展示了旋臂上的 NGC 604。[Corbelli 与 Burkert 2024，第 5 页](https://www.aanda.org/articles/aa/pdf/2024/05/aa48910-23.pdf#page=5) 的盘模型为 M33 取 54° 倾角，这里仅用于压缩短轴。图案、旋向、画面方位、配色和亮斑位置是示意，不是测光图或实测天球坐标。主图谱本星系群的观测数据不在改动范围内。

## 复核

- 在仓库根目录运行 `node tools/check-m33-telescope.mjs` 检查目录分离与材质接口。该命令不启动 WebGL。
- 运行 `node tools/build-explore.mjs`，打开 `dist/explore/atlas-explore.html?system=arrakis-dune`。舰桥设置 → 深空观测 → 选择 M31 或 M33，按 U 隐藏标牌，再按 U 恢复，Esc 退出并重入 M33。
- 在独立无头 Edge 159 中按上述路径实测，1200 × 820，系统视角、电影画质。前后用相同的相机时间步；取镜头过渡帧（M31 为 39.95°，M33 为 39.97°）和稳定帧（均为 15.01°）。两档均可辨识；重入后仍选中 M33，退出后目标清空。
- 另取原生 `#setupDeepUniverse` 天球层，在相同渲染条件下（ACES、曝光 1、半分辨率 Bloom、OutputPass）精确对照 40° 和 15°。按各自视尺寸取 88 × 88 网格，统计单位圆内同位置的屏幕亮度相关性；M31 与 M33 从 0.998 / 1.000 降到 0.551 / 0.545。它只量化形状和明暗分布是否雷同，不是科学准确度评分。
- 在其余 13 个目标的 15° 天球层对照中，12 个全画幅 RGBA 逐像素不变，M31 的 40° 帧也相同。斯蒂芬五重星系同框右上角能看到改动后的 M33，**全幅并不相同**：五重星系自身投影圆内（半径约 262 像素）各通道最大差值为 1/255，差值更大的像素均在 M33 投影范围内。未验收移动端或帧率。
