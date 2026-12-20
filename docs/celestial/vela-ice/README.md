# 遗迹冻海冰晶星 · 弧尖双脊

物理 ID `vela-ice`，船帆座脉冲星系；入口 `deep-approach:vela-ice`。不是带环的 `vela-icegiant`。此候选是 Explore 实际飞行主景，不增加独立仪器。保留原本的冰壳类型、航天器、低温喷流和玩家控制。展示两种**假想几何状态**，不是现场测量，也不表示沿途发生了实际地震。

原始观测：Galileo 的[弧形裂脊](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/cracks-and-ridges-on-europa/)和[中央凹槽、两侧亮脊](https://science.nasa.gov/science-research/dark-and-bright-ridges-on-europa/)提供地貌类比。合理模型是多期裂隙有相交、错接及粗糙度差别。此虚构星球的四段弧线、横截面和开合幅度、颜色及飞行尺度均属美术和交互设定；这些模型不证明卫星表面存在液态水，也不对应欧罗巴某种已测定的盐类或颜色。

四段双脊沿途错接；58 组倾斜碎冰层台直接写入同一个球面高程网格，留有陡面和较低的碎屑坡脚，避免独立岩片临空。自由飞行回到采样相同高程场的轻网格。替换表面时仅将旧球体自己的绘制层设为 0，不停用父节点；三个原生喷口锚点及其子网格仍可见、按原逻辑更新，退出恢复原图层。

## 交协调方的隔离接线说明（未提交共享代码）

- `src/explore/native-six-flight.js`：为同系同 ID 注册本目录 `native.mjs:createNativeEffect`，对照标题「冰壳张裂 · 双脊间距」，无额外仪器，`defaultOnEntry:true`。G 面板关闭时复位，不销毁主景；真正退出才销毁细分网格。
- `cinematic-dives.js`：在有 THREE、相同系统和目标 ID 的分支，取 `ctx.wonders` 当前目标的实际 mesh，调用 `terrain.mjs:flyby(mesh,spec.radius,u)`。将返回的 `pose.velaIce` 加入该路线独有的 up/snap 标记，避免同视角定格时滞后；不改其他路线。
- `explore-scene.js`：沿用现有 native-frame 门禁，纳入 `native.mjs:hold(scene)` 和 `active(scene)`；后者仅在专属飞行中抑制通用额外覆盖。普通星球构造完成、设置真实 `planetBody` 和 `sunDir` 后，只对该系统该 ID 调用 `createDistantShell({body:group,radius:w.radius,id:w.id,systemId:this.currentSystemId})`，注册其 dispose。自由飞行使用同一地形/色彩的轻网格；进巡飞临时隐藏，退出恢复。不要在离场后保留近景网格。
- [原生截图、录像、复跑和实测报告](evidence/native/README.md)。此分支不改或推共享接线、队列、构建。请从对应版本配置上述接口并独立复验。原生图须与其冻结产物哈希对应。

冻结样例对应的共享代码锚点（交给协调方，不是要执行的补丁）：在目标表里本项的五个配置值依次为系统 ID `vela-pulsar`、`createNativeEffect`、`冰壳张裂 · 双脊间距`、`null`、`{defaultOnEntry:true}`。独占运动分支在现有 `velaCapFlyby` 目标判断之前，从同一 `ctx.wonders` 里按真实 ID 取 mesh；只为返回的 `pose.velaIce === true` 并入原来处理 `pose.velaCap` 的 up 与 `snapDive` 两个分支。定格渲染门禁在现有 `holdVelaCaps(this)` 旁并联本项 `hold(this)`；`updateSkyLayer` 的现有 `!velaCapsActive(this)` 处以逻辑与追加本项的“非独占观测”条件。轻网格注册位置在星球 group 已设 `fixedSun = Boolean(w.planetStarPos)` 之后，释放对象走已有 `planetAtmoDisposables`。三个隔离输入的字节校验值见[证据](evidence/native/integration-hashes.json)。
