# 环带光学复用候选 · Vega-M2 × Vega d

**给协调员审阅的独立补丁，不是发展线改动或原生接线。** 此分支只提交提案文件；两个已交付的目标分支、队列、账本、共享渲染器与原生入口都没有改动。本轮不重新领单。两份目标候选目前仍各自独立，先保留它们的验收与冻结证据。

## 可以复用什么

- `createRingDepthProfile({ inner, outer, bands, gaps, modulation, maximum })`：径向带叠加、有软边的环隙衰减、条纹调制、可选上限。半径归一化由各天体定义（本例为赤道半径）。
- `directBeamTransmission(tau, mu, cosineFloor?)`：直射透射率 `exp(-tau / |mu|)`，`mu` 是光线与环面单位法线的点积；零光深在掠入射也保持透明。可选数值下限属于调用者，不是物理常数。
- 两个适配器是实用示例。新目标用自己的带宽、间隙、光深与调制，不必再手写测光公式。

**不统一** Vega-M2 的点源穿环、镜头、读数和 Canvas 2D；也不统一 Vega d 的云带、星光、环影／本体影、镜头和 WebGL2。Vega-M2 原有 5°–65° 采样范围和 Vega d 的掠入射下限保留，条带和噪纹参数不变。模块只计算薄环的直射光，不模拟多重散射或有限厚度，也不把这些虚构天体参数说成观测值。

## 适用基准与复验

独立补丁以两个候选的**源文件原样**为前置条件：

- Vega-M2：`3f90989f4eee6a243b99952d037ba730e51f26d93720f603405c7e1fe45e2dce`
- Vega d：`dee21b58cdbf018f9c353cf90f1b850b2d60a6ef0e810eb4a85f682a1c3c0047`

[补丁](ring-optics.patch)只含共享纯计算模块、两个适配器和共享单测，共 4 条代码路径。正式接线顺序：协调员先验收两份目标候选，再在独立集成工作树运行 `git apply --check .../ring-optics.patch`；确认无冲突才应用。若协调员改过前置源文件，先看差异，不强套补丁。目标内的视觉、公共入口和验收队列仍归协调员负责。

在含上述两份候选文件的独立工作树中：

```sh
git apply --check /path/to/ring-optics.patch
git apply /path/to/ring-optics.patch
node --test tools/celestial-tests/shared/ring-optics.test.mjs tools/celestial-tests/vegac-ii/check.mjs
```

要复现严格数值对照，把原样候选源和应用补丁后的源分别放在包含 `src/` 的 `original/` 与 `pilot/`，与 [verify-parity.mjs](verify-parity.mjs) 同级，执行 `node verify-parity.mjs`。本轮 30,002 次光深比较、298,507 次透射比较（含符号、极低角度和真空隙）严格相同；10 项单测通过。

组件冻结文件和 PNG 仅在私有试验工作区重新生成，不覆盖已交付原图。正式采用后重新冻结集成构建，再行验收；没有把局部组件通过当作原生游戏通过。

## 浏览器对照结果

两套原有组件浏览器验收均从冻结 HTML 回放；各 8 个不同场景，提取前后共 **16 对原始 PNG 逐字节相同**。对照覆盖旋转／视角、径向测光、窄屏、退出与重新进入。浏览器与字体设置在每一对内保持一致；[逐图 SHA-256](visual-parity.tsv) 是本次私有复验的凭据，原先交付的证据未改。打包源码变更会改变冻结 HTML 的摘要，这是预期行为。

- Vega-M2（Chromium 133.0.6943.0）：`bb3f8a6b213c633294379918d501c2f63eecc92958fa3ba44df2af9c58ec7643` → `97f230971e15fec31f670c1f25feb56429717693f67eac83f039ebd8f3b66854`。
- Vega d（Chromium 141.0.7390.0）：`15a0458d4c7617e913c1aef77979115c291767f9e1929401b147999995a706c8` → `c7d71f5e9818b63a0bcbb6a7a229be0bc814698793617b071b51f3368fa9a6e7`。

这个跨目标、仅包含提案文件的分支不伪称通过单天体 guard。两份原候选未改；对本提案另做路径白名单和补丁干跑。未改共享渲染器、目录或原生入口，未重跑原生游戏或测真实帧率。
