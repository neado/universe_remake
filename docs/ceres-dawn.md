# 谷神星 · 奥卡托撞击坑

**入口**：主图谱 → 太阳系 → 目录「谷神星 Ceres」→ 近轨观测。搜索「谷神星」或「Ceres」和系内跃迁也能进入。默认第一视角抵达时，坑在画面中部略偏右。这个新目标只开放近轨观察；谷神星有固体表面，本次未实现着陆。原有八行星常量和各星系程序生成清单不变。

**测到了什么**：奥卡托坑壁、阶地、坑底和中央丘的局部起伏，来自德国宇航中心 DLR 处理的黎明号 FC2 低轨立体测量。中央亮区约 15 km 尺度，中央丘底宽约 3 km、高约 340 m，东边的维纳利亚亮斑较零碎。强光来自盐沉积物反射；没有给它发光、液态湖泊或大气。中央丘已经在高程块内，不再额外叠加一个山包。

**模拟了什么**：盐斑的地理位置由 IAU 地名坐标确定，轮廓、强弱、全局暗色表土、外围陨坑和细纹为程序重建。局部位移按相对真实半径处理，片元坡度轻微增强，投影只做有限距离近似。颜色为可见光观感示意，不是标定反照率、探测器原图或红外假彩。天体初相、镜头、光照与旋转服务于图谱展示，不是实时星历；公转要素参考 [JPL SBDB 解 48](https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=1) 的约值。昼夜的差别来自实际渲染光向。

## 数据、许可与再生成

- DLR (German Aerospace Center), Dawn Framing Camera 2, DAWN-A-FC2-5-CERESLAMODTMSPG-V1.0. [NASA 数据集页](https://data.nasa.gov/dataset/dawn-fc2-derived-ceres-lamo-dtm-spg-v1-0) 的许可字段为 public domain；此处只使用该数值产品，不复制照片。来源：[PDS Small Bodies Node](https://sbn.psi.edu/pds/resource/dawn/dwncfcshape.html)，[DLR 产品和引用说明](https://dawngis.dlr.de/data/Ceres/dtm_ceres.php)，[USGS 产品索引](https://fdp.astrogeology.usgs.gov/fdp/smallbodies/)。
- Jaumann, R., Preusker, F., et al. (2017). *Topography and Geomorphology of the Interior of Occator Crater on Ceres*. 48th Lunar and Planetary Science Conference, abstract 1440.
- [下载原始 PDS3 IMG](https://sbnarchive.psi.edu/pds3/dawn/fc/DWNCLSPG_2/DATA/DTM/CE_LAMO_L_OCCATOR_EQU_DTM.IMG)，用 Python 3 和 NumPy 运行 `python tools/prepare-ceres-occator.py /path/to/CE_LAMO_L_OCCATOR_EQU_DTM.IMG`。无需下载到游戏目录。脚本校验文件标签及局部原始数据 SHA-256，不依赖影像亮度。
- 区域：行列均为零基半开区间 [2176,6272)，约 231.5–247.5°E、11.5–27.5°N。32 m 级原始格点经 8×8 面积近似平均后为 32 像素/度（地表约 240–256 m/像素）。在周边环带拟合并去掉相对 470 km 参考球的局部基准面与倾斜，量化间隔 2 m，非测量精度。行差分、gzip 后打包为独立异步 JS 块，不运行时联网抓取 NASA。
- 太阳系总览不读高程块。近轨预热/运行时加载一次，共享解码结果但每个舞台独享纹理，退出时释放。无解压 API、数据块加载失败或 WebGL1 路径退回几何与明暗简化示意。默认目标为 WebGL2。
- [NASA：奥卡托地形](https://science.nasa.gov/photojournal/occator-topography/)、[黎明号亮斑](https://science.nasa.gov/photojournal/highlighting-bright-areas-of-ceres-occator-crater/)、[观测说明](https://science.nasa.gov/resource/nasas-dawn-highlighting-bright-areas-of-ceres/)。IAU/USGS：[Occator](https://planetarynames.wr.usgs.gov/Feature/15341)、[Cerealia Facula](https://planetarynames.wr.usgs.gov/Feature/15530)、[Cerealia Tholus](https://planetarynames.wr.usgs.gov/Feature/15808)、[Vinalia Faculae](https://planetarynames.wr.usgs.gov/Feature/15531)。

## 验收

`node tools/check-ceres-natural-stage.mjs`：在 Node 环境运行原生搜索、目录、目标解析、跃迁回调、近轨视角及缓存生命周期，DOM、音频和预热编译器为替身。校验高程解码、初始视域、遮挡、无错误登陆、同名伪目标与相邻天体隔离。另运行 `npm run build:main`。这不是浏览器全程飞行或移动端帧率验证。

离屏对照使用原生近轨首视角（74°），初始状态和近景（x 69、orbitY −14、z −241、pitch −0.337、yaw −0.03，游戏单位）。只绘制主星体，不含 HUD。简化版和测高版是同一候选代码的高程开关对照，不代表之前已有谷神星。侧光诊断将世界光向分别指定为 (−0.96,0.06,0.22) 与 (0.96,0.06,0.22) 的单位向量，其余保持相同；不对玩家增加测试入口。
