# ATLAS DRIFT · 多轮天体视觉优化完整复盘

> 记录阶段一～四与 `ghalo-ii` / 8 颗火山星定向轮的完整改动、成效评价、着色器模板分布盘点与下一步去模板化方案。

## 1. 五轮优化总览

| 轮次 | 核心目标与改动内容 | 做得好的地方 | 留下的问题 / 副作用 |
| :--- | :--- | :--- | :--- |
| **阶段一**：5 颗 V3 标杆精修 | 精修 `dyson-garden`、`ctitan-ii`、`crab-anvil`、`sol-mars`、`bh-toxic-far`；增强 `STAR_SPECTRA` | 气候带、火星冷暖反差、冰壳通透感与脉冲星冷蓝微点效果突出 | 聚焦单颗打磨，未提前规划批量迁移的差异化 |
| **阶段二**：底层架构债收口 | 统一 `createFeatheredAtmosphereMesh`、2048 级星环剖面与共享噪声；补齐色调映射/色彩空间指令 | 去除外缘硬塑料圆框，净减 660+ 行重复代码 | `ghalo-ii` 当时只收编了噪声/顶点样板，未重做老着色器 |
| **阶段三**：32 颗止血 + 补 9 颗真身 | 修复 12 颗漏传 `style` 退化灰岩月 + 8 颗克隆岩月 + 新增 9 颗缺失 3D 真身；加 `SEED_ROT` | 展厅 3D 真身增至 118 颗，消灭退化与同位撞脸 | 同族冰卫/岩月底层地貌语言仍偏接近 |
| **阶段四**：巨行星铺开 + 科学标注 | 9 颗巨行星迁至 6 分支 `createNasaGasGiantGlobe`；143 条档案补全实测/推演/科幻三档标注 | 差异化与观感最好，星环细腻，边界说明清晰 | 部分卫星与老火山星未单独排查 |
| **第 5 轮**：`ghalo-ii` + 8 颗火山星 | 重做 `ghalo-ii` 到 `nasa-icy-cryotectonics`；新建 `nasa-io-volcanic` 迁入 8 颗火山/熔岩星 | `ghalo-ii` 脱胎换骨；8 颗去除奶牛斑/揉皱锡纸/蜘蛛网 | 走偏为“全一个模板”，8 颗共用黄白硫霜皮 |

## 2. 当前 61 颗 `orbit-globe.mjs` 模板分布

- `nasa-gas-giant`: 14（6 套 Sudarsky 物理分支，差异化最佳）
- `nasa-icy-cryotectonics`: 11（含刚重做的 `ghalo-ii`）
- `nasa-lunar-regolith`: 11
- `nasa-io-volcanic`: 8（`bh-lava`, `bin-lava`, `cygnus-b`, `dys-lava`, `dyson-relay-inner`, `imp-inner-lava`, `proxima-d`, `vegab-i`——同模板重灾区）
- `custom-shader`: 11
- `nasa-mars-arid`: 2
- `nasa-volcanic-atmosphere`: 2
- `nasa-living-earth`: 2

## 3. “吸取木卫一特色” ≠ “套同一个黄霜模板”

应复用木卫一（`sol-io`）的四条渲染哲学：**远视平滑度、真实地标比例、昼夜克制发光、4 层以上有因果的矿物过渡**。

下一步建议将 8 颗火山星拆开恢复独特性格（仅 `vegab-i` 保留纯正木卫一硫磺风）：
- `vegab-i`：金硫 / 乳白 SO₂ 霜 + 多色硫磺羽流环 + Loki 暗湖。
- `cygnus-b`：深曜石玄武 + 双星冷蓝/暖橙掠射 + 少数裂谷熔岩湖。
- `dyson-relay-inner`：冷却硅酸盐/黑曜裂壳 + 金铜热反射 + 少而锐利岩浆盆地。
- `bin-lava`：深炭灰玄武海 + 银灰火山灰沉积岛 + 推进熔岩前沿弧。
- `dys-lava`：冷钢蓝灰玄武高原 + 冷却绳状熔岩平原 + 双湾熔岩湖。
- `imp-inner-lava`：赤铁/暗赭老火山盾地 + 古老幽灵坑 + 少量年轻黑火山口。
- `proxima-d`：烤红铁锈玄武岩 + 晨昏带暗灰凝结霜 + 焦黑熔岩盆地。
## 4. 按建模规范单颗精修进展（新标杆闭环）

- **`ghalo-ii`（已定型验收）**：回退前期同模板改动后，严格依据其“吸积尘环巨星外侧冰岩卫”设定，对标 NASA 新视野号冥王星/冥卫一 × LRO 重铸——明亮清冷冰青平滑多边形冰原 × 暖赤褐/古铜托林沉积高原 × 浅米金过渡台地 × 单条 34° 斜向蜿蜒大裂谷（取消交叉黑缝与纯灰死球）× 4 代高锐度重叠撞击坑，零 Bloom 起雾，已与 `ghalo-i` / `sol-mars` / `sol-europa` 同台对比定型。
- **`dyson-relay-inner`（已重铸待终审）**：按官方设定（Helios-IX F2V、6200 km、1.08 g、340 °C 可着陆岩质星、Obsidian provinces + old rift + Night currents）重铸——双层域扭曲有机暗青黑曜玄武海 × 深赤铁/暖赤铜/淡琥珀热蚀古陆 × 斜向阶梯古裂谷与短支岔 × 3 代锐利热风化陨坑 × 昼面内敛/夜面锐利星火热流 × 稀薄热气羽化外晕，彻底消除旧版揉皱大肉疙瘩与廉价荧光橙沟。
- **下一颗**：`cygnus-b`（按官方设定与同台标杆标准逐颗精修）。

