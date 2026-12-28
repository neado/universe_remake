# 火星实测飞行接入记录

## 交接范围

主飞行的火星近轨、下降和地表现在共用 Viking 全球色图、MOLA 5760 × 2880 高程，以及下降走廊内的 Viking 分幅 4-1、5-1、5-2、6-2。src/scene/mars-flight-maps.js 负责共享纹理和渐进加载，src/scene/mars-flight-soil.js 负责地表网格的实测色调和程序化细岩纹，src/scene/mars-entry-view.js 负责球面射线上的高程、坡度和沿线细节。

近轨路线不再在资源完成后替换为旧的独立程序火星球体。下降场景继续沿用解析球面，落地网格保留原有停机坪、基地、道路、生态层和碰撞高度。离线构建通过 build-html.mjs 内嵌同一批资源，网页构建通过 build.mjs 生成按 SHA-256 命名的文件。

## 验证证据

- 构建通过。主网页输出 dist/index.html，离线单文件输出约 98 MB，外部资源数为 0。
- 受影响检查通过 mars-entry、landing-grid、mars-ecosphere、grand-orbit、earth-moon-flight、flight-framing、gallery-mars 和 showcase-orbit。
- 隔离 Edge、NVIDIA GeForce GTX 1060、D3D11、1280 × 720 实拍目录在 D:/CodexData/.codex/visualizations/2026/12/27/01a2b6df-d62f-7ce2-8af1-4ba01e3e3b46/mars-descent/v4/。覆盖近轨、300 km、194 km、46.9 km、7.8 km、817 m、地表步行、重新登舰和升空。
- 页面身份为 ATLAS DRIFT · 深空远征。实拍过程请求四张沿线分幅、全球色图和 MOLA 文件均返回 HTTP 200，控制台错误数为 0。data-mars-surface 在资源加载后为 viking-mola-4。

## 边界

全球色图和 MOLA 高程是实测栅格。沿线高分辨率只覆盖当前游戏下降走廊，落地网格中的风蚀、细石、基地生态和停机坪含程序化内容。当前没有把局部分幅外推成完整火星高分辨率覆盖，也没有改变游戏碰撞高度。首次火星入口着色器链接约 3.46 秒，发生在近轨预热阶段，下降切换没有再次出现同一条长编译等待。
