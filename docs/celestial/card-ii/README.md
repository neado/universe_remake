# Argos II · 环影测光

[11 张原图和 SHA-256](evidence/README.md) · [冻结组件](evidence/argos-ii.html) · [接线入口](../../../src/celestial-observers/card-ii/index.js) · [取样与投影](../../../src/celestial-observers/card-ii/model.js)

**候选，不是已集成版本。** 进入组件，选 04，把探针从金色亮窗移到旁边暗带，观察透光率的落差。再切到 05，探针在夜侧：即使环带透光率超过 80%，直射通量仍为零。这个对比用来区分“被环遮住”和“月面背向光源”。

## 身份和交接

| 字段 | 值 |
|---|---|
| 物理目标 | `card-ii`，Argos II，Carina d 的第二颗卫星，非 Argos I 或 III |
| 登记入口（1/1） | `atlas-orbit:card-ii`；导航键 `moon:carina:card-ii` |
| 目录来源 | [星系目录](../../../src/data/star-systems-catalog.js) 中 `carina → carina-d → card-ii`；显示色 `0xaabce0`，舞台半径 0.34，初始相位 1.9，均不是测量结果 |
| 工作槽 | `dot-atlas-quasar-b31f2a7d`，6；[已读回领单](https://github.com/neado/universe_remake/commit/4330a3ed5c75c4d60203a29fcf4d9e9ebe69c0b7e41731b32e4ccf9e76ea9664) |
| 起点 | [atlas/development 的冻结基准](https://github.com/neado/universe_remake/commit/798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc) |
| 候选补丁 | 分支 `atlas/dot-work/card-ii/dot-atlas-quasar-b31f2a7d/slot-6` 相对起点的提交；`git diff --binary 798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc HEAD` 可导出 |
| 文件边界 | `src/celestial-observers/card-ii/`（模型、界面、WebGL 2 渲染）；`tools/celestial-tests/card-ii/`（探针、构建、实拍、校验）；`docs/celestial/card-ii/`（交接与证据）。[清单](evidence/source.json)另列基准只读输入。 |

**请协调员接线**：只在原生近轨命中该卫星后提供“环影测光”操作。暂停原生渲染与飞行输入，保留相机、选中目标及焦点，释放指针锁，再按需导入本目标的 `index.js`。将已经挂载的 HTML 容器传入：

```js
const observer = mountObserver(host, {
  id: 'card-ii', route: 'atlas-orbit:card-ii',
  onExit: ({ reason }) => restoreOrbit(reason)
});
```

这里的 `host` 和 `restoreOrbit` 由协调端提供；不要只按名称前缀匹配。组件用自己的 Shadow DOM、模态对话框和 WebGL 2 画布，按需重绘，不写存档、目录或共享渲染器。页面内支持点击/方向键取样、八视点、开角与偏移滑杆、透光率伪彩、复位、退出按钮和 Esc。宿主切换路线时调用 `observer.dispose()`，幂等释放事件、观察器、帧回调及 GPU 资源；退出通知只发一次。接线后要在同一冻结游戏构建重新实测原生进入、观测、退出、再入和状态恢复。

## 科学边界

- **真实观测，仅作参照。** 卡西尼在土星拍摄到环带与缝隙投射的不同阴影，见 [NASA · Me and My Shadow](https://science.nasa.gov/resource/me-and-my-shadow/)。[NASA · Fractured World](https://science.nasa.gov/resource/fractured-world/) 展示的是土卫二的假彩色裂隙。以上不是本目标的影像，未将照片贴入组件。
- **理论推演。** 参考 [Hedman & Nicholson (2016)，第 6 页](https://arxiv.org/pdf/1601.07955#page=6) 的恒星掩星透射关系：`T = exp(-τₙ / |sin B|)`。本组件把环的一小段近似为平行薄屏，使用与入射方向垂直的投影轴。以单位球面法线 n、光源方向 L、投影轴 k 和偏移 s 计算 `u = (n·k − s) / 0.61`，经共享的 2048 样本 R8 表取得假设法向光深。折线横轴为投影坐标 −1 至 +1 个显示半径 R，纵轴为 T；金点是探针对应投影位置。开角 B 为 5° 至 80°，这里只隔离光程效应，不重算环的投影宽度。相对直射通量 `T × max(0, n·L)` 归一到无遮挡且正对光源时的值。伪彩用紫到金区分透光率，并保留少量地形和边缘明暗；应以数值而非屏幕像素测光。
- **虚构。** Argos II、母星环结构及环与卫星的相对位置均属游戏设定。视点是八组独立几何，不是时间序列或真实星历。地貌程序生成，冷蓝色与裂隙不代表已知物质成分；母星只作背景参照，光照和比例不与投影联立。未求解有限恒星盘、多重散射、衍射、热平衡、卫星真实半径或水冰存续。地貌通道另有表面粗糙、环境补光与显示映射，不等于辐射计。

## 实测和复现

| 对象 | 已验证 | 未覆盖 |
|---|---|---|
| 独立观测组件 | 冻结单页实测进入、八视点、开角与偏移、切换通道、复位、鼠标与方向键读数、按钮退出、焦点恢复、重进及 Esc。模型 4 组断言通过。 | 窄屏为 412×880 浏览器视口，不是真机或触控验收。 |
| 未接线的旧原生主图谱 | 隔离只读 HTTP 的原版分块构建：导航精确选 Argos II，点“轨道”进入，V 追尾观测，X 返回同一卫星，再入再退。 | 其他入口、地表、探索、战斗、低端 GPU、真机及线上环境未验。 |
| 接线后的新组件原生验收 | 尚未接入，**未测**。 | 需由协调员在集成构建实测，不能用上两项替代。 |

在完整干净的候选工作树根执行以下校验。原版 guard 会重新读取远端，若日后队列已验收释放锁，其结果会随远端改变。

```sh
node --test tools/celestial-tests/card-ii/check.mjs
node tools/celestial-tests/card-ii/verify.mjs
node tools/dot-coordination.mjs guard --worker dot-atlas-quasar-b31f2a7d --slot 6 --id card-ii
```

复拍时使用独立可写临时目录，隔离 HOME、TMPDIR、XDG 配置与缓存、npm 缓存及输出。Node 24.24.0，three 0.160.1，esbuild 0.24.2，Playwright 1.62.1，@sparticuz/chromium 138.0.2；外部依赖可由 NODE_PATH 提供。系统 Chromium 包装器不可用，本次先完全解包二进制，再开独立 Chromium 138.0.7204.0 / SwiftShader。使用私有 Fontconfig 缓存并包含 Liberation Sans、DejaVu Sans、Noto Sans CJK SC 和 Noto 符号字库。以浏览器实际字体回报和原图共同核对字形。

```sh
# CARD_SCRATCH 是独立临时目录；NATIVE_DIST 为在基准的独立干净副本上
# 用 node build.mjs 生成的 dist 绝对目录。原生实测须持有共享机的浏览器限流锁。
export CARD_CHROME="$(node -e "require('@sparticuz/chromium').executablePath().then(console.log)")"
export CARD_OUTPUT="$CARD_SCRATCH/component"
node tools/celestial-tests/card-ii/freeze.mjs
cmp "$CARD_OUTPUT/argos-ii.html" docs/celestial/card-ii/evidence/argos-ii.html
node tools/celestial-tests/card-ii/capture.mjs
CARD_OUTPUT="$CARD_SCRATCH/native" flock /tmp/atlas-quasar-game-a.lock node tools/celestial-tests/card-ii/native.mjs
node tools/celestial-tests/card-ii/verify.mjs
```

`verify.mjs` 总会检查归档原图和冻结组件，设置 `NATIVE_DIST` 时还会重读 21 个原生文件逐一比对。原生实时场景复拍并不要求逐像素相同。
