# Aurelia-D / 回照撞击卫星

目标 `dgarden-i`，固定星系 `dyson-horizon`，母体 `dyson-garden`，目录名称 Aurelia-D。该卫星与 `dyson-relay-inner`（聚能熔岩前哨星）是不同对象。本候选只覆盖 `atlas-orbit:dgarden-i`，不增加地表、深空或望远镜入口。

## 体验与科学边界

远观：暗暖色风化丘陵与从白冠峰放射的浅色纹带。抵近：中央峰、分段坑壁、暗部和南侧重叠盆地。白冠峰用自然色和斜照各采一次；在斜照下记录南侧重叠台地；切换伪色辨认颜色较亮的扇状喷出毯，观察完整。伪色中金色表示模型里新喷出纹带较强，冷暗色表示风化基底，橙褐为模型洼地；这些不是成分、年龄或辐射测量。没有给近轨镜头添加大气辉光。

- **真实观测资料，仅作类比**：[NASA 月球撞击坑](https://science.nasa.gov/moon/lunar-craters/)描述撞击坑与喷出辐纹；[LRO Tycho 中央峰](https://science.nasa.gov/resource/tycho-craters-central-peak-on-the-moon/)展示真实月面斜照地貌；[LRO Chaplygin B](https://science.nasa.gov/resource/chaplygin-b-crater/)记录喷出纹带与太空风化背景。
- **模型**：无大气近轨的单主光向、有限支持的撞击坑、风化岩尘与喷出纹带颜色。其中距离、明暗和尺度是艺术取舍；没有下载或复制任何外部照片。
- **纯虚构**：Aurelia-D、系统与母体、各地貌位置及年代关系，不是已发现太阳系外天体，不宣称实际尺寸或物质组分。

## 实际组件图

以下为候选材质 GLSL 在 Mesa GLES3 离屏上下文的真实组件捕获，不是完整 Atlas 游戏截图，也不是天文照片。[原图 SHA-256、相机、冻结组件指纹及性能](evidence/manifest.json)。

1. [黎明抵达，全貌与浅色辐纹](evidence/01-dawn-arrival.png)
2. [正照白冠峰](evidence/02-white-crown.png)
3. [斜照白冠峰，坑壁与中央峰](evidence/03-crown-raking-light.png)
4. [南侧重叠台地，斜照](evidence/04-overlapping-terraces.png)
5. [喷出毯伪色](evidence/05-ejecta-provenance.png)
6. [风化背面与旧盆地](evidence/06-weathered-farside.png)
7. [高纬侧飞与明暗线](evidence/07-polar-limb.png)
8. [旧尘到亮纹，伪色](evidence/08-dust-to-rays.png)

```sh
node tools/celestial-tests/dgarden-i/contract.mjs
node tools/celestial-tests/dgarden-i/capture.mjs /tmp/aurelia-d-frames
DG_PROFILE=1 node tools/celestial-tests/dgarden-i/capture.mjs /tmp/aurelia-d-profile 03-crown-raking-light
```

合约测试使用真实预设目录与系内跃迁组件，覆盖抵达、取消和重进、八个同系非目标、程序同名体，以及组件观测与释放。捕获脚本须 Linux / Node / Python 3 / Mesa GLES3（无窗口 pbuffer）；候选生产着色器也通过 GLES3 适配器的编译和链接。1280×720 llvmpipe 五机位中位数约 3.63–12.59 ms；这是组件围栏时序，不代表原生游戏或硬件 GPU 帧率。最终开发分支、移动真机、生产 Three 全栈及完整游戏按键流程均未验收。

## 共享接线建议（仅交接）

1. 在 `src/scene.js` 的 `AtlasScene.createOrbitStage` 归一 `rawBody` 和 `rawBody.body`。跃迁路径已有 systemId；原生目录的直接 Orbit 可能只给扁平 moon，必须回落至已核实的固定 `state.systemSpec.id`，同时核实 catalog parent 和 moon id。只在严格 gate 命中且 `moon===body` 时使用 `createAureliaDGlobe(THREE,radius)`；工厂也被远景卫星调用，别让母体的远景承担专用近轨组件。显式走 airless 设定，保持共享 `uLight`、`dispose` 和正常相机。
2. 命中目标球体后把射线相交面转换为**局部法线**，交给 `createAureliaDObservation().inspect/record`（不适用于父母体或 UI 点击），用 `mesh.userData.setAureliaDMode` 切目标模式，退出做 `close()`，重进用新会话。伪色图例与 `DG_DISCLOSURE` 在原生界面可见。
3. 用系内跃迁及原生目录各进一次，确认自然/斜照/伪色、标注、观察完成、X 返回及重进。若仍保持仅近轨，协调方单独关闭本卫星 L 登陆；通用月体默认会提示可登陆。验证母体、`dyson-relay-inner`、`dice-i`、`dshep-i`、`dshep-ii` 入口不变，再作静态/原生/窄屏验收。未改变共享接线、正式队列或其他任务。
