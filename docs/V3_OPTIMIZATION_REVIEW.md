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
## 4. 按建模规范单颗精修进展与 V25 太空摄影级引擎突破

- **月球 `sol-moon`（V8–V25 殿堂级标杆定型 · 已推送 `09f18c61`）**：
  - 建立独立引擎 [photoreal-solid-surface.js](../src/scene/photoreal-solid-surface.js)（2048×1024 `HalfFloat` 演化高度场与 4 维矿物烘焙 + 16 步物理太阳仰角自投影 + Hapke / Lommel-Seeliger 平盘光学 + 四频 GPU 无限分辨率非对称环形山 + 闭合单位圆 `dir2` 多态极坐标喷射物流）。
  - 逐轮攻克 11 项实拍级差距：Pike/Croft 非对称内陡阶梯壁与 $x^{-3}$ 缓外坡（去白瓷甜甜圈）、紧凑 3 峰中央山丘、0% 硬归零原色土地天窗与阶段 3B 后撞暗晕穿孔坑、南极嵌套蜂窝群山、$C^1$ 自适应脊顶与无截断包围盒、修复 `hOld` 覆写 `b.rim` 导致的 1 px 垂直阶梯锯齿弧。全套 12 条红线已沉淀至 [CELESTIAL_MODELING_STANDARD.md](CELESTIAL_MODELING_STANDARD.md#九太空摄影级固态天体进阶标准月球-v8v25--3-特写与-nasa-pia00405-验证沉淀)。
- **全库 32 颗固态天体 V25/V26 太空摄影级升舱（已高清直审定型）**：
  - 建立通用多态引擎 [photoreal-solid-worlds.js](../src/scene/photoreal-solid-worlds.js)（支持 `scorched-obsidian`、`cryo-tholin`、`io-sulfur-volcanic`、`exo-regolith`、`arid-canyon` 五大物理地质原型，1024×512 秒烘 `470–820 ms`，旗舰星 1536×768 `~1.1 s`）。
  - **3 颗旗舰重铸（1536×768）**：`dyson-relay-inner`（彻底消除 V4 揉皱牛皮纸塑料感与石膏球暗边，呈现暗青黑曜盾高原 × 古铜造山链 × 阶梯熔岩古裂谷 × 16 步刀锋真影）、`ghalo-ii`（彻底粉碎 V5“两头喷漆 + 人工 X 疤”彩蛋感，呈现犬牙碎裂冷冰原 × 非对称托林高原与断块冰山 × Serenity Chasma 级单主干大裂谷 × 蓝白水冰射线大坑）、`cygnus-b`（蓝主星 + 橙伴星双恒星曝光守恒双色 16 步真投影 × 破碎黑曜地壳 × 炽橙张裂熔岩湖）。
  - **29 颗共享 NASA 固态底座升舱（1024×512）**：在 [planetary-surfaces-nasa.js](../src/scene/planetary-surfaces-nasa.js) 中将 `nasa-volcanic-atmosphere`（`crab-anvil`, `vegab-i`, `vela-b`, `bh-lava`, `proxima-d`，仅 `vegab-i` 走正统木卫一硫磺原型）、`nasa-icy-cryotectonics`（11 颗冰卫自动分化为欧罗巴赤赭摆线双脊型与冥卫一双色托林裂谷型）、`nasa-lunar-regolith`（11 颗系外岩月独立演化不克隆月球）与 `nasa-mars-arid`（`carina-c`, `gargantua-edmunds`）全部无缝切入 V26 引擎，并同步刷新 32 张展厅实机海报。

