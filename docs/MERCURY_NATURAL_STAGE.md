
## 第二轮：官方 MESSENGER 地形与方向照明

从 NASA PDS 原始产品独立生成，未复制第三方处理贴图、程序或图像。全局 1024×512，卡洛里斯近景再平滑过渡到 1024×768 的实测小区域（117–210°E，6°S–69°N），覆盖盆地边缘群峰、不同老化程度和真实位置的撞击坑与平原，绝不把模拟图称为照片。实测像素范围不足的细小刻线未硬加。原始太阳方向、曝光、航线、相机和碰撞保持一致。球面仍不加大气、夜光或第二层几何；坡度和短距掠光遮挡只影响表面着色，不改变物理轮廓或碰撞。

- 地形：[NASA PDS / USGS MSGR_DEM_USG_SC_J_V02.JP2](https://planetarydata.jpl.nasa.gov/img/data/messenger/MDIS/MDIS/messdem_1001/DEM/GLOBAL/JPEG2000/MSGR_DEM_USG_SC_J_V02.JP2) · [标签](https://planetarydata.jpl.nasa.gov/img/data/messenger/MDIS/MDIS/messdem_1001/DEM/GLOBAL/JPEG2000/MSGR_DEM_USG_SC_J_V02.LBL) · [USGS 产品说明](https://astrogeology.usgs.gov/search/map/mercury_messenger_global_dem_665m)。MESSENGER MDIS NAC/WAC 影像配对重建 665 m/pixel DEM v2，中心半径 2439.4 km。输入 SHA-256 1845938a0fa54cef96ba6638a507ec24ce17f046bcc152fc4682341c918ba313。JP2 读回用 +32768 表示的有符号原始数值，以标签原始 0.5 米/单位和 [NASA 公布 ±5 km 物理范围](https://www.nasa.gov/missions/first-global-topographic-model-of-mercury/) 交叉核对，经度 0–360°E 校准到 −180–180°E。
- 亮度：[NASA PDS / USGS MDIS MD3 665 m 灰度浏览拼图](https://planetarydata.jpl.nasa.gov/img/data/test/messenger/MDIS_MAPS/EXTRAS/BROWSE/Mercury_MESSENGER_MDIS_Basemap_MD3Color_Mosaic_Global_665m.jpg) · [USGS 产品说明](https://astrogeology.usgs.gov/search/map/mercury_messenger_mdis_basemap_md3_color_global_mosaic_665m)。输入 SHA-256 67035c4fb6f6a33748580dd35ba3f97e88d7a57f1b1a45a116974a5a6ac18aa8。官方灰度预览，并非绝对反照率或自然色；未使用伪彩。高度不从这张光学图反推。
- [JPL 图像政策](https://www.jpl.nasa.gov/jpl-image-use-policy/)允许无另外注明的公开图像用于其他目的，按要求署名且不暗示背书。致谢 NASA MESSENGER 团队、USGS Astrogeology Science Center、约翰斯·霍普金斯大学应用物理实验室、亚利桑那州立大学、卡内基科学研究所。未使用机构标识或第三方加工资产。[NASA 对 Caloris Montes 的低日角成像](https://science.nasa.gov/photojournal/the-caloris-montes/)及 [IAU 命名范围](https://planetarynames.wr.usgs.gov/Feature/978)只供核对辨识度，没有另画一圈山或假陡崖。
- 可复现：`python3 tools/prepare-mercury-pds-texture.py <PDS DEM JP2> <PDS MD3 JPEG> src/scene/mercury-pds-data.js`（Pillow/OpenJPEG、NumPy、SciPy），验证输入 SHA，输出东坡度、北坡度、灰度及高度四个量化通道，极区收敛，经向按实际经纬配准。
- 普通版中观测数据走两个相对游戏主脚本的独立 JS 分包，只有匹配真实水星、进入或预热正式近轨才请求；冷缓存、读取失败、Worker 被禁或 CSP 不允许时保留完整 V1 程序材质。异步状态只写当前实例，销毁后忽略；Worker 支持时在后台解压，通过 transferable 转移数组而不进行主线程同步解包；两张纹理分两帧预上传，准备好才切换材质分支，从不同时执行新旧着色。最后一个实例离开且没有接手者时取消解码；重新进入共用同一份已解出的只读数据。单 HTML 便携版的资源随文件内嵌，无额外 HTTP 请求；绕开水星不会解压数据。

`node tools/check-mercury-natural-stage.mjs` 覆盖入口、同名目标、地表返航、预热、热切换、已销毁阶段、地理映射、纹理生命周期。多格对照是游戏同一主星网格和材质在同相机、同曝光下离屏计算，不含星舰、背景和界面，不是整段任务实机或帧率。低日角为专门固定的方向光测试，不是精确星历。

## 展厅就绪与故障回退

`globe.userData.mercuryTerrain.state` 有三态：`pending` 表示 PDS 解码或两张 GPU 纹理尚未完成，`measured` 仅在全球纹理和 Caloris 瓦片都成功上传后设置，`fallback` 表示此实例回到 V1 程序材质。失败、等待超时和第二张纹理上传抛错都会清理已暂存纹理；迟到的解码或上传回调不能覆盖回退或已释放实例。Worker/数据共享的其他实例不因单个展项超时而被取消。

展厅先安装取景，再以渲染回调逐帧完成两张纹理上传。PDS 状态未定时保持载入遮罩并禁用壁纸导出；完成后更新科学说明，程序回退则显示“程序模拟”并允许观赏。隐藏页的海报捕获若没有动画帧会有限度地驱动渲染，但必须等到 `measured` 并实际渲染后才返回图像；异常会恢复页面状态并保留旧海报。海报输出不是自然色照片：其高度锚定于 MESSENGER DEM，明度取自 MD3 灰度，光照和显示变换由程序计算。

验证：`node tools/check-mercury-natural-stage.mjs` 与 `node tools/build-gallery.mjs`。浏览器检查需先用 `python tools/serve-gallery-test.py <空闲端口>` 启动当前 `dist/`，再将 `GALLERY_PORT` 设为该端口运行 `node tools/test-gallery-mercury-browser.mjs`。故障态另启 `python tools/serve-gallery-test.py <另一空闲端口> --block-mercury-pds`，并将 `MERCURY_EXPECTED_STATE=fallback` 后重跑浏览器脚本。2026-12-29 隔离 Edge 冷加载实测态、关闭重进、壁纸按钮状态和页面/console 错误检查通过；两个 PDS 分包定向返回 HTTP 503 时，程序回退文案、标签、关闭与重进也通过，意外错误数为 0。海报实测捕获为 1/1，30 KB；此前海报留档、并排比较图、全视口首访/重进/回退原图和结构化结果在候选工作树 `evidence/`，本地构建未发布。


复验分包及单 HTML 的实际压缩 Worker 代码：`npm run build:main && npm run build:html && node tools/check-mercury-pds-export.mjs`。这个测试在真正的 Node 后台线程执行构建中的 Blob worker，校验两份传输后数据的散列并记录主线程 4 ms 心跳（不是浏览器整机帧率）。
