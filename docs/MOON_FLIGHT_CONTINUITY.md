# 月球飞行与着陆的坐标交接

## 改前复现

基线 `c5bcc2c0`。在主图谱选地球的月球，按 `4` 进近轨，切换观测模式，按 `L` 下降，在动力制动、末段和着陆后反向返轨。验收时保留全景、近轨、下降和上升同一路径的连续帧。以下基线证据来自源码和 CPU 检查，未在本工作树启动浏览器。

| 环节 | 可复现问题 |
| --- | --- |
| 太阳系全景 | `scene.js` 的 `createSolarMoonGlobe` 使用独立的程序月海和坑群。展厅 `gallery/moon.js` 读取的 LROC WAC、LOLA 在基线没有进入飞行。 |
| 近轨 | `createGrandOrbitStage` 先命中 `solarMoonShowcase`，绕过 `iceMoon.makeGlobe` 及其观测扩展点。占位材质缺少 `uIceMode`，V43 烘焙完成后还会更换材质。运行 `node tools/check-lunar-orbit-guide.mjs` 在第 18 行退出 1，`node tools/check-lunar-impact.mjs` 在第 16 行退出 1。 |
| 轨道交接 | `prepareFlightOrbit` 在转场、着色器就绪、观测模式改变时可切换主球与穹幕。`captureEntryView` 保留眼高和航迹坐标，未把主球月固方向传给 `moonGroundGLSL`。`flightProfile('moon').pose(1)` 的弧长为 5,950,455.523 m，局部压缩后的 z 只有 6,007，不能用 z 推地图经度。 |
| 着陆 | `createEntryDome` 对月球强制跳过 `landingRelief`。`moon-flight-ground.js` 重新生成月海、坑壁和碎石，距停机坪数百米的色彩与坡度没有采样可行走网格。真实游戏网格在 `planet-approach.js` 中按高度与剩余距离淡入。 |

基线 `check-earth-moon-flight` 与 `check-grand-orbit` 均退出 0。前者的 16 次相机交接没有覆盖主球材料替换、经纬寻址和着陆网格，不能作为地面连续的证据。日志位于工作树的 `evidence/moon-flight-continuity/baseline-*.log`。

## 预定目标和留出检查

- 在全景和引导近轨、动力下降、反向爬升的穹幕中，共用随包图派生的大尺度灰度和高程坡度。以月海、明亮高地、背面和经度接缝为固定对照。默认落点外再测自定义落点和两极。
- 核对同一月固点在轨道接管前后对应的单位方向，误差目标小于 `1e-6`。在 100 km、15.24 km、2.91 km、678 m、232 m、77 m 与接地取样。检查离轨和返轨同一物理位置、观测模式复位、地形数据未被写回。
- 只让程序坑、月壤和虚构基地承担地图分辨率之外的细节。保护已有导航锚点、碰撞体、着陆网格、非引导 V43 协议。留出背面视角与斜光切换，检查新的低频层是否令细节消失或接缝闪动。

## 数据来源和尺度

沿用[展厅随包数据与署名](../assets/gallery-moon/README.md)。NASA SVS CGI Moon Kit 作品 4720 由 Ernie Wright（USRA）制作，科学顾问 Noah Petro（NASA/GSFC）。图源为 LROC WAC / Arizona State University 和 LRO / LOLA。本次仅在本地对两张已有 WebP 做降采样，无额外下载。展厅继续使用自己的全分辨率渲染和布光。

- 运行 `python tools/check-moon-flight-atlas.py` 逐字节核对 [JS 数据模块](../src/scene/moon-flight-atlas.generated.js)。需要 Pillow 和 NumPy。只有重新生成时才加 `--write`。源图与输出 SHA-256 记录在下表及 `evidence/moon-flight-continuity/atlas-verification.log`。
- 4096×2048 WAC 图先从 sRGB 解码，在 16×16 像元内对线性亮度取平均，再以 sRGB 灰度写入 R。极区保留源图已有的低分辨率单色补充。5760×2880 LOLA 图按 `128R + 8G/17 − 10000` 米解码（R、G 为 8 位整数），每输出格覆盖 22.5×22.5 个输入格，按面积加权。G 为 `round(高程米 / 80 + 128)`，相对于半径 1737.4 km。降采样格平均值范围 −7738.30 至 +8633.54 m。灰度量化差至多 0.5 码，高程量化差至多 40 m。两项都只与降采样平均值比较。
- 256×128、RG8 共 65,536 字节，赤道一格约 42.64 km。模块静态随包，在创建月球材质时解码，多个材质共用一张无自动色彩变换的纹理，最后一个材质释放时销毁。缺失模块将使打包失败，损坏长度会报错。全景的异步程序图就绪前也使用同一底图。
- [共用采样](../src/scene/moon-flight-map.js)使用北向上的等距圆柱投影，零经线朝 +Z，东经 90° 朝 +X，北极为 +Y。经度环绕，纬度钳位，最末一格平滑收敛到唯一极值。按屏幕覆盖范围选择层级，LOLA 梯度按球面米制间距求差，坡度在光照中放大 3 倍。无几何位移。灰度经展示色调和示意日照调整，无法据此恢复绝对反照率、坡度或实际月相。

| 文件或数据 | SHA-256 |
| --- | --- |
| `lroc-4096.webp` | `caa5c3c7575fd00381cd3dc9e3ea4a52408f76ff8d40b5be6a8eb3516009bbbb` |
| `lola-5760.webp` | `1b9443793547e5f7aa5b1a5a46d448cc5d8b4f97248cd5bc7b5bfb5e3d0af973` |
| 解码后的 RG8 | `fc939d0e0155bdbc5ee702f4b85706795d6329b164b013888ea8cbce3e351f40` |
| JS 模块（LF） | `575c7da6d868ef735e4458d69b7e8644daa43be672f6ecd8275c7eb797340692` |

## 运行时交接

1. [全景原生月球](../src/celestial-observers/sol-moons/moon-globe.mjs)保留原始网格、拾取对象、观测扩展点和异步程序细节图。先减去程序图烘焙时写入的月海底色，再用残差、模拟矿物色调和抛射纹补细节。主球使用与穹幕相同的 `moonBase` 采样函数。
2. [近轨舞台](../src/scene/grand-orbit.js)在引导月球路线使用原生工厂，恢复四种观测模式，保留主球作为导航和转场锚点。[近轨与进近](../src/scene/entry-view.js)使用 `MoonHorizon`，此时 `dataset.orbitSurface` 为 `moon-flight`。观测控制只与近轨共享，进近单独从自然日照开始。非引导月球舞台仍使用 V43 的异步预览、烘焙和消息协议。
3. [月固坐标](../src/scene/moon-flight-frame.js)按 `lunarObserverGeometry` 使用同一地点和 0.48 rad 罗盘偏转。默认训练点北纬 5°、西经 75°。由 `uMoonSite × uMoonTrack × n` 得到月固方向。航迹用剩余弧长除以月球半径，附加相机臂偏移，兼顾自由环绕和图谱切入的初始朝向。四元数插值保留原相机接管权重，反向爬升不重放旧接管。地球方向和示意日照跟随同一局部变换。
4. [月球穹幕](../src/scene/moon-flight-ground.js)在月固底图上叠加程序撞击坑和颗粒。局部图接缝和极点淡出程序层。撞击坑按每坑半径及两轴中较大的屏幕覆盖量过滤，先淡出口缘，再淡出坑底。局部着陆区复用 `landingRelief` 对实际 4 m 网格采色、取坡度。原点向前对应负 Z，停机坪中心在场景 z = 7 m。距网格中心按最大轴向距离 255–376 m、像素足迹 4–15 m 淡出，最大混合权重 0.87。28–180 m 高度间沿用穹幕淡出，地表继续使用原有网格、程序山脊、碰撞与虚构基地。

## 专项检查与实拍边界

`node tools/check-moon-flight-continuity.mjs` 在实际原生月球、`prepareFlightOrbit`、`captureEntryView`、`captureFlyby`、`frameWorldEntry` 与 `createExpeditionTerrain` 上运行。未使用 HUD 高度字符串或压缩场景 z 作为实测高度。下表为程序航迹的船体正下方，已移除相机臂偏移。经纬度东、北为正。

| 播放秒 | 航迹高度 m | 剩余弧长 m | 经度 ° | 纬度 ° |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 100000 | 5950455.52 | 97.48138 | 9.40061 |
| 8 | 15240 | 508031.85 | −82.76489 | −9.86086 |
| 22 | 2910 | 19017.24 | −75.29047 | 4.44366 |
| 29 | 678 | 1685.23 | −75.02576 | 4.95070 |
| 32.2443 | 232 | 230.22 | −75.00352 | 4.99327 |
| 35 | 77 | 7.50 | −75.00011 | 4.99978 |
| 42 | 0 | 0 | −75 | 5 |

- [专项 CPU 检查](../tools/check-moon-flight-continuity.mjs)退出 0。三种轨道位置 × 两种视角共六次近轨交接，单位方向差 0。主球与穹幕差最大 `5.25e-16`，图谱直接切入差 `4.34e-16`，图谱过渡首尾差 `7.23e-16` 和 0。7 个高度上下行方向差最大 `3.43e-16`。按每秒 60 步对 42 秒标称航迹采样 2521 次，固定斜射线最大角步长 0.54233°。这些数值是 CPU 方向变换误差与角步长，未测屏幕像素或实际帧率。
- 低频地图双线性对照的灰度与高程分别为雨海附近（−16°, 33°）138.74 / −2320 m、危海附近（59°, 17°）133.86 / −3520 m、南部高地（20°, −50°）195.50 / −1390 m、背面留出点（150°, 35°）195.16 / +1838 m。经度 ±180° 内侧各 1e−9° 的取样在纬度 15° 处相差 `3.32e-9` 灰度码和 `9.49e-8` m。36,481 个落区网格点最大高度编码差为 0.124998 m，顶点、法线、颜色和索引哈希均未变化，地图释放事件 1 次。
- `check-lunar-orbit-guide` 原样复跑退出 0。[旧撞击坑检查](../tools/check-lunar-impact.mjs)原本只执行早期 `satelliteMesh.impact` 的 GLSL 片段。当前原生月球与穹幕不调用该函数，已将标量剖面检查移至实际的 `lgPitProfile`，保留两轴采样、口缘早于坑底衰减、身份选择、伴月与进场球隔离。非目标回退可能是无面板的全景球，所以用实际观测标识、面板 uniform 和直接观察材质身份联合判定。该检查退出 0。
- `check-earth-moon-flight`、`check-grand-orbit`、`check-flight-framing`、`check-mars-entry`、`check-showcase-orbit` 和 `node --test src/scene/lunar-observer.probe.mjs` 均退出 0。后两项在沙箱内生成子进程遇到 EPERM，获准重跑后分别通过 2 项和 3 项。9 份 JS 语法、Python AST 和 `git diff --check` 退出 0。
- 基线 `check-lunar-link` 夹具缺少当前主程序的 `groundLens`、地面 HUD 依赖和动作提交函数，先前在地面构建前失败。主会话只补齐这些夹具依赖并运行实际 `enterSurface` 旅程后，30、60、120 Hz 与特效简化组合均通过；无 GPU 和真实设备结论。原失败和当前通过日志均在 `evidence/moon-flight-continuity/`。

## 主会话集成实拍

主会话在最终主工作树构建后，用 Edge headless / ANGLE SwiftShader 和 1440×900 视口按同一路线复拍改前与最终版：全景近轨、下降悬停、落地、垂直起飞和返近轨。改后构建 `dist/index.html` SHA-256 为 `17e0044f675a5fb5afa4b79ca4eb7e001ead1206ac17b9a1c9b20b180a861d43`，`dist/app.js` 为 `c926f3f520ab57e203452ccc832a2e62e5ac301f857c8bf8be2b1c456c117b1d`。五个画面均命中 ATLAS DRIFT 页面，WebGL 主画布为 1440×900；页面异常、console error 和失败请求为 0。对比图与原始结构化结果在 `evidence/moon-flight-continuity/browser-comparison.png` 与 `browser-after.json`，每张全分辨率最终截图与基线原图保留于主会话 `.cache/moon-flight-continuity-final-20261229/` 和 `.cache/moon-flight-continuity-baseline-20261229/`。

实拍可确认着色器编译、进近和地面往返旅程都能完成。最终下降悬停读数为 91.4 km，基线为 90.3 km；两张是同一脚本但不是同一高度帧，所以不做像素差值结论。主图近轨与下降球面已显示来源图的大尺度区域差异，近景坑和低频之外的表面仍有明显程序层。落地及两次切换到返航的场景肉眼基本相同，着陆网格没有重写。对比图只记录五个静帧，不代表逐帧无闪烁或实体 GPU 画面。

主会话只更新 `check-lunar-link` 的过期 VM 夹具：按当前程序补上 `groundLens`、动作提交函数和 UI 空操作，再跑真实月球表面旅程。它在 30、60、120 Hz 及简化特效组合均通过。其范围仍是 Node / Three 控制流；不能替代本次 Edge 截图。其他专项结果与地图限制见上文。以上为本地构建和 SwiftShader 观察，未线上发布。
