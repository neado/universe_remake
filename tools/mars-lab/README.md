# 火星地貌对照室

在项目根目录执行以下命令，生成两份可离线打开的 HTML。需要 Node、项目中的 esbuild 和 Three.js。运行端需要支持 WebGL 2、4096 宽纹理和 DecompressionStream 的现代浏览器。输出与缓存使用独立目录，不改展厅和飞行入口。

```powershell
node tools/mars-lab/build.mjs D:/SolarAtlasLogs/mars-preview/Mars-Pure.html --pure --cache=D:/SolarAtlasLogs/mars-preview/cache
node tools/mars-lab/build.mjs D:/SolarAtlasLogs/mars-preview/Mars-Lab.html --cache=D:/SolarAtlasLogs/mars-preview/cache
```

## 怎么比较

- 桌面打开「三联」。三个视图使用同一相机、转角、光向与曝光。A 保留 [游戏原版](../../src/scene/mars-showcase.js) 的合成材质和独立大气。A 编译期间 B、C 可先操作。窄屏默认单独显示 B，三联纵向排列，右侧留出触屏滚动区。
- B 默认使用程序地形和 Viking 校色。切换「纯程序」可查看合成地形和合成颜色。单独打开 Mars-Pure.html 可直接看同一模型，包内只有程序数据，无 Viking、MOLA 或 HiRISE 观测图。地标位置、区域色彩和轮廓参考火星资料及对照画面，以固定参数和种子生成，无法查询真实海拔。
- C 用 Viking 色图与 MOLA 高程。两者沿东经 0° 向东排列，北向上。C 用高程位移和局部坡度重建光照，增强了坡度明暗。读数为中心经纬度落入的原始网格值，图层显示随光照变化。无光照色图仍经过显示色调映射。Viking 拼图含原有光影，不作为绝对反射率使用。
- 点「MRO 近景」比较纯程序撞击与 HiRISE。撞击位置取产品中心附近，球面上的**模拟半径约 54 km**，为全球视图的形态实验刻意放大。实拍中央为增强色，两侧为灰度影像，两边可分别拖动及缩放。照片是局部参考，程序没有从照片反推 DEM。视图中的经纬度和倍率指向 B。
- 在 B 切换「亮色 / 暗色」和模拟强度，观察近场喷出物毯、按方向聚束的断续细纹、远处碎斑和次生坑。程序将沉积、坑壁坡度及次生坑锚定在球面局部坐标上，按像素覆盖范围衰减高频结构。距主坑较远处还会显示独立于撞击的弯曲脊线。模拟坑的高度、坡度和颜色分开处理，不应用来推算真实地质参数。
- 选「MOLA + Viking」，把强度降为零，B 应与同步 C 一致。滑动对照可检查地标和盘缘错位。R 复位当前布局，导图输出当前画幅 PNG。

## 程序地貌

[terrain.mjs](terrain.mjs) 不读取文件或网络。以 0x4d415253 为种子，在 4096×2048 的经纬网格上按球面坐标生成连续噪声，区分高原、低地、火山裙和古老坑区，写入高度和漫反射明度。经度横向环绕，极点收敛到单值。程序使用手写的大型地标位置和断层折线，地貌起伏与颜色由同一套模型控制。具体的沟槽、喷出物和约 4.8 万个背景坑为合成结构。

- [ESA 奥林帕斯山断崖](https://www.esa.int/Science_Exploration/Space_Science/Mars_Express/Escarpment_and_landslides_of_Olympus_Mons)用于设计盾状坡面、山脚崩塌带和不对称熔岩裙。
- [NASA 水手谷地貌](https://science.nasa.gov/photojournal/valles-marineris-landforms/)用于设计断层控制的分段主谷、支沟、阶地和谷壁。主谷与相交支沟取较深的剖面，保留中间高地。
- [NASA 北极冰盖](https://science.nasa.gov/resource/northern-ice-cap-of-mars/)用于设计暗色螺旋槽与破碎冰缘。着色时按球面像素覆盖范围选择纹理细节，避免高纬度经线聚集造成过度模糊。

[bake.mjs](bake.mjs) 用 4 米量化高度、8 位明度，按行进顺序差分后分三个字节平面压缩。可选缓存以生成器和打包代码的哈希为键，复用前检查压缩文件哈希。所有地形在构建阶段计算，页面打开后解压一次。大尺度形状进入顶点位移，片元根据同一高度场计算法线和掠光阴影，小于网格的细节另行推演。生成数据与实测网格各自独立。

## 数据与复验

[来源与 SHA-256](../../assets/gallery-mars/sources.json) 记录 8 幅 Viking 原始分幅、MOLA 标签和数据、HiRISE JPEG、3 项运行资产。资源准备只在核对原始数据或恢复缺失文件时使用。脚本按哈希复用本地缓存并将下载进度写到原始数据目录。执行 prepare 前保留项目中已有的 Viking 4096 全球拼图，脚本会重建共享的高程、图片副本与清单。

```powershell
node tools/mars-lab/download-assets.mjs D:/SolarAtlasLogs/mars-preview/raw
node tools/mars-lab/prepare.mjs D:/SolarAtlasLogs/mars-preview/raw
```

- [NASA Viking Orbiter / ASU MDIM](https://www.mars.asu.edu/data/mdim_color/) 的八张 5760×5760 彩色分幅，南北两排分别按 045、135、225、315 的顺序沿经度拼接。项目使用 4096×2048 的全球图。复核时对南北两排分别抽样匹配四个经度区间，检查经度错位与顺序。
- [NASA PDS MGS MOLA MEGDR](https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/megt90n000eb.lbl) 为相对火星等位面的米制高程，大端有符号 16 位整数，每度 16 个样点。prepare 对全部 16,588,800 点作压缩往返校验。在 GPU 上使用高低字节线性插值。若设备上限为 4096，则先用 2×2 格网求均值，读数仍使用完整数据。
- [MRO HiRISE ESP_018352_1805](https://www.uahirise.org/ESP_018352_1805) 于 2010-06-26 拍摄，图幅中心 0.512°N、163.138°E。使用原始 Merged RGB 浏览图，署名 NASA/JPL-Caltech/UArizona。

本地验收以隔离的无头 Edge 打开单文件，核对 file URL、标题和 DOM，禁用外网。脚本优先查找本地 Playwright，可用 PLAYWRIGHT_PATH 指定模块目录。像素测量需 NumPy 和 Pillow。

```powershell
node tools/mars-lab/verify-pair.mjs D:/SolarAtlasLogs/mars-preview/Mars-Pure.html D:/SolarAtlasLogs/mars-preview/Mars-Lab.html
node tools/mars-lab/test.cjs D:/SolarAtlasLogs/mars-preview/Mars-Pure.html D:/SolarAtlasLogs/mars-preview/solo --pure
node tools/mars-lab/test.cjs D:/SolarAtlasLogs/mars-preview/Mars-Lab.html D:/SolarAtlasLogs/mars-preview/proof
python tools/mars-lab/measure.py D:/SolarAtlasLogs/mars-preview/proof D:/SolarAtlasLogs/mars-preview/solo
python tools/mars-lab/compare-pure.py D:/SolarAtlasLogs/mars-preview/proof D:/SolarAtlasLogs/drift-traveller-01a2b1e6/mars-lab/proof
```

verify-pair.mjs 重新生成程序地形，逐点验证解压后的高度和明度，并比对成品中的数据清单。result.json 记录模块启动、绘制提交、实际视图切换、三联就绪、动画帧间隔和每张图的状态。measure.py 在 1500×940 三联截图内取各自中心半径 220 像素圆盘，计算 RGB 平均绝对差，单位为 8 位色阶。单视图额外比较纯程序独立页和实验 B 中心半径 300 像素区域。compare-pure.py 只用纯程序三联截图，第二个参数可省略，若指定旧目录只比较同名截图。色差、低频亮度相关性和多尺度细节能量描述外观，不能证明恢复了真实地形。另测亮暗喷出物、零强度、复位、导出、鼠标旋转、自转、触控拖动与缩放。
