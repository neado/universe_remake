# 赭石小行星采矿带：原生游戏实拍（飞行主景）

**待协调员正式接线与同构建独立验收。** 8 张原生全视口 PNG（4 个不同真实机位、每机位一对），另 4 张回切控制原图单列，不计为新场景。没有使用组件图或参考图。

[带图注的对照板](contact-sheet.jpg) · [逐机位测量和操作记录](report.md) · [可复核清单](native-proof.json) · [含控制图的数值和哈希](paired-pixels.json) · [源码与重放说明](../../README.md)

候选源码 `b2251679a3d5fe0824e3b538820d51b1e8389db20960dced36cd86e7a04e79f3` + [唯一共享注册表补丁](../../coordinator-wiring.patch)。冻结构建 `bc2a47ef5761cfd19d7219f9573e975df49eed64fe4517552b5c56758aef701d`。以下八图均为 **deep-approach:arr-belt / 此构建 / 1280×800**。逐图完整元数据同时在 native-proof.json。

- [Atlas 冻结产物](frozen/atlas-drift.html) SHA-256 `5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1`
- [Explore 冻结产物](frozen/explore/atlas-explore.html) SHA-256 `ebdbf2ae4b26940a78f0b1786bc1399a3482d200b1aa927a556dd687501b144b`

| 原始全视口图 | SHA-256 |
|---|---|
| [Rail 8%: intact ochre rind](frames/08-rind.png) | `92f9642aeedb5af08541ccb1fe4b42d180fc835d02a08b9140c4ee5866f0726c` |
| [Rail 8%: exposed clasts and vein](frames/08-section.png) | `6ae7d9a8b6544b740a14fb59aebe9ea78450c8c35cbdba72bbb27af1d4ff9c38` |
| [Rail 29%: intact ochre rind](frames/29-rind.png) | `2ef051283de0296bcd08678904da9f2a78dc588b861ac50af0cac775815a5fb3` |
| [Rail 29%: exposed clasts and vein](frames/29-section.png) | `8bc4feed284e21b4c43fae7336266243a75beb6a9cf242080a2d0fa83d2e4d02` |
| [Rail 56%: intact ochre rind](frames/56-rind.png) | `65fbfabb157c41eed481e75d4022ec95e7250095657b78e69dd711165df36b56` |
| [Rail 56%: exposed clasts and vein](frames/56-section.png) | `a1aa7ce1574a30af20c650218bce57189556e018951a9d21f4b96178c1d35d9d` |
| [Rail 83%: intact ochre rind](frames/83-rind.png) | `d76e178045397cf7503b2e9f07476177e5b3a3f13666fa479746912dc31ea161` |
| [Rail 83%: exposed clasts and vein](frames/83-section.png) | `9f3ff6539701a7dd453b1be6b6be43f0bc27ebef26cc8730852575d7a905df1f` |

![原生游戏四组岩面/剖面对照](contact-sheet.jpg)

本轮独立 Chromium 141.0.7390.0 / SwiftShader；隔离 Fontconfig 将中文解析到 Noto Sans CJK SC、拉丁文字可用 DejaVu Sans。人工查看原生全视口并放大右上 HUD：可读「虚构采矿带」「角砾与浅色细脉」「切换实景对照」、英文键 G / Esc、数字 10，无方块缺字。两次构建得到逐字节相同的 Atlas/Explore。四对图及四张返回控制图沿用前轮原始 PNG；最终完整导航复跑对每图同机位 ROI 从实时帧缓冲区逐字节比对，无替换。目标单测 2/2，原版结构门禁和离线像素复算已通过；这些不等于协调员签收。
