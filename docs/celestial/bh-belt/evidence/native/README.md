# 洛希碎岩陨石带 · 原生游戏实拍

**原生观测仪候选，待协调员独立复跑。不是飞行主景升级。** 唯一登记路线：deep-approach:bh-belt。以下 13 张都是同一冻结 Explore 成品的 1440 × 900 全视口截图，未混入旧图、独立组件或预览。

[源码重建与接线建议](../../rework/README.md) · [实测记录](trial.json) · [完整清单](native-proof.json) · [大图](sheet.png)

![13 张实拍及同机位读数对照](sheet.png)

## 先复查这两组

1. [08 箭头开](08-axes.png) → [09 箭头关](09-no-axes.png)：保持同一机位、样本半径、潮差 1.58×；仅对照箭头。固定区域内 999 个像素显著变化。
2. [08 半径 790 u](08-axes.png) → [10 半径 680 u](10-sample.png)：同一仪器机位、箭头均开。半径滑条 Home 触发实时取样，读数从 1.58× 变为 2.48×；模型视差与箭长一同变化，不能把全部差值都归给向量。

另外，[03](03-drift.png) → [04](04-flyby.png) 的掠飞定格只变光学视差，读数仍为 1.00×，不当作同机位测量。比较范围均为左上角为原点的 [x,y,w,h]，像素变化判据为任意 RGB 通道绝对差 ≥ 8；散列为原始 RGBA 逐行拼接（详见 trial.json 的 comparisons）。

| 操作 | 区域 | 变化像素 / 总像素 | RGB 平均绝对差 |
|---|---|---:|---:|
| 潮差取样 · 790 u 同机位关箭头 | 400, 193, 530, 446 | 999 / 236380 | 0.5453 |
| 潮差取样 · 790 → 680 u，箭头均开 | 140, 167, 900, 460 | 52121 / 414000 | 5.13769 |
| 外缘巡弋 · 掠飞并定格 | 50, 180, 930, 440 | 204512 / 409200 | 27.14153 |

## 冻结构建

- 测试源码：4217abb68a1802e372be878420434b72a6cf2c4d083e11905cb9c8a716f4480e（独立试验提交，可由所附 source.commit、候选目录和两份补丁精确重建）
- 构建：fbd857746651e592e9631e988a3db44a88e95b65d37f174e3a0b8e2f0e87211e
- [atlas-drift.html](products/atlas-drift.html) SHA-256：d70f2bf55e896ad7fee202cce20ac10a1630adbc2e222f6bfc37ce96b5e07c6a
- [explore/atlas-explore.html](products/explore/atlas-explore.html) SHA-256：44c294018584b62deab99b7337124f49d7eea9ef869b59564ab8b61a6d77c3b2
- 只有 Explore 登记了该目标的 deep-approach 入口，Atlas 主图谱产物一并冻结，不声称已在主图谱验证旁路或跨页切换。

## 原始全视口 PNG

| 图 | 游戏内操作 | SHA-256 |
|---|---|---|
| [01-guide.png](01-guide.png) | G 导览 · 洛希带独立观测入口与原巡礼并列 | b550047a29c685ab2dd9351f41c3d61210702dcb5d4a91a062dcab32e85f6f47 |
| [02-cruise.png](02-cruise.png) | 正常巡礼 · 飞行中仍可打开潮差观测仪 | 0d0f8d0e1990f2225910fa81909a4d581a6bfad16c15539ed75bb0aa44c8a9b3 |
| [03-drift.png](03-drift.png) | 外缘巡弋 · 920 u 参考读数 1.00× | 78b6cf0d7d4eedcd0cb1ea79029733355a30eb4d70aa416417206dd0a2f32913 |
| [04-flyby.png](04-flyby.png) | 掠飞定格 · 近岩掠过尘道，外缘读数保持不变 | 1af9902e139ecdc68f199bae613155eb7c4d885d6d298c8746ccf30789ad64e0 |
| [05-shadow.png](05-shadow.png) | 掠过暗影 · 岩屑剪影截断亮弧 | d639d2f25d25b7c184dbd51593008f121ead2242cd00c60d0a2403249bb69707 |
| [06-edge.png](06-edge.png) | 尘脊侧视 · 低曝光盘光与双层碎岩 | 65394299ca031c2ae5cb4cc24deec46cecbe86374db2566940b2e49146c23ea0 |
| [07-scarp.png](07-scarp.png) | 岩壁近照 · 侧光下的撞击坑与断面 | 1bfff5e8bd900de4ded58b5553ba7d77e1595a6cab821020f2b78f9b5d24931e |
| [08-axes.png](08-axes.png) | 潮差取样 · 790 u 参照岩周围的径向及横向差分 | c787bdc3f8e8adbb7ef7ec7983737b9b22067f83105dd970ea801ae0d07958dc |
| [09-no-axes.png](09-no-axes.png) | 同机位关箭头 · 岩石、半径和盘光不变 | 101166fb2fec669afe66256210bbb4057d2e0ce2fb4762d9b1bf622a9db288af |
| [10-sample.png](10-sample.png) | 同机位改为 680 u · 更长的向量与更大潮差 | edd1071accb2b1bcc4d5e3e597f6b845c0e427c0a89c272a70341a47050c9227 |
| [11-trace.png](11-trace.png) | 内弧俯巡 · 弯曲尘道与岩屑堆叠 | fa260af5ebe77e360a3e0756e054dffb0ec7e00efc60b1dc5b9cf43f44450360 |
| [12-backlight.png](12-backlight.png) | 断面逆光 · 从重叠剪影辨认前后层次 | cbb59c3b260c858263cf8f4eaf451ce22e16216414218c2cac94304015ca5b2d |
| [13-inner.png](13-inner.png) | 内缘复测 · 相对外缘 2.48× 的牛顿推演 | 598f1f9e9ace16d83c82916dd263a357cf63f61c0a772b6319f7805d34a49673 |

## 协调员复跑

在具有官方工具的开发线或独立集成副本执行；T 指向本候选 tools/celestial-tests/bh-belt，E 为本目录绝对路径。先用 Node 24、Playwright 1.62.1、pngjs 7.0.0、隔离的 Chromium 133.0.6943.0 及 Noto Sans CJK SC / DejaVu Sans 字体；新建私有临时、输出与缓存目录，CHROMIUM 指向无头可执行文件。生成汇总图另用 sharp 0.35.6。

```sh
node tools/celestial-native-proof.mjs "$E/native-proof.json"
export PRODUCTS="$E/products" OUTPUT="$(mktemp -d)"
export SOURCE_COMMIT=4217abb68a1802e372be878420434b72a6cf2c4d083e11905cb9c8a716f4480e
export EXPECT_BUILD=fbd857746651e592e9631e988a3db44a88e95b65d37f174e3a0b8e2f0e87211e
node "$T/native-replay.mjs"
node "$T/native-seal.mjs" "$OUTPUT"
node tools/celestial-native-proof.mjs "$OUTPUT/native-proof.json"
```

复跑脚本只读状态，不注入场景、伪造时间或绕过控件。着重目视核对入口、读值、箭头、掠飞、复位和返回；重新捕捉的运动帧不要求逐字节相同。结构校验不等于协调员复验、合入或发布。真实移动设备、手柄、自动环带抵达、全局性能与生产部署未测。
