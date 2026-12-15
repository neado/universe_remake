# 土星星环 · 恒星掩星教学仪器

这是可独立打开的实验场景，不是主图谱的默认入口。它不替换已有土星星环、追光航线、船帆座或蟹状星云。

在仓库根目录执行：

```sh
npm ci
node tools/saturn-occultation/build.mjs
node tools/saturn-occultation/check.mjs
node tools/saturn-occultation/check-offline.mjs
```

双击打开生成的 `dist/saturn-occultation.html`。不需要启动服务器或联网；没有 WebGL 时自动改用二维环带和光变图。源码建置用仓库已经锁定的 Three.js 和 esbuild，不引入另一套依赖。生成的 HTML 不入库。

## 怎么玩

1. 先看「无遮挡」的基准，拖动滑杆由外而内扫描。试试「恩克缝」和「卡西尼缝」两个点，观察星光怎么恢复。
2. 再看较暗的 B 环。到 A 环切换「60°」和「22°」，比较同一半径的星光。低角度路径更长，归一化透射率更低，但同一点的法向光学深度不变。
3. 琥珀色是射入星环的星光，青色是穿过星环后的星光。低角度曲线仍显示琥珀色的 60°参照。扇面颜色用来定位，不是实际摄影颜色。

## 观测与模拟的边界

- [NASA UVIS 仪器](https://science.nasa.gov/mission/cassini/spacecraft/cassini-orbiter/ultraviolet-imaging-spectrograph/) 和 [Cassini 2017 年 8 月掩星事件](https://science.nasa.gov/missions/cassini/cassini-significant-events-80917-81517/) 解释背景星光如何经环带衰减；实验不是某次实际事件的重放。
- [NASA PDS 土星环边界表](https://pds-rings.seti.org/saturn/saturn_rings_table.html) 提供近似半径。B 环外缘可变；本图以 PDS 卡西尼缝内缘的约 117,500 km 作共用分界。恩克缝嵌在 A 环内。半径从土星中心量起；未画出的 D 环与更外区域不等于不存在。
- [PDS UVIS 用户指南](https://pds-rings.seti.org/cassini/uvis/UVIS_Users_Guide_v2.pdf) 说明如何由光变估计法向光学深度；给定教学深度 τ 和环面夹角 B，薄层模型取 I/I₀ = exp(-τ / |sin B|)。60°、22°和模拟数据均为自选示例，低于 12°不套用该演示。未模拟衍射、自引力尾迹、光子噪声或真实载人安全航路。需要实测时去 [NASA PDS 光变档案](https://pds-rings.seti.org/cassini/uvis/access.html)。

## 接线与验证

`instrument.js` 的 `createSaturnOccultationInstrument()` 挂到任一 Three.Scene；用 `setPhase(0…1)`、`setAngle('high'|'grazing')`、`readout` 与 `frameCamera(camera)`，卸载时 `dispose()`。不调用计划任务、主摄像头、游戏存档或航线控制。后续若接土星观测台，应作为独立光路仪器通道加载，不能按原土星环渲染网格比例反推公里。

定向测试覆盖 1,501 个位置、665 个曲线采样、5 种取景比例和真实 Three.js 对象的端点/曲线联动；打包入口另验证无 WebGL 降级、角度切换与快速定位。不是 Windows 真机 WebGL 像素验收。
