# 寒冰中继星：最后一束回波

[11 张独立原图、构建和哈希](evidence/README.md) · [源码补丁](https://github.com/neado/universe_remake/commit/2663aa424e9a2109901edccbea62b2dce74e24c6d5281d747f2a4885b5681ed2)

**可复现的观察**：在独立组件选「冰冠」。按发射，103° 的回波用时 411.42 ms。聚焦信标滑杆，按一次右键、再次发射。只增加了约 247 km 斜距，信号却消失了。原因是视线最低点从高于参考球面 84 km 变到低于它约 38 km。左下剖面显示变化，主镜头仍可独立绕行。按数字 1 至 8 换视点；拖动转向，滚轮变焦。各视点同时预置一个可继续调节的相位，并非相机在驱动轨道。这是**游戏内虚构实验**，并非实测。

## 身份、边界、交接

- 物理 ID：`dyson-ice-outpost`，稳定别名 `body:dyson-horizon:dyson-ice-outpost`。开发基准 `79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3`，仅有登记入口 `atlas-orbit:dyson-ice-outpost`。不是 Relay-I 卫星，也不是阵列内侧熔岩星。
- v2 领取 `b926d4860c84f3361647f71771da3a67657adfd65d3f70886b29287e55704fb6`，`dot-atlas-6b22410800b483e89ac0919180dba1e9` 槽 2。候选分支 `atlas/dot-work/dyson-ice-outpost/dot-atlas-6b22410800b483e89ac0919180dba1e9/slot-2`。
- 仅改 `src/celestial-observers/dyson-ice-outpost/`（index、camera、ice、layout、ranging）、`tools/celestial-tests/dyson-ice-outpost/`（browser、component、freeze、native、ranging.test）、`docs/celestial/dyson-ice-outpost/`（本交接和 evidence）。产品补丁可从仓库导出：`git format-patch --stdout -1 2663aa424e9a2109901edccbea62b2dce74e24c6d5281d747f2a4885b5681ed2`。没有改共享入口、目录、队列或共享渲染器。
- **协调员待接**：在本体近轨入口按别名懒加载 `src/celestial-observers/dyson-ice-outpost/index.js`，为观测层提供已定尺寸、无遮挡的空 DOM 容器，调用 `const {dispose}=mountIceOutpost(container,{onExit})`。需要 WebGL 2；初始化失败应恢复旧近轨。打开时暂停原生输入、飞行和渲染，避免捕获层按键穿透；关闭时恢复目标、相机、焦点和游戏状态。组件退出按钮或 Esc 会先清理自身，再触发一次 `onExit(destination)`。宿主强制切场时直接 `dispose()`，幂等、无回调。观测绘制按需触发；脉冲动画完成后停帧，减弱动态模式直接显示结果。
- **尚未进行**：新组件在完整游戏中的进入、观测、退出及恢复，真机触控、长时性能和全局回归。接线后须用同一冻结原生构建复测登记入口、旧近轨 V/X 和新观测的相位临界行为，确认无残余画布或按键穿透。此处不声明已合入或正式验收。

## 科学分层

1. **真实参照**：[NASA / Webb 的天王星环、极冠和风暴观测](https://science.nasa.gov/missions/webb/nasas-webb-rings-in-holidays-with-ringed-planet-uranus/)只提供冰巨星结构类比，并非该目标的图像来源。深空导航中可用双程传播时间约束距离，见 [NASA 航天基础第 13 章](https://science.nasa.gov/learn/basics-of-space-flight/chapter13-1/)和[光时定义](https://science.nasa.gov/learn/basics-of-space-flight/chapter2-3/)。
2. **理论模型**：把星球视为不透明球体，半径 R = 19,800 km，采用星体半径为坐标单位。定点站 A = (0, 0.81, 0.85)，校准信标 B = (2.7 sin θ, 0, 2.7 cos θ)，D = B − A。求 t = clamp(−A·D / |D|², 0, 1)。当 |A + tD| ≤ 1，连切线也视作无直达回波；其余情况理想往返光时为 2 R |D| / 299,792.458 秒。忽略两端运动、仪器延迟、折射、衍射、散射、噪声与中继转发；信标在环外，站在北侧，线段与赤道面只交于信标。剖面取星心与两个端点所在面，动画变速示意，非实时测量。
3. **虚构与美术**：身份、半径、环、低温氮冰薄雾、−178 °C 来自本仓库 `src/data/star-systems-catalog.js` 的游戏设定；没有实测该天体，亦不据此断言超导成立。主镜头为正交投影，球面扰动与局部涡旋是程序化云顶而非固体表面；薄环以同一径向纹理决定投影、透过率和投影到球上的阴影。极光帘为倾斜发光壳艺术表现，不反演磁场或光谱。双弧站形体放大，信标仅见于剖面，不将其伪装成目录卫星。

## 本地复测

Node 24.24.0；仓库锁定 three 0.160.1、esbuild 0.24.2。宿主另备 Playwright 1.62.1（通过 NODE_PATH 提供）、独立 Chromium 133.0.6943.0、SwiftShader 和中英文字体。浏览器进程独立，输出、临时目录和字体缓存不共用；需先确认共享机完整游戏浏览器配额。原生构建用上述基准的干净独立副本，在其根目录安装锁定依赖并运行 `node build.mjs`。不要用当前候选替代旧版基线。

```sh
T=tools/celestial-tests/dyson-ice-outpost
E=docs/celestial/dyson-ice-outpost/evidence
node --test "$T/ranging.test.mjs"
# 预设 CHROMIUM、NODE_PATH、私有 OUTPUT、FROZEN 和干净基线 NATIVE_DIST。
node "$T/freeze.mjs"
cmp "$FROZEN/index.html" "$E/index.html"
node "$T/component.mjs"
manifest="$(realpath "$E/native-main.SHA256SUMS")"
(cd "$NATIVE_DIST" && sha256sum -c "$manifest")
node "$T/native.mjs"
(cd "$E" && sha256sum -c SHA256SUMS)
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 2 --id dyson-ice-outpost
```

原版 guard 需要能访问最新 origin、完整 Git 历史和有效的候选分支锁。正式接收后锁状态变化可能导致重跑 guard 不再适用。
