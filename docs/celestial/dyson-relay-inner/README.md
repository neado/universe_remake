# 聚能熔岩前哨星 · Inner Relay

**重做版 / 虚构岩质行星 / 组件证据** · `dyson-horizon` · `atlas-orbit:dyson-relay-inner` · Helios-IX Dyson

![近侧火山裂谷与远端恒星采集阵](rebuild/arrival.webp)

## 对照与取舍

![旧版、原机位新材质与重新构图，各为原始线性尺寸的 25%](rebuild/compare.webp)

[旧版 1280×720](evidence/arrival.webp) · [同机位重做](rebuild/same-camera.webp) · [重新构图](rebuild/arrival.webp)

第一张的亮线在整个球面绕圈，恒星又被行星挡住。第二张保留旧版经纬、滚转、光照向量、行星及恒星中心和半径，换为同一个三维地质场生成的错移断层、破碎边缘及暗区；恒星仍被遮挡。第三张才移动镜头并调整光向，让近景黑曜岩与远处恒星之间留出深空。凌日时可拖动采集翼；前景行星不随轨道相位滑移。

画面按[项目的蟹状星云复核方法](../../galaxy-visual-performance.md#奇观与星云深潜的画面对照)检查了全尺寸与四分之一缩图。优先看轮廓和暗隙，再看岩脊、沿裂谷聚集的热辐射和太阳边缘纹理。采集翼拆成恒星背面和前面两遍绘制，最后才叠加岩质行星，避免将遮挡做成亮线叠加。项目原先链接的蟹状星云实拍仅在本地，未作同机对拍，不宣称超越了某个倍数。

## 原图与可复核结果

九张 Canvas 组件图（含一个旧机位对照）与三张 Chromium 独立预览实拍：[原始文件和 SHA-256](rebuild/manifest.json)。上方拼图不计入原图。没有执行完整游戏、手机真机或原生登陆验收。

- 恒星与采集阵：[近轨初见](rebuild/arrival.webp) · [近接凌日](rebuild/transit.webp) · [掠日低轨](rebuild/grazing.webp) · [远离阵列](rebuild/departure.webp)
- 地貌：[黑曜岩省](rebuild/basalt.webp) · [夜面熔流](rebuild/nightside.webp) · [南极折带](rebuild/polar.webp) · [相对热辐射伪彩](rebuild/thermal.webp)
- Chromium 158：[拖动前](rebuild/stage-a.jpg) · [滑到末端](rebuild/stage-b.jpg) · [390 CSS 像素热像](rebuild/narrow-thermal.jpg)
- [旧版清单](manifest.json) 和 [旧版耗时](performance.json) 只对应原始提交，保留作追溯。

## 科学边界

这是行星而非中继站。恒星活动区、倾斜轨道、面板与行星的尺度和照明均为游戏设定；热像是无量纲合成伪彩，不是红外观测或表面测温。保留诊断标识，关闭普通标签也不会隐去热像提示。屏幕空间地形阴影仅近似可见侧对照，离屏结构没有精确投影。不提供地表模式。
- **理论来源**：Freeman Dyson [1960 年原始论文](https://doi.org/10.1126/science.131.3414.1667) 提议搜寻人工红外辐射；[NASA 技术迹象说明](https://science.nasa.gov/universe/search-for-life/searching-for-signs-of-intelligent-life-technosignatures/) 将废热列入可能搜索方向。这既不证实存在真实戴森结构，也不支持项目中虚构采集翼、耀斑、裂缝或大气参数。

## 接线

宿主每个会话独立创建观察器。只接受上述精确路由，邻居如 `dyson-garden` 和 `dyson-ice-outpost` 不得匹配。宿主提供 Canvas 2D（宽高均至少 200）和返回快照：

```js
const instrument = createDysonRelayObserver();
if (instrument.enter(route, snapshot)) {
  instrument.observe(ctx, {view:'transit', phase:0.25});
  // 在控制事件上更新 phase；离开时恢复同一份快照。
  const {returnTo} = instrument.exit();
}
```

`phase` 为 0 至 1，只有包含恒星的镜头启用。拖动只改变采集阵，地表、星野和光球不重算。普通模式每次将已缓存图像复制到宿主，适合共用画布；只有保证外部从不清屏的独占画布才可传 `retained:true` 跳过不变帧。需要强制重绘时恢复默认模式。退出丢弃缓存；只保留当前机位的分层数据。初次切换镜头包括 CPU 地形构造，建议在转场期间准备，不能每帧重建。

[1280×720 云端 CPU 计时](rebuild/timings.json)：八个机位首次绘制 313–635 ms。40 次相位更新中位 22.15 ms，p95 25.03 ms，无新增画布，回零像素一致。静态复制中位 9.81 ms，**未达到 8 ms 目标**；独占画布静止跳帧 p95 0.01 ms，未计入一次可见渲染。不是游戏帧率。

## 复验

在安装 `@napi-rs/canvas@0.1.100`、Playwright 与隔离 Chromium 的环境，从项目根目录运行下列命令。系统 Chromium 路径可由 `ATLAS_CHROMIUM` 指定。

```sh
T=tools/celestial-tests/dyson-relay-inner
node --test "$T/probe.test.mjs"
node "$T/render-evidence.mjs" /tmp/inner-relay-plates
node "$T/browser.mjs" /tmp/inner-relay-browser
node "$T/bench.mjs"
```

11 项 Node 测试通过。真实 Chromium 预览覆盖拖动、标签切换、退出、焦点恢复、重进、伪彩、窄屏和邻居拒绝，页面异常 0。可从静态服务打开 [交互预览](../../../tools/celestial-tests/dyson-relay-inner/preview.html?target=atlas-orbit%3Adyson-relay-inner&view=transit)。共享入口、实际路线接入和完整游戏进出恢复仍需协调方在同一构建复验。
