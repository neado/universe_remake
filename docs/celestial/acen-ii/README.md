# Toliman II / 铜蓝裂痕冰卫星

目标：`acen-ii`（Toliman II），星系 `alpha-centauri`，游戏内母体 `alpha-cen-ab`，验收入口 `atlas-orbit:acen-ii`。依据 slot 5 领单 `28df96aceafdf3bbb3f749ca1bb200fb55fdb9c248d98558699829d131d388c7`，候选基线 `e922ede603b417fd64eebad4d2e659b00566bafdb38081ad1c800c1092cf21df`。

## 玩家看到什么

从远处认出冰蓝轮廓和交叉的暗线；到斜照近轨，成对脊线被横断层错开，旁边是一座有暗底、窄亮缘的盆地。自然色、灰阶斜照和伪色地质层共享同一地貌和光向。可靠别名只有 `acen-ii`；星名 Toliman（Alpha Centauri B）不是本物体别名。光谱和高程不是实测，不假设大气、生命、登陆或实际尺寸。

一次观测环路：自然模式记录错移双脊和暗色凹地；切斜照再记双脊；切伪色辨认北侧冰原。每个站点/模式只记一次；离开后本次观测停止。测试探针不承诺游戏远征档案持久化。

- **真实观测背景**：[NASA：半人马座三星系统](https://science.nasa.gov/exoplanets/other-stars-other-worlds/our-nearest-celestial-neighbor-an-exotic-3-star-system/)（Toliman 是 B 星）。
- **形态类比，并非当地观测**：[NASA：欧罗巴交叉冰脊与裂隙](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/)，[错移示例](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/cracks-and-ridges-distorted-by-europan-fault-motion/)。
- **纯虚构与程序重建**：Toliman II 和游戏内母体、地形方位与比例、渲染颜色、观测站点和伪色。未复制外部影像或素材，无额外图像许可要求。

## 证据

以下为实际执行目标 GLSL 的 **Mesa GLES3 组件离屏渲染**，不是真实天文照片，也不是完整 Atlas 游戏截屏。[八张原图的参数与 SHA-256](evidence/manifest.json)。

1. [抵近全貌](evidence/01-arrival-globe.png)
2. [交叉冰带](evidence/02-crossing-bands.png)
3. [低掠双脊／斜照](evidence/03-grazing-double-ridge.png)
4. [盆地暗底与亮缘](evidence/04-basin-ejecta.png)
5. [盆缘近看／斜照](evidence/05-basin-rim.png)
6. [北侧冰原／伪色](evidence/06-northern-frost.png)
7. [反向半球](evidence/07-opposing-hemisphere.png)
8. [明暗交界](evidence/08-limb-shadow.png)

在仓库根运行：

```sh
node tools/celestial-tests/acen-ii/contract.mjs
node tools/celestial-tests/acen-ii/route-contract.mjs
node tools/celestial-tests/acen-ii/capture.mjs /tmp/toliman-ii-frames
```

捕获要求 Linux、Node、Python 3 和支持无窗口 pbuffer 的 Mesa GLES3，不要求项目依赖或联网；打印结果包含实际渲染器、镜头和原图哈希。生产材质顶点／片段在 GLES3 适配器中编译并链接，捕获时用等价声明取代 Three 注入的内建变量，组件预览不等同于 Three 全游戏上下文。

## 性能回归

盆缘函数在两输出均保证为零时略去随机纹理计算。最远影响距离是 `1 + 1/5.8 + 0.0425 < 1.22`，提前退出不改变其余部分。八帧在同一组件环境重渲染，256 位 SHA 全部与提交中的原图一致。1280×720 llvmpipe 的离屏组件对照中，北侧伪色约 12.23 → 10.36 ms，盆地约 15.61 → 14.23 ms；掠脊灰阶约 14.34 → 15.08 ms，未有普遍提升或真实设备结论。可用 `ACEN_PROFILE=1 node tools/celestial-tests/acen-ii/capture.mjs /tmp/toliman-ii-profile 06-northern-frost` 重跑单视图。

独立路线探针使用实际星系目录、跃迁目标生成器及状态机，断言目标只抵达一次、可取消和重新进入，排除 7 个同系统相邻对象及生成同名体；不是完整 Atlas 交互验收。

## 交给集成方

- `src/celestial-observers/acen-ii/observer.mjs` 无架构改动，只导出严格目标判断、Three 的候选网格、模式和观察会话；三个路径之外没有文件改动。
- 在 `AtlasScene.createOrbitStage` 从真实的 `rawBody` 系统／母体／卫星身份构造 gate（G 跃迁有 `rawBody.systemId`；直接进入可能需回落至已核过的 `state.systemSpec.id`），再只对当前主卫星（工厂内 `moon === body`）挑选 `createTolimanIIGlobe(THREE, radius)`，令这条候选近轨采用无大气的视觉模型。不得替换相邻卫星和其他预览对象。保留原有共享舞台对网格 `uLight` 的设置和资源释放，按照生产相机实际构图验证；球体假设三轴等比缩放。
- 原生控制接线：以画布命中月面时的局部法线驱动观察；切换用 `mesh.userData.setTolimanIIMode`，退出调用 `close()` 并销毁本次会话。建议同时提供模式名称和伪色图例。确认原生路由可选择目标、G 跃迁、逐项观察、X 返回、重进后状态清晰；比对 acen-i、acen-iii 与程序同名体，监听 JS/WebGL 错误及验证窄屏。若保留近轨限定，集成方显式禁止目标的 L 登陆；当前通用月体默认提示可登陆。不要为完成度自行修改共享 UI、队列或发布。
- **未验证**：原生进出、Three 生产构建、帧时间／真机、统一接口接线。当前是候选组件和证据，不是正式验收。
