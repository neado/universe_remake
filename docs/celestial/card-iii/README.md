# Argos III · 坑壁的日出

**候选组件，尚未接入原生游戏。** [11 张实拍索引与构建](evidence/README.md) · [冻结交互版](evidence/frozen.html)（下载后用支持 WebGL 2 的浏览器打开）。第 04 景把光源高度角从 7° 调到 45°，观察中央峰前的阴影如何缩短。切到反照率通道后，坑壁明暗消失，浅色射纹仍在。

| 归属 | 值 |
|---|---|
| 物理 ID / 别名 | `card-iii` / `moon:carina:card-iii` / Argos III |
| 唯一登记入口 | `atlas-orbit:card-iii`，层级 07，`carina` → `carina-d` → `card-iii` |
| 开发基准 | `798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc` |
| 工作者 / 槽 / v2 锁 | `dot-atlas-quasar-b31f2a7d` / 7 / `63482c4e843204e0dd87d4f46150f663b7b13be8d8dad8f5cc155c11b865c400` |
| 候选分支 | `atlas/dot-work/card-iii/dot-atlas-quasar-b31f2a7d/slot-7` |

## 科学边界

- **观测类比仅限真实月球。** [NASA · Moon Craters](https://science.nasa.gov/moon/lunar-craters/) 解释了抛射物落回表面形成明亮射纹的机制。[NASA · Moon Viewing Tips](https://science.nasa.gov/moon/viewing-tips/) 说明为什么在明暗交界线附近更容易辨认山体和坑链。本组件不导入月球图像，也不把月球数据归到 Argos III。
- **推演。** 在准星对应的理想球面切平面上，一根与平面垂直的直杆，在平行光、无遮挡、光源高度角 α > 0 时有影长 / 杆高 = 1 / tan α。7° 时约 8.14，45° 时为 1；α ≤ 0 不给有限值。近地平线对此角度很敏感。读数不由图像反演，也不代表坑深、实测尺度或天体半径。渲染对该球面法线构造单位光向；在局部高度纹理沿光向取样十次估算遮挡，不能替代长距离投影、精密地形或食甚计算。
- **虚构。** [目录记录](../../../src/data/star-systems-catalog.js#L305-L313) 给出了游戏里的 Carina d、卫星名、配色、显示尺寸和初相。坑壁、背面、射纹、云带、环隙、光源与天体间距均为程序设计，非实测。环巨星是单独压缩的背景层；“反照率”为相对亮度示意，边缘作视觉衰减；“等高线”用假色和相对级差，不标米制。未给卫星指定仓库外的物理参数。

## 交给协调员的接线

1. 仅在近轨真目标为 `card-iii` 时，由共享入口提供可聚焦、已定尺寸的独立容器并暂挂飞行输入。不要把母星、前两颗卫星、地表或探索模式映射到此入口。
2. 延迟导入 [index.mjs](../../../src/celestial-observers/card-iii/index.mjs) 的 `mountObserver(host, {onExit})`。返回的 `destroy()` 幂等；用户按退出、Esc 或 X 会先释放监听、帧、ResizeObserver、WebGL 纹理和组件，再调用一次 `onExit`。说明面板打开时 Esc 先收起。外部切换目标时直接 `destroy()`，由宿主恢复原镜头、目录焦点和按键，不重复回调。
3. 三通道共享同一高度及亮度场；拖动或方向键转动，1–8 复位至对应机位。组件自带 Shadow DOM，不注入共享样式。WebGL 2 不可用时显示原因，保留退出。
4. 接线后冻结集成构建，重测主图谱选择 → 近轨 → 打开新组件 → 观测 → 关闭 → 原目录 → 重入；重点检查输入穿透、所选父子级、重进和资源释放。该阶段**未测**，不能代替验收。

## 复验

- **组件渲染通过：** 冻结文件中独立操作八个机位、光角滑块、夜侧、反照率开关、拖动、数字键、说明面板、Esc 退出、390×844 模拟窄屏重进及最后一个按钮退出。另查了 844×390 和 375×600 布局。未测试真机、低端硬件或上下文丢失后的实机恢复。
- **旧版原生基线通过：** 未插桩、未引入候选代码的主图谱，导航搜索 `card-iii`，选中 Argos III 和 Carina d，4 进入近轨，第一视角 → V 追尾 → X 返回原对象，4 再进、X 再回。没有把“登陆”当作登记的近轨入口。浏览器探针检查页面异常及非 404 控制台错误，不对所有可选资源或日志作保证。
- **目标测试与原版 guard：** 从仓库根目录执行下列命令，先核对已提交证据，重拍请设置独立输出目录。原版 guard 依赖有权限的 origin 及完整历史。

```sh
T=tools/celestial-tests/card-iii
E=docs/celestial/card-iii/evidence
npm ci
node --test "$T/test.mjs"
(cd "$E" && sha256sum -c SHA256SUMS)
node tools/dot-coordination.mjs guard --worker dot-atlas-quasar-b31f2a7d --slot 7 --id card-iii
```

重拍环境：Linux x64，Node 24，仓库锁定的 esbuild / Three.js，外部 Playwright 1.62.1，独立 Chromium 138.0.7204.0、SwiftShader、Noto Sans CJK SC 和 DejaVu Sans。系统 Chromium 仅为失效包装器，使用独立临时目录中的 `@sparticuz/chromium@138.0.2`，程序等解包完成才启动。下例不改共享依赖。其他系统可改用 Playwright 自带的浏览器（不设 ARGOS_RUNTIME），字体路径需按实际系统调整；截图像素受硬件、字体和时序影响。

```sh
R=$(mktemp -d)
export ARGOS_RUNTIME="$R" ARGOS_OUT="$R/output" TMPDIR="$R/tmp"
export XDG_CACHE_HOME="$R/cache" XDG_CONFIG_HOME="$R/config" HOME="$R/home"
mkdir -p "$TMPDIR" "$XDG_CACHE_HOME" "$XDG_CONFIG_HOME" "$HOME"
export FONTCONFIG_FILE="$PWD/$T/fontconfig.xml"
fc-match 'Noto Sans CJK SC:lang=zh-cn'
fc-match 'DejaVu Sans:charset=21b3'
npm install --prefix "$R" @sparticuz/chromium@138.0.2 playwright@1.62.1
export NODE_PATH="$R/node_modules"
node "$T/freeze.mjs"
node "$T/component.mjs"
node build.mjs
(cd dist && sha256sum -c "../$E/native-build.sha256")
flock /tmp/atlas-quasar-game-b.lock node "$T/native.mjs"
```

变更仅在 `src/celestial-observers/card-iii/`、`tools/celestial-tests/card-iii/`、`docs/celestial/card-iii/`。以本候选分支相对上列基准的 Git 差异为补丁；未接共享入口、合并、发布或部署。
