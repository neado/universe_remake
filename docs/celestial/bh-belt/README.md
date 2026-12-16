# 洛希碎岩陨石带 · 潮差测绘

[看原图与冻结构建](evidence/README.md) · [组件操作记录](evidence/component.json) · [原生基线记录](evidence/native-baseline.json)

- 稳定 ID：`bh-belt`，系统 `gargantua-bh`，唯一登记入口 `deep-approach:bh-belt`。不是 `bh-core` 或外侧碎石带。
- 基准：`79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3`。槽 6，v2 锁 `9f8c7d06956d6d08030b81fc0bae8aa238de10238a12f82e5a9c4d23ee097b13`。
- 本候选只涉及 `src/celestial-observers/bh-belt/`、`tools/celestial-tests/bh-belt/` 和 `docs/celestial/bh-belt/`。补丁为该候选与基准的 Git 差异。没有更改共享入口、目录、渲染、构建或队列。

## 观察任务

从外缘向内拖动，在同一机位比较岩块两端的差分加速度。切换八个机位，观察岩层在不同盘光下的剪影与地形。开启「潮差箭头」时自动给主要岩块留出标尺空间；金箭头沿径向相离，青箭头沿垂向相向。每次换机位会重新载入该机位的预设半径和箭头状态。

所有画面由原生 Canvas 2D 在运行时生成，未嵌入任何截图或天文影像。每个机位有独立的盘光投影、带宽/曲率、主岩体高度场与撞击坑。背景分开计算暗尘遮蔽和星云发光；岩块依同一高度场推导法线和自阴影。主岩块以外的 419 个颗粒使用 23 个预制程序岩体的深度排序实例，视域外或相互遮挡者不限，亮尘不计入岩块总数。只在切换机位、变更尺寸时重建较重的图层；拖动时复用缓存并重绘视差和箭头，无持续渲染循环。它是交互式光学图解，不替换现有 3D 飞行。

## 观测、推演、虚构

1. **观测参照**：[NASA / Hubble：AT2022dsb](https://science.nasa.gov/missions/hubble/hubble-finds-hungry-black-hole-twisting-captured-star-into-donut-shape/) 用紫外光谱研究恒星被撕裂后的物质。这不是对游戏中黑洞、岩带、岩块材质或颜色的观测。
2. **推演**：在牛顿点质量场 `a = -GM r / |r|³` 中，取远小于半径的同一间隔 L。线性化后径向相对加速度为 `+2GM L / r³`；两个正交横向分量各为 `-GM L / r³`。以外缘径向量为单位，`k=(920/r)³`，横向为 `-k/2`。内缘 k≈2.47649，外缘 k=1。箭长只表现比值，非真实变形、破裂时间或下落速度。未给定真实质量、自引力、强度或轨道状态，不求洛希极限，不把牛顿近似外推到视界附近。
3. **光学参照**：[NASA SVS 黑洞吸积盘示意](https://science.nasa.gov/svs/black-hole-with-accretion-disk-visualization/) 说明盘后侧的弯曲光路、接近侧增亮和暗影与视界的区别。这里只用手工投影曲线、分层噪声、非对称亮度作定性说明，不追踪克尔测地线，不模拟恒星像反转，也不由画面反推自旋、尺寸或视角。
4. **游戏虚构**：[探索目录](../../../src/explore/explore-systems-catalog.js) 的 `innerR=680`、`outerR=920`、`count=420` 属于虚构场景。u 为局部视觉单位，不等于 km、引力半径或实际距离。光照、盘色、岩屑种类、尘埃浓度和相机位置均为原创美术设定，近景采用夸张比例。

## 协调员接线与复验

从 [index.js](../../../src/celestial-observers/bh-belt/index.js) 导入 `mountBhBelt(host,{onExit})`，只在 `gargantua-bh / bh-belt` 锁定后通过用户主动动作打开。传入已定位且有尺寸的容器，宿主负责暂停飞控、释放指针锁、阻断游戏全局快捷键并保存原摄像机、目标与焦点。函数返回 `{getState, dispose}`。退出按钮或 Esc 卸载后调用 `onExit(snapshot)` 一次；「依据」打开时第一次 Esc 仅收起它。外部强制切场时调用幂等 `dispose()`，不会回调。宿主需在退出、切换和异常时恢复原生状态。

**新组件原生接入未测。** 还需协调员在同一冻结游戏版实走进入、操作、退出与再入，验证全局按键、焦点和飞控无残留。原版 `approachWonder` 按网格中心及缺省半径 18 计算停距（本次返回 34.64），不是以 680–920 的实际环带扇区为目标。建议另核近侧扇区取点及安全停距；本轮只确认飞近启动、观测、取消，不能结论为自动抵达。未测真实手机、低端 GPU、主图谱联动、跨页存档或发布版。切换高分辨率机位涉及 CPU 光场计算，未做集成帧耗时验收。

## 复跑

在仓库根目录，使用 Node 24.24.0、可由 Node 解析的 esbuild 0.24.2、Playwright 1.62.1，独立无头 Chromium 133.0.6943.0。由测试环境提供 `CHROMIUM`、隔离的临时/字体缓存，`OUTPUT` 目录须在工作树外；`NATIVE_DIR` 指向在基准版用原版构建脚本生成的独立 Explore 目录。不要把探针放进游戏；不要占用前台窗口。

```sh
T=tools/celestial-tests/bh-belt
node --test "$T/model.test.mjs"
node "$T/freeze.mjs" --check
OUTPUT="$PRIVATE_OUT/component" node "$T/capture.mjs"
OUTPUT="$PRIVATE_OUT/native" node "$T/native.mjs"
(cd docs/celestial/bh-belt/evidence && sha256sum -c SHA256SUMS)
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 6 --id bh-belt
```

`freeze.mjs` 不加 `--check` 会从源码重新冻结组件。原版及组件均从各自的单 HTML 离线打开，未向游戏注入测试状态。三项模型/目录测试覆盖整段半径、有限差分、越界、唯一入口和八机位。组件测试另有 390×844 及 844×390 触控模拟，相应窄屏检查图不计入主证据。字体检查命中 Noto Sans CJK SC 和 DejaVu Sans Mono，原图复看了中英文及箭头。原生游戏和组件的通过条件不同，以各自 JSON 为准；动态游戏重跑不保证截图字节相同。
