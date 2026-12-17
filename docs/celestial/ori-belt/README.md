# 猎户座冰岩主带：断航道

**候选组件，尚未接入原生游戏。** [首帧原图](evidence/01-track.jpg) · [10 张截图索引](evidence/README.md) · [相机、构建和原图散列](evidence/index.json)

- 系统 `ancient-gate`，物理 ID `ori-belt`，登记入口仅 `deep-approach:ori-belt`。场景内别名 `body:ori-belt`。它不是独立的 `ori-gate`，不申请该目标的接线或锁。
- 开发基准 `9d0c4a97b795f89044e7b6b4d45c00bf66b37955bd3a3d4b90de13400f96a7c0`，v2 领单 `6f6fe3d62ef91cc87abab3727de45585c4d7769578e5918b1e2b603e86f9552c`，槽 2。
- 候选分支 `atlas/dot-work/ori-belt/dot-atlas-6b22368fa88083eaa62bc98d5a22eee7/slot-2`。仅含 `src/celestial-observers/ori-belt/`、`tools/celestial-tests/ori-belt/`、`docs/celestial/ori-belt/`；不修改主入口、队列、共享渲染器、构建配置或依赖清单。

## 两个可复查的问题

1. 亮斑是反光还是露冰？在「崖壁」「冰锋」间切换，用拖动横移和滚轮缩放，再比较「露冰示踪」。明亮轮廓会随视线改变。伪彩以青绿表示模型设定的高露冰区、赭色表示覆尘，仍保留局部明暗，并不从照片测量成分。
2. 带内真有这么挤吗？从「薄层」转到「俯瞰」；保持相机不变切到「大块筛选」。隐藏半径低于 0.12 的模型碎块，总数由 8,802 变为 782。读数为整个局部样本的数量，不是屏内计数，更不是实测空间密度。观察断环前后碎块的视差，区分同向投影和真正的近邻。

### 观测、推演与虚构

- **观测参照**：[NASA 卡西尼号环系专题](https://science.nasa.gov/mission/cassini/science/rings/)介绍了土星环冰颗粒的尺度差异和低入射角下的长阴影；[ESA 罗塞塔号的 67P 露冰记录](https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Exposed_water_ice_detected_on_comet_s_surface)提供了暗色尘幔和露冰亮点的形态参考。参照的是两个不同的太阳系环境，不是对本带的观测，也没有搬用任务影像。
- **推演**：[Icarus，1994，自相似碰撞级联解析解](https://doi.org/10.1006/icar.1994.1010)的理想化微分半径谱为 dN/dr ∝ r⁻³·⁵。各尺度段按其条件分布抽样：若 u 在 [0,1) 均匀，r = [(1−u) rₗ⁻²·⁵ + u rₕ⁻²·⁵]⁻⁰·⁴。各层的数量预算独立指定，12 块主要冰岩独立造型，因此不能反推全带的质量谱或碰撞史。大块的近似遮光内核沿主星方向做软遮挡，结果按主要岩体顶点、小型碎块实例缓存。局部自阴影、粗糙度、微裂纹、透光与镜头光晕均为视觉近似，未做完整辐射传输或光谱反演。
- **虚构**：[游戏目录](../../../src/explore/explore-systems-catalog.js)中的蓝超巨星、散布着晶化碎冰与舰船残骸的主带是创作设定。原生环带半径 1360–1720、数量 460 保持不动。组件采用压缩空间的静态局部重建，断环、熏蚀龙骨、舱灯、背景色与碎块分布为本次原创，不代表原生坐标、真实时序或真实恒星附近冰的存留条件。这里不操纵飞船，不改变游戏图谱或存档。

## 给集成负责人的接线

入口模块 [index.js](../../../src/celestial-observers/ori-belt/index.js) 导出：

- `syncOriBelt(document, scene, resetFlightInput)`：建议放在 Explore 的 HUD 同步点，包括非目标状态。仅当当前星系与 `wonderDive.systemId` 均为 `ancient-gate`、活动进近的 `bodyId === 'ori-belt'` 且 `mode === 'body:ori-belt'` 才显示按钮。重复调用幂等。无自动接管，无共享样式、路由或原生岩带替换。
- `getOriBeltProbe(document)`：非目标为 null；打开后返回机位、通道、相机位置、缩放、样本数量、绘制调用及三角计数。
- `disposeOriBelt(document)`：应用销毁时调用。切换目标也会清理。重建期间暂挂当前进近，关闭时恢复原暂停值与焦点，并释放独立画布和 WebGL 资源。若初始化失败，恢复原暂停值并显示重试。

操作：点击「冰岩主带 · 重建观测」，选择 7 个机位，拖动或方向键改变视差，滑杆或滚轮变焦；数字键 1–7 换机位，C 循环通道，0 复位当前机位。Esc 先收起说明，再退出重建；也可点击「退出」。重建不是自动播放影片，空闲不持续刷新。

## 验证边界

| 对象 | 已实测 | 未验收 |
|---|---|---|
| 原生旧版唯一入口 | 协调方在上述开发基准的 Explore 构建 `cedfed983bcb9e77e2b6004c3ed540693fb61fb797321e8fe6b0c5d69612889d` 上确认精确目标、自动进近、相机变化、画面渲染、主动停止和再入，零页面错误。 | 这是未接入候选的原生基线，不能代替新功能验收。 |
| 新组件 | 真实 Three.js/WebGL 组件、模拟进近状态；正反路由判定，分布边界与中位数，7 机位、3 通道、6 次连续切换、拖动/滚轮/方向键/滑杆、复位、说明与 Esc、触控模拟、4 次打开、按钮退出、原暂停值/焦点/飞行键恢复、切出和再入、重复销毁，页面及控制台错误为 0。 | 新组件与原生飞控、游戏 UI、共享 GPU 的联动，真机触控、性能门槛和完整航次都未测。须由协调方接线后在同一新构建复核进入、观测、退出和重访，不判定为已集成。 |
| 协作检查 | 脚本 `status`、`next`、`guard` 已尝试；命令行 Git 在 fetch 时缺少 GitHub 凭据，**原版 guard 未通过**。连接器只读复核远端 OPEN、v2 同树单父链、固定起点、开发基准祖先、旧锁及槽 2 单一有效领单；另用协议脚本的 `permitted` 对本地清单做范围复核。 | 连接器和路径检查不等同于原版 guard。集成前须在已登录且有完整历史的候选工作树重跑。 |

### 独立复测

在隔离副本的项目根目录使用 Node 24、Three.js 0.160.1、esbuild 0.24.2、Playwright Core 1.66.0。可通过 `CHROME_PATH` 指定本地 Chromium；本轮使用独立测试依赖 `@sparticuz/chromium@158.0.1`、Chromium 158.0.8127.0、SwiftShader、Noto Sans CJK。使用独立临时目录与可写字体缓存；不要改共享依赖配置。

```sh
node tools/celestial-tests/ori-belt/verify.mjs /tmp/ori-belt-evidence-new
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 2 --id ori-belt
```

脚本将入口打包为独立 IIFE，在内存中对实际载入字节计算 SHA-256，随后使用浏览器 UI 操作与截图，不导入离线图片。一次中间版截图在 30 秒超时，未采用该轮任何图；把遮光从逐像素循环改为初始化缓存，截图等待上限放宽到 90 秒后，从头完整重跑。无设备间逐像素一致性承诺。
