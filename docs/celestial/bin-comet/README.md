# 双星掠日长尾彗星：双坑尘帘的双源分光

**飞行主景候选**。在 Explore 的天鹅座游戏双星系按 G，目录选择「双星掠日长尾彗星」。巡飞时再按 G 进入主景对照：站在同一处先看双星合照，再点击「切换实景对照」，去掉红色伴星的模型照明。核上的层状脊、暗颈及两处尘扇随机位呈现遮挡和透视，长尾沿用游戏原有几何。拖「巡飞机位」可沿航线选点并锁住时间；同一次操作不改变尘粒位置、相机、曝光或蓝星贡献。G 重开恢复合照，Esc 离开后可接管飞船。

- **观测类比**：[ESA / Rosetta 的 67P 活动坑观测](https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Comet_sinkholes_generate_jets)在部分坑壁定位到尘喷流。它不证明双星下存在本目标或这些尘帘。
- **模型**：两处圆滑凹坑周围散布 30,720 个确定性三维粒子；由有限弯曲束近似多股喷流、随程展宽与稀释。对每个粒子独立估算来自两个真实场景恒星方向的单次散射；核对直射光的遮挡采用球形软阴影近似。表面材质则以局部起伏法线分别计算红、蓝贡献。切换隔离的是红源的**照明贡献**，不是实际熄灭恒星、改变喷流活动、或模拟物质消失。
- **虚构**：几何、坑的位置和尺寸、星光强度和颜色、双源尘帘全属游戏假设。“Cygnus X-1”场景标签不表示这是真实双亮星、真实周期彗星或天文数据。读数来自场景坐标，屏幕像素不是测光观测。
- **复跑**：既有认领以 2e547cb0 为公共祖先，候选分支仅持本 ID 文件。为精确重建，先在干净的临时开发基线 `29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb` 还原本候选的三个目标目录。运行 `npm ci`，`node tools/celestial-tests/bin-comet/wire-local.mjs .`（两处输入哈希不符即停），再运行 `node build.mjs && node build-html.mjs && node tools/build-explore.mjs`。接线文件只在隔离构建生成，不包含在候选的公共源文件中；开发线采用须协调者操作。
- **自测**：`node --test tools/celestial-tests/bin-comet/native.test.mjs`。用独立 Playwright/Sparticuz 环境指定 `ATLAS_BROWSER_DEPS`（含 node_modules 的目录），执行 `node tools/celestial-tests/bin-comet/probe.mjs . /tmp/bin-comet-replay`。参见 [冻结测量和证据](evidence/native/README.md)。未测硬件 GPU、真机触控、上下文恢复或性能门限，非协调员独立验收。
