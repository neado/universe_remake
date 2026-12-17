# 穆斯塔法裂壳星：原生观测仪实拍

**接线试验通过提交者的冻结构建实测，仍待协调员独立复跑。** 不是组件预览、飞行主景升级或已合并版本。原队列、认领和旧记录不变。

- 登记路线：`deep-approach:bh-lava`；Explore → gargantua-bh → G 天体导览 → 抵近并观测；另测原「穆斯塔法裂壳星」巡礼 → 双波段热测。
- Esc 先关闭科学说明；Esc 或「退出」返回同一巡礼和热测按钮，再按 Esc 回追尾和天体导览焦点。G 重开恢复默认光圈、采样点、通道和对照。相邻 `bh-moon` 无此入口。
- 原生观测仪变化：同一环湖 5→80 px，热浆覆盖 84.11% → 23.07%；1.6 µm 1429.6 → 1186.0 K（-243.6 K），4.8 µm 1368.1 → 882.9 K（-485.2 K）。截图 04/05 为同心同倍率，无改机位。
- 同一区域切换 1.6 µm ↔ 4.8 µm（截图 06/07），51181/52800 个像素变化，平均每 RGB 通道绝对差 18.0263（0–255）。热图变化不改变光度计读数。
- 未作飞行主景升级、全游戏回归、移动端/手柄实测；旧跃迁控件仍在目录中，本轮未实飞该跃迁。Atlas 产品为同一构建的另一冻结件；此路线在 Explore。

## 冻结与复验

- 开发基线 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088`。
- 本地接线试验源码提交 `346323ad22d3c24ea6bb4a0105fdb728a2ee3823d75236bf338e61c3fc72085e`，源对象见 [trial-commit.txt](trial-commit.txt)。它不在远端开发线上。按 [接线和复验说明](../../native/README.md) 可复建精确源码树。
- 构建 `928e5394d52466a7018116b812e9b6cbc7353363a1c169b0421a304b874af740`；原始双产物及摘要见下。原素材中的程序化热场不是该天体的观测数据，科学来源见 [科学边界](../../README.md#科学边界)。
- [atlas-drift.html](atlas-drift.html)：`d70f2bf55e896ad7fee202cce20ac10a1630adbc2e222f6bfc37ce96b5e07c6a`
- [explore/atlas-explore.html](explore/atlas-explore.html)：`133e3ef6f113803ced066976d111f09218c38288f61a3f534c6e1a61a35456b5`
- [native-proof.json](native-proof.json) · [实测报告](telemetry.json) · [图注汇总](contact.png)

![带图注汇总板](contact.png)

## 原始全视口 PNG

| 图 | 观察内容 | 尺寸 | SHA-256 |
| --- | --- | --- | --- |
| [01-eclipse.png](01-eclipse.png) | 星影 · 热壳与夜侧 | 1440 × 900 | `353925331f94f072527adc64176ea16ba94a777ea7fd2cdb2f195f5efd253c18` |
| [02-rim.png](02-rim.png) | 北缘 · 从星缘向内看 | 1440 × 900 | `1dca9e2bb5c21b33ec4151c348fe8dfdea8ff5b3271161c52ca22020f5027451` |
| [03-fault.png](03-fault.png) | 断谷 · 5 px 窄光圈 | 1440 × 900 | `e1f4405c360014aa811cbb2a6f9111f7fba87f429c2e466bfb1a50356b2dd658` |
| [04-pin.png](04-pin.png) | 环湖 · 固定 5 px 对照 | 1440 × 900 | `00f93bf562d2bc1e15538085b876451ae235b98d1f84a0283c5fecc5c8571474` |
| [05-expand.png](05-expand.png) | 环湖 · 同心扩大至 80 px | 1440 × 900 | `b27ee3d08913a87e211d9b9304a822abae121dc1d2475ef86912b5921134cdbb` |
| [06-short.png](06-short.png) | 环湖 · 1.6 µm 热图 | 1440 × 900 | `8dbe2253c50d1ff6f74172239016da60ee31582bdce8f15223247eb6d5c86da1` |
| [07-long.png](07-long.png) | 环湖 · 4.8 µm 热图 | 1440 × 900 | `ddcb54ae5b62c4732b176bd811aab31aee27bae85a6cdaf6062d4358d1ea9aa1` |
| [08-twin.png](08-twin.png) | 叠陷 · 长波冷壳 | 1440 × 900 | `ca5b03e873bff55190c5d8d0622fb5d2b9d9afe5d0686d84e5533fe9b89d8b29` |
| [09-edge.png](09-edge.png) | 裂口 · 短波热边 | 1440 × 900 | `988829ea8f3f66d2dd9ab43fbd2bdebc30fe212ce0a2f725450f83a781b42707` |
| [10-curtain.png](10-curtain.png) | 西盾 · 交互划屏对照 | 1440 × 900 | `059501a1ce5ab19428c33342d4371a7708c879e0ccec9f96966726fed3f75d6f` |
| [11-east.png](11-east.png) | 东弧 · 重开后转向东侧 | 1440 × 900 | `aab75175eb454773f38abb739af442c54abc125c9b8af87b6fcc161f736c2524` |
| [12-disc.png](12-disc.png) | 巡礼入口 · 全盘双波段拼接 | 1440 × 900 | `914f5814a9e4b3105120562e98ee11b393b97e51afeaa123ab4b6aebbfb44d36` |
