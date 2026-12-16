# Remnant I / Vela d 的虚构卫星

- 物理 ID：游戏内 `velad-i`；别名 **Remnant I**。母星 `vela-d`，星系 `vela-pulsar`。
- 清单唯一正式入口：`atlas-orbit:velad-i`。请勿与 `velac-i`（Beacon I / Vela c）混用。
- 冻结开发基线：`c85a0a4baf34b9b0e36271736892ced74bd9c977984367381f63c1c4a881ee1f`；当前 v2 槽 1 领取：`f9572836a998021856cc1a2551a37ed932d7035e6764f36ad31ba23675b71ed5`。
- [Chandra 对 Vela 脉冲星及喷流的观测](https://www.chandra.harvard.edu/photo/2013/vela/)是真实天文学。Vela d 和本卫星、地形、反照率及假色成分代理均是游戏虚构；截图不重现观测仪器数据。

## 视觉返工 · 断崖与撞击扇

[掠射光同屏对照](evidence/revision/compare-grazing.png) · [全盘同屏对照](evidence/revision/compare-disk.png) · [12 张原图的 SHA-256、机位、测速及浏览器结果](evidence/revision/index.json)

![同一视角与光向的旧版、新版 Three.js 组件和四分之一缩图](evidence/revision/compare-disk.png)

左 A 是 `01112cd8`，右 B 是本次候选。两侧直接挂载各自的 Three.js 组件，固定相机、光向、背景、绘图尺寸和色彩输出，按 800×520 及 200×130 查看。文字框架与样式仅属对照工具。另有 10 张独立 EGL 证据，并非完整游戏。对照标准参考[项目的蟹状星云复盘](../../galaxy-visual-performance.md#奇观与星云深潜的画面对照)：缩小后应保留主体、破碎外缘及暗隙，避免用高频线网和叠曝盖住大形。该文的最终实拍只提供本地路径，这次没有同构建蟹状星云对拍，不推断主观画质倍数。

- **冲压圆孔 → 撞击盆地。** 18 个固定大构造有分层内壁、中心回弹、带方向的非均匀溅射扇；小坑密度由地形和旧盆地遮罩控制，不把环痕均匀铺满。
- **平滑球缘 → 网格位移。** 224 × 144 分段，网格与片元读取同一粗地形。径向位移限制在 ±14%，包围球为标称半径 1.15 倍。地形沿局部方向采样，不随观测镜头滑动。位移仅为视觉近似，不改实际碰撞体、航线、星体半径或轨道。
- **等宽裂线 → 斜向台地。** 主断崖跨越冷灰高地，在盆地中衰减；错移支脉、阴面和暖色露头随方向变化。暖色来自表面反光，不是岩浆或发光贴图。蓝色暗部是美术化的反射补光，非母星位置实算。高档沿光线做两点地形遮挡近似，在掠射区额外估计逐片元法线；低档省略小坑细层、地平线探测与额外法线采样。没有雾壳或加法叠光。

三个模式共享同一地形与光向；聚焦控件时按 M 切换，不抢游戏飞行、文字框或退出按键。假色只用于模型分区，不代表波段、温度或矿物鉴定。**底层依赖 WebGL 2**。保留 `setQuality('low'|'high')`，建议动态镜头先试低档，再按原生设备实测决定什么时候上高档。

## 接线及原生复验
1. 在共享 `src/scene.js` 中的 `AtlasScene.createOrbitStage` 解析 body、isMoon、parentBody 后，构建 `{id:body.id,isMoon,parentId:parentBody?.id,systemId:rawBody?.systemId ?? this.state.systemSpec?.id,route:'atlas-orbit:'+body.id}`。仅对 `matchesRemnantI(scope)` 命中的主球用 `createRemnantIObserver(THREE,{scope,radius})`，返回 `observer.mesh` 给现有卫星创建回调并设 `airless`，不要改母星或其他卫星材质。如果把组件用于主图谱缩略球，也从真实系统与父体构造 scope；无需在缩略球挂载模式。
2. 保留 `createGrandOrbitStage` 的母星框定、太阳 `lightGlobe` 和舞台销毁；候选沿用惯例 `uLight`。对同一观察实例挂载本候选的 `bindRemnantIControls({root,observer})`，放入当前目标自己的 HUD 区域。随场景切换、预热丢弃或退出清理 UI；清理一次即可，多次安全。共享舞台负责几何及材质时用 `observer.dispose({releaseMesh:false})`，并保留舞台本身的处置器。独立挂载者可直接 `observer.dispose()`。
3. 冻结同一产品构建，在主图谱搜索 Remnant I、选择 Vela d 的卫星、原生进入近轨；观察三个模式、第一/追尾、相位、母星与退回原导航状态；对 Beacon I、Vela d 与望远镜设置做负例。确认后才可标原生完成。本候选没有接入共享文件，不能代替这一步。

## 实测与边界

- Node 24：冻结开发基线实际目录、跃迁目标与图谱回退编解码；相邻体拒绝、界面不抢键和释放策略。该项的 DOM / Three 接口为测试替身。
- Chromium 158.0.8127.0、Three 0.160.1、Playwright 1.62.1：隔离的 WebGL 2 浏览器页面加载旧版与新版真实组件。三模式输出区分、按钮点击、M 键、低档返回高档同图校验、Beacon I 拒绝、卸载清理均通过，未捕获页面或控制台错误。只对缩图作饱和像素计数，不将此当作整幅 HDR 性能或画质结论。
- Mesa llvmpipe 软件离屏：EGL/GLES3 组件以相同的网格分段、地形函数和片元核心，配独立背景及预览输出，对 10 个机位 2× 线性超采样。前八机位与旧版相同，另加断崖近景和地平线。第 8 机位 640×416，8 帧交错预热，每档 12 次同步测量，中位高档 58.67 ms，低档 24.88 ms。**这是以额外开销换取几何与光影细节**：相同云端上原解析球预览测到高档约 6.34 ms，渲染通路已更换，不是同一 GPU 的游戏帧率对照。
- 没有修改共享路由。尚待原生接线、进入与退出、飞行遮挡、镜头近裁平面及整机性能验收。

```sh
node tools/celestial-tests/velad-i/probe.mjs
node tools/celestial-tests/velad-i/render-evidence.mjs /tmp/remnant-i-mesh
node tools/celestial-tests/velad-i/render-evidence.mjs --benchmark
# 需要 three、playwright、Chromium。非默认浏览器可用 CHROMIUM_PATH 指向可执行文件。
# 最后一个参数是从旧提交 01112cd8 取出的本目标三个 .mjs 所在目录；省略它只验新版。
node tools/celestial-tests/velad-i/browser.mjs /tmp/remnant-i-browser /tmp/remnant-i-before
```

## EGL 组件原图

- [Fracture arc / natural color](evidence/revision/01-fracture-disk.png)
- [Grazing light / fractured plate margin](evidence/revision/02-terminal-shear.png)
- [Far side / tessellated impact terrain](evidence/revision/03-farside-impact.png)
- [South polar pass / overlapping bowls](evidence/revision/04-south-lowpass.png)
- [Night limb / thin crescent; no atmosphere](evidence/revision/05-night-limb.png)
- [Relief mode / modeled slopes, no instrument data](evidence/revision/06-relief-survey.png)
- [Strata mode / fictional composition proxy](evidence/revision/07-false-color.png)
- [Near-orbit crop / grazing light on the rift](evidence/revision/08-near-orbit.png)
- [Copper scarp / low orbit along the lee wall](evidence/revision/09-scarp-crossing.png)
- [Raised rim / profile across the horizon](evidence/revision/10-terminator.png)

## 旧版档案（非当前渲染）

[旧版 8 张原图的清单](evidence/index.json)保持不变。旧解析球脚本见 [01112cd8](https://github.com/neado/universe_remake/tree/01112cd8346e61cc2c2e84a9c0f3d3c584fe06cc8265c1fde41acb588fc9ce0b/tools/celestial-tests/velad-i)。
