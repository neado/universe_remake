# Cen-Moon I / 比邻星 b 的虚构卫星
目标：`proxima-b-i` · 系统：`alpha-centauri` · 母星：`proxima-b`  
正式入口：`atlas-orbit:proxima-b-i`；稳定别名 Cen-Moon I。  
冻结开发基线：`5d4dca6a99c078cdee8772947f8e02e8bc497df6c7fc5c8be671792aa9b1ab47`；槽 1 旧锁：`20fe0b43d5004cf418d812fb9d3d042fe6f6e57ea15b0a9850a3da2270a36901`。  

## 候选
单球体、24 个固定撞击构造。大陨坑有内壁、台地和中央隆起；明暗用同一恒星向量，粒度随像素覆盖减弱；伴星反光可选，默认关闭。无大气发光、无环、无虚构遥感数据。地形、岩相、尺寸尺度和反光皆为游戏假设；存在已确认的母星不等于发现卫星。可参阅 [NASA Exoplanet Archive 记录](https://exoplanetarchive.ipac.caltech.edu/overview/proxima%20centauri%20b)。镜头中不出现母星是本次组件取证的限制，不代表成品应移除母星。

## 给集成者
1. 在共享 `src/scene.js` 引入 `isCenMoon`、`createCenMoonGlobe`。在 `AtlasScene.createOrbitStage` 解析 `body/isMoon/parentBody` 后，以 `id:body.id, isMoon, parentId:parentBody?.id, systemId:rawBody?.systemId ?? this.state.systemSpec?.id` 严格判断。尤其不要用 ID 前缀。只对匹配的观测目标设 `airless`；传入 `createSatelliteMesh` 时只令 `moon === body && isCenMoon(...)` 走工厂。保持其它卫星回退。在图谱 `buildSolar` 的共享卫星循环若选择接线，同样使用真实目录系统及父体对同一 ID 取材。
2. 保留 `createGrandOrbitStage` 的 `lightGlobe` 和 `frameParent`，以现有 `uLight` 更新主恒星方向；不要插入额外的恒星或覆盖母星自身材质。球体无外壳，舞台处置器负责回收。若以后要启用反光，传入月面至母星的世界空间向量，保持强度低并仅在该 ID 上更新。默认关闭，不是验收依赖。
3. 同一冻结构建里，通过主图谱搜索 Cen-Moon I / `proxima-b-i`，选中比邻星 b 的卫星并进入近轨；验证第一/追尾视角、掠过昼夜界、母星仍可见、退出返回原天体、键鼠控制不丢失；复验 `proxima-b` 与邻近卫星不变。优先走玩家可见入口，不用调试钩子代替原生流程。

## 已验证与未验证
- Node 24 对候选模块的身份隔离、24 个固定撞击构造、材质参数/生命周期及反光边界做了实际探针；Three 适配用接口替身。
- Mesa GLES/llvmpipe 编译并调用候选的同一 `cmShade`，按独立机位渲染 8 张 800×520 PNG，均标注虚构与组件渲染。原图路径、未改写 PNG 字节的 SHA-256、机位、渲染器见 [evidence.json](evidence.json)；无 Windows、无浏览器登录。
- 尚未接入共享代码，故未在整游戏 WebGL / Three 渲染管线内验收，也未原生验证进入、退出、母星和实机性能。没有原生截屏。两类证据不能互相替代。该候选不改队列、不推开发分支或 main，不代表已合入或验收通过。

复跑（Linux Mesa EGL/OpenGL ES、Python 3 和 Pillow；无网络依赖）：
```sh
node tools/celestial-tests/proxima-b-i/probe.mjs
node tools/celestial-tests/proxima-b-i/render-proof.mjs /tmp/cen-moon-i-proof
```
不同驱动或 Pillow 版本可改变像素/编码，记录实际 SHA，而非覆盖本轮证据。

### 本轮组件 PNG
- [Front arc / paired basins](renders/01-nearside-basin.png)
- [Grazing light / scarps](renders/02-twilight-scarps.png)
- [Far side / heavily impacted highlands](renders/03-farside-highlands.png)
- [Southern arc / overlapping ejecta](renders/04-southern-rims.png)
- [North polar approach / broken highlands](renders/05-polar-oblique.png)
- [Late crescent / optional simulated planetshine](renders/06-crescent-planetshine.png)
- [Eastern limb / long shadows](renders/07-eastern-terminator.png)
- [Low-orbit crop / basin rim at grazing light](renders/08-low-orbit-relief.png)
