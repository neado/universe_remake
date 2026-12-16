# Vega-D1 · 光影巡测

[查看 8 张组件原图和 2 张原生基线实拍](evidence/README.md) · [下载版组件](evidence/vegad-i.html) · [SHA-256 清单](evidence/SHA256SUMS)

在同一地形上改变入射方向，比较放射纹与投影。选择底部的八个观测区，拖动旋转、滚轮缩放，或用方向键和 +/-。记录一张后，将相角改变至少 30°，再记录对照；可以切换两次采样的光照。机位漂移时需先返回原位，不能把不同视角误记为同一组。复测与退出不写全局存档。

## 身份与边界

- 物理 ID `vegad-i`，名称 `Vega-D1`，导航键 `moon:vega:vegad-i`，系统 `vega`，母星 `vega-d`。开发队列唯一登记路由 `atlas-orbit:vegad-i`。以 [目录](../../../src/data/star-systems-catalog.js) 与 [队列](../../../coordination/targets.json) 为准，不新增别名或其他路由。
- 工作者 `dot-atlas-quasar-b31f2a7d`，槽 2，v2 锁 `db3784e721724f34327969a96c29e42d8486b470e8c5be2dc1a5a57df91dbcca`；开发基准 `798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc`。
- 仅改 `src/celestial-observers/vegad-i/`（入口、地形、渲染、样式）、`tools/celestial-tests/vegad-i/`（构建、验证、交互、原生基线）与 `docs/celestial/vegad-i/`（本说明、冻结产物与证据）。分支差异即候选补丁，不修改共享入口、目录、队列、加载器、渲染器或配置。

## 科学边界

**观测。** [NASA：哈勃与韦布观测织女星的碎屑盘](https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/)显示一个相对平滑的盘。这些影像不能证明游戏里的行星、卫星或环系真实存在。[NASA：月球撞击坑](https://science.nasa.gov/moon/lunar-craters/)展示了撞击溅射形成的明亮射纹和低太阳角下的中央峰投影；这里引用的是地球的月球作为形态类比，不是 Vega-D1 的观测。

**推演。** 远距离平行光、球形目标和正交投影下，恒星–卫星–观察者夹角为 α 时，可见圆盘的受光面积比例为 `(1 + cos α) / 2`。这是理想球的投影面积比例，不是亮度、画面受光像素占比或辐照度。局部高度差分估算坡度，沿光线方向离散采样估算遮蔽；没有完整光线追踪、反照率反演或真实时间星历。大角度、极区和坑缘阴影仅供定性对照。30° 为交互阈值，不是物理常数。

**虚构。** Vega d、Vega-D1 及母星环纹、坑群、列坑成因假说、盆地、相对大小和机位均为游戏设定。卫星色调和母星环系参考目录，卫星高度、坑形、亮纹由固定种子的程序模型绘制。坐标和倍率只服务本组件，不表示真实测绘值；高纬浅色不代表检测到冰。母星是独立构图的背景参照，不做真实轨道求解。暗面补光与颗粒只用于视觉可读性。

## 交给协调员接线

1. 只对近轨上下文 `state.view === 'orbit' && state.orbitBody?.id === 'vegad-i'` 增加“光影巡测”入口，保持现有目录、近轨和 X 返回语义。不要给同系统其他卫星挂载。
2. 由共享入口加载 [index.js](../../../src/celestial-observers/vegad-i/index.js)，为观测器传入独立、有尺寸的全屏容器。调用 `const session = mountObserver(container, { onExit, onSample })`，等待 `session.ready`。需 WebGL 2，错误时应保留退出途径。它有独立画布，不替换主场景或写全局存档。
3. 打开前解除指针锁，清空游戏按键并暂停原生输入与重绘，隔离背景焦点和捕获阶段的快捷键。退出键 Esc、退出按钮或上层切换场景时调用幂等的 `session.close()`；`onExit()` 内清理容器、恢复近轨焦点与原输入状态。`onSample({id,station,lon,lat,zoom,phase,roll,comparison})` 为可选回调，站号从 0 开始，roll 为弧度，其余角度为度，是否接档案由协调员决定。
4. 在同一集成构建重测进入、调光、对照、释放、回到原近轨和 X 返回同一天体。未接入原生前不能签收为集成完成。

## 实测状态与复现

| 范围 | 结果 |
| --- | --- |
| 独立组件 | 通过：进入、科学说明、八个机位、同机位调光对照、拒绝不足 30°、回到原位、缩放、方向键、Esc/按钮退出、重进与初始化中退出。390 × 844 和 844 × 390 为模拟触控，不是真机。见 [组件报告](evidence/component.json)。 |
| 旧版原生基线 | 通过：未插桩原版离线构建，从开场点星图，按 /，搜索 Vega-D1，选中卫星，4 近轨，V 切换视角，X 退出，核对目标和选中状态。见 [原生报告](evidence/native.json)。 |
| 新组件的原生验收 | **未测，等待接线**。未执行主机独显、移动真机、跨页存档和全量发布回归，未合并、未部署。 |

Node 24.24.0、esbuild 0.24.2、three 0.160.1、Playwright 1.62.1、独立无头 Chromium 138.0.7204.0（`@sparticuz/chromium@138.0.2`；系统包装器缺少实际二进制），SwiftShader。Fontconfig 匹配 Noto Sans CJK SC，截图中已目检中文与英文标签。只需静态核验时，在仓库根目录运行：

```sh
node tools/celestial-tests/vegad-i/verify.mjs
(cd docs/celestial/vegad-i/evidence && sha256sum -c SHA256SUMS)
node tools/dot-coordination.mjs guard --worker dot-atlas-quasar-b31f2a7d --slot 2 --id vegad-i
```

重跑时使用单独检出、浏览器、缓存和输出目录，不覆写冻结图片。在独立环境按锁文件安装构建依赖。Playwright 在独立工具目录提供，通过 NODE_PATH 解析；可设置 CHROMIUM 指向可用浏览器，或将固定版 Sparticuz 也安装到工具目录，设置 USE_SPARTICUZ=1，先等其解包再启动。原生测试使用未修改的基准离线构建；单机同时最多两个完整游戏浏览器。

```sh
out=$(mktemp -d)
node tools/celestial-tests/vegad-i/freeze.mjs "$out"
node tools/celestial-tests/vegad-i/component.mjs "$out"
# 在原版基准独立检出执行 npm ci --ignore-scripts，然后 node build-html.mjs
node tools/celestial-tests/vegad-i/native.mjs "$BASELINE/dist/atlas-drift.html" "$out"
```

静态核验绑定本次截图原始字节。GPU、浏览器、字体、帧时刻不同可能产生不同截图哈希，重跑时应复核新图，不把旧哈希改成新值。
