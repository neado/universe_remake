# 羽流冰火山卫星 · 一道裂隙能投出几束光？

**虚构卫星**。稳定 ID `kep-gas-moon`，母星 `kep-gas`（赫利俄斯带环巨星），星系 `kepler-oceanica`。唯一登记入口 [deep-approach:kep-gas-moon](../../../coordination/targets.json)。[目录定义](../../../src/explore/explore-systems-catalog.js)为欧罗巴式冰裂卫星，参考土卫二的喷流。**候选为游戏观测组件，尚未接入原生飞近。**

[冰幕初升](evidence/01-curtain.jpg) · [逆光](evidence/03-backlight.jpg) / [侧光](evidence/04-quadrature.jpg) · [九张组件原图和构建记录](evidence/README.md)

## 试一次对照观测

1. 默认定格在 01。拖动画面转向，滚轮改变视野。点击画面或按 H 切换净景。点「播放」看粒子沿不同路径升起；暂停后恢复高分辨率。数字键 1–8 或右下编号切换机位。
2. 到 03 打开「观测仪」，转动方位。图上每个峰都来自同一条连续裂隙的投影。转回原位，点「改为侧光」。亮度明显下降，但源线投影不动。这一变化不需要减少喷发量。
3. 在 04 关闭羽流，再沿冰面追踪源区；05 的源区藏在月缘背后，较高的粒子还能越过轮廓。06、08 对准近侧喷口，07 转向背面冰原。远景 02 用母星与卫星的视直径对比交代空间关系。
4. 「依据」解释观测边界。Esc 或「退出」关闭；重新进入恢复首帧。窄屏可用观测仪里的滑杆替代滚轮。

## 观测、推演和虚构边界

- **观测**：[NASA Kepler-22 b](https://science.nasa.gov/exoplanet-catalog/kepler-22b/) 是已知行星，不能据此宣称本卫星存在。[伽利略号的欧罗巴影像](https://science.nasa.gov/resource/ridges-and-fractures-on-europa/)显示多组交叉冰脊。[卡西尼的土卫二观测](https://science.nasa.gov/resource/high-phase-plumes/)显示相位角 159° 时的逆光羽流。[另一组观测](https://www.jpl.nasa.gov/images/pia17198-changing-view-of-the-enceladus-plume/)说明几何变化会改变可见亮度。这是不同太阳系天体的类比，不是 Kepler-22 冰月的观测证据。
- **推演**：[JPL 对照卡西尼影像和模拟](https://www.jpl.nasa.gov/images/pia19061-enceladus-curtains-comparing-data-and-simulation/)指出，折叠的冰幕可投出看似离散的喷柱，但不能排除独立喷口。本组件仅测试前一假说。沿 x 均匀取 960 个源点，投影到相机右轴后作核平滑。图宽按投影范围重定，峰高按当前最大值归一化，不校正遮挡、曝光或本征喷发强度。曲线不是照片的像素测光。
- **虚构**：赫利俄斯、冰月、喷口和表面撞击史、环面朝向、粒子颜色和速度都为游戏创作。场景中相位角 α 是月心处朝光源与朝相机两方向的夹角。仅用 Henyey–Greenstein 单瓣作定性演示，假设 g = 0.6，显示因子为 `[(1+g²)/(1+g²+2g cos α)]^(3/2)`，相位角 90° 取 1。渲染中另有增益压缩、补光和加色饱和。因子不是照度或真实的冰粒散射率。相位滑杆只控制月面与冰幕的模拟光源；背景母星独立布光和构图，不是相互一致的轨道历表。R 是参考半径，非实测长度。

## 接线与实现

导入 [index.mjs](../../../src/celestial-observers/kep-gas-moon/index.mjs)。用 `matches(systemId,targetId,route)` 严格匹配上述三项。协调员应在对应飞近入口建立独立容器，并暂停飞行输入，调用 `mountKepGasMoon(container,{onExit})`。可用 `--oceanica-height` 指定高度。退出后回传 `{id,system,route,lastStation}`，由宿主恢复飞行相机、自动驾驶状态和焦点。换目标时调用返回对象的 `destroy()`；可重复清理，不回调。勿把相邻目标或行星当成卫星。

独立模块 Worker 生成 2048² 的位移、切线斜率和冰层色调。WebGL 2 以球壳射线步进与二分细化求交；在独立深度缓冲上绘制沿同一褶皱源线展开的 110,000 个加色粒子，较近地形遮住后方冰粒。母星的环面按深度与球体比较，投影阴影为近似。模拟不是流体求解、辐射传输或 N 体计算。首次打开须等待地形生成，交互和播放降采样；未对真机帧率、内存或全平台兼容性作保证。宿主构建须把 `ice.mjs` 和它的模块依赖以可加载的同源 URL 保留给 Worker。

## 冻结范围与交接状态

- 基准 `9d0c4a97b795f89044e7b6b4d45c00bf66b37955bd3a3d4b90de13400f96a7c0`，槽 6 领单 `55e98ce09de4310f434e1dce110ddd1ec84f718e739df99fe6d4cdb994bdb0d6`，候选分支 `atlas/dot-work/kep-gas-moon/dot-atlas-6b22368fa88083eaa62bc98d5a22eee7/slot-6`。
- 仅限 `src/celestial-observers/kep-gas-moon/` 的 ice、index、model、render、shader、style 六个 mjs 模块，`tools/celestial-tests/kep-gas-moon/` 的 model.test.mjs、preview.html、verify.mjs，以及 `docs/celestial/kep-gas-moon/` 的本文与 evidence。未更改共享接线。
- **旧入口**：统筹在上述开发基准的 Explore 构建（SHA-256 `cedfed983bcb9e77e2b6004c3ed540693fb61fb797321e8fe6b0c5d69612889d`）验证了本目标飞近、自动驾驶、相机变化、渲染、停止和重入，未报页面异常。**这不是新组件的原生验证**。新组件的原生进入、操控、退出、重入、续飞和跨目标回归均待接线后复测。
- **guard 未通过**：无已登录 Git 及完整工作树；按手册经连接器复核远端 OPEN、账本链、旧锁及领单。开发基准原版 guard 在连接器导出目录调用时止于 `git rev-parse: not a git repository`，退出码 1。路径和哈希核验不能替代原版 guard。需在有完整远端历史的候选分支工作树执行下列命令。

```sh
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 6 --id kep-gas-moon
node --test tools/celestial-tests/kep-gas-moon/model.test.mjs
```
