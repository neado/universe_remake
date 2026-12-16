# Lyra I · 熔岩湖的热量集中在哪里？

[10 张截图与冻结构建](evidence/README.md) · [观测组件](../../../src/celestial-observers/vegab-i/index.mjs) · [验收脚本](../../../tools/celestial-tests/vegab-i/)

**候选组件，未接入原生游戏。** 物理 ID `vegab-i`，目录别名 `moon:vega:vegab-i`，唯一登记入口 `atlas-orbit:vegab-i`。原生目录对应 `vega / vega-b / vegab-i`，显示名 Lyra I。没有新增航线或着陆入口。

从“近轨”看母星和月面，再用“全月”定位两个湖。进入“弦湖”，点按或拖动探针，也可按方向键微调。在同一位置切换可见光、热像和地形，读数不会因为换色而改变。“找热峰”会沿探针所在的横截线采样，找出当前可见月面上的局部热峰。切到“北湾”上下移动探针，对照岸缘较冷的缺口。最后从“暮线”看外照减弱时的岸缘。按“依据”查阅科学边界，按 Esc 先合上说明，再退出观测。

## 哪些是真实观测？

- **观测**：[NASA 的哈勃与韦布织女星碎屑盘观测](https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/)显示了平滑的碎屑盘，没有由此证实本游戏中的 Vega b 或 Lyra I。[NASA/JPL 的朱诺号 JIRAM 红外资料](https://www.jpl.nasa.gov/images/pia26371-juno-captures-lava-lake-chors-patera-on-io/)显示的是太阳系木卫一的 Chors Patera，较热信号集中在湖缘。
- **推演**：[JPL 对木卫一熔岩湖的解释](https://www.jpl.nasa.gov/news/nasas-juno-gets-a-close-up-look-at-lava-lakes-on-jupiters-moon-io/)提出湖壳与侧壁相互作用后破裂、暴露熔融物的可能机制。组件借其形态做可检验的定性对比：较冷的壳、发亮的岸和不连续的热边。**模型预先设定**热边，不是从亮度反演的独立发现。程序模型用同一球面坐标场计算地形、颜色和热度；环状掩膜提高热度，浮壳降低热度。数据只在本模型内按 0–100 比较；没有温度单位、真实高程、光谱、潮汐能量或轨道演化求解。
- **虚构**：目录中这颗气态巨行星、其卫星、湖泊、浮壳、熔融物、地貌、尺度、光向和观察站位是游戏设定；岩面与母星程序绘制，不是观测纹理。目录的 0.34 是展示半径，不能作为真实半径。可见光为增强色，热像和地形为示意伪色，曲线是屏幕水平扫描而非地理等纬线。

## 接线与验收

- 由协调员核对入口 ID 及宿主，暂停原生输入和相机响应，保存选择、镜头、焦点。给定可见且有明确宽高的专用容器，调用 `mountLyraI(container, { onExit })`。组件导出 `ID`、`ROUTE` 和 `ALIAS`。画面在站位或视口改变时分批计算；同站位通道共享采样，切换时不另起渲染循环。
- 退出按钮或组件内 Esc 释放事件、画布和尺寸监听，回调一次 `onExit({id, route, site, channel})`。由协调员恢复原生输入、目标、镜头与焦点。外部切场或卸载时调用返回对象的 `destroy()`，可重复调用且不会伪造用户退出事件。若宿主以捕获阶段监听键盘，仍需宿主在观测期间屏蔽游戏指令。
- **组件实测通过**：五个站位、三种通道、横截线寻峰、拖动及释放、方向键、模型说明、模拟触控、退出、重入和切场计算期间按 Esc 退出。第一轮图像审查发现湖岸扰动延伸至远侧，已限制形变范围并加入回归测试。
- **旧版原生实测通过**：在无头 Chromium 中从开场按 Esc 打开星图，经导航搜索 `vegab-i` → 确认 Vega b 和 Lyra I 同时选中 → 轨道 → 第一视角 → V 切追尾 → X 返回，确认同一系统、母星和月球仍选中。旧版的镜头精确坐标及键盘焦点没有断言，不推定已恢复。
- **未测**：新组件接线后的原生进入、观测、退出和重入；同一次原生运行中跨相邻目标切换；真机触摸、低端 GPU 和发布构建。协调员需在同一冻结原生产品上补齐入口实测，核对摄像机和焦点恢复，再决定是否验收。没有改动共享入口、目录、渲染器、队列或发布配置。

## 身份和复验

- 开发基准：`798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc`。
- 账本锁：`221b6f1f01d70a94dc467d58d63fd3a4599aacaefe556d638dd23789cf740f82`，工作者 `dot-atlas-6b22410800b483e89ac0919180dba1e9`，槽 4。
- 仅改 `src/celestial-observers/vegab-i/`、`tools/celestial-tests/vegab-i/` 和 `docs/celestial/vegab-i/`。候选分支与开发基准之间的 Git 差异即完整补丁。
- Node 24.24.0 单测 4/4，8 个 JS 模块语法检查通过；无缓存 targeted 29/29，0 跳过。首次 targeted 因未装 three 中断，按锁文件安装到隔离目录后通过。首次原生导航按钮被开场页面隐藏，按真实开场路径退出至星图再测通过。原版 guard 曾拦下 targeted 生成的跨目录日志；仅迁出这些临时日志后重跑通过。交接前需在已认证的非浅 Git 工作树重新执行原版 guard。

在仓库根运行：

```sh
node --test tools/celestial-tests/vegab-i/model.test.mjs
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 4 --id vegab-i
```

独立复拍需要 Node 能解析 Playwright 和 esbuild 0.24.2。将 `CHROMIUM_BIN` 指向独立无头浏览器；本次系统包装器失效，使用隔离安装并解包完成的 @sparticuz/chromium 138.0.2。为该进程提供独立可写的 TMPDIR、XDG_CACHE_HOME、LYRA_OUTPUT；先用 Fontconfig 复核中文字体，再查图。组件与原生两轮分别指定不同的 LYRA_OUTPUT，不直接覆写已交付图片。

```sh
# 组件：先冻结，再通过本机回环地址打开同一个构建。
node tools/celestial-tests/vegab-i/freeze.mjs
node tools/celestial-tests/vegab-i/verify.mjs

# 原生基线：另设 LYRA_OUTPUT，ATLAS_DIST 指向只读的原版分块主图谱构建。
node tools/celestial-tests/vegab-i/native.mjs
```

targeted 大范围探针宜在隔离环境运行。先把 `ATLAS_CHECK_DIR`、`ATLAS_FLIGHT_LOG_DIR` 及 `CELESTIAL_LOG_DIR` 设为工作树外的独立目录，从外部临时工作目录调用原版 `tools/run-checks.mjs --profile targeted --no-cache --files`，传入该目标的三个源码相对路径。不要把 Windows 默认日志落在 Linux 工作树中。
