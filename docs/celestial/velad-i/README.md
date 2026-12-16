# Remnant I / Vela d 的虚构卫星

- 物理 ID：游戏内 `velad-i`；别名 **Remnant I**。母星 `vela-d`，星系 `vela-pulsar`。
- 清单唯一正式入口：`atlas-orbit:velad-i`。请勿与 `velac-i`（Beacon I / Vela c）混用。
- 冻结开发基线：`c85a0a4baf34b9b0e36271736892ced74bd9c977984367381f63c1c4a881ee1f`；当前 v2 槽 1 领取：`f9572836a998021856cc1a2551a37ed932d7035e6764f36ad31ba23675b71ed5`。
- [Chandra 对 Vela 脉冲星及喷流的观测](https://www.chandra.harvard.edu/photo/2013/vela/)是真实天文学。Vela d 和本卫星、地形、反照率及假色成分代理均是游戏虚构；截图不重现观测仪器数据。

## 候选
无大气、无发光外壳；深蓝灰撞击壳、18 个固定撞击构造及不对称断裂纹。火山/光谱术语不作实测结论。近轨按钮提供自然色、低角度地形、层理假色；聚焦模式组时可按 M 切换，不抢游戏飞行、文字框或退出按键。假色是模型调色，非波段、矿物鉴定或温度数据。所有模式保留同一地形、照明方向和稳定观测 ID。高质量在像素覆盖足够时才加入一个细节噪声层；低质量完全跳过该层。

## 接线及原生复验
1. 在共享 `src/scene.js` 中的 `AtlasScene.createOrbitStage` 解析 body、isMoon、parentBody 后，构建 `{id:body.id,isMoon,parentId:parentBody?.id,systemId:rawBody?.systemId ?? this.state.systemSpec?.id,route:'atlas-orbit:'+body.id}`。仅对 `matchesRemnantI(scope)` 命中的主球用 `createRemnantIObserver(THREE,{scope,radius})`，返回 `observer.mesh` 给现有卫星创建回调并设 `airless`，不要改母星或其他卫星材质。如果把组件用于主图谱缩略球，也从真实系统与父体构造 scope；无需在缩略球挂载模式。
2. 保留 `createGrandOrbitStage` 的母星框定、太阳 `lightGlobe` 和舞台销毁；候选沿用惯例 `uLight`。对同一观察实例挂载本候选的 `bindRemnantIControls({root,observer})`，放入当前目标自己的 HUD 区域。随场景切换、预热丢弃或退出清理 UI；清理一次即可，多次安全。共享舞台负责几何及材质时用 `observer.dispose({releaseMesh:false})`，并保留舞台本身的处置器。独立挂载者可直接 `observer.dispose()`。
3. 冻结同一产品构建，在主图谱搜索 Remnant I、选择 Vela d 的卫星、原生进入近轨；观察三个模式、第一/追尾、相位、母星与退回原导航状态；对 Beacon I、Vela d 与望远镜设置做负例。确认后才可标原生完成。本候选没有接入共享文件，不能代替这一步。

## 检查
- Node 24 探针执行了冻结版本的实际星系目录、原生跃迁目标构建、图谱回退编解码；验证当前/相邻目标、模式、输入不抢占以及所有权明确的空置/释放策略。渲染适配与 DOM 按钮用接口替身，不是整游戏 UI。
- Linux Mesa llvmpipe（LLVM 19.1.7）离屏 EGL/OpenGL ES 编译并执行候选同一着色核心，8 个 800×520 独立 PNG，由 1600×1040 采样后抗锯齿，制作层叠说明不冒充画面中的原生 UI。无 Windows、云浏览器登录或外部贴图。
- 640×416 离屏组件，8 次预热，每档 12 帧交错同步计时：高 6.67 ms、低 6.29 ms 中位。只表明本次软件环境的成本，并非游戏帧率、手机真机或跨硬件性能保证。使用 `--benchmark` 重测，不把单次小差距写成性能保证。
- 尚未接共享入口，没有原生进出、完整 Three/WebGL 游戏链路、性能门禁或真机验收。

```sh
node tools/celestial-tests/velad-i/probe.mjs
node tools/celestial-tests/velad-i/render-evidence.mjs /tmp/velad-i-evidence
node tools/celestial-tests/velad-i/render-evidence.mjs --benchmark
```

### 本轮组件图
原图哈希和机位：[evidence/index.json](evidence/index.json)。

- [Fracture arc / natural color](evidence/01-fracture-disk.png)
- [Grazing light / fractured plate margin](evidence/02-terminal-shear.png)
- [Far side / tessellated impact terrain](evidence/03-farside-impact.png)
- [South polar pass / overlapping bowls](evidence/04-south-lowpass.png)
- [Night limb / thin crescent; no atmosphere](evidence/05-night-limb.png)
- [Relief mode / modeled slopes, no instrument data](evidence/06-relief-survey.png)
- [Strata mode / fictional composition proxy](evidence/07-false-color.png)
- [Near-orbit crop / grazing light on the rift](evidence/08-near-orbit.png)
