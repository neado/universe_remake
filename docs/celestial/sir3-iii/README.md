# Canis III · 天狼星系第三卫星

**候选，等待协调员接线和复验。** [10 张原图与冻结组件](evidence/README.md) · [哈希清单](evidence/SHA256SUMS)

| 项目 | 记录 |
|---|---|
| 物理 ID / 唯一登记入口 | `sir3-iii` / `atlas-orbit:sir3-iii` |
| 目录别名 | `moon:sirius:sir3-iii` → `sirius` → `sirius-3` → `sir3-iii`（Canis III） |
| 工作者 / 槽 | `dot-atlas-6b22410800b483e89ac0919180dba1e9` / 2 |
| 领取账本 | `atlas/dot-claims-v2`，锁 `9ffb069795d13d492262fbf7b2f2d171549176feb6f88c01e0ce8866f5afa2c0` |
| 候选分支 | `atlas/dot-work/sir3-iii/dot-atlas-6b22410800b483e89ac0919180dba1e9/slot-2` |
| 开发基准 | `b420d0c695a64c41194bb7972dc4c515c1a326442059b548ef0c39cfbf899a7a` |
| 组件冻结 HTML SHA-256 | `d85ff3eda94efdc1f6b8c4f70c1de0ce92108823385696dec407cec4e0d9f0f3` |
| 旧版原生 app.js SHA-256 | `7b03ca794b706bc5c22ad38c876a84befbcd355c7231361dfb803ad409b7c550` |

## 观测、推演和虚构

- **观测事实**：[NASA / Hubble 的天狼星双星资料](https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/)说明天狼星距地球约 8.6 光年，天狼星 B 是白矮星。白矮星不是本画面中的环行星。
- **类比与推演**：[NASA 撞击坑](https://science.nasa.gov/moon/lunar-craters/)和[月面观测](https://science.nasa.gov/moon/viewing-tips/)介绍了月球的抛射物放射纹和低角度照明下的明暗对比。组件借用形态与照明原理，未复制照片、网格或高程数据。
- **虚构**：宽环巨行星 Sirius III 与 Canis III 沿用游戏目录，不是已测定的天狼星系行星和卫星。双沟、盆地、极区坑群、相位、经纬度、补光和母行星位置均属场景设定。
- **模型边界**：种子化二维地形场生成坑缘、抛射纹及断沟，法线改变局部光照；极点附近平面采样抑制经线收束。正交球面、单一方向光、经验明暗过渡、环面遮挡与近似阴影均为视觉模型，不求解轨道、物质组成、精确投影或地形自阴影。高程图仅示相对高低，缩放倍数相对各自机位。

## 协调员接线

只提供[独立模块](../../../src/celestial-observers/sir3-iii/index.js)、[测试与采集脚本](../../../tools/celestial-tests/sir3-iii/)和本目录。候选补丁就是分支对上述开发基准的差异，未改共享入口、目录、渲染器、构建脚本或队列。

1. 在原生 `atlas-orbit` 的 `sir3-iii` 目标就绪后提供单独的有尺寸容器；不要替换公共画布。暂停底层游戏输入和渲染，保存目录选择、相机、焦点与当前观测状态。模块在导入时不访问 DOM。
2. 动态导入 `mountCanisIII`、`target`，按目标 ID 分流，调用 `const view = mountCanisIII(host, { onExit })`。创建独立 Shadow DOM 和 WebGL 2 上下文；不支持 WebGL 2 时捕获异常并留在原生观测界面。组件不写存档。
3. 组件提供 `view.go(0…7)`、`view.snapshot()` 及幂等 `view.dispose()`。退出键或 Escape 会销毁组件后调用 `onExit(target)`；宿主主动换页时自行调用 `dispose()`。协调员负责解除暂停、恢复原生选中及镜头，防止输入穿透，再在同一集成构建下验收进入、操作和退出。

## 分开验收

| 范围 | 状态与实测动作 |
|---|---|
| 组件渲染 | 通过。冻结 HTML 进入、8 机位前后和直接跳转、拖动、滚轮、复位、中断拖动、相对高程、科学边界、键盘、退出恢复焦点、390 × 844 窄屏再入与缩放、844 × 390 横屏退出。无脚本、网络、WebGL 断言错误。 |
| 旧版原生游戏 | 通过。原版 `node build.mjs`，经已有 `#atlas` 还原至天狼星目录，点击 Canis III，核查系统、母行星及卫星 ID，按 4 进入近轨，V 切换追尾，X 返回。实际选中与完整返回元组一致；不声称返回动效每帧相同。 |
| 新组件的原生验收 | **未接线、未测**。不能把以上两项合并算作原生新功能通过。此 ID 无其他登记入口。 |
| 其他未测项 | 真机触控、非 Chromium 浏览器、硬件 GPU 性能、完整发布门禁、协调员集成复验。 |

两套采集使用相互独立的无头浏览器进程和回环只读服务。Chromium 138.0.7204.0（独立解包 `@sparticuz/chromium@138.0.2`）、Playwright 1.62.1、SwiftShader，桌面 1360 × 820。Fontconfig 已检，组件实际使用 Liberation Serif 与 Noto Sans CJK SC；另核看原图中英文与亮面遥测底板。截图保留原始 PNG，不以像素哈希相等要求其他 GPU 重现。

## 复核

Node 24.24.0，锁文件依赖（esbuild 0.24.2）。测试依赖和浏览器缓存置于目标独立临时目录；从干净副本运行，避免向协调仓写入构建或工具日志。采集脚本通过 `createRequire` 查找 Playwright；可用 `NODE_PATH` 指向临时安装，`CHROME` 指向已完成解包的 Chromium。将 `CANIS_OUT` 设到仓库外。

```sh
node tools/celestial-tests/sir3-iii/check.mjs
node tools/celestial-tests/sir3-iii/freeze.mjs
(cd docs/celestial/sir3-iii/evidence && sha256sum -c SHA256SUMS)
npm run check:targeted -- --no-cache --files src/celestial-observers/sir3-iii/*.js tools/celestial-tests/sir3-iii/*.mjs
CANIS_OUT="$TMPDIR/canis-component" node tools/celestial-tests/sir3-iii/capture.mjs
# 对上述基准的旧版原生 dist 执行；不要用这个脚本冒充新版集成验收。
CANIS_OUT="$TMPDIR/canis-baseline" node tools/celestial-tests/sir3-iii/native.mjs dist
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 2 --id sir3-iii
```

目标合约、确定性地形、冻结构建重构和原图哈希均通过；targeted 实跑 **35/35**，不读缓存。旧版原生验证脚本拒绝不同的 app.js 指纹。冻结复核默认只比较；仅在有权更新组件证据时才用 `freeze.mjs --write` 后重新采集。领单有效性与目录范围由原版 guard 独立核查。
