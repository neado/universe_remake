# 天鹅座带环冰巨星 · 双星照影

**候选组件，待集成。** 稳定 ID `bin-icegiant`，唯一登记入口 `deep-approach:bin-icegiant`，Explore 星系 `cygnus-binary`。不对应主图谱的 Cygnus b/c，也不复用其他星系的冰巨星。目录里的海王星式、带环、蓝色、半径 31（游戏单位）、环影强度 0.26 和原生 ZXY 环面变换均未改写。独立视图中的 R 是一个假想云顶半径。

[九张组件原图、构建与 SHA-256](evidence/README.md) · [夜侧极光](evidence/07-aurora.jpg) · [双星与薄环](evidence/03-blade.jpg) · [交环取样](evidence/06-crossing.jpg)

## 怎么看

1. 在“双照”追踪两道倾角不同、旋向相反的云涡。用“风眼”靠近伴云，在“薄刃”和“极冠”比较低仰角与高仰角的环隙；“背照”里，极光并不随直射光一起消失。
2. 在“弧影”点击球面。1600×900 下点 (584,155)，蓝星入射余弦为 0.84，光路在 1.56R 穿过环面；红星为 0.66，不交。切换红星／蓝星／双星，照明改变而相位和取样点保持不动。
3. 拖动改变云层经度和仰角；滚轮或 ± 缩放。1–8 换机位，L 换光，R 复位本机位。点“流动”看云带差动与极光条纹，暂停恢复全分辨率。H 隐藏界面，点画面或再按 H 恢复。Esc 关闭说明，再按回到原巡礼；也可直接点“返回”。

## 证据和模型的分界

- **观测。** [NASA／哈勃：海王星暗涡和伴云](https://science.nasa.gov/missions/hubble/hubble-tracks-the-lifecycle-of-giant-storms-on-neptune/)记录了暗色风暴附近的亮云；甲烷冰晶高云是文中的解释。[NASA／韦布近红外图像](https://science.nasa.gov/asset/webb/neptune-close-up-nircam/)分辨出窄环和较暗的尘带。前述对象是海王星，不能当成本目标的观测证据。[NASA：天鹅座 X-1](https://imagine.gsfc.nasa.gov/features/yba/CygX1_mass/cygX1_more.html)是蓝超巨星与黑洞系统，并非游戏里的两颗可见红蓝巨星。
- **推演。** 在正交投影下先反转画面滚转角，将云顶径向量归一成 p。对两个独立的单位光向量 L 和环面法线 N，取入射余弦 max(0,p·L)，交点参数 t = −(p·N)/(L·N)。平行或 t ≤ 0 无前向交点，否则输出 |p + tL|。数值不含消光；穿过环隙不必然有阴影。着色器据径向密度在 0.26 的幅度尺度上削弱直射光；环粒侧另算向光射线到球心的最小距离，决定球影。视线与环面、球面按深度排序。正好侧视时理想薄环投影面积为零。取样始终针对云顶而非前景尘粒。
- **虚构。** 这个行星、42.6 LY 的系统标签、错开的双向光、红蓝星芒、极光、尘环尺寸与透明度、逆旋斜涡、蓝色和闪烁都是游戏演绎。为辨识度而夸大了两光源夹角；机位间同时改变几何和光位，星芒仅作方向提示。程序噪声塑造云层，非流体、磁层、轨道、光谱或辐射反演。没有使用天文照片、生成插画或远程贴图。

## 集成边界

由协调员在 Explore 调用其他独立天体同步函数的位置，引入 `src/celestial-observers/bin-icegiant/index.js` 导出的 `syncCygnusIce(document, scene, resetFlightInput)`；每帧调用，尤其保留退出帧。仅当前系统和激活中的巡礼系统均为 `cygnus-binary`、且目标为 `bin-icegiant` 时生成按钮。打开观测窗时暂停该巡礼，退出时恢复原暂停状态和焦点；换目标则清理上下文与界面。不改共享接线、目录或原生网格。

- 基准 `9d0c4a97b795f89044e7b6b4d45c00bf66b37955bd3a3d4b90de13400f96a7c0`，槽 1 领单 `fe37dde83b77197367b8a7c3918a1ca87ffda4c871251049a8e916a6be4cbbaf`。
- **旧原生基线已测（协调员）**：Explore 构建 SHA-256 `cedfed983bcb9e77e2b6004c3ed540693fb61fb797321e8fe6b0c5d69612889d`；准确目标、自动靠近、视角变化、渲染、显式停止及重新进入，页面错误 0。该旧构建不含本组件。
- **新组件独立实测**：实装 WebGL 2 和浏览器输入，宿主的系统与巡礼状态由测试夹具提供。进入、八机位、云顶取样、定相切光、播放／暂停、缩放复位、依据面板、纯景、Esc 焦点恢复、按钮退出、重入和失活清理，页面错误 0。低性能环境中曾因连续流动时截图超时，现动态分辨率上限 64 万像素；暂停后恢复上限 230.4 万像素。通过对比播放前和停下后的相同区域验证运动，不将连续播放截图吞吐算作通过。
- **未通过／未测**：原版 status、next、guard 在连接器导出工作区无 Git 仓库，止于 git rev-parse；未取得原版 guard 通过。候选未接线，故新原生入口未测，未测实体手机、Edge、GPU 帧率或全游戏回归。需在同一接线构建中由协调员复测：靠近目标 → 打开观测窗 → 内外切换和取样 → 关闭／重开 → 退出巡礼及跨目标切换，核对原生摇杆、焦点和 HUD。

## 复测

在仓库根目录使用 Node 24、esbuild 0.24.2、playwright-core 1.66.0 和支持 WebGL 2 的 Chromium。可用环境变量 ICE_CHROME 指定浏览器路径，或在独立依赖目录装 @sparticuz/chromium 158.0.1 并准备中文字体。未改共享包配置。仅刻意重新冻结时给 capture.mjs 追加 --record；默认不覆盖原图。

```sh
node --test tools/celestial-tests/bin-icegiant/check.mjs
node tools/celestial-tests/bin-icegiant/capture.mjs
# 在已认证的独立候选工作树上复验：
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 1 --id bin-icegiant
```

组件构建 SHA-256：`d7494c021da3b2bf8a9bff209e705855c39069f9169a52b7404ddcaf37f9b2d4`，即浏览器实际加载的内存 ESM 字节。不同 GPU 重绘的 JPEG 不要求逐字节相同；check.mjs 核对仓库冻结输入和原图的精确哈希。

**文件清单**：专属 src 目录 index.js、model.js、panel.js、renderer.js；专属 tests 目录 check.mjs、capture.mjs；专属 docs 目录本页及 evidence/ 下的 README.md、manifest.json 与索引所列九张原图。候选分支本身即补丁，不含其他目标或共享路径。
