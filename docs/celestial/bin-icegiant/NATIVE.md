# 天鹅座带环冰巨星：双星照明对照

目标 `bin-icegiant`，所属 `cygnus-binary`，唯一登记路线 `deep-approach:bin-icegiant`。飞行主景候选，沿用槽 1 原认领。开发基线 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088`，不同于最终冻结的接线源码提交。旧版独立观测窗、JPEG 和夹具结果仅供追溯，不计入原生证据。是否通过以本次真实游戏复验及协调员同构建重放为准。

## 玩家复测

1. 在 Explore 进入「密近双星吸积」系统，选择「天鹅座带环冰巨星」的天体巡礼。沿原飞行路径驶近，按 G 打开实景观测。默认双星都亮，蓝 1、红 1。
2. 在球面、前景冰环与环隙同时可见时点击「定格机位」。按「切换实景对照」依次观察仅红星（蓝 0、红 1）、仅蓝星（蓝 1、红 0）和双星。对比同一片云涡、球影边界及环前缘；通过主画布相同区域的像素差核实，排除 HUD、星空及前景飞船。开关读值是材质照明权重，不是观测亮度，也不能单凭标签证明主景发生变化。
3. 继续巡飞，从夜侧看冰蓝色极光幕。G 关闭，检查焦点和飞行输入；G 再次打开应恢复双星。离开巡礼后检查玩家接管、前进及返回路径，改选「双影红沙行星」等同系统邻居，不得出现本目标模式或遗留几何。
4. 原生证据只接受同一接线构建下的全视口 PNG、同机位实测、带图注汇总图、Atlas 与 Explore 双摘要和 `native-proof.json`。单元测试和独立 WebGL 调试都不替代玩家入口实测。

## 主景接线和回收

协调方从 `src/explore/explore-app.js` 调用 `src/explore/native-six-flight.js`，将原生 `wonderMeshes` 对应的 `item.mesh` 交给本目标 `native.mjs` 的 `createNativeEffect`。函数严格校验 ID、系统、路线和网格结构。复用 `src/explore/explore-scene.js` 建立的 `planetBody` 和 `RingGeometry` 原几何、倾角、半径、相机、深度与渲染管线。G 开启期间使用新云顶及双影冰环材质，以自有云涡和折叠极光幕替代对应两层通用壳；保留大气边缘。切光直接改变三个绘制程序共享的 `flux`，不替换背景、机位或随机纹理。退出时归还原材质、显隐状态，移除极光、回收自建 GPU 资源。未创建第二画布。

`node --test tools/celestial-tests/bin-icegiant/native.test.mjs` 检查精确路由、重复挂载、邻居隔离、球环共面、照明切换、几何、生命周期与复位。测试仅使用 Three.js 结构，不代表实际游戏。

## 证据边界

- **观测类比**：[NASA / Hubble 海王星暗涡和亮伴云](https://science.nasa.gov/missions/hubble/hubble-tracks-the-lifecycle-of-giant-storms-on-neptune/)；[NASA / Webb 海王星近红外窄环与尘带](https://science.nasa.gov/asset/webb/neptune-close-up-nircam/)。它们都是海王星的观测，并非本目标数据。
- **合理推演**：在实际环面坐标内，对每个单位光向量 L 沿云顶点 p 发射射线。仅当 t = −p.y/L.y > 0 时，按交点半径 |p+tL| 查环带密度和衰减。对环粒反向求光路到球心最短距离，估算对应球影。两光源贡献独立相加；密度廓线、亮度与微粒散射是近似模型。
- **虚构**：游戏的冰巨星、红蓝双可见光源、夸大的光源夹角、逆旋云涡、极光高度和颜色都是设计，不是对真实天鹅座 X-1 的声称。真实系统含黑洞而非两颗发光巨星，参见 [NASA 天鹅座 X-1](https://imagine.gsfc.nasa.gov/features/yba/CygX1_mass/cygX1_more.html)。无照片、参考图或预渲染画面参与主景绘制。
