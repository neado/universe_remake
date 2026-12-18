# #57 定点近掠返工：复建与复验

先看[证据索引](evidence/native-v3/README.md)。只涉及 arr-belt 原槽位；未更改任何共享代码、队列、原认领或旧证据。本次沿用 v2 的共享接线方式：[最小协调补丁](coordinator-v2.patch)，应用到最新宿主，并保留其他目标的注册。正式接线、签收和槽位释放属于协调员。

1. 在有完整历史的干净候选副本，按锁文件准备 Node 依赖。固定开发基线 89036fcb；目标生产源码见 native-proof.json。执行 `node tools/celestial-tests/arr-belt/build-v3.mjs /tmp/arr-belt-v3/new`、`node tools/celestial-tests/arr-belt/build-v3.mjs /tmp/arr-belt-v3/control v2-control`（父目录须存在，子目录须不存在且在仓库外）。前者装入 v3 的真实生产模块，后者装入 81047d9f 的 v2 模块；两者原生宿主、轨迹、控制和曝光设置一致。旧图是实跑对照，不冒称 v3 原图或旧发布版本的截图。
2. 测试：`node --test tools/celestial-tests/arr-belt/native.test.mjs`。用原工作者与原槽位跑仓库原版 guard，再在隔离的真实 Explore WebGL 浏览器跑玩家路线。不模拟动态光照，不写入模拟时钟，不替换网格或相机来捕捉证据。只读的 Three.js 官方 inspector 记录主样所在真实父节点的公转角和渲染器曝光；相机八元组来自原生定格读数。
3. 设 BROWSER_EXECUTABLE 至有效无头 Chromium（独立 profile/缓存、中文 Fontconfig、软件 WebGL），用同一互斥锁依次跑以下原生实测。以本目录外的绝对路径 R 指向隔离目录：

```bash
BELT_PASS=pairs   node tools/celestial-tests/arr-belt/replay-v3.mjs "$R/new" "$R/pairs-new"
BELT_PASS=default node tools/celestial-tests/arr-belt/replay-v3.mjs "$R/new" "$R/default-new"
BELT_PASS=control node tools/celestial-tests/arr-belt/replay-v3.mjs "$R/control" "$R/pairs-old"
BELT_PASS=default node tools/celestial-tests/arr-belt/replay-v3.mjs "$R/control" "$R/default-old"
BELT_PASS=drive   node tools/celestial-tests/arr-belt/replay-v3.mjs "$R/new" "$R/drive"
python3 tools/celestial-tests/arr-belt/package-v3.py "$R" SOURCE_COMMIT "$R/verify-output"
node tools/celestial-native-proof.mjs "$R/verify-output/native-proof.json"
```

真实机器的鼠标/键盘事件、帧调度、资源加载和默认飞行耗时并非确定性。窄视角比较使用相同实际机位及固定 ROI；不要用录像同一秒数冒充两版同机位。脚本验证两版定格曝光、公转角残差、控制前后机位和映射，但文件门禁不能判断美术质量。请独立看两段默认录像与接近阶段的全视口原件再签收。没有测试硬件 GPU、移动端或其他路线，未把它们列为通过。

本轮生产源码提交为 `bc2fe0104b5a40d12faf88684743412c205aea9c0ebd7da3972de69715a59b53`。两次独立空目录构建的 Atlas 和 Explore 均使用 cmp 逐字节相同。目标测试 5/5，含第 12 号替换、459 个原生矩阵不变、退出恢复和原有剖面/镜头，并实际重跑原版 guard（worker `dot-atlas-quasar-b31f2a7d`、slot 3、原锁 `d718ede5`）。guard 的 base 是旧认领基准 `29821064`，不是本轮生产宿主，二者不能互换。

第 12 号是先从 v2 原生巡飞里定位的，不是靠一张截图猜测材质。诊断构建读取游戏实际相机，对中央和四条偏移视线按近远取原生场景最近命中，144 个自然帧中记录到 11 次原带实例 12（含中心射线命中）。诊断构建不是证据版本，未把它的图当原生验收图。交付的 v2/v3 均来自独立、无诊断代码的冻结构建，并保留原始 framebuffer、相机、公转角、自然全过程和按键对照。最终几何归因另用 `mesh-coverage.mjs` 和两个实际定格状态复算。
