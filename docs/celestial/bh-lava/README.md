# 穆斯塔法裂壳星 · 双波段热测

**候选，未接入原生游戏。** 物理 ID `bh-lava`，星系 `gargantua-bh`，目录名「穆斯塔法裂壳星」，类型「构造破碎玄武岩熔岩星」。本目标只有 `deep-approach:bh-lava` 一条登记入口；不包括同系统的 `bh-moon`。见[截图与冻结件](evidence/README.md)。

## 可以复现的观察

在 [frozen.html](evidence/frozen.html) 本地打开并点「进入观测」。先将光圈缩到 5 px，选择 04 环湖，固定对照，再把半径放大到 80 px。该次 1440 × 900 采样，探针保持在画布 (949,354)，视场纳入冷壳后：

|光圈半径|热浆投影占比|1.6 µm 亮温|4.8 µm 亮温|
|---|---:|---:|---:|
|5 px|88.68%|1441.8 K|1398.0 K|
|80 px|24.23%|1193.7 K|895.3 K|

同一块地表，长波亮温下降约 503 K，短波只下降约 248 K。短波对少量高温组分更敏感。选择「划屏」拖动横杆，对照同一处裂纹在两条热图上的差别。点按、拖动或聚焦画布用方向键移动采样点，Shift 加快；星外不读数。换站重新对准局部热区，固定对照保持原读数。Esc 先关说明，再退观测。

## 科学边界

- **观测类比**：[NASA/JPL，Juno 的 Chors Patera 红外图](https://www.jpl.nasa.gov/images/pia26371-juno-captures-lava-lake-chors-patera-on-io/)。JIRAM 于 2023-10-15 在木卫一获取的 4.5–5 µm 辐射图显示亮边。中心冷壳与边缘裸露熔岩是科学团队的解释。没有把木卫一影像、温度或尺度当作本星的观测。
- **推演**：参照 [NASA Ames eMAS 校准指南](https://asapdata.arc.nasa.gov/emas/reference/guide.html) 中的普朗克辐亮度关系。这里不是仪器模拟器：以单色理想通道代替带宽积分，单位发射率，无反射、气体吸收、视线多层、重力红移及噪声。设冷壳和热浆分别为 360、1470 K，均为示例假设。λ 用 µm，温度用 K，B 的单位为 W m⁻² sr⁻¹ µm⁻¹：

  `B(λ,T) = 1.191042972e8 / (λ⁵ × expm1(14387.76877/(λT)))`

  `L(λ) = f × B(λ,1470) + (1−f) × B(λ,360)`

  将 L 反解为单黑体亮温，不用两个温度的算术均值。f 是光圈内有效地表像素的等投影面积平均热浆份额，排除天空。像素级热图对每个 f 单独反演并查色，图例 360–1470 K；探针先汇总再反演。热图不测量合成色或辉光。不同缩放和窗口使光圈覆盖范围改变，光圈单位为 CSS px，不是地表距离。
- **虚构**：星体、潮汐成因、玄武岩地貌、三处塌陷盆地、背景吸积盘和光照都属美术设定。固定噪声场、扭曲细胞边界与程序化湖缘构成共享坐标场；它不是地质动力学、广义相对论光线追迹，也不是八次独立天文观测。

## 交接给协调员

1. 在 Deep Explore 的 `gargantua-bh` 中只对 `deep-approach:bh-lava` 提供入口。按需导入 `src/celestial-observers/bh-lava/index.mjs` 的 `mountObserver`。传入已连接、有明确宽高的独占宿主与 `{onExit(id){…}}`。例：`const handle = mountObserver(host, {onExit: restoreFlight});`。Shadow DOM、Canvas 2D，不替换共享 Three.js 渲染器。
2. 宿主暂停飞行输入及游戏级快捷键，保留镜头、系统和原焦点；退出回调收到 `bh-lava` 后还原。切换星系、路由销毁时调用可重复的 `handle.destroy()`（不回调）；`handle.snapshot()` 可读当前探针。注意首次生成地貌和换站是同步计算，最大栅格 1600 × 1000，尚未测低端设备帧时或整场景内存预算。
3. 在**同一接线后构建**重测登记入口进入、换站、两波段、光圈、退出、重新进入及飞行输入恢复，另留原生证据。未测新组件原生验收、手机真机、其他浏览器、自动飞抵终点、全游戏通关与部署。未触碰入口、目录、共享构建、队列或账本。

## 复核

从仓库根目录执行。记录环境为 Node 24.24.0、esbuild 0.24.2、Playwright 1.62.1，浏览器为独立解包的 @sparticuz/chromium 141.0.0（运行时 141.0.7390.0），通过 CHROMIUM 指定。为每槽提供独立临时目录、Fontconfig 缓存和浏览器；不复用已有会话。原生复核在干净的基准副本用 three 0.160.1 运行 `node tools/build-explore.mjs`，只读使用其产物。下列原生脚本会启动一个完整游戏浏览器，须先取得并发名额。

```sh
T=tools/celestial-tests/bh-lava
E=docs/celestial/bh-lava/evidence
OUT=$(mktemp -d)
node "$T/test.mjs"
node "$T/freeze.mjs" "$OUT/frozen.html"
cmp "$OUT/frozen.html" "$E/frozen.html"
(cd "$E" && sha256sum -c SHA256SUMS)
node "$T/capture.mjs" "$OUT/frozen.html" "$OUT/component"
node "$T/native.mjs" "$BASELINE" "$OUT/native"
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 7 --id bh-lava
```

`BASELINE` 指向独立干净构建的 `dist/explore/atlas-explore.html`。动态游戏帧不承诺逐字节复现。原版 guard 只检验本地分支、锁、范围等，不代表游戏验收或已合入。

**补丁边界**：`src/celestial-observers/bh-lava/` 仅 index、model、terrain、render、styles 五个 .mjs；`tools/celestial-tests/bh-lava/` 仅 test、freeze、browser、capture、native 五个 .mjs；`docs/celestial/bh-lava/` 仅本说明及 evidence。候选分支相对 `79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3` 的单提交即补丁。锁 `54f0379ad1b6cbb6db25ae81d0740bbc474c014ad9fe4e66559248f68b29969f`。
