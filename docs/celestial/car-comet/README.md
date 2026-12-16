# car-comet · 船底座长尾冰彗星

[13 张真实原图与校验索引](evidence/README.md) ｜ [候选代码与测试补丁](candidate.patch)

- 物理 ID 与唯一登记入口：`carina-pillars` 下的 `car-comet`，`deep-approach:car-comet`。无另一个跨图谱别名。“船底座长尾冰彗星”“双尾活跃周期彗星”为目录名称和类型，“双尾追逐”为原生穿行名称。沿用现有 ID，不按名称匹配。
- 工作者 `dot-atlas-6b22410800b483e89ac0919180dba1e9`，槽 5。基线 `79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3`，v2 记录 `7bf4cb8613d4b99fdd9ee04a1353f7827244955721f254652967de1f88b0331f`。
- 仅限 `src/celestial-observers/car-comet/`、`tools/celestial-tests/car-comet/`、`docs/celestial/car-comet/`。补丁基于上述基线输出前两个目录；证据和说明随候选分支单独纳入，复核时不必重复应用补丁。

## 观测与模型

**真实观测类比。** 太阳系彗星接近太阳时可形成彗发及性质不同的尘埃尾和离子尾。尘埃散射光线，常呈弯曲扇形；离子尾受太阳风影响，通常较直且背向太阳。[NASA：彗星概览](https://science.nasa.gov/solar-system/comets/facts/) · [NASA：航天基础](https://science.nasa.gov/learn/basics-of-space-flight/chapter1-3/)。罗塞塔号在 67P 上看到变化丰富的崖壁、坑穴和喷流，作为近景形态参照。[ESA：认识罗塞塔号的彗星](https://www.esa.int/kids/en/learn/Our_Universe/Comets_and_meteors/Getting_to_know_Rosetta_s_comet)。

**有限模型。** 在无量纲坐标中，离子参考轴为 (u, 0)，尘埃参考线为 (u, 0.57 u² sin i)，i 从侧视方向计。切面 u 取基准长度的 20% 到 78%，端点连向彗核，显示夹角 |atan(0.57 u sin i)|。这不是切线夹角，也不是以像素拟合尘带得到的实测量。画面取景随倾角转动，标尺与渲染共用相机。离子流丝的示意扰动不改变参考轴。近景另用高度场、局部法线与沿光源方向的遮蔽查找，光源仰角相对于画面平面。滑动时用预览分辨率，停止后恢复完整构图。只在交互或视口变动时重绘。

**虚构。** 星区、彗星、双叶地形、喷口、尘粒与配色均为本游戏的创作，不是船底座观测数据或 67P 复刻。0.57 是构图常数；不预测该星系的轨道、温度、尘粒运动、光谱、物质丰度或真实风速。分层视图只分开显示模型成分，近景与远景不在同一物理尺度上。

## 分开验收

1. **独立组件已测。** 冻结版内以键 1–6 或底部按钮切换；水平拖动或用滑条改变倾角、离子扰动和彗核照明，移动剖面显示标尺。验证张角 18.0° → 0.0° → 23.2°，键盘调整扰动、光照拖动、弹窗关闭、Esc 退出、重新进入、横竖屏布局、按钮退出。鼠标及键盘为浏览器输入，数值抽样另用合成的 input/change。检查 Fontconfig 的 DejaVu Sans 和 Noto Sans CJK SC 以及原图中英文。浏览器记录无页面异常或 console error。
2. **原版 Explore 已测。** 基线构建 `?system=carina-pillars` → G → 天文现象 → 点彗星名，确认 `wonderDiveBodyId`、巡礼标题与简介 → G 隐藏导览 → Esc 退回 chase。通过游戏公开的 `approachWonder('car-comet')` 定向飞近，读回目标 ID 和激活状态，等距离字段初始化后按 N 退出。此段验证启动及中止，不声称自动飞抵。随后从原生“天象穿行”按钮启动“双尾追逐”，点击“领航”，三站同轮 seen 依次 1、3、7，确认 done 后结束穿行，skyPass 恢复 null。不是把组件注入游戏。
3. **新组件的原生验收未做。** 待协调员在现有深空观测入口以系统和目标 ID 分派，暂停飞行输入及宿主快捷键，在有尺寸的定位容器上挂载 `mountCarComet(host, {id:'car-comet',route:'deep-approach:car-comet',onExit})`（`src/celestial-observers/car-comet/index.js`）。Esc、退出按钮或返回对象的 `dispose()` 会移除视图并回调一次，宿主需恢复原相机、HUD、输入和飞行状态。建议在同一新原生构建重测导览、飞近、穿行、退出与重入；未测真机、真实触摸、整游戏性能及跨设备存档。没有改共享入口、目录、渲染器或队列。

## 复现

在仓库根目录执行。组件仅需浏览器；测试依赖 Node、esbuild 0.24.2、Playwright 1.62.1。外置测试依赖可用 NODE_PATH；CHROME_BIN 可指定已解包 Chromium（本轮 @sparticuz/chromium 138.0.2）。输出目录与缓存、用户数据、字体设置保持每槽独立。原版文件在基线的独立副本用仓库 Three.js 依赖与 `node tools/build-explore.mjs` 生成，确认哈希再传入。只有获得完整游戏浏览器配额才运行最后一步。

```sh
T=tools/celestial-tests/car-comet
D=docs/celestial/car-comet/evidence
node "$T/check.mjs" --evidence
(cd "$D" && sha256sum -c SHA256SUMS)
node "$T/freeze.mjs" "$OUT/car-comet.html"
cmp "$D/car-comet.html" "$OUT/car-comet.html"
node "$T/component.mjs" "$OUT/car-comet.html" "$OUT/component"
node "$T/native.mjs" "$BASELINE_EXPLORE_HTML" "$OUT/native"
```

官方边界检查（须有远端认证与完整历史）：`node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 5 --id car-comet`。这不是已合并或最终验收的声明。
