# Aurelia-D / 白冠撞击盆地

目标 `dgarden-i`，固定星系 `dyson-horizon`，母体 `dyson-garden`，目录名称 Aurelia-D。该卫星与 `dyson-relay-inner`（聚能熔岩前哨星）是不同对象。本候选只覆盖 `atlas-orbit:dgarden-i`，不增加地表、深空或望远镜入口。

## 体验与科学边界

远观：暗暖色风化丘陵与从白冠峰放射的浅色纹带。抵近：中央峰、分段坑壁、暗部和南侧重叠盆地。白冠峰用自然色和斜照各采一次；在斜照下记录南侧重叠台地；切换伪色辨认颜色较亮的扇状喷出毯，观察完整。伪色中金黄、朱橙依次表示较强、较弱的模拟新鲜喷出物，青蓝色表示不同的老基底；这些不是成分、年龄或辐射测量。没有给近轨镜头添加大气辉光。

- **真实观测资料，仅作类比**：[NASA 月球撞击坑](https://science.nasa.gov/moon/lunar-craters/)描述撞击坑与喷出辐纹；[LRO Tycho 中央峰](https://science.nasa.gov/resource/tycho-craters-central-peak-on-the-moon/)展示真实月面斜照地貌；[LRO Chaplygin B](https://science.nasa.gov/resource/chaplygin-b-crater/)记录喷出纹带与太空风化背景。
- **模型**：无大气近轨的单主光向、有限支持的撞击坑、风化岩尘与喷出纹带颜色。其中距离、明暗和尺度是艺术取舍；没有下载或复制任何外部照片。
- **纯虚构**：Aurelia-D、系统与母体、各地貌位置及年代关系，不是已发现太阳系外天体，不宣称实际尺寸或物质组分。

## 第二批重做 · 实际组件图

先看 [09 · 晨昏线上方的白冠峰](evidence/rebuild/09-copper-crescent.jpg) 与 [05 · 喷出毯模型伪色](evidence/rebuild/05-ejecta-provenance.jpg)。[完整图集与三组同机位对照](evidence/rebuild/README.md) · [原图哈希、相机、光源、冻结产品指纹与测试](evidence/rebuild/manifest.json)。

![Aurelia-D 倾斜视角，游戏虚构模型，Three.js 组件捕获](evidence/rebuild/09-copper-crescent.jpg)

本轮 12 张新版、3 张旧版复拍，均为 Chromium 158 + Three r160 WebGL2 组件的 1280×800 Canvas 直接输出，不是原生游戏验收或天文照片。[首版的 8 张 GLES3 证据和原始清单](evidence/manifest.json)原样保留，不计为新图。

### 具体发生了什么

旧版白冠峰近看是光滑单锥、外缘接近圆环，发亮的扇叶没有落在地形上。新地形先生成老基底和叠合盆，再做偏斜撞击、错位双峰、塌陷的单侧壁、成组次生坑与年轻的晚期小坑。沿球弦距离雕刻，纹带的方向与明暗起伏固定在同一地表。约 2.2 万个小坑戳记是构造参数，不宣称画面能逐个分辨。

实际的 288 × 144 球网格由高度场推动，局部坡度与 12 步以内的地平线遮挡读取同一个场；远景使用连续 mip 和屏幕足迹，压下闪动。为避免早期双字节高度插值留下格纹，改成 RGBA16F 的高度、破碎度、基底与新鲜物代理。短程遮挡是曲面近似，不是全局光线追踪；细碎地貌不全反映在可交互碰撞体上。

对照仓库的[蟹状星云画面复核方法](../../galaxy-visual-performance.md#奇观与星云深潜的画面对照)：先看四分之一缩图的主轮廓与暗隙，再看全尺寸地质层次和光影。没有把发光星云的色调或自发光材料套在无大气岩面上。仓库所引历史星云截图是本机文件，本轮没有可匹配的原始星云帧，不声称数值倍数。

### 成本与复现

- 需要 WebGL2。CPU 常驻只读图层总计 22,369,624 字节（约 21.33 MiB，含 12 级 mip）；首次烘焙另有临时工作数组。每个活跃舞台分别持有同等纹理载荷和自己的网格。请在**选择目标时**异步调用 `await prewarmAureliaD()`，分片准备；同步工厂如果先被调用，会阻塞直至场生成完成。
- 这台云端 Chromium 的分片预热一次约 1.98 s，准备后 Three 实例构造 20.2 ms，重建 18.1 ms，均不包括首帧着色器编译与绘制。另一组 4 线程 Mesa llvmpipe 720p 组件围栏实测，12 机位中位数范围 36.68–73.56 ms；并不代表硬件或完整游戏帧率。预热和显存开销是接线成本。
- 测试须 Node、项目的 Three 0.160.1 和可用 Playwright / Chromium；对照仅加载已核对的旧版工厂。未设 `DG_BEFORE` 仅出新图；未设 `DG_CHROME` 用 Playwright 自带浏览器。GLES3 复核另需 Linux / Mesa、Python 3、NumPy、Pillow。

```sh
node tools/celestial-tests/dgarden-i/contract.mjs
git show a48dbb4afd8a94afaab54501c057aca16ec4b186b17c634b8439f795ec50fd4f:src/celestial-observers/dgarden-i/observer.mjs > /tmp/aurelia-before.mjs
DG_BEFORE=/tmp/aurelia-before.mjs node tools/celestial-tests/dgarden-i/browser.cjs /tmp/aurelia-new > /tmp/aurelia-browser.json
LP_NUM_THREADS=4 DG_PROFILE=1 node tools/celestial-tests/dgarden-i/capture.mjs /tmp/aurelia-profile > /tmp/aurelia-gles.json
```

## 共享接线建议（仅交接）

1. 在 `src/scene.js` 的 `AtlasScene.createOrbitStage` 归一 `rawBody` 和 `rawBody.body`。跃迁路径已有 systemId；原生目录的直接 Orbit 可能只给扁平 moon，必须回落至已核实的固定 `state.systemSpec.id`，同时核实 catalog parent 和 moon id。只在严格 gate 命中且 `moon===body` 时使用 `createAureliaDGlobe(THREE,radius)`；工厂也被远景卫星调用，别让母体的远景承担专用近轨组件。显式走 airless 设定，保持共享 `uLight`、`dispose` 和正常相机。
2. 命中目标球体后将射线交点转换至球体局部空间再归一化为**径向单位向量**，交给 `createAureliaDObservation().inspect/record`（不适用于父母体或 UI 点击），用 `mesh.userData.setAureliaDMode` 切目标模式，退出做 `close()`，重进用新会话。伪色图例与 `DG_DISCLOSURE` 在原生界面可见。
3. 用系内跃迁及原生目录各进一次，确认自然/斜照/伪色、标注、观察完成、X 返回及重进。若仍保持仅近轨，协调方单独关闭本卫星 L 登陆；通用月体默认会提示可登陆。验证母体、`dyson-relay-inner`、`dice-i`、`dshep-i`、`dshep-ii` 入口不变，再作静态/原生/窄屏验收。未改变共享接线、正式队列或其他任务。
